# Regions: what is missing

- A region cannot be dragged past its neighbour, nor to another track. `place()` in `core/groove.ts` clamps it. Reordering is a change of the `seq`; moving to another track must decide its lane (`Region.lane`).
- Only the last region can be copied, with `+`. There is no copy of a chosen region, and no way to add a region in a gap.
- The end of a region and of a track moves by an 8th (`SNAP`), and only with the pointer or Shift + arrows for regions. The end of a track has no keyboard access.
- When a drag makes the groove longer, the timeline rescales under the pointer. Decide between a fixed scale with scrolling and the present one. A zoom would be a third entry in the same place.
- On a phone, a step of a two-bar groove is about 7 px wide. A selected region could be edited at its own scale.
