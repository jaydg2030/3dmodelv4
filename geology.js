import * as THREE from 'three';
import { COL, Z_HALF, SLAB_TOP_PTS, OVP_TOP } from './config.js';
import { interpY } from './interp.js';
import { makeLabel, sizeLabel } from './labels.js';
import { buildCity, placeCity } from './city.js';

function shapeFromRing(pts) {
  const s = new THREE.Shape();
  s.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) s.lineTo(pts[i][0], pts[i][1]);
  s.closePath();
  return s;
}

function blockFromRing(ring, mat) {
  const geo = new THREE.ExtrudeGeometry(shapeFromRing(ring), {
    depth: Z_HALF * 2, bevelEnabled: false,
  });
  geo.translate(0, 0, -Z_HALF);
  return new THREE.Mesh(geo, mat);
}

function sampleList(pts, step) {
  const out = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const [x0, y0] = pts[i], [x1, y1] = pts[i + 1];
    const n = Math.max(1, Math.round((x1 - x0) / step));
    for (let k = 0; k < n; k++) {
      const t = k / n;
      out.push([x0 + (x1 - x0) * t, y0 + (y1 - y0) * t]);
    }
  }
  out.push(pts[pts.length - 1].slice());
  return out;
}

// The overriding plate as a subdivided solid (columns in x, rows through its
// thickness) so the whole body can bend, not just its outline. Returns the
// mesh and each vertex's rest position; v runs 0 (top) to 1 (underside).
function buildPlate(columns, material) {
  const ROWS = 10;
  const rest = [], verts = [], colors = [], index = [];
  const shallow = new THREE.Color(0xdcb574), deep = new THREE.Color(0xa07640);
  const grass = new THREE.Color(0x6db35a), sand = new THREE.Color(0xecd79a), seabed = new THREE.Color(0xa99c72);
  // Land, beach and seabed on top; rock that darkens with depth on the cut faces.
  const tint = (p, isTop) => {
    if (isTop) return p.x < -25 ? grass : p.x < -20 ? sand : seabed;
    return shallow.clone().lerp(deep, p.v);
  };
  const at = (i, v, z) => {
    const c = columns[i];
    return { x: c.x, y: c.top + (c.bottom - c.top) * v, v, z };
  };
  const face = (nu, nw, fn, flip, isTop) => {
    const base = rest.length;
    for (let w = 0; w <= nw; w++) {
      for (let u = 0; u <= nu; u++) {
        const p = fn(u, w);
        rest.push(p);
        verts.push(p.x, p.y, p.z);
        const col = tint(p, isTop);
        colors.push(col.r, col.g, col.b);
      }
    }
    for (let w = 0; w < nw; w++) {
      for (let u = 0; u < nu; u++) {
        const a = base + w * (nu + 1) + u, b = a + 1, c = a + nu + 1, d = c + 1;
        if (flip) index.push(a, b, c, b, d, c);
        else index.push(a, c, b, b, c, d);
      }
    }
  };
  const n = columns.length - 1;
  const zz = k => (k ? Z_HALF : -Z_HALF);
  face(n, ROWS, (i, j) => at(i, j / ROWS, Z_HALF));          // front
  face(n, ROWS, (i, j) => at(i, j / ROWS, -Z_HALF), true);   // back
  face(n, 1, (i, k) => at(i, 0, zz(k)), false, true);       // top
  face(n, 1, (i, k) => at(i, 1, zz(k)), true);               // underside
  face(1, ROWS, (k, j) => at(0, j / ROWS, zz(k)));           // landward end

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(index);
  geo.computeVertexNormals();
  return { mesh: new THREE.Mesh(geo, material), rest };
}

const mat = (color, opts = {}) => new THREE.MeshStandardMaterial({
  color, roughness: 0.85, metalness: 0.05, ...opts,
});

const slabTopS = sampleList(SLAB_TOP_PTS, 2); // dense top surface incl. real vertices
const slabBottomS = slabTopS.map(([x, y]) => [x, y - 7]);
const slabRing = [...slabTopS, ...slabBottomS.slice().reverse()];

// Base of the overriding plate. Where the slab is shallow the plate rests
// directly on it (the fault interface); deeper down the base is flat and the
// mantle wedge fills the space between the two plates.
const PLATE_BASE = -18.4;
const CONTACT_GAP = 0.08;
// x where the slab drops below the plate base: the tip of the mantle wedge.
const WEDGE_TIP_X = -20.25;

const ovpColumns = [...new Set([
  ...sampleList(OVP_TOP, 1).map(p => p[0]),
  ...SLAB_TOP_PTS.map(p => p[0]).filter(x => x <= 0),
  WEDGE_TIP_X,
])].sort((a, b) => a - b).map(x => {
  const top = interpY(OVP_TOP, x);
  const base = Math.max(interpY(SLAB_TOP_PTS, x) + CONTACT_GAP, PLATE_BASE);
  return { x, top, bottom: Math.min(base, top) };
});

// Mantle wedge: solid hot rock between the descending slab and the base of the
// overriding plate (NOT a magma cavity).
const wedgeRing = [
  ...slabTopS.filter(p => p[0] < WEDGE_TIP_X),
  [WEDGE_TIP_X, PLATE_BASE],
  [-64, PLATE_BASE],
];

// Asthenosphere fills everything below the slab bottom (its top follows the
// slab exactly, offset slightly so the faces never coincide and flicker).
const asthRing = [
  ...slabBottomS.map(([x, y]) => [x, y - 0.01]).reverse(),
  [-64, -70], [72, -70],
];

const WATER_X0 = -52; // the sheet runs inland so floods can cover the plain
const WATER_X1 = 72;

const faultPts = SLAB_TOP_PTS.filter(p => p[0] <= 2 && p[0] >= -33);

export function buildGeology(scene) {
  const g = {};

  g.asth = blockFromRing(asthRing, mat(COL.asth, { roughness: 1 }));
  g.asth.receiveShadow = true;
  scene.add(g.asth);

  const wedgeMat = mat(COL.wedge, { roughness: 0.95, emissive: COL.wedge, emissiveIntensity: 0.25 });
  g.wedge = blockFromRing(wedgeRing, wedgeMat);
  g.wedge.receiveShadow = true;
  g.wedge.scale.z = 0.998; // avoids flicker where the plate base meets the wedge tip
  scene.add(g.wedge);

  // The descending Pacific plate as ONE continuous body from the deep ocean
  // to the model's landward edge — it never detaches or ends mid-mantle.
  const slabMat = mat(COL.slab, { emissive: COL.slab, emissiveIntensity: 0.35 });
  g.slab = blockFromRing(slabRing, slabMat);
  g.slab.castShadow = true;
  g.slab.receiveShadow = true;
  scene.add(g.slab);
  g.slab.userData.infoKey = 'lith';

  // Oceanic crust: thin basalt cap riding the whole top of the slab,
  // drawn slightly proud of it so both layers stay visible without flicker.
  // A faint stripe pattern lets the eye see the plate creeping down-dip
  // during the locked stage (the texture scrolls with the creep).
  const texCanvas = document.createElement('canvas');
  texCanvas.width = texCanvas.height = 64;
  const tctx = texCanvas.getContext('2d');
  tctx.fillStyle = '#ffffff';
  tctx.fillRect(0, 0, 64, 64);
  tctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
  tctx.fillRect(0, 0, 22, 64);
  const crustTex = new THREE.CanvasTexture(texCanvas);
  crustTex.wrapS = crustTex.wrapT = THREE.RepeatWrapping;
  crustTex.repeat.set(1 / 6, 1 / 6);
  const ocRing = [...slabTopS, ...slabTopS.map(([x, y]) => [x, y - 0.5]).reverse()];
  g.oceanicCrust = blockFromRing(ocRing, mat(COL.oceanicCrust, {
    emissive: COL.oceanicCrust, emissiveIntensity: 0.45, map: crustTex,
  }));
  g.oceanicCrust.scale.z = 1.006;
  g.oceanicCrust.position.y = 0.05;
  scene.add(g.oceanicCrust);
  g.crustTex = crustTex;
  g.oceanicCrust.userData.infoKey = 'oc crust';

  const plate = buildPlate(ovpColumns, mat(0xffffff, { vertexColors: true }));
  g.ovp = plate.mesh;
  g.ovpRest = plate.rest;
  g.ovp.castShadow = true;
  g.ovp.receiveShadow = true;
  scene.add(g.ovp);

  // One ocean: a surface sheet, plus blue walls on the cut faces that reach
  // down to the seafloor so the water reads as water from any angle. The walls
  // are unlit, so they never turn black.
  const waterGeo = new THREE.PlaneGeometry(WATER_X1 - WATER_X0, Z_HALF * 2, 160, 12);
  waterGeo.rotateX(-Math.PI / 2);
  waterGeo.translate((WATER_X1 + WATER_X0) / 2, 0.2, 0);
  g.water = new THREE.Mesh(waterGeo, new THREE.MeshStandardMaterial({
    color: COL.oceanWater, emissive: 0x0d5c8c, emissiveIntensity: 0.75, roughness: 0.2,
    transparent: true, opacity: 0.66, side: THREE.DoubleSide, depthWrite: false,
  }));
  scene.add(g.water);

  const surfaceTone = new THREE.Color(0x45c4ec), depthTone = new THREE.Color(0x0e5590);
  const wallMat = new THREE.MeshBasicMaterial({
    vertexColors: true, transparent: true, opacity: 0.72, side: THREE.DoubleSide,
    depthWrite: false, toneMapped: false,
  });
  const along = Array.from({ length: 161 }, (_, i) => WATER_X0 + (i / 160) * (WATER_X1 - WATER_X0));
  const across = Array.from({ length: 13 }, (_, i) => -Z_HALF + (i / 12) * Z_HALF * 2);
  g.waterWalls = [
    along.map(x => [x, Z_HALF + 0.03]),
    along.map(x => [x, -Z_HALF - 0.03]),
    across.map(z => [WATER_X1, z]),
  ].map(points => {
    const pos = [], col = [], index = [];
    points.forEach(([x, z], i) => {
      pos.push(x, 0.2, z, x, 0.2, z);
      col.push(surfaceTone.r, surfaceTone.g, surfaceTone.b, depthTone.r, depthTone.g, depthTone.b);
      if (i) {
        const a = (i - 1) * 2;
        index.push(a, a + 1, a + 2, a + 2, a + 1, a + 3);
      }
    });
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    geo.setIndex(index);
    const mesh = new THREE.Mesh(geo, wallMat);
    g.water.add(mesh); // toggles together with the surface
    return { mesh, points };
  });

  // Megathrust fault ribbon with vertex colors (green = locked, orange = ruptured)
  const fgeo = new THREE.BufferGeometry();
  const fpos = [];
  for (let i = 0; i < faultPts.length; i++) {
    const [x, y] = faultPts[i];
    for (const z of [-Z_HALF, Z_HALF]) fpos.push(x, y + 0.3, z);
  }
  const fcol = [];
  for (let i = 0; i < faultPts.length * 2; i++) fcol.push(0.1, 0.7, 0.35);
  const fidx = [];
  for (let i = 0; i < faultPts.length - 1; i++) {
    const a = i * 2, b = a + 1, c = a + 2, d = a + 3;
    fidx.push(a, c, b, b, c, d);
  }
  fgeo.setAttribute('position', new THREE.Float32BufferAttribute(fpos, 3));
  fgeo.setAttribute('color', new THREE.Float32BufferAttribute(fcol, 3));
  fgeo.setIndex(fidx);
  const fgeoMat = new THREE.MeshBasicMaterial({
    vertexColors: true, side: THREE.DoubleSide, transparent: true, opacity: 0.55, depthTest: false,
  });
  fgeoMat.depthWrite = false;
  g.fault = new THREE.Mesh(fgeo, fgeoMat);
  g.fault.renderOrder = 2;
  g.fault.userData.infoKey = 'fault';
  scene.add(g.fault);

  // JFAST clay layer removed from the 3D scene: a sub-kilometer-thin clay
  // seam cannot be drawn at model scale without either being invisible or
  // becoming a giant confusing band. The JFAST story is told in the Sources
  // and Systems panels instead, where the core evidence belongs.


    // Convergence arrows riding the slab toward the trench, tilted to follow
  // the local dip so plate motion reads as "diving under Japan".
  g.arrows = [];
  const arrowGeo = new THREE.ConeGeometry(0.55, 1.6, 10);
  arrowGeo.rotateZ(Math.PI / 2); // tip points -x (toward the trench)
  const arrowMat = new THREE.MeshStandardMaterial({
    color: 0xffb340, emissive: 0xffb340, emissiveIntensity: 0.6, roughness: 0.3,
  });
  for (let i = 0; i < 7; i++) {
    const a = new THREE.Mesh(arrowGeo, arrowMat);
    a.userData.t0 = i * 3.4;
    const x = SLAB_TOP_PTS[Math.min(4 + i, SLAB_TOP_PTS.length - 1)][0];
    a.userData.homeX = x;
    const dy = interpY(SLAB_TOP_PTS, x) - interpY(SLAB_TOP_PTS, x - 2);
    a.rotation.z = Math.atan2(dy, 2);
    a.position.set(x, interpY(SLAB_TOP_PTS, x) + 1.2, (i % 3 - 1) * 14);
    scene.add(a);
    g.arrows.push(a);
  }


  // Elastic-strain gauge: a vertical instrument bar standing in clear water
  // BESIDE the cross-section (offshore of the city), so it can never be
  // mistaken for a strip of levitating land. Rises as strain accumulates
  // during Before, falls as the rupture releases it.
  const gaugeGeo = new THREE.CylinderGeometry(0.45, 0.55, 1, 12);
  gaugeGeo.translate(0, 0.5, 0); // origin at the base so scale.y grows upward
  g.strainMeter = new THREE.Mesh(gaugeGeo, new THREE.MeshStandardMaterial({
    color: 0xff8a30, emissive: 0xff8a30, emissiveIntensity: 0.7, roughness: 0.35,
  }));
  g.strainMeter.position.set(-19, -2.2, 0); // base buried; ground at x=-19 sinks to ~-1.8 at full strain
  scene.add(g.strainMeter);
  const gaugeLabel = makeLabel('STORED ELASTIC STRAIN', { fontSize: 34 });
  gaugeLabel.center.set(0.5, 0); // anchored by its bottom edge to the column top
  sizeLabel(gaugeLabel, 16);
  gaugeLabel.position.set(-19, 9, 0);
  scene.add(gaugeLabel);
  g.gaugeLabel = gaugeLabel;

  // Hypocenter marker
  g.hypocenter = new THREE.Mesh(
    new THREE.SphereGeometry(0.9, 20, 20),
    new THREE.MeshBasicMaterial({ color: 0xff3b30 })
  );
  g.hypocenter.position.set(-10, -12.6, 0);
  g.hypocenter.visible = false;
  g.hypocenter.userData.infoKey = 'hypocenter';
  scene.add(g.hypocenter);

  // Seismic waves: expanding wireframe shell from the hypocenter
  g.shell = new THREE.Mesh(
    new THREE.SphereGeometry(1, 24, 16),
    new THREE.MeshBasicMaterial({ color: 0xffc46b, transparent: true, opacity: 0.25, wireframe: true })
  );
  g.shell.position.copy(g.hypocenter.position);
  g.shell.visible = false;
  scene.add(g.shell);

  // Coastal town, set back from the shoreline
  g.city = buildCity(scene);
  placeCity(g.city, () => 0, () => 0);

  // Text labels
  g.labelGroup = new THREE.Group();
  const defs = [
    ['Pacific Plate', [48, 1.5, 0], 26, 'pacific'],
    ['Okhotsk Plate (overriding)', [-42, 11, 0], 26, 'okhotsk'],
    ['Japan Trench', [0, 8, 0], 22, 'trench'],
    ['Oceanic crust', [36, -2, 28], 20, 'oc crust'],
    ['Oceanic lithosphere', [52, -9, 28], 22, 'lith'],
    ['Continental crust', [-40, -6, 28], 20, 'cont'],
    ['Mantle wedge (solid rock)', [-30, -21, 28], 20, 'wedge'],
    ['Asthenosphere (hot, slow-flowing solid rock)', [6, -37, 28], 22, 'asth'],
    ['Megathrust fault (locked zone)', [-6, -9, 28], 20, 'fault'],
  ];
  for (const [text, pos, w, key] of defs) {
    const s = makeLabel(text, { fontSize: 40 });
    sizeLabel(s, w);
    s.position.set(...pos);
    s.userData.infoKey = key;
    g.labelGroup.add(s);
  }
  scene.add(g.labelGroup);
  g.labelGroup.add(g.gaugeLabel);

  g.ovp.userData.infoKey = 'okhotsk';
  g.wedge.userData.infoKey = 'wedge';
  g.asth.userData.infoKey = 'asth';

  g.faultPts = faultPts;
  return g;
}
