"""Render a new PsychoBrawl film or replay either locked Third Knock edit."""

import argparse
from fractions import Fraction
import json
import math
import os
from pathlib import Path
import subprocess
import sys
import tempfile

HERE = Path(__file__).resolve().parent
FPS = 60
DEFAULTS = {
    "walk": [-25, -195, 1.12],
    "window": [60, -231, 1.66],
    "door": [0, -326, 1.32],
    "knock": [86, -221, 1.63],
    "reveal": [188, -192, 1.10],
}


def checked_story(story):
    """Validate the editable format before generating any audio."""
    shots = story["shots"]
    if not 1 <= len(shots) <= 64:
        raise ValueError("Use 1–64 shots per sequence")
    if not 45 <= story.get("bpm", 132) <= 220:
        raise ValueError("Use 45–220 bpm")
    if not story["title"].strip():
        raise ValueError("Supply a title")
    for i, r in enumerate(shots, 1):
        shot = r["shot"]
        if shot not in DEFAULTS or r.get("role", "ben") not in ("ben", "june", "man"):
            raise ValueError(f"Shot {i} needs a supported shot type and role")
        side = r.get("side", 1)
        if side not in (-1, 1):
            raise ValueError("Side must be 1 or -1")
        cam = DEFAULTS[shot].copy()
        if shot in ("reveal", "knock"):
            cam[0] *= side
        for key in ("from", "to"):
            pos = list(r.get(key, cam if key == "from" else r["from"]))
            if len(pos) == 3:
                pos.append(0)
            if len(pos) != 4 or not all(map(math.isfinite, pos)) or pos[2] <= 0:
                raise ValueError(
                    f"Shot {i} needs [x, y, zoom, tilt] camera coordinates"
                )
            r[key] = pos
        seconds = r["seconds"]
        if not 0.5 <= seconds <= 30 or not 0 <= r.get("delay", 0.08) < seconds:
            raise ValueError(f"Invalid duration or voice delay at shot {i}")
        r["line"] = r.get("line", "").strip()
        if r["line"] and any(not v.strip() for v in r["line"].split("|")):
            raise ValueError(f"Empty caption in shot {i}")
        r["speaker"] = r.get("speaker", "narrator") if r["line"] else ""
        if r["line"] and not r["speaker"]:
            raise ValueError("Name the speaker or omit the key")
        r["id"] = f"shot{i}"
        r.pop("take", None)
        taps = r.get("taps", [])
        if taps and shot not in ("knock", "door"):
            raise ValueError("Use taps on knock or door only")
        r["taps"] = [round(a * FPS) / FPS for a in taps]
        last = -1
        for tap in r["taps"]:
            if not 0.26 <= tap <= seconds - 0.18 or tap - last < 0.22:
                raise ValueError(f"Separate taps and leave room to reach in shot {i}")
            last = tap
    return shots


def takes(work, story, rows, args):
    lines = []
    locked = bool(args.episode)
    for r in rows:
        if r["line"]:
            speed = (
                {"g": 0.84, "m": 0.953, "b": 0.96, "j": 0.97}.get(r["speaker"], 0.994)
                if locked
                else r.get("speed", 1.0)
            )
            lines.append(
                dict(
                    text=r["line"].replace("|", " ").replace("’", "'"),
                    speaker=r["speaker"],
                    speed=speed,
                )
            )
    if not lines or args.board or args.no_voice:
        return
    if not args.model or not args.voices:
        raise ValueError(
            "Set KOKORO_MODEL and KOKORO_VOICES or supply --model and --voices. Use --board for a silent storyboard."
        )
    f = work / "dialogue.json"
    f.write_text(
        json.dumps(
            dict(
                lines=lines,
                cast=story.get("cast", {}),
                language=story.get("language", "en-us"),
            )
        ),
        encoding="utf8",
    )
    target = work / "takes"
    subprocess.run(
        [
            sys.executable,
            HERE.parent / "scripts" / "render_kokoro.py",
            f,
            target,
            "--model",
            args.model,
            "--voices",
            args.voices,
        ],
        check=True,
    )
    manifest = json.loads((target / "voice.json").read_text(encoding="utf8"))
    spoken = [r for r in rows if r["line"]]
    for r, item in zip(spoken, manifest["lines"], strict=True):
        r["take"] = "takes/" + Path(item["file"]).stem
        r["speech"] = item["duration_seconds"]
        if locked and r["speech"] + r["at"] > r["start"] + r["duration"]:
            raise ValueError(
                "A voice exceeded its locked cut. Use the documented v1.0 int8 model."
            )


def timeline(story, rows):
    frame = 0
    caps = []
    for r in rows:
        offset = r.get("delay", 0.08)
        r["start"] = frame / FPS
        r["at"] = r["start"] + offset
        d = r.get("speech", r["seconds"] - offset - 0.2 if r["line"] else 0)
        r["frames"] = max(
            math.ceil(r["seconds"] * FPS),
            math.ceil((d + offset + 0.31) * FPS) if r.get("take") else 0,
        )
        frame += r["frames"]
        r["duration"] = r["frames"] / FPS
        if r["line"]:
            parts = [s.strip() for s in r["line"].split("|")]
            weights = [len(part) + 3 for part in parts]
            start = r["at"]
            for part, w in zip(parts, weights):
                end = start + max(0.01, d + 0.16) * w / sum(weights)
                caps.append([start, end, part, r["speaker"]])
                start = end
    if frame > 180 * FPS:
        raise ValueError("Split sequences over 180 seconds before mixing")
    return dict(
        episode=0,
        rows=rows,
        caps=caps,
        frames=frame,
        dur=frame / FPS,
        title=story["title"],
        bpm=story.get("bpm", 132),
    )


def stamp(sec):
    s, ms = divmod(round(sec * 1000), 1000)
    m, s = divmod(s, 60)
    return f"00:{m:02}:{s:02},{ms:03}"


def encode(work, data):
    """Stream native frames to FFmpeg. Publish the file only after full decode."""
    width = data["width"]
    height = width * 16 // 9
    film = work / "film.mp4"
    subprocess.run([sys.executable, HERE / "score.py"], cwd=work, check=True)
    cmd = [
        "ffmpeg",
        "-v",
        "error",
        "-f",
        "rawvideo",
        "-pix_fmt",
        "rgba",
        "-s",
        f"{width}x{height}",
        "-r",
        "60",
        "-i",
        "pipe:0",
        "-i",
        "mix.wav",
        "-map",
        "0:v",
        "-map",
        "1:a",
        "-c:v",
        "libx264",
        "-preset",
        "veryfast",
        "-crf",
        "17",
        "-pix_fmt",
        "yuv420p",
        "-af",
        f"loudnorm=I=-16:LRA=10:TP=-1.7,aresample=48000,apad,atrim=end_sample={data['frames']*800},asetpts=N/SR/TB",
        "-ar",
        "48000",
        "-ac",
        "2",
        "-c:a",
        "aac",
        "-b:a",
        "192k",
        "-movflags",
        "+faststart",
        "film.mp4",
    ]
    with subprocess.Popen(
        ["node", HERE / "draw.cjs"], cwd=work, stdout=subprocess.PIPE
    ) as draw:
        try:
            subprocess.run(cmd, cwd=work, stdin=draw.stdout, check=True)
        finally:
            draw.stdout.close()
        if draw.wait():
            raise RuntimeError("Drawing failed")
    report = json.loads(
        subprocess.check_output(
            ["ffprobe", "-v", "error", "-show_streams", "-of", "json", film]
        )
    )
    v, a = report["streams"]
    if (
        v["width"],
        v["height"],
        Fraction(v["avg_frame_rate"]),
        int(v["nb_frames"]),
        v["codec_name"],
        a["codec_name"],
        a["channels"],
        a["sample_rate"],
    ) != (width, height, FPS, data["frames"], "h264", "aac", 2, "48000") or abs(
        float(a["duration"]) - data["dur"]
    ) > 0.05:
        raise ValueError("Encoded streams do not match the cut")
    subprocess.run(
        ["ffmpeg", "-v", "error", "-xerror", "-i", film, "-f", "null", "-"], check=True
    )
    (work / "verified.json").write_text(json.dumps(report, indent=2), encoding="utf8")
    (work / "mix.wav").unlink()


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("output", type=Path, help="New directory")
    select = ap.add_mutually_exclusive_group()
    select.add_argument("--story", type=Path, default=HERE / "examples/starter.json")
    select.add_argument("--episode", type=int, choices=(1, 2))
    ap.add_argument("--model", default=os.getenv("KOKORO_MODEL"))
    ap.add_argument("--voices", default=os.getenv("KOKORO_VOICES"))
    ap.add_argument(
        "--board", action="store_true", help="Still previews only, no speech synthesis"
    )
    ap.add_argument(
        "--no-voice",
        action="store_true",
        help="Use temporary timing and render music and foley only",
    )
    ap.add_argument("--draft", action="store_true", help="540 x 960 at 60 fps")
    args = ap.parse_args()
    out = args.output.resolve()
    if out.exists():
        raise FileExistsError(f"Choose an unused output folder: {out}")
    out.parent.mkdir(parents=True, exist_ok=True)
    source = HERE / f"examples/part-{args.episode}.json" if args.episode else args.story
    story = json.loads(source.read_text(encoding="utf8"))
    rows = story["rows"] if args.episode else checked_story(story)
    with tempfile.TemporaryDirectory(dir=out.parent) as d:
        work = Path(d) / "render"
        work.mkdir()
        takes(work, story, rows, args)
        data = story if args.episode else timeline(story, rows)
        data["width"] = 540 if args.draft else 1080
        (work / "timeline.json").write_text(
            json.dumps(data, ensure_ascii=False, indent=2), encoding="utf8"
        )
        (work / "captions.srt").write_text(
            "".join(
                f"{i}\n{stamp(a)} --> {stamp(b)}\n{text}\n\n"
                for i, (a, b, text, _) in enumerate(data["caps"], 1)
            ),
            encoding="utf8",
        )
        if args.board:
            subprocess.run(["node", HERE / "draw.cjs", "--board"], cwd=work, check=True)
        else:
            encode(work, data)
        work.rename(out)
    print(f"{out} · {data['frames']} frames · {data['dur']:.2f}s")


if __name__ == "__main__":
    main()
