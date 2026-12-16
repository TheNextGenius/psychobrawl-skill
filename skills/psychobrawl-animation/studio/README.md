# PsychoBrawl Studio

Render a ten-second original called *Night Shift*, change its dialogue and camera moves, or study both complete edits of *The Third Knock*. The renderer draws each frame, measures Kokoro speech, synthesizes foley and music, and uses FFmpeg to encode the result locally.

## First storyboard

Start in this directory. Use Python 3.11 or 3.12, Node.js 20 or newer with npm, FFmpeg with libx264, FFprobe, fontconfig, Open Sans and DejaVu Serif. On Debian or Ubuntu the font packages are `fonts-open-sans` and `fonts-dejavu-core`. Alternatively set `PSYCHOBRAWL_FONTS` to a directory containing `OpenSans-Bold.ttf`, `OpenSans-CondBold.ttf` and `DejaVuSerif.ttf`.

```sh
npm ci
python3 make.py first-board --board
```

Open `first-board/shots.jpg` and `first-board/cover.jpg`. This preview skips speech synthesis and uses provisional shot lengths. Every run needs a fresh output folder.

## Render with voices

The following shell commands work on Linux and macOS. Use the [Kokoro setup guide](../references/kokoro.md) to get both v1.0 model files from the upstream release. Set the paths to the downloaded files.

```sh
python3 -m venv .venv
. .venv/bin/activate
python -m pip install -r requirements.txt
export KOKORO_MODEL="$HOME/Downloads/kokoro-v1.0.int8.onnx"
export KOKORO_VOICES="$HOME/Downloads/voices-v1.0.bin"
python make.py first-draft --draft
cp examples/starter.json my-story.json
# Edit my-story.json before the next command
python make.py final-cut --story my-story.json
```

The default is a vertical 1080 × 1920 H.264 MP4 at 60 fps with 48 kHz stereo AAC. The draft is 540 × 960 at the same cadence. For a music and effects test without the model files use `--no-voice`. Keep the Python dependencies installed.

Open `film.mp4` with sound. Review `shots.jpg`, `cover.jpg`, `captions.srt`, `timeline.json`, `events.json` and the FFprobe report in `verified.json`. The film already has visible captions. The SRT is for accessibility and editing. Spoken runs also save individual WAV takes. The renderer checks frame count, stream properties, sync duration and full decoding.

## Write an original story

Use [starter.json](examples/starter.json) as the editable format. Give the film a title, a cast mapping speaker names to Kokoro voices, a tempo in `bpm` and an ordered list of shots. Use a short phrase per shot. Add a vertical bar inside a line to break it into successive captions. The pipe disappears before synthesis. Check split points by ear because the caption timer apportions time by text length.

| Shot | What appears | Controls |
| --- | --- | --- |
| walk | Four steps through the red hallway | Allow about 2–3 seconds for a natural pace |
| window | Close reaction in the hallway | Change framing and the line |
| door | Rain and the visitor at the glass | Set taps in local seconds |
| knock | Wall contact and recoil | Choose side 1 for right or -1 for left and set taps |
| reveal | A second figure enters behind the lead | Widen the camera to reveal the visitor. Set visitorScarf to true for the stained scarf |

Each shot needs `shot` and `seconds`. Use 0.5–30 seconds per shot, up to 64 shots and 180 seconds per render. With speech each shot expands to fit its take. Omit `line` to leave space for an action. Set `speaker`, `speed` and `delay` for a voice cue. Use `highlight` for an exact phrase on a single caption line. Choose the lead's visual `role` from ben, june and man. Role and voice are independent. Set `scarf` for wardrobe and `warm` for the childhood room. The door insert has its own fixed visitor.

Camera arrays `from` and `to` contain world x, world y, zoom and optional tilt in radians. The logical canvas is 540 × 960, with the floor at world y = 0 and the wall at x = 0. The camera eases between the two arrays. Put taps at least 0.26 seconds after the cut, 0.22 seconds apart and 0.18 seconds before the end. The mixer and hand animation use the same frame grid.

## Study the series

These commands rebuild the full edits with regenerated voices and procedural audio. Expect small sound and typography differences across environments. Both episodes contain fictional murder and illustrated blood.

```sh
python make.py part-one --episode 1 --draft
python make.py part-two --episode 2 --draft
```

The two [episode timelines](examples/) preserve the original edit and use named scenes. Their IDs and timings are tied to the camera choreography and score. Create a new story from the starter. For new environments and actions, work in a copy of the studio. Extend DEFAULTS in [make.py](make.py), the original function in [draw.cjs](draw.cjs), and the editable music section of [score.py](score.py). Use the [series notes](../references/series.md) to find production examples. The boxing and habit films in the gallery are references. Their sets and choreography require custom drawing code.
