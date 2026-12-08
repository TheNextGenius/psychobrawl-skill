# PsychoBrawl Animation

**The production workflow behind PsychoBrawl's stick-figure films, boxing stories, and psychology shorts.**

Made by [TheNextGenius](https://github.com/TheNextGenius).

Give an agent a brief or a reference clip. The skill guides frame-by-frame reference study, script and shot planning, character and camera animation, illustrated settings, Kokoro narration and dialogue, mobile captions, music, foley, and a checked export.

## Featured film · After the Drop

Mara keeps replaying the baton she dropped in a relay final. When her brother makes the same mistake under a railway bridge, she has to decide what to say to him. The 86-second film brings together animated races, painted environments, distinct character voices, and a sound cue that links the two mistakes.

| The relay final | Under the railway bridge | Back on the track |
| :---: | :---: | :---: |
| <img src="assets/after-the-drop.jpg" alt="Two stick-figure runners cross a floodlit track in the rain" width="180"> | <img src="assets/after-the-drop-bridge.jpg" alt="Mara crouches to talk at eye level with her brother under a bridge" width="180"> | <img src="assets/after-the-drop-return.jpg" alt="Mara and her teammate approach a baton handoff on the sunset track" width="180"> |

[**Watch or download the complete film**](assets/after-the-drop.mp4?raw=true) · 86 seconds · 720p vertical showcase encode.

## Project gallery

| Project | What it demonstrates | Preview |
| --- | --- | --- |
| *The Red Stool* | Boxing character drama that moves from an arena to a private family moment | [Scene clip](assets/the-red-stool-sample.mp4?raw=true) · [Ring](assets/the-red-stool-ring.jpg) · [Corner](assets/the-red-stool-corner.jpg) · [Hallway](assets/the-red-stool-hallway.jpg) |
| *Last Train* | Action-led rooftop sparring, silhouette choreography, and camera movement | [Scene clip](assets/last-train-sample.mp4?raw=true) · [Frame](assets/last-train.jpg) |
| *One More Coin* | A short story about the sunk cost fallacy with a prop-driven turning point | [Complete short](assets/one-more-coin.mp4?raw=true) · [Frame](assets/one-more-coin.jpg) |
| *The First Number* | An anchoring vignette built around a single number | [Frame](assets/the-first-number.jpg) |
| *Everybody Saw That* | A short about the spotlight effect told through an awkward gym moment | [Frame](assets/spotlight-effect.jpg) |
| *The Counter That Never Came* | A boxing story told through anticipation and reaction | [Frame](assets/counter.jpg) |

## Install

Use the Skills CLI to add the skill to a supported agent client.

```sh
npx skills add TheNextGenius/psychobrawl-skill
```

For a manual Codex project install, copy `skills/psychobrawl-animation` into your project's `.agents/skills/` directory.

## Use it

Give the agent a subject, a situation, and any constraints on runtime, format, or tone.

> Use $psychobrawl-animation to make a 45-second psychology short about why we keep paying for a bad decision. Use a character-driven setup, an animated prop close-up, and a mobile-friendly vertical export.

> Use $psychobrawl-animation to make an original dialogue-led boxing short. Show the same arena from the ring and the corner, then end outside the venue. Use an original score.

The skill defaults to 1080 × 1920 at 30 fps for shorts and to **Kokoro-82M** for generated narration and dialogue. Kokoro runs locally once the ONNX model and voice pack are available. The voice helper produces one WAV per line and a timing manifest for editing and captions. [Set up Kokoro](skills/psychobrawl-animation/references/kokoro.md)

The skill guides an agent through production using the image, animation, and rendering tools it can access. The frame and export tools need Python 3, FFmpeg, and FFprobe.

## Workflow and tools

- [Skill instructions](skills/psychobrawl-animation/SKILL.md) from story brief to delivery.
- [Format and reference guide](skills/psychobrawl-animation/references/formats.md) for sports narratives, fictional action, boxing psychology, and concept shorts.
- [Production guide](skills/psychobrawl-animation/references/production.md) covering shot plans, performance, sound, and typography.
- [Reference frame indexer](skills/psychobrawl-animation/scripts/reference_frames.py) for a timestamped CSV and optional contact sheets.
- [Kokoro voice renderer](skills/psychobrawl-animation/scripts/render_kokoro.py) for local narration, character voices, and measured take lengths.
- [MP4 exporter](skills/psychobrawl-animation/scripts/export_mp4.py) for a checked H.264 and stereo AAC encode from numbered frames and a finished mix.
