"""Encode numbered animation frames and a finished mix into a checked MP4."""

import argparse
import json
import re
import subprocess
import tempfile
from fractions import Fraction
from pathlib import Path


def run(tool, *args, capture=False):
    return subprocess.run(
        [tool, "-v", "error", *map(str, args)],
        capture_output=capture,
        text=True,
        check=True,
    ).stdout


def count_frames(directory):
    names = sorted(p.name for p in directory.glob("frame-*.png"))
    if not names or any(
        name != f"frame-{index:06d}.png" for index, name in enumerate(names)
    ):
        raise ValueError("Expected contiguous frame-000000.png, frame-000001.png, …")
    return len(names)


def export(args):
    width, height = map(int, args.size.split("x"))
    total = count_frames(args.frames)
    seconds = total / float(args.fps)
    if args.output.exists():
        raise ValueError(f"Output already exists: {args.output}")
    if not args.mix.is_file():
        raise ValueError(f"Missing audio mix: {args.mix}")

    args.output.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=args.output.parent) as work:
        encoded = Path(work) / "film.mp4"
        run(
            "ffmpeg",
            "-framerate", args.fps,
            "-start_number", 0,
            "-i", args.frames / "frame-%06d.png",
            "-i", args.mix,
            "-map", "0:v:0", "-map", "1:a:0",
            "-vf", f"scale={width}:{height}:force_original_aspect_ratio=decrease:"
                   "force_divisible_by=2:out_color_matrix=bt709,"
                   f"pad={width}:{height}:(ow-iw)/2:(oh-ih)/2,setsar=1,format=yuv420p",
            "-c:v", "libx264", "-preset", "fast", "-crf", 20,
            "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709",
            "-af", "apad", "-t", f"{seconds:.9f}",
            "-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-ac", "2",
            "-movflags", "+faststart",
            encoded,
        )
        data = json.loads(run("ffprobe", "-show_streams", "-of", "json", encoded, capture=True))
        video, audio = data["streams"]
        if (
            video["codec_name"] != "h264"
            or (video["width"], video["height"]) != (width, height)
            or Fraction(video["avg_frame_rate"]) != args.fps
            or int(video["nb_frames"]) != total
            or audio["codec_name"] != "aac"
            or (audio["channels"], int(audio["sample_rate"])) != (2, 48000)
            or abs(float(audio["duration"]) - seconds) > max(.05, 1 / float(args.fps))
        ):
            raise ValueError("Encoded streams differ from the requested format or duration")
        run("ffmpeg", "-xerror", "-i", encoded, "-map", "0:v", "-map", "0:a", "-f", "null", "-")
        # Publish only a verified file. link() also prevents a concurrent overwrite.
        args.output.hardlink_to(encoded)
    print(f"{args.output} · {width}x{height} · {args.fps} fps · {seconds:.2f} s")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("frames", type=Path, help="Directory containing frame-000000.png onward")
    parser.add_argument("mix", type=Path, help="Final audio mix")
    parser.add_argument("output", type=Path, help="Destination MP4")
    parser.add_argument("--fps", type=Fraction, default=Fraction(30))
    parser.add_argument("--size", default="1080x1920")
    args = parser.parse_args()
    match = re.fullmatch(r"([0-9]+)x([0-9]+)", args.size)
    if not match or any(int(n) < 2 or int(n) % 2 for n in match.groups()):
        parser.error("--size must use even positive dimensions, for example 1080x1920")
    if args.fps <= 0:
        parser.error("--fps must be positive")
    try:
        export(args)
    except (OSError, ValueError, subprocess.CalledProcessError) as error:
        parser.exit(1, f"Export failed: {error}\n")


if __name__ == "__main__":
    main()
