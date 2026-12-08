"""Index every decoded video frame and optionally make numbered contact sheets."""

import argparse
import csv
import json
import subprocess
from pathlib import Path

COLUMNS = 4
ROWS = 4
PANEL_WIDTH = 240
PANEL_HEIGHT = 240


def frame_table(source):
    result = subprocess.run(
        [
            "ffprobe", "-v", "error", "-select_streams", "v:0",
            "-show_frames", "-show_entries",
            "frame=best_effort_timestamp_time,duration_time,pkt_duration_time,key_frame",
            "-of", "json", str(source),
        ],
        check=True, capture_output=True, text=True,
    )
    frames = json.loads(result.stdout).get("frames", [])
    if not frames:
        raise ValueError("The input contains no decoded video frames")
    return frames


def write_index(frames, destination, stride):
    with destination.open("w", newline="", encoding="utf-8") as output:
        writer = csv.writer(output)
        writer.writerow(["frame", "timestamp_seconds", "duration_seconds", "key_frame", "sheet", "tile"])
        for index, frame in enumerate(frames):
            sheet, tile = "", ""
            if stride and index % stride == 0:
                sample = index // stride
                page, cell = divmod(sample, COLUMNS * ROWS)
                sheet, tile = f"sheet-{page+1:03d}.jpg", cell + 1
            writer.writerow([
                index, frame.get("best_effort_timestamp_time", ""),
                frame.get("duration_time", frame.get("pkt_duration_time", "")),
                frame.get("key_frame", ""), sheet, tile,
            ])


def write_sheets(source, destination, stride):
    filters = (
        f"select=not(mod(n\\,{stride})),"
        f"scale={PANEL_WIDTH}:{PANEL_HEIGHT}:force_original_aspect_ratio=decrease,"
        f"pad={PANEL_WIDTH}:{PANEL_HEIGHT}:(ow-iw)/2:(oh-ih)/2:color=0x171a21,"
        f"tile={COLUMNS}x{ROWS}:padding=3:margin=3:color=0x171a21"
    )
    subprocess.run(
        [
            "ffmpeg", "-v", "error", "-xerror", "-i", str(source),
            "-map", "0:v:0", "-vf", filters, "-fps_mode", "vfr",
            "-q:v", "3", "-n", str(destination / "sheet-%03d.jpg"),
        ],
        check=True,
    )


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("video", type=Path)
    parser.add_argument("output", type=Path, help="New directory for the frame index and sheets")
    parser.add_argument("--every", type=int, default=0, help="Put every Nth frame on a sheet; 0 skips sheets")
    args = parser.parse_args()
    if args.every < 0:
        parser.error("--every must be zero or positive")
    try:
        frames = frame_table(args.video)
        args.output.mkdir(parents=True)
        if args.every:
            write_sheets(args.video, args.output, args.every)
        write_index(frames, args.output / "frames.csv", args.every)
    except (OSError, ValueError, subprocess.CalledProcessError) as error:
        parser.exit(1, f"Reference analysis failed: {error}\n")
    print(f"Indexed {len(frames)} decoded frames in {args.output / 'frames.csv'}")


if __name__ == "__main__":
    main()
