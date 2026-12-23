# Preparing fighters for animation

The owner accepted the current motion pass at playtest 0.4.43. Use these lessons when adding or
redrawing a fighter. Leave the existing roster as-is unless a new issue or art change calls for a revision.

## Deferred until final polish

- Orc Warrior (owner feedback, 0.4.89). The stance is firmer, but the motion from chest to belt
  still looks pronounced compared with the nearly still hips and legs. Compare a full breathing
  cycle and an axe swing at combat size. Tune the balance across the waist while preserving the
  planted soles and knee-to-cuff contact. The owner accepted the Rat and Dire Wolf for now.

## Before painting

- Sketch the resting pose, wind-up and full attack at battle size. Mark the floor, planted toes or roots,
  rotation points and the paths of weapons, cloth, horns and tails. Leave room around the silhouette.
- Keep an editable layered master when possible. Separate pieces that move independently and paint
  the surfaces they uncover. Include the chest behind a shield, belly behind a paw, sleeve under a cuff
  and cloth behind a leg. Extend the material through the joint. Avoid baking a second outline underneath.
- Keep rigid objects whole across crossings. Split the cloth behind a bow into visible regions that
  share a pivot. Give loose hems some delay. Plan which hand holds each item and which parts stay planted.
- For a weight-bearing paw, try pivoting the whole lower leg around one pad as on the Dire Wolf.
  Keep the claws on that layer. Check both ends of the weight shift for sliding or a second ankle outline.
- Keep eyes, cracks and projectile origins identifiable. Save clean transparent edges without a white
  matte or baked floor shadow. Preserve a common canvas, scale and origin across exports.
  Show one representative fighter in combat before producing a series.

## Current runtime

The game takes a single flattened illustration per fighter. Keep the layered master for revisions.
Export a neutral composite for the current pipeline. Changing the crop or proportions invalidates the masks.

- Use [FighterPoses.js](../../src/view/FighterPoses.js) for the standard rig. Trace absolute integer
  coordinates on a 300-unit square. Declare each parent before its children. The Doctor has a dedicated
  [512 px rig](../../src/view/DoctorMotion.js).
- Give each visible detail one owner. Overlap the joint enough for extreme poses. Use `coveredBy` and
  a matching backing color for hidden ink on earlier layers. This preserves existing alpha, so it cannot
  fill empty space or reconstruct missing artwork. Trim stray fragments from the base as well.
- Trace a hanging paw together with its forearm and pivot inside the fur. Inspect the space revealed
  by the claws at full reach. The Rat uses optional `underpaint` paths on the body to continue fur
  lines inside its masked overlaps. The renderer bakes these paths once when building the atlas.
- Plant the contact point and let the shin follow the knee. Keep knee guards with the appropriate segment.
  For open boot cuffs like the Orc's, draw the rim on the shin in front of the knee. Continue the
  skin behind it and check both the deepest lean and the highest point of the breathing cycle.
  Check knee-to-ankle distance as well as direction. If knees sink into the cuffs, separate chest
  motion at the belt and constrain the hips to a short arc over the planted ankle.
  A foot that lifts needs to carry its tip. Attach glows and projectile origins to the moving joint with
  [FighterMotion.point](../../src/view/FighterMotion.js). Keep board effects in board coordinates.

## Focused check for a new fighter

1. Compare the source, isolated layers and assembled pose. Look for clipped edges, duplicate highlights
   and detached pixels. Intentional details such as Slime bubbles can be separate.
2. In the browser watch a full idle cycle, gesture, wind-up, full strike and recovery. Pause at maximum
   separation. Check at battle size first, then zoom into suspect seams on a contrasting background.
3. Check contact with the floor, weapon grip and effect alignment during movement. Check the console.
   Add sample points to `inkAt` in [CombatAnimations.test.js](../../tests/CombatAnimations.test.js)
   for sensitive crossings. Static samples cannot detect every moving gap.

Useful references include the Huntress's arrow crossing her cloak, the Spider's outer fangs and central
jaws, the Rat's paw over its belly, the Guardian's horns and the Treant's claws against stationary roots.
