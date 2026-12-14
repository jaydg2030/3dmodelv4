import { TL } from './config.js';
import { placeCity } from './city.js';
import {
  plateDx, plateTopDy, plateBottomDy, releaseAt, frontAt, HYPO_X,
} from './deform.js';

// Moves EVERY vertex of the overriding plate from its rest position using the
// strain at that x, so the body bends as one piece and its underside stays on
// the slab. The Pacific slab itself is never deformed.
export function deformPlate(g, strainAt) {
  const pos = g.ovp.geometry.attributes.position;
  g.ovpRest.forEach((r, i) => {
    const s = strainAt(r.x);
    const top = plateTopDy(r.x, s), bottom = plateBottomDy(r.x, s);
    pos.setXY(i, r.x + plateDx(r.x, s), r.y + top + (bottom - top) * r.v);
  });
  pos.needsUpdate = true;
  g.ovp.geometry.computeVertexNormals();
  g.ovp.geometry.computeBoundingSphere(); // keeps click-picking accurate
  placeCity(g.city, x => plateDx(x, strainAt(x)), x => plateTopDy(x, strainAt(x)));
}

// The strain gauge and its label are always shown; only the height changes.
// The label's bottom edge sits on top of the column.
function setGauge(g, strain) {
  const h = 3.6 + 4.5 * strain;
  g.strainMeter.scale.set(1, h, 1);
  g.gaugeLabel.position.y = g.strainMeter.position.y + h + 0.3;
}

// Visible down-dip creep of the subducting plate during the locked stage.
// Real creep is 8.3–8.5 cm/yr — invisible at model scale — so the slab
// crawls a short distance down-dip and eases back, twice per stage. Zero
// at load 0 and 1, so the rupture stage inherits no offset to snap back.
const CREEP = { x: -0.8, y: -0.3 }; // down-dip unit direction, scaled
export function creepDist(load) {
  return 0.8 * (0.5 - 0.5 * Math.cos(2 * Math.PI * load * 2));
}

// Animate the locked / strain-accumulation stage (t in 0..TL.LOCK_END).
// 500–1,000 years compressed into this stage: the plates keep converging
// (orange arrows keep marching) but the megathrust is stuck, so the
// overriding plate slowly bows up over the fault instead of sliding.
// The sea surface stays flat — sea level does not bulge; the story is
// the rising, compressed land and the locked fault.
export function tickLocked(g, t, slip) {
  const load = t / TL.LOCK_END;
  deformPlate(g, () => load * slip);

  // The Pacific plate visibly creeps down-dip (subduction in progress)
  // and its stripe texture scrolls toward the trench, so the stage no
  // longer looks frozen while the fault is locked.
  const c = creepDist(load);
  g.slab.position.set(CREEP.x * c, CREEP.y * c, 0);
  g.oceanicCrust.position.set(CREEP.x * c, CREEP.y * c + 0.05, 0);
  if (g.crustTex) g.crustTex.offset.x = (load * 6) % 1;

  setGauge(g, load * slip);
}

// Convergence arrows march all three stages: plate motion never stops.
export function tickArrows(g, t) {
  g.arrows.forEach(a => {
    const cyc = ((a.userData.t0 + t) % 17) / 17;
    a.position.x = a.userData.homeX - cyc * 6;
  });
}

// Animate the rupture stage (t in TL.LOCK_END..TL.RUPTURE_END)
export function tickRupture(g, t, slip, wavesOn) {
  const rt = t - TL.LOCK_END;

  // Elastic rebound: the strain stored during the locked stage is released
  // progressively outward from the hypocenter.
  deformPlate(g, x => slip * (1 - releaseAt(x, rt)));
  const remaining = 1 - releaseAt(HYPO_X, rt);
  setGauge(g, slip * Math.max(0, remaining));

  // Fault ribbon heats up as the front passes
  const cAttr = g.fault.geometry.attributes.color;
  for (let i = 0; i < g.faultPts.length; i++) {
    const f = frontAt(g.faultPts[i][0], rt);
    const r = 0.1 + f * 0.9, gr = 0.7 - f * 0.55, b = 0.35 - f * 0.3;
    cAttr.setXYZ(i * 2, r, gr, b);
    cAttr.setXYZ(i * 2 + 1, r, gr, b);
  }
  cAttr.needsUpdate = true;


  g.hypocenter.visible = true;
  g.hypocenter.position.set(-10, -12.6 - 0.5 * (1 - remaining), 0);

  if (wavesOn) {
    g.shell.visible = true;
    const ss = 1 + (rt % 40) * 0.9;
    g.shell.scale.set(ss, ss * 0.7, ss);
    g.shell.material.opacity = Math.max(0, 0.3 - (rt % 40) * 0.007);
  } else {
    g.shell.visible = false;
  }
}

// Clears stage-specific effects; each frame then poses the plate and water.
export function resetPlates(g) {
  const cAttr = g.fault.geometry.attributes.color;
  for (let i = 0; i < g.faultPts.length; i++) {
    cAttr.setXYZ(i * 2, 0.1, 0.7, 0.35);
    cAttr.setXYZ(i * 2 + 1, 0.1, 0.7, 0.35);
  }
  cAttr.needsUpdate = true;
  g.hypocenter.visible = false;
  g.shell.visible = false;
  g.slab.position.set(0, 0, 0);
  g.oceanicCrust.position.set(0, 0.05, 0);
}
