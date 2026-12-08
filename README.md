# PsychoBrawl Animation

Made by [TheNextGenius](https://github.com/TheNextGenius).

An Agent Skill for making cinematic stick-figure shorts. It takes an agent from a story brief through timed narration and dialogue, original character animation, painted settings, mobile captions, sound design, and a checked MP4 export.

It grew out of *The Red Stool*, a PsychoBrawl boxing short that follows a fighter from a standing count to a quiet conversation after the bout.

## Use the skill

Copy the `skills/psychobrawl-animation` directory into your agent client's skill directory. For a Codex project, put it in `.agents/skills/`. Then ask Codex to use `$psychobrawl-animation` and give it a brief.

> Use $psychobrawl-animation to make a 75-second original boxing short about a fighter who freezes when the crowd goes quiet. Use expressive stick figures, three distinct environments, dialogue, and a 1080p vertical MP4.

The skill guides production using the tools available to the agent. Its FFmpeg export helper needs Python 3, FFprobe, and an FFmpeg build with H.264 and AAC encoders.
