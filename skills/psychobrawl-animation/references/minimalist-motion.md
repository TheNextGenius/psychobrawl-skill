# Minimalist PsychoBrawl profile

This profile describes the minimalist look of The Third Knock. Use it as the default for subsequent PsychoBrawl films unless the user selects another look.

## Character

Use a faceless round head, narrow torso and long rounded limbs. Neutral body fill, consistent dark outline and restrained environmental edge light. Keep anatomy readable at phone size. Hair or another small silhouette cue may distinguish a character only when needed; preserve the slim figure. Express emotion through head angle, shoulder shape, torso bend, hands, weight and timing.

Start a new proportion study around a head diameter of 15–17% of standing height and limb thickness around 4–5%. These are design starting points inferred visually, not exact measurements or a mandate to copy a reference character. Do not reuse the wide hoodie silhouette from the recent restored-character films for this profile.

## Rig and movement

- Maintain root, pelvis, chest, neck, head, shoulders, elbows, wrists, hips, knees and ankles as separate connected controls. Fix bone lengths; solve reachable poses rather than stretching bones.
- Walking needs contact, compression, passing, recovery and landing phases. Fix loaded soles to world anchors, lift the swing foot, bend the knee, counter-swing the arms, and let the torso lead small head follow-through.
- Check the **actual shoe sole after IK and transforms**. Check the drawn sole as well as its ankle anchor.
- Use a small weight shift to start and a settling step to stop. Turn through intermediate poses with near/far limb reordering.
- Standing begins with a forward torso shift over planted feet. Sitting ends with the pelvis on a named seat anchor and both feet on the floor.
- Drive props from explicit contact anchors. Attach only when the hand reaches the object; release on a known frame. Maintain orientation through turns.
- Use eased gesture envelopes across whole phrases. Do not snap an arm back to idle at each zero in the speech amplitude envelope.

## Sets and camera

Build original simplified illustrated rooms with consistent perspective, clean contours and a visible floor. Keep relevant props separate from the background. Layer background, distant furniture, wall shadow, cast, foreground furniture, contact shadows, lighting and captions deliberately.

Use a fixed world layout and a camera that reveals a destination, follows movement or emphasizes a reaction. All interacting elements must receive compatible camera transforms. Change viewpoint when the story needs a new piece of information. A film can feel active with held shots when acting and lighting change meaningfully.

Light the neutral figure from the environment. Omit cast shadows by default. Add one only when an established light source and visible receiving surface justify it. Apply the same lighting rule to every character and nearby prop, including background actors. Avoid a solitary shadow that follows the lead. Where contact shading is warranted, check the feet of the whole cast at once.

## Native 60 fps

Default deliverable for this profile: **1080 × 1920 at 60 fps**. Evaluate all movement and camera functions at `t = frame / 60`, keeping narration, captions and effects on the same absolute timeline. Do not label duplicated 30 fps animation as a native 60 fps result. Intentional holds are allowed.


## Production order and quality checks

First produce a short original movement study containing a walk with a start/stop, a direction change, a sit/stand and a prop contact. Inspect full sequences and thumbnail silhouettes before scaling the rig to a film. This is an internal production gate, not a requirement to ask the user for routine permission.

Then make the film with a clear goal, action, consequence and understandable ending. **Kokoro-82M remains the default for generated narration and dialogue.** Keep the user's established attractive captions and purposeful music pacing while matching the new simplified visual language.

Audit each frame for reach, bone length, contact slip, object attachment and continuity. Review encoded frames and actual playback for readability and pacing. Verify dimensions, true frame cadence, frame count, audio synchronization and complete decoding. State what was checked and what remains uncertain; do not promise zero mistakes or reference-level quality before a rendered test supports that claim.
