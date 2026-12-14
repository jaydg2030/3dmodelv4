import * as THREE from 'three';

// Creates a camera-facing text label (sprite) with a dark rounded background.
export function makeLabel(text, opts = {}) {
  const fontSize = (opts.fontSize ?? 44) * 2; // drawn at 2x so text stays sharp
  const pad = (opts.pad ?? 26) * 2;
  const canvas = document.createElement('canvas');
  let ctx = canvas.getContext('2d');
  ctx.font = `600 ${fontSize}px Inter, system-ui, sans-serif`;
  const tw = ctx.measureText(text).width;
  canvas.width = Math.ceil(tw + pad * 2);
  canvas.height = fontSize + pad * 2;

  ctx = canvas.getContext('2d');
  const r = 36;
  ctx.beginPath();
  ctx.roundRect(2, 2, canvas.width - 4, canvas.height - 4, r);
  ctx.fillStyle = 'rgba(8, 14, 26, 0.78)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
  ctx.lineWidth = 6;
  ctx.stroke();

  ctx.font = `600 ${fontSize}px Inter, system-ui, sans-serif`;
  ctx.fillStyle = '#eef4fb';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, pad, canvas.height / 2);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false, depthWrite: false, sizeAttenuation: false });
  const sprite = new THREE.Sprite(mat);
  sprite.renderOrder = 10; // text labels always draw on top of rock and water
  return sprite;
}

export function sizeLabel(sprite, worldWidth) {
  const aspect = sprite.material.map.image.height / sprite.material.map.image.width;
  // same readable size for every label, at any zoom level
  const h = worldWidth >= 26 ? 0.036 : 0.029;
  sprite.scale.set(h / aspect, h, 1);
}
