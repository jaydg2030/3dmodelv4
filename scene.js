import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { VIEWS } from './config.js';

// Scene, camera, lights, renderer, and orbit camera controls.
export function initScene(container) {
  const scene = new THREE.Scene();
  const sky = document.createElement('canvas');
  sky.width = 2;
  sky.height = 256;
  const ctx = sky.getContext('2d');
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, '#0d1b2a');
  grad.addColorStop(0.55, '#1c4566');
  grad.addColorStop(1, '#0f2438');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 2, 256);
  scene.background = new THREE.CanvasTexture(sky);
  scene.background.colorSpace = THREE.SRGBColorSpace;
  scene.fog = new THREE.Fog(0x0d1b2a, 320, 720);

  const camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.1, 900);
  camera.position.set(...VIEWS.overview.pos);

  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  container.appendChild(renderer.domElement);

  // Soft sky/ground bounce: cool from above, warm from below (deep earth).
  const hemi = new THREE.HemisphereLight(0xbdd9f2, 0x3d2a1e, 1.1);
  scene.add(hemi);

  const sun = new THREE.DirectionalLight(0xfff2dd, 2.4);
  sun.position.set(60, 90, 40);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left = -90;
  sun.shadow.camera.right = 90;
  sun.shadow.camera.top = 90;
  sun.shadow.camera.bottom = -90;
  sun.shadow.camera.far = 320;
  sun.shadow.bias = -0.0006;
  scene.add(sun);

  const fill = new THREE.DirectionalLight(0x6f9fd8, 0.55);
  fill.position.set(-50, 25, -40);
  scene.add(fill);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.06;
  controls.minDistance = 8;
  controls.maxDistance = 300;
  controls.maxPolarAngle = Math.PI * 0.55;
  controls.target.set(...VIEWS.overview.look);

  // Smooth camera flights between presets.
  let fly = null;
  function setView(key, instant = false) {
    const v = VIEWS[key];
    if (!v) return;
    if (instant) {
      camera.position.set(...v.pos);
      controls.target.set(...v.look);
      fly = null;
      return;
    }
    fly = { pos: new THREE.Vector3(...v.pos), look: new THREE.Vector3(...v.look) };
  }

  function resetCamera() {
    setView('overview');
  }

  // Keep the model clear of the menu and fitted on narrow screens.
  function fit() {
    const w = window.innerWidth, h = window.innerHeight;
    camera.aspect = w / h;
    camera.zoom = Math.min(1, (w / h) / 1.35);
    if (w > 760 && !(h > w && w <= 1100)) camera.setViewOffset(w, h, -140, 20, w, h);
    else camera.setViewOffset(w, h, 0, h * 0.14, w, h);
    camera.updateProjectionMatrix();
  }
  fit();
  window.addEventListener('resize', () => {
    fit();
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });

  function update() {
    if (fly) {
      camera.position.lerp(fly.pos, 0.08);
      controls.target.lerp(fly.look, 0.08);
      if (camera.position.distanceTo(fly.pos) < 0.2) fly = null;
    }
    controls.update();
    renderer.render(scene, camera);
  }

  return { scene, camera, renderer, controls, setView, resetCamera, update };
}
