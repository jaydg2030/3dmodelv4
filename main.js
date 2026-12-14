import * as THREE from 'three';
import { initScene } from './scene.js';
import { buildGeology } from './geology.js';
import { initInterface } from './interface.js';
import { tickLocked, tickArrows, tickRupture, resetPlates } from './earthquake.js';
import { tickWater } from './tsunami.js';
import { releaseAt } from './deform.js';
import { TL } from './config.js';
import './style.css';

const app = document.querySelector('#app');
let view, g;

const sim = {
  t: -1, // forces first frame application
  playing: false,
  speed: 12,
  wavesOn: true,
  onScrub: null,
  onPick: null,

  setT(t) {
    this.t = Math.min(TL.DUR, Math.max(0, t));
    this.onScrub?.(this.t);
  },
  setSpeed(s) { this.speed = s; },
  setView(v) { view.setView(v); },
  resetCamera() { view.resetCamera(); },
  setLayer(name, on) {
    if (name === 'waves') {
      this.wavesOn = on;
      if (!on) g.shell.visible = false;
      return;
    }
    const target = {
      water: g.water, slab: g.slab, ovp: g.ovp, wedge: g.wedge,
      asth: g.asth, fault: g.fault, labels: g.labelGroup,
    }[name];
    if (name === 'slab') g.oceanicCrust.visible = on;
    if (target) target.visible = on;
  },
  applyFrame() {
    const t = this.t, slip = 1; // the real 2011 rupture
    tickArrows(g, t); // plate motion never stops, in any stage
    resetPlates(g);
    const rt = t - TL.LOCK_END; // seconds since the rupture began
    if (rt < 0) {
      tickLocked(g, t, slip);
      tickWater(g, rt, slip, () => slip * (t / TL.LOCK_END));
      return;
    }
    tickRupture(g, t, slip, this.wavesOn && t < TL.RUPTURE_END);
    if (t >= TL.RUPTURE_END) g.hypocenter.visible = false;
    tickWater(g, rt, slip, x => slip * (1 - releaseAt(x, rt)));
  },
};

initInterface(app, sim); // builds the menus first, so it can't erase the 3D canvas
view = initScene(document.querySelector('#canvas-holder'));
g = buildGeology(view.scene);
sim.setT(0);
sim.applyFrame();

// ---- Click picking (distinguished from drag by movement threshold) ----
const ray = new THREE.Raycaster();
const pointer = new THREE.Vector2();
let downPos = null;

view.renderer.domElement.addEventListener('pointerdown', e => {
  downPos = [e.clientX, e.clientY];
});
view.renderer.domElement.addEventListener('pointerup', e => {
  if (!downPos) return;
  const dx = e.clientX - downPos[0];
  const dy = e.clientY - downPos[1];
  downPos = null;
  if (dx * dx + dy * dy > 25) return;
  const rect = view.renderer.domElement.getBoundingClientRect();
  pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
  pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
  ray.setFromCamera(pointer, view.camera);
  const hits = ray.intersectObjects([
    g.slab, g.ovp, g.wedge, g.asth, g.fault, g.hypocenter,
    ...g.labelGroup.children,
  ], false);
  for (const h of hits) {
    if (h.object.userData.infoKey) { sim.onPick(h.object.userData.infoKey); break; }
  }
});

// ---- Animation loop ----
const clock = new THREE.Clock();
const playBtn = () => document.querySelector('#btn-play');

function frame() {
  requestAnimationFrame(frame);
  const dt = Math.min(clock.getDelta(), 0.1);

  if (sim.playing) {
    sim.setT(sim.t + dt * sim.speed);
    if (sim.t >= TL.DUR) {
      sim.playing = false;
      playBtn().textContent = 'Play';
    }
  }
  sim.applyFrame();
  view.update();
}
frame();
