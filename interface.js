import { INFO } from './info.js';
import { FACTS, TL } from './config.js';


// Builds and wires the entire HTML interface.
export function initInterface(app, sim) {
  app.innerHTML = `
    <div id="canvas-holder"></div>

    <header id="topbar">
      <div id="title-block">
        <h1>2011 Tōhoku-Oki Earthquake &amp; Tsunami</h1>
        <p>An interactive 3D model of the Japan Trench and subduction zone</p>
      </div>
      <div id="timeline-top">
        <div id="slider-wrap">
          <div id="stage-bands">
            <div class="band" style="flex:${TL.LOCK_END}"><span>Before</span></div>
            <div class="band" style="flex:${TL.RUPTURE_END - TL.LOCK_END}"><span>During</span></div>
            <div class="band" style="flex:${TL.DUR - TL.RUPTURE_END}"><span>After</span></div>
          </div>
          <input id="timeline" type="range" min="0" max="${TL.DUR}" step="0.1" value="0"
                 aria-label="Simulation time slider" />
        </div>
        <div id="play-row-top">
          <button id="btn-play">Play</button>
          <button id="btn-restart" class="ghost">Restart</button>
          <select id="speed">
            <option value="6">Slow</option>
            <option value="12" selected>Normal</option>
            <option value="30">Fast</option>
          </select>
        </div>
      </div>
      <div id="topbar-buttons">
        <button id="btn-sources" class="ghost">Sources</button>
        <button id="btn-help" class="ghost">?</button>
      </div>
    </header>

    <button id="btn-menu">Views and layers</button>
    <aside id="left-panel">
      <section class="panel-section">
        <h2>Views</h2>
        <div id="view-row">
          <button class="viewbtn" data-view="overview">Overview</button>
          <button class="viewbtn" data-view="deepocean">Deep ocean</button>
          <button class="viewbtn" data-view="coast">Coast</button>
          <button class="viewbtn" data-view="section">Cross-section</button>
          <button id="btn-cam-reset" class="ghost">Reset camera</button>
        </div>
      </section>

      <section class="panel-section">
        <h2>Layers</h2>
        <label><input type="checkbox" data-layer="water" checked /> Ocean water</label>
        <label><input type="checkbox" data-layer="slab" checked /> Pacific Plate</label>
        <label><input type="checkbox" data-layer="ovp" checked /> Okhotsk Plate</label>
        <label><input type="checkbox" data-layer="wedge" checked /> Mantle wedge</label>
        <label><input type="checkbox" data-layer="asth" checked /> Asthenosphere</label>
        <label><input type="checkbox" data-layer="fault" checked /> Megathrust fault</label>
        <label><input type="checkbox" data-layer="labels" checked /> Text labels</label>
        <label><input type="checkbox" data-layer="waves" checked /> Seismic waves</label>
      </section>
    </aside>

    <div id="info-panel" class="hidden">
      <button id="info-close" class="ghost">Close</button>
      <h2 id="info-title"></h2>
      <div id="info-body"></div>
    </div>

    <div id="sources-panel" class="hidden">
      <button id="sources-close" class="ghost">Close</button>
      <h2>Sources &amp; Evidence</h2>
      <div class="legend">
        <p><strong>[measured]</strong> — recorded by instruments or field surveys (USGS, JMA, NOAA).</p>
        <p><strong>[estimate]</strong> — published scientific estimates, not direct readings.</p>
        <p><strong>[simulation]</strong> — simplified value invented for this model's clarity.</p>
      </div>
      <ul>
        <li><strong>Magnitude:</strong> ${FACTS.magnitudeUSGS}; ${FACTS.magnitudeJMA}.</li>
        <li><strong>Hypocenter:</strong> ${FACTS.hypocenter}</li>
        <li><strong>Plate convergence:</strong> ${FACTS.convergence}</li>
        <li><strong>Rupture:</strong> ${FACTS.rupture}</li>
        <li><strong>Fault slip:</strong> ${FACTS.slip}</li>
        <li><strong>Coastal sinking:</strong> ${FACTS.subsidence}</li>
        <li><strong>Trench depth:</strong> ${FACTS.trenchDepth}</li>
        <li><strong>Seismogenic zone:</strong> ${FACTS.seismogenic}</li>
        <li><strong>Mantle wedge & arc:</strong> ${FACTS.mantleWedge}</li>
        <li><strong>No 2011 eruptions:</strong> ${FACTS.noEruption}</li>
        <li><strong>Evidence types:</strong> GPS land-motion data, seafloor geodesy, seismometers, tide gauges, DART deep-ocean sensors, post-tsunami field surveys, and geological deposits from older tsunamis.</li>
      </ul>
      <p class="note"><strong>Why was the 2011 tsunami so enormous?</strong> ${FACTS.jfast} ${FACTS.thermalPressurization}</p>
      <p class="note">This 3D model is a teaching aid. Sizes, speeds, and wave shapes are simplified for visibility and are not a precise reconstruction.</p>
    </div>

    <div id="help-panel" class="hidden">
      <button id="help-close" class="ghost">Close</button>
      <h2>How to use</h2>
      <p><strong>Orbit</strong> by dragging, <strong>zoom</strong> with the scroll wheel or a pinch, <strong>pan</strong> with two fingers or right-drag.</p>
      <p><strong>Click</strong> any rock layer, the fault, or a text label to learn what it is.</p>
      <p><strong>Play</strong> the timeline or drag the slider to jump between Locked, Rupture, and Tsunami stages.</p>
      <p><strong>Views</strong> fly the camera to preset angles (deep ocean vs coast).</p>
      <p><strong>Layers</strong> toggle individual geological structures on and off.</p>
    </div>

    <footer id="hintbar">Drag to orbit · Scroll to zoom · Click layers or labels to learn more</footer>
  `;

  const $ = sel => app.querySelector(sel);

  function stageOf(t) {
    if (t < TL.LOCK_END) return 'locked';
    if (t < TL.RUPTURE_END) return 'rupture';
    return 'tsunami';
  }

  // Tapping Before / During / After jumps to the start of that stage.
  const STARTS = [0, TL.LOCK_END, TL.RUPTURE_END];
  const bands = [...app.querySelectorAll('#stage-bands .band')];
  bands.forEach((band, i) => {
    band.style.cursor = 'pointer';
    band.addEventListener('click', () => sim.setT(STARTS[i]));
  });

  function refreshStage(t) {
    const st = stageOf(t);
    const active = ['locked', 'rupture', 'tsunami'].indexOf(st);
    bands.forEach((band, i) => { band.style.color = i === active ? 'var(--quake)' : ''; });
  }

  sim.onScrub = t => {
    $('#timeline').value = t;
    refreshStage(t);
  };

  $('#timeline').addEventListener('input', e => sim.setT(parseFloat(e.target.value)));

  const playBtn = $('#btn-play');
  playBtn.addEventListener('click', () => {
    sim.playing = !sim.playing;
    playBtn.textContent = sim.playing ? 'Pause' : 'Play';
    if (sim.playing && sim.t >= TL.DUR) sim.setT(0);
  });

  $('#btn-restart').addEventListener('click', () => {
    sim.setT(0);
    sim.playing = false;
    playBtn.textContent = 'Play';
  });

  $('#speed').addEventListener('change', e => sim.setSpeed(parseFloat(e.target.value)));

  app.querySelectorAll('.viewbtn').forEach(b =>
    b.addEventListener('click', () => sim.setView(b.dataset.view)));
  $('#btn-cam-reset').addEventListener('click', () => sim.resetCamera());

  app.querySelectorAll('[data-layer]').forEach(cb =>
    cb.addEventListener('change', () => sim.setLayer(cb.dataset.layer, cb.checked)));

  function showInfo(key) {
    const d = INFO[key];
    if (!d) return;
    $('#info-title').textContent = d.title;
    $('#info-body').innerHTML = d.body;
    $('#info-panel').classList.remove('hidden');
  }
  $('#info-close').addEventListener('click', () => $('#info-panel').classList.add('hidden'));
  sim.onPick = showInfo;

  $('#btn-sources').addEventListener('click', () => $('#sources-panel').classList.remove('hidden'));
  $('#sources-close').addEventListener('click', () => $('#sources-panel').classList.add('hidden'));
  $('#btn-help').addEventListener('click', () => $('#help-panel').classList.remove('hidden'));
  $('#help-close').addEventListener('click', () => $('#help-panel').classList.add('hidden'));

  $('#btn-menu').addEventListener('click', () => $('#left-panel').classList.toggle('open'));
}
