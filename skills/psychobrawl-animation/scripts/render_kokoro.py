"""Synthesize a line-by-line WAV cast and timing manifest with Kokoro-82M ONNX."""

import argparse
import json
import math
from pathlib import Path
from tempfile import TemporaryDirectory
import wave


def read_script(path):
    document = json.loads(path.read_text(encoding="utf-8"))
    language = document.get("language", "en-us")
    cast = {"narrator": "am_michael", **document.get("cast", {})}
    default = document.get("speed", 1.0)
    lines = []
    for line in document["lines"]:
        speaker = line.get("speaker", "narrator")
        text = line["text"].strip()
        speed = float(line.get("speed", default))
        if not text:
            raise ValueError(f"Line {len(lines) + 1} has no text")
        if speaker not in cast:
            raise ValueError(f"Assign a Kokoro voice to {speaker!r} in the cast")
        if not math.isfinite(speed) or not 0.5 <= speed <= 2:
            raise ValueError("Speed must be between 0.5 and 2")
        lines.append((speaker, text, cast[speaker], speed))
    if not lines:
        raise ValueError("The script needs at least one spoken line")
    return language, lines


def render(args):
    import numpy as np
    import onnxruntime as ort
    from kokoro_onnx import Kokoro

    language, lines = read_script(args.script)
    options = ort.SessionOptions()
    options.intra_op_num_threads = 2
    options.inter_op_num_threads = 1
    session = ort.InferenceSession(
        str(args.model), sess_options=options, providers=["CPUExecutionProvider"]
    )
    engine = Kokoro.from_session(session, str(args.voices))
    args.output.parent.mkdir(parents=True, exist_ok=True)
    if args.output.exists():
        raise FileExistsError(f"Output already exists: {args.output}")

    with TemporaryDirectory(dir=args.output.parent) as scratch:
        staged = Path(scratch) / "takes"
        staged.mkdir()
        manifest = []
        for number, (speaker, text, voice, speed) in enumerate(lines, 1):
            samples, sample_rate = engine.create(text, voice=voice, speed=speed, lang=language)
            if not samples.size or not np.isfinite(samples).all():
                raise ValueError(f"Kokoro returned invalid audio for line {number}")
            pcm = np.rint(np.clip(samples, -1.0, 1.0) * 32767).astype("<i2")
            name = f"line-{number:03d}.wav"
            with wave.open(str(staged / name), "wb") as output:
                output.setnchannels(1)
                output.setsampwidth(2)
                output.setframerate(sample_rate)
                output.writeframes(pcm.tobytes())
            manifest.append({
                "line": number,
                "speaker": speaker,
                "voice": voice,
                "text": text,
                "file": name,
                "sample_rate": sample_rate,
                "samples": len(pcm),
                "duration_seconds": len(pcm) / sample_rate,
            })

        (staged / "voice.json").write_text(
            json.dumps(
                {"engine": "Kokoro-82M (ONNX)", "language": language, "lines": manifest},
                ensure_ascii=False, indent=2,
            ) + "\n",
            encoding="utf-8",
        )
        staged.rename(args.output)

    print(f"Rendered {len(manifest)} Kokoro takes to {args.output}")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("script", type=Path, help="JSON script with one spoken take per line")
    parser.add_argument("output", type=Path, help="New directory for the WAV files and timing manifest")
    parser.add_argument("--model", type=Path, required=True, help="Kokoro v1.0 ONNX model file")
    parser.add_argument("--voices", type=Path, required=True, help="Matching Kokoro voice pack")
    args = parser.parse_args()
    try:
        render(args)
    except (ImportError, OSError, KeyError, TypeError, ValueError) as error:
        parser.exit(1, f"Kokoro render failed: {error}\n")


if __name__ == "__main__":
    main()
