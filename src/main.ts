import './style.css';
import { initWebGPU, type GPUContext } from './gpu';
import { Renderer } from './renderer';
import { FatalError, showFatalError } from './errors';
import { Camera } from './camera';
import {
  applyPreset,
  defaultParams,
  presetLabel,
  randomPlanet,
  resolvePalette,
  type Params,
} from './params';
import type { FrameState } from './uniforms';
import { ControlPanel } from './ui';
import { parseParamsFromURL, shareableLink, updateURL } from './urlstate';
import { downloadCanvasPNG, screenshotName } from './screenshot';

const canvas = document.getElementById('scene') as HTMLCanvasElement;

// ---------------------------------------------------------------------------
// Canvas sizing. Ray-marching cost scales with pixel count, so we render to a
// pixel *budget* (downscaling on dense displays) and let CSS stretch the canvas
// to fill the window. `renderScale` (0.45..1.0) is auto-tuned at runtime.
// ---------------------------------------------------------------------------
let renderScale = 0.7;
const PIXEL_BUDGET = 1_000_000;
const MIN_SCALE = 0.5;
const MAX_SCALE = 1.0;

function resizeCanvas(gpu: GPUContext): void {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  let width = Math.max(1, Math.floor(window.innerWidth * dpr * renderScale));
  let height = Math.max(1, Math.floor(window.innerHeight * dpr * renderScale));

  const pixels = width * height;
  if (pixels > PIXEL_BUDGET) {
    const k = Math.sqrt(PIXEL_BUDGET / pixels);
    width = Math.max(1, Math.floor(width * k));
    height = Math.max(1, Math.floor(height * k));
  }

  const maxDim = gpu.device.limits.maxTextureDimension2D;
  canvas.width = Math.min(width, maxDim);
  canvas.height = Math.min(height, maxDim);
}

async function main(): Promise<void> {
  // --- Application state (URL hash wins over defaults so links reproduce) ---
  const params: Params = parseParamsFromURL() ?? defaultParams();
  const camera = new Camera();

  // --- WebGPU ---
  let gpu: GPUContext;
  try {
    gpu = await initWebGPU(canvas, {
      onDeviceLost: (info) => {
        showFatalError(
          'The GPU device was lost.',
          `reason: ${info.reason || 'unknown'}\n${info.message}\n\n` +
            'This can happen if the graphics driver reset or the tab was ' +
            'suspended. Reload the page to restart the simulation.',
        );
      },
    });
  } catch (err) {
    reportFatal(err);
    return;
  }

  const renderer = new Renderer(gpu);
  try {
    await renderer.init();
  } catch (err) {
    reportFatal(err);
    return;
  }

  resizeCanvas(gpu);
  window.addEventListener('resize', () => resizeCanvas(gpu));

  // --- HUD ---
  const fpsEl = document.getElementById('hud-fps');
  const seedEl = document.getElementById('hud-seed');
  const presetEl = document.getElementById('hud-preset');
  function updateHUD(): void {
    if (seedEl) seedEl.textContent = String(params.seed);
    if (presetEl) presetEl.textContent = presetLabel(params.preset);
  }

  // Debounced URL write so dragging a slider doesn't spam history.
  let urlTimer = 0;
  function scheduleURL(): void {
    clearTimeout(urlTimer);
    urlTimer = window.setTimeout(() => updateURL(params), 250);
  }
  function commit(): void {
    updateHUD();
    scheduleURL();
  }

  // --- Control panel ---
  let pendingScreenshot = false;
  const panel = new ControlPanel(params, camera, {
    onParamChange: () => commit(),
    onPreset: (id) => {
      Object.assign(params, applyPreset(id));
      panel.sync();
      commit();
    },
    onRandom: () => {
      const seed = Math.floor(Math.random() * 1_000_000);
      Object.assign(params, randomPlanet(seed));
      panel.sync();
      commit();
    },
    onResetDefaults: () => {
      Object.assign(params, defaultParams());
      camera.reset();
      panel.sync();
      commit();
    },
    onResetCamera: () => camera.reset(),
    onTogglePause: () => {
      camera.paused = !camera.paused;
      panel.setPaused(camera.paused);
    },
    onScreenshot: () => {
      pendingScreenshot = true;
    },
    onFullscreen: toggleFullscreen,
    getShareLink: () => shareableLink(params),
  });
  document.body.appendChild(panel.root);

  // --- Mouse look (drag) ---
  let dragging = false;
  let lastX = 0;
  let lastY = 0;
  canvas.addEventListener('pointerdown', (e) => {
    dragging = true;
    lastX = e.clientX;
    lastY = e.clientY;
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    camera.applyDrag(e.clientX - lastX, e.clientY - lastY);
    lastX = e.clientX;
    lastY = e.clientY;
  });
  const endDrag = () => {
    dragging = false;
  };
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', endDrag);

  // Mouse wheel -> travel speed (kept in sync with the slider).
  canvas.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      const factor = Math.exp(-e.deltaY * 0.001);
      params.travelSpeed = clamp(params.travelSpeed * factor, 0, 3);
      panel.sync();
      commit();
    },
    { passive: false },
  );

  // Pasting a shared link into an already-open tab changes only the hash (a
  // same-document navigation), so re-apply params on hashchange. Our own URL
  // writes use replaceState, which does not fire this event — no feedback loop.
  window.addEventListener('hashchange', () => {
    const loaded = parseParamsFromURL();
    if (loaded) {
      Object.assign(params, loaded);
      panel.sync();
      updateHUD();
    }
  });

  // --- Keyboard shortcuts (ignored while typing in the seed field) ---
  window.addEventListener('keydown', (e) => {
    if (e.target instanceof HTMLInputElement) return;
    if (e.code === 'Space') {
      e.preventDefault();
      camera.paused = !camera.paused;
      panel.setPaused(camera.paused);
    } else if (e.key === 'f') {
      toggleFullscreen();
    } else if (e.key === 'r') {
      panel.root.querySelector<HTMLButtonElement>('.btn.primary')?.click();
    }
  });

  // --- Adaptive resolution ---
  let smoothedFps = 60;
  let lastScaleChange = 0;
  function autoTuneResolution(now: number, fps: number): void {
    if (now - lastScaleChange < 900) return;
    const before = renderScale;
    if (fps < 28 && renderScale > MIN_SCALE) {
      renderScale = Math.max(MIN_SCALE, renderScale - 0.08);
    } else if (fps > 42 && renderScale < MAX_SCALE) {
      renderScale = Math.min(MAX_SCALE, renderScale + 0.05);
    }
    if (renderScale !== before) {
      resizeCanvas(gpu);
      lastScaleChange = now;
    }
  }

  // --- Render loop ---
  let frames = 0;
  let fpsAccum = 0;
  let lastFpsUpdate = 0;
  const startTime = performance.now();
  let last = startTime;

  function frame(now: number): void {
    const time = (now - startTime) / 1000;
    const dt = (now - last) / 1000;
    last = now;

    camera.update(dt, params);

    const { palette, extras } = resolvePalette(params);
    const state: FrameState = {
      params,
      palette,
      extras,
      camera,
      time,
      width: canvas.width,
      height: canvas.height,
    };
    renderer.render(state);

    // Capture right after submit while the frame is still readable.
    if (pendingScreenshot) {
      pendingScreenshot = false;
      downloadCanvasPNG(canvas, screenshotName(params.seed, params.preset));
    }

    frames++;
    fpsAccum += dt;
    if (now - lastFpsUpdate > 500) {
      const fps = frames / fpsAccum;
      smoothedFps = smoothedFps * 0.5 + fps * 0.5;
      if (fpsEl) {
        fpsEl.textContent = fps.toFixed(0);
        fpsEl.classList.toggle('warn', fps < 30);
      }
      autoTuneResolution(now, smoothedFps);
      frames = 0;
      fpsAccum = 0;
      lastFpsUpdate = now;
    }

    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  updateHUD();
  updateURL(params);

  (window as unknown as { lab: unknown }).lab = { params, camera, gpu };
  console.log('%c[Alien Landscape Lab] running (stages 1-7).', 'color:#7fd0ff;font-weight:bold');
}

function toggleFullscreen(): void {
  if (!document.fullscreenElement) {
    document.documentElement.requestFullscreen?.().catch((e) =>
      console.warn('Fullscreen request failed:', e),
    );
  } else {
    document.exitFullscreen?.();
  }
}

function clamp(x: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, x));
}

function reportFatal(err: unknown): void {
  if (err instanceof FatalError) {
    showFatalError(err.message, err.detail);
  } else {
    showFatalError('Unexpected error while starting WebGPU.', String(err));
  }
}

main();
