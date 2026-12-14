import { OVP_TOP, SLAB_TOP_PTS } from './config.js';
import { waveElev, plateTopDy, smoothstep } from './deform.js';
import { interpY } from './interp.js';

const SEA = 0.2;
const RUNUP = 1.9; // highest flood level on land, in scene units

// Moves the ocean surface and the blue cut-away walls under it. rt is seconds
// since the rupture began (negative before it); strainAt(x) gives the plate's
// current strain so the water column always reaches the moving seafloor.
// Where the land is higher than the water, the rock simply hides the sheet,
// so the shoreline comes from the real topography.
export function tickWater(g, rt, slip, strainAt) {
  const tau = rt - 12;
  const flood = smoothstep(75, 140, tau) * (1 - smoothstep(210, 300, tau));
  const landLevel = Math.max(SEA, flood * RUNUP);

  const surface = (x, z) => {
    const sea = SEA + waveElev(x, z, rt, slip);
    const inland = smoothstep(-19, -23, x); // 0 at sea, 1 on the coastal plain
    return sea + (landLevel - sea) * inland;
  };

  const pos = g.water.geometry.attributes.position;
  for (let i = 0; i < pos.count; i++) pos.setY(i, surface(pos.getX(i), pos.getZ(i)));
  pos.needsUpdate = true;
  g.water.geometry.computeVertexNormals();

  const floorY = x => (x <= 0
    ? interpY(OVP_TOP, x) + plateTopDy(x, strainAt(x))
    : interpY(SLAB_TOP_PTS, x) + 0.05);
  g.waterWalls.forEach(({ mesh, points }) => {
    const p = mesh.geometry.attributes.position;
    points.forEach(([x, z], i) => {
      const top = surface(x, z);
      p.setY(i * 2, top);
      p.setY(i * 2 + 1, Math.min(top, floorY(x)));
    });
    p.needsUpdate = true;
    mesh.geometry.computeBoundingSphere();
  });
}
