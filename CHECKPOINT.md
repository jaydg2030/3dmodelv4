# Manual browser test steps

No browser in the build environment — run through these by hand after loading the app.

## Prompt 3 checks (strain gauge, inundation, interface)
1. All stages: the "STORED ELASTIC STRAIN" label sits on the offshore gauge column, including at 0:00 and After.
2. The strain gauge falls during the During stage to a short stub (strain released).
3. Before: trench edge moves down and landward, crust near the coast bulges up, inland stays still. The Pacific slab never bulges.
4. Buildings stay glued to the land surface through Before, During and After — terrain never passes vertically through them.
5. After stage: inundation water follows the terrain — the shoreline advances unevenly around higher ground, reaches the low city area, and stays connected to the ocean. No rectangular flood patch.
6. The flood drains back after the wave passes.
7. No empty text box behind the timeline; no floating Okhotsk Plate object; timestamps on the slider still highlight the active stage and jump when clicked.
8. Scrub backwards from After to Before: water, flood, strain gauge, and plates all reset cleanly.

## Core timeline
9. Load the app; overview camera shows one continuous ocean surface (no flicker between two water bodies).
10. Before stage: the plate bends as one body and its underside stays on the slab.
11. During stage: rupture spreads from the hypocenter; the trench edge slides east up the fault, offshore rises, the coast drops back.
12. After stage: tsunami crest travels landward, tide-gauge markers appear.

## Regression
13. Views, layer toggles (the gauge label hides with "Text labels"), and picking all still work.

## Latest changes
- Timeline: Before 0-3:00, During 3:00-4:30, After 4:30-9:00.
- The plate springs back and the water rises with it at once; the wave starts during the earthquake.
- Town sits inland of a clear shoreline; the flood reaches its seaward houses.
- Removed: Systems, Compare zones, DART sensor, tide-gauge popups.
- Removed: the knowledge check.
