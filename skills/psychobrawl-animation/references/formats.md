# PsychoBrawl formats

Choose the format that fits the brief. Keep the story, design, and staging original, even when a reference informs the pacing or motion.

| Format | Project example | What to build |
| --- | --- | --- |
| Psychological horror series | *The Third Knock* I and II | Follow the [series notes](series.md) for a recurring clue, a change in meaning and a matched opening for the sequel. |
| Dialogue-led narrative | *After the Drop* | A decision with consequences, a distinctive voice for each speaker, several locations, and a recurring sound that changes meaning across the story. |
| Boxing character drama | *The Red Stool* | A ring sequence followed by a contrasting private moment. Use proximity, eyelines, crowd ambience, and quieter dialogue to make the change in stakes visible. |
| Action-led stick-figure film | *Last Train* | A legible location, contrasting silhouettes, deliberate anticipation and recovery, a few purposeful camera cuts, and rhythmic sound. Stage the scene as fictional sports action. |
| Boxing psychology story | *The Counter That Never Came* | Use an internal expectation or fear to drive the edit. Contrast the athlete's perception with what the audience can see. |
| Single-concept psychology short | *Everybody Saw That*, *The First Number*, *One More Coin* | Open on a relatable decision, show the behavior, give the effect a name when useful, and land on a concrete consequence. Keep scene changes and caption phrases brisk. |

## Study reference motion

Use the supplied reference to make a frame index and inspect the poses that create a perceptible change in momentum. Log the visible setup, pose, timing, camera behavior, cut points, and sound cues. When a brief calls for every frame, inspect sheets in order and track the impression through playback too. The index records what decoded; aesthetic observations still require viewing.

```sh
python3 scripts/reference_frames.py reference.mp4 review --every 1
```

Each row of `review/frames.csv` maps a zero-based frame number to its timestamp in seconds, and to a contact sheet and one-based tile if requested. Tiles read left to right, top to bottom. Set `--every 6` for a quick pass or omit it for an index only. Use timestamps for variable-frame-rate sources. For fast motion, compare adjacent poses and the full-speed passage before committing to the animation timing.

## Build each scene

- Start at thumbnail size with two silhouettes and a ground line. Block each actor's gesture and movement path with key poses at intentional frames. Use curved timing between poses, with holds where the audience needs to read the moment.
- Keep planted feet stable and test roof, ring, or gym geometry at every focal length. In portraits, verify that a camera push keeps important hands and faces visible above the captions. Check contact shadows, prop handoffs, and cuts that change screen direction.
- Animate the environment at a different scale from the characters. Use dim highlights, rain, dust, passing light, or a live crowd to show change in the place. Cut on an object, color, movement, or sound where it carries the viewer into the next space.
- Build a short timing preview first when motion quality matters. Capture representative frames, revise poses or camera framing, then run the full render and check the encoded clips with sound.
