# PsychoBrawl Animation

**A production skill for cinematic stick-figure shorts about boxing and sports psychology.**

Made by [TheNextGenius](https://github.com/TheNextGenius) for PsychoBrawl.

Give an agent a story brief and use the skill to take it from script to finished video. It covers shot planning, expressive character animation, painted environments, voice casting, mobile captions, music, foley, and a verified MP4 export.

## See what it makes

*The Red Stool* is a 75-second boxing short. After a standing count, June returns to her corner and spots her dad in the crowd. Coach Mae asks her what she needs. The film uses distinct character silhouettes, painted sets, Kokoro dialogue, and an original score.

| In the ring | The red corner | After the bout |
| :---: | :---: | :---: |
| <img src="assets/the-red-stool-ring.jpg" alt="Two animated boxers under the arena lights" width="184"> | <img src="assets/the-red-stool-corner.jpg" alt="Coach Mae kneels beside June at the red stool" width="184"> | <img src="assets/the-red-stool-hallway.jpg" alt="June and her dad exchange paper cups in the hallway" width="184"> |

[**Play or download the 14-second MP4 sample**](assets/the-red-stool-sample.mp4?raw=true). The clip follows June and Mae in the corner, with the original dialogue, captions, and sound mix.

## Install

Use the Skills CLI to add the skill to a supported agent client.

```sh
npx skills add TheNextGenius/psychobrawl-skill
```

For a manual Codex project install, copy `skills/psychobrawl-animation` into your project's `.agents/skills/` directory.

## Use it

Give the agent a subject, a situation, and any constraints on runtime, format, or tone.

> Use $psychobrawl-animation to make a 75-second original boxing short about a fighter who freezes when the crowd goes quiet. Use expressive stick figures, three distinct environments, dialogue, and a 1080p vertical MP4.

The default export is 1080 × 1920 at 30 fps. The agent uses the image, voice, and animation tools available in its environment. The included exporter takes numbered PNG frames and a finished audio mix, encodes H.264 video with stereo AAC, then checks the output. It requires Python 3, FFmpeg, and FFprobe.

## Included

- [Skill instructions](skills/psychobrawl-animation/SKILL.md) for writing, staging, animating, scoring, and delivering a short.
- [Production guide](skills/psychobrawl-animation/references/production.md) with a sample shot plan and checks for movement, captions, and audio.
- [MP4 exporter](skills/psychobrawl-animation/scripts/export_mp4.py) for a repeatable encode from numbered frames and a stereo mix.
