import * as T from '../vendor/three/three.module.min.js';
import { GLTFLoader } from '../vendor/three/loaders/GLTFLoader.js';
import { makeWorld } from './world.js';
import { Encounter } from './combat.js';
import { controls } from './input.js';
import { audioSystem } from './effects.js';

const $ = (selector) => document.querySelector(selector);
const audio = audioSystem(),
  start = $('#start');
let mode = 'title',
  encounter,
  world,
  renderer,
  ready = false,
  lastFrame = 0,
  controlsFrom = 'title';
const input = controls(() => mode === 'play', handleEscape);
const coarse = matchMedia('(pointer:coarse)').matches;
function setMode(next) {
  mode = next;
  document.body.dataset.mode = next;
  input.reset();
  const battlefield =
    ['play', 'pause', 'won', 'lost'].includes(next) ||
    (next === 'controls' && controlsFrom === 'pause');
  $('#title-screen').hidden = battlefield;
  $('#hud').hidden = !battlefield;
  $('#pause').hidden = next !== 'play';
  $('#objective').hidden = !battlefield;
  $('#controls-strip').hidden = next !== 'play';
  $('#touch').hidden = next !== 'play';
  $('#modal').hidden = ['title', 'play'].includes(next);
}
function dialog(title, html, label, callback, second, secondCallback) {
  $('#modal-title').textContent = title;
  $('#modal-body').innerHTML = html;
  const primary = $('#modal-primary'),
    secondary = $('#modal-secondary');
  primary.textContent = label;
  primary.onclick = callback;
  secondary.hidden = !second;
  secondary.textContent = second || '';
  secondary.onclick = secondCallback || null;
  primary.focus({ preventScroll: true });
}
function pause() {
  if (mode !== 'play') return;
  setMode('pause');
  dialog(
    'Game paused',
    '<p class="note">The battle for Ashfall Village awaits.</p>',
    'Resume battle',
    resume,
    'Controls',
    () => openControls('pause'),
  );
}
function resume() {
  setMode('play');
  lastFrame = performance.now();
}
function handleEscape() {
  if (mode === 'play') pause();
  else if (mode === 'pause') resume();
  else if (mode === 'controls') closeControls();
  else if (mode === 'credits') closeCredits();
}
function openControls(from) {
  controlsFrom = from;
  setMode('controls');
  const actions = coarse
    ? '<p class="note">Drag the left stick to move. Tap Sword in succession for a three-hit combo. Hold Guard to block attacks from the front. Use both thumbs to move and fight together.</p>'
    : '<div class="control-list"><p><kbd>W A S D</kbd> / arrows</p><p>Move through the lane</p><p><kbd>J</kbd> / hold or tap</p><p>Sword combo</p><p><kbd>K</kbd></p><p>Heavy strike</p><p><kbd>L</kbd></p><p>Thunder magic</p><p><kbd>SPACE</kbd></p><p>Dodge</p><p><kbd>I</kbd> / <kbd>SHIFT</kbd></p><p>Hold guard</p><p><kbd>P</kbd> / <kbd>ESC</kbd></p><p>Pause</p></div>';
  dialog('Controls', actions, 'Back', closeControls);
}
function closeControls() {
  if (controlsFrom === 'pause') {
    mode = 'play';
    pause();
  } else {
    setMode('title');
    $('#controls').focus();
  }
}
function closeCredits() {
  setMode('title');
  $('#credits').focus();
}
$('#credits').onclick = () => {
  setMode('credits');
  dialog(
    'Art credits',
    '<p class="note">Fighters adapted from artwork by Clint Bellanger and the Flare team. Character adaptations are available under CC BY-SA 3.0.</p><p class="note">Village buildings and foliage by Quaternius, CC0.</p><p><a href="https://github.com/micfitr/iron-vale/blob/main/ASSETS.md" target="_blank" rel="noopener">Full inventory and licenses</a></p>',
    'Back',
    closeCredits,
  );
};
$('#controls').onclick = () => openControls('title');
$('#pause').onclick = pause;
function syncAudio() {
  const enabled = !audio.muted;
  $('#sound use').setAttribute('href', enabled ? '#audio-on' : '#audio-off');
  $('#sound').title = enabled ? 'Mute sound' : 'Enable sound';
  $('#sound').setAttribute('aria-label', $('#sound').title);
}
$('#sound').onclick = () => {
  audio.toggle();
  syncAudio();
};
syncAudio();
addEventListener('blur', () => {
  input.reset();
  pause();
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    input.reset();
    pause();
  }
});
$('#charges').innerHTML = '<i></i><i></i><i></i>';
function stats(hp, charges, score, boss) {
  $('#hp').textContent = hp + ' / 100';
  $('#life').style.width = hp + '%';
  Array.from($('#charges').children).forEach((c, i) =>
    c.classList.toggle('full', i < charges),
  );
  $('[data-action="magic"]').disabled = charges === 0;
  $('#score').textContent = String(score).padStart(6, '0');
  $('#boss').hidden = !boss;
  if (boss) $('#boss-life').style.width = (boss.hp / boss.maxHP) * 100 + '%';
}
function end(win, score) {
  setMode(win ? 'won' : 'lost');
  const scoreText = String(score).padStart(6, '0');
  dialog(
    win ? 'Village liberated' : 'Fallen in battle',
    '<p class="note">' +
      (win
        ? 'The Iron Warden has fallen. Ashfall is free.'
        : 'The raiders still hold the village.') +
      '</p><p>SCORE &nbsp; ' +
      scoreText +
      '</p>',
    win ? 'Play again' : 'Retry battle',
    begin,
    'Title screen',
    () => {
      setMode('title');
      start.focus();
    },
  );
}
function begin() {
  if (!ready) return;
  audio.unlock();
  encounter.begin();
  resume();
}
function fail(error) {
  ready = false;
  setMode('title');
  $('#loading').hidden = false;
  $('#progress').style.width = '0';
  $('#load-status').textContent =
    'The village could not load. ' + error.message;
  start.disabled = false;
  start.querySelector('span').textContent = 'Retry';
  start.onclick = () => location.reload();
}

async function loadAssets() {
  const files = {
    village: ['village/village.glb', 'village buildings'],
    hero: ['fighters/hero.glb', 'barbarian'],
    raider: ['fighters/raider.glb', 'goblin raiders'],
    warden: ['fighters/warden.glb', 'Iron Warden'],
    ground: ['landscape/road.webp', 'village road'],
    vista: ['landscape/vale.webp', 'mountain vista'],
  };
  const loader = new GLTFLoader(),
    tex = new T.TextureLoader(),
    progress = new Map(),
    result = {};
  let failed = false;
  function report(key, fraction) {
    if (failed) return;
    progress.set(key, fraction);
    const percent = Math.floor(
      (100 * [...progress.values()].reduce((a, b) => a + b, 0)) /
        Object.keys(files).length,
    );
    $('#progress').style.width = percent + '%';
    $('#load-status').textContent = percent + '% · Preparing ' + files[key][1];
  }
  await Promise.all(
    Object.entries(files).map(async ([key, [file, label]]) => {
      const url = './assets/' + file;
      try {
        if (file.endsWith('.glb')) {
          const response = await fetch(url);
          if (!response.ok) throw Error('HTTP ' + response.status);
          let buffer;
          if (response.body) {
            const reader = response.body.getReader(),
              chunks = [];
            let bytes = 0;
            const size = Number(response.headers.get('Content-Length'));
            for (;;) {
              const { done, value } = await reader.read();
              if (done) break;
              chunks.push(value);
              bytes += value.length;
              if (size) report(key, Math.min(0.8, (0.8 * bytes) / size));
            }
            const joined = new Uint8Array(bytes);
            let offset = 0;
            for (const chunk of chunks) {
              joined.set(chunk, offset);
              offset += chunk.length;
            }
            buffer = joined.buffer;
          } else buffer = await response.arrayBuffer();
          report(key, 0.82);
          result[key] = await loader.parseAsync(
            buffer,
            new URL('.', new URL(url, location.href)).href,
          );
        } else result[key] = await tex.loadAsync(url);
        report(key, 1);
      } catch (error) {
        failed = true;
        throw Error(
          'Could not open ' +
            label +
            ' (' +
            file +
            '). ' +
            (error.message || 'Check the connection and retry.'),
        );
      }
    }),
  );
  return result;
}
async function boot() {
  try {
    try {
      renderer = new T.WebGLRenderer({
        antialias: true,
        alpha: false,
        powerPreference: 'high-performance',
      });
    } catch {
      throw Error(
        'WebGL 2 is unavailable. Enable graphics acceleration and reload.',
      );
    }
    renderer.setPixelRatio(Math.min(devicePixelRatio, coarse ? 1.25 : 1.65));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = T.BasicShadowMap;
    renderer.outputColorSpace = T.SRGBColorSpace;
    renderer.toneMapping = T.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.03;
    $('#arena').append(renderer.domElement);
    const assets = await loadAssets();
    world = makeWorld(renderer, {
      village: assets.village.scene,
      ground: assets.ground,
      vista: assets.vista,
    });
    encounter = new Encounter(world, assets, input, audio, {
      stats,
      end,
      objective: (text) => ($('#objective-text').textContent = text),
    });
    // Warm the village materials behind the title art before enabling Start.
    world.frame(0, -2.45);
    ready = true;
    $('#loading').hidden = true;
    start.querySelector('span').textContent = 'Enter village';
    start.disabled = false;
    start.onclick = begin;
    addEventListener('resize', () => world.resize());
    renderer.domElement.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      fail(
        Error(
          'The graphics context was lost. Reload to restore the battlefield.',
        ),
      );
    });
    let slow = 0,
      frameAverage = 1 / 60;
    function frame(now) {
      requestAnimationFrame(frame);
      const elapsed = lastFrame ? Math.max(0, (now - lastFrame) / 1000) : 0;
      lastFrame = now;
      if (mode !== 'play' || !ready) return;
      const dt = Math.min(elapsed, 0.1);
      // Keep collision windows stable through frame drops and mobile throttling.
      for (let remaining = dt; remaining > 0.00001 && mode === 'play';) {
        const step = Math.min(1 / 60, remaining);
        encounter.frame(step);
        remaining -= step;
      }
      world.frame(dt, encounter.hero.x, encounter.phase === 3);
      frameAverage = T.MathUtils.lerp(
        frameAverage,
        Math.min(elapsed, 0.15),
        0.04,
      );
      if (frameAverage > 0.041) slow += dt;
      else slow = Math.max(0, slow - dt);
      if (slow > 2.4 && renderer.getPixelRatio() > 0.76) {
        renderer.setPixelRatio(Math.max(0.75, renderer.getPixelRatio() - 0.2));
        world.resize();
        slow = 0;
      }
    }
    requestAnimationFrame(frame);
  } catch (error) {
    fail(error);
  }
}
boot();
