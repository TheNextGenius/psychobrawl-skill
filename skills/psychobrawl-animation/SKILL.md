---
name: psychobrawl-animation
description: Create original cinematic stick-figure videos for PsychoBrawl-style psychology explainers, boxing stories, sports action, psychological horror, sequels and dialogue-led films. Use for frame-by-frame reference analysis, character and camera animation, painted environments, Kokoro narration, mobile captions, sound design, and checked video export.
metadata:
  author: TheNextGenius
---

# PsychoBrawl Animation

Create a film with a clear character decision and a visible consequence. Default to a 1080 × 1920, 60 fps MP4 with the [minimalist motion profile](references/minimalist-motion.md) for a short-form PsychoBrawl brief. For a long-form or landscape brief, carry the requested aspect ratio through framing, caption placement, and export. Use a longer runtime when the story needs it. Use the user's aspect ratio, delivery format, and soundtrack preferences when given.

## Use the included renderer

For a minimalist short or a continuation, read the [series notes](references/series.md) and [Studio guide](studio/README.md). Work in a project copy. Start an original story from [the editable shot list](studio/examples/starter.json). Run the storyboard first, review the poses and captions, then render with Kokoro. Use the two complete episode edits to study continuity, voice casting, prop animation and sound cues. Extend the drawing and score code for scenes the starter lacks. Keep the story and visual choices specific to the new brief.

## Pick a format and study references

Use [the format guide](references/formats.md) to select the story structure and level of motion the brief needs. For an attached reference, index decoded frames with `scripts/reference_frames.py` and review poses, pacing, staging, camera, cuts, and sound. Use the observations to shape an original scene.

## Write and time the story

1. Write a premise in one sentence. Give the lead a concrete want, a reason to hesitate, and a choice the audience can see. In a sport story, the choice can happen in the corner, before the bell, or after the crowd has left.
2. Draft narration, dialogue, and beats without dialogue. Give each character a voice the listener can identify on a phone speaker. **Default to Kokoro-82M for all generated narration and dialogue**, even when a voice model is absent from the brief. Use a supplied recording, a different requested voice model, or silence when the brief calls for it. Use the existing Kokoro setup or follow the [Kokoro guide](references/kokoro.md) and run `scripts/render_kokoro.py`. If Kokoro cannot run in the available environment, surface that limitation before changing the voice plan. Generate speech in short takes and time the cut from measured audio lengths, including pauses.
3. Make a shot sheet with start and end times, setting, shot size, actor pose, dialogue, camera movement, exact foley cues, and transition. Use [the production reference](references/production.md) for shot planning, motion, and audio. Develop a draft from one brief without asking for routine creative approvals.

## Build and animate

- For the minimalist profile, make original simplified illustrated environments with clean contours, coherent perspective, separate foreground furniture and visible ground planes. Keep enough scene area for camera moves and open space around the cast. Use painterly environments when the brief specifically chooses that look. Use the available image tool where suitable. Keep useful props on separate layers so a hand can carry or release them.
- Use the [minimalist motion profile](references/minimalist-motion.md) for faceless round heads, narrow torsos and slim rounded limbs. Express emotion through body acting. Preserve proportions, stance, silhouette cues and height across shots. When a different character treatment is requested, keep its facial features, hair and clothing consistent. Animate appropriate secondary movement and shadows without adding unnecessary visual detail.
- Block readable silhouettes, prop contacts, weight shifts, and screen direction at thumbnail size before adding particles, camera shake, or texture. Use wide shots for geography and tight shots for reactions, object details, and silence.
- Compose captions as short spoken phrases. Keep important details clear of the caption region. Use bold text, a translucent backing and a soft drop shadow. Emphasize one clue at a time. Check the typography on both bright and dark frames.
- Score the arc with a recurring motif, a rhythmic bed where the pace calls for it, and room for dialogue. Place foley on visible action frames and lower the bed under speech. Use original or appropriately licensed audio and imagery.

## Render and deliver

1. Render a contact sheet around edits and story beats. Check gaze, props, shadow placement, legibility, and that camera moves preserve the intended composition.
2. Render the complete picture and stereo mix. For numbered PNG frames and a mixed WAV, use the bundled script:

   ```sh
   python3 scripts/export_mp4.py frames mix.wav film.mp4 --fps 60 --size 1080x1920
   ```

   Frame files use `frame-000000.png`, starting at zero. Use `--fps` and `--size` if the brief changes the format. The script needs Python 3, FFmpeg with libx264 and AAC, and FFprobe. It checks stream properties and decodes the finished MP4 before saving it.
3. Spot-check the encoded film in motion, especially lip sync, handoffs, impact cuts, and the last line. Deliver the finished file with the duration and resolution. When using a private video player, verify playback seeking and a complete download. Publish externally only when the user asks.
