import { FACTS, COMPARE } from './config.js';

// Educational copy for clickable structures. Every number is tagged
// [measured], [estimate], or [simulation].
export const INFO = {
  pacific: {
    title: 'Pacific Plate',
    body: `Cold, dense ocean floor about 130 million years old, sinking westward under Japan at ${FACTS.convergence}. That sounds slow, but over 500–1,000 years the locked zone stores enormous force like a compressed spring. Its own weight (slab pull) is the engine that drives the subduction. <em>[measured age and rate]</em>`,
  },
  okhotsk: {
    title: 'Okhotsk Plate (overriding plate)',
    body: 'The plate Japan sits on. It is pushed and bent by the Pacific Plate diving underneath. Some scientists group this region with the North American Plate instead — both names describe the same upper plate here.',
  },
  trench: {
    title: 'Japan Trench',
    body: `A deep underwater valley ${FACTS.trenchDist}, plunging to ${FACTS.trenchDepth}. Here the Pacific Plate bends and dives beneath the Okhotsk Plate along an interface dipping ${FACTS.trenchDip}. Seawater fills the gap. <em>[measured]</em>`,
  },
  'oc crust': {
    title: 'Oceanic Crust',
    body: 'The thin, dense basalt layer on top of the Pacific Plate. New ocean crust forms at mid-ocean ridges and slowly moves toward trenches like this one.',
  },
  lith: {
    title: 'Oceanic Lithosphere',
    body: 'The strong, rigid outer layer of the Earth under the ocean: crust plus the cool upper mantle glued to it. Rigid enough to bend, break, and dive into the mantle.',
  },
  cont: {
    title: 'Okhotsk Plate — Continental Crust',
    body: `The thick, lighter rock that makes up northern Honshu. Elastic rebound in 2011: its leading edge snapped east ~4–5 m and the coastline dropped 0.5–1.2 m, while the trench-ward seafloor shot up 7–10 m. <em>${FACTS.subsidence}</em>`,
  },
  wedge: {
    title: 'Mantle Wedge (80–150 km deep)',
    body: `Hot, solid rock shaped like a wedge above the sinking plate. At 80–150 km depth, ${FACTS.mantleWedge}. <strong>Important:</strong> ${FACTS.noEruption}. <em>[measured: no eruption followed 2011]</em>`,
  },
  asth: {
    title: 'Asthenosphere',
    body: 'A hot, weak layer of the upper mantle. It is still solid rock, not a pool of molten magma — but over millions of years it flows slowly, like extremely thick putty. This slow flow drags tectonic plates along.',
  },
  fault: {
    title: 'Megathrust Fault (shallow seismogenic zone)',
    body: `The giant boundary where the Pacific Plate scrapes beneath the overriding plate, from the surface down to about 50 km. This is the cold, brittle <strong>seismogenic zone</strong> where rock locks, strains, and fractures: ${FACTS.seismogenic}. The shallow part was locked for ${FACTS.strainBuildup} — then broke in 2011 with ${FACTS.slip}. Rupture area: ${FACTS.rupture}. <em>[measured/estimated]</em>`,
  },
  hypocenter: {
    title: 'Hypocenter',
    body: `The point where the rupture began: ${FACTS.hypocenter}. From here the fault tore outward at several kilometers per second for about three minutes, shaking Honshu for up to six minutes. <em>[measured]</em>`,
  },
};

