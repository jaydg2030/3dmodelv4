import * as THREE from 'three';
import { OVP_TOP } from './config.js';
import { interpY } from './interp.js';

// Window-and-door facade drawn once and tinted per building.
function facade() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const x = c.getContext('2d');
  x.fillStyle = '#ffffff';
  x.fillRect(0, 0, 128, 128);
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 3; col++) {
      x.fillStyle = (row * 3 + col) % 5 === 0 ? '#ffd77a' : '#35607f';
      x.fillRect(14 + col * 38, 10 + row * 28, 24, 17);
    }
  }
  x.fillStyle = '#4a3b32';
  x.fillRect(54, 110, 20, 18);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

// Small repeatable random generator, so the town looks the same on every device.
let seed = 7;
const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

const WALLS = [0xf4efe6, 0xd9e6ee, 0xf2d7b6, 0xe7c3b4, 0xcfdccb];
const ROOFS = [0xb8473a, 0x3f5e78, 0x8a4b32, 0x55656f];

// A street grid on dry land, well back from the shoreline: low houses with
// pitched roofs near the coast, taller flat-roofed blocks further inland.
export function buildCity(scene) {
  const data = [];
  for (let x = -52; x <= -34; x += 3.6) {
    for (let z = -18; z <= 18; z += 4.5) {
      if (rand() < 0.15) continue;
      const house = x > -42 || rand() < 0.3;
      data.push({
        x: x + (rand() - 0.5) * 0.8, z: z + (rand() - 0.5) * 1.2, house,
        sx: 1.4 + rand() * 0.6, sz: 1.5 + rand() * 0.9,
        h: house ? 0.9 + rand() * 0.5 : 2 + rand() * 2.2,
      });
    }
  }

  const wall = new THREE.MeshStandardMaterial({ map: facade(), roughness: 0.7 });
  const top = new THREE.MeshStandardMaterial({ color: 0x8b98a2, roughness: 0.8 });
  const bodies = new THREE.InstancedMesh(
    new THREE.BoxGeometry(1, 1, 1), [wall, wall, top, top, wall, wall], data.length);

  const roofGeo = new THREE.ConeGeometry(Math.SQRT1_2, 1, 4);
  roofGeo.rotateY(Math.PI / 4); // square base lined up with the walls
  const houses = data.filter(b => b.house);
  const roofs = new THREE.InstancedMesh(
    roofGeo, new THREE.MeshStandardMaterial({ roughness: 0.6, flatShading: true }), houses.length);

  const color = new THREE.Color();
  data.forEach((b, i) => bodies.setColorAt(i, color.set(WALLS[Math.floor(rand() * WALLS.length)])));
  houses.forEach((b, i) => roofs.setColorAt(i, color.set(ROOFS[Math.floor(rand() * ROOFS.length)])));

  for (const m of [bodies, roofs]) {
    m.castShadow = true;
    m.frustumCulled = false;
    scene.add(m);
  }
  return { data, bodies, roofs };
}

// Places every building on the ground. dx/dy give how far the plate under a
// given x has moved.
export function placeCity(city, dx, dy) {
  const m = new THREE.Matrix4();
  let roof = 0;
  city.data.forEach((b, i) => {
    const x = b.x + dx(b.x);
    const ground = interpY(OVP_TOP, b.x) + dy(b.x);
    m.makeScale(b.sx, b.h, b.sz).setPosition(x, ground + b.h / 2, b.z);
    city.bodies.setMatrixAt(i, m);
    if (b.house) {
      m.makeScale(b.sx * 1.12, 0.7, b.sz * 1.12).setPosition(x, ground + b.h + 0.35, b.z);
      city.roofs.setMatrixAt(roof++, m);
    }
  });
  city.bodies.instanceMatrix.needsUpdate = true;
  city.roofs.instanceMatrix.needsUpdate = true;
}
