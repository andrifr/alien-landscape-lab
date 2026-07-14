// UI control panel. Builds a compact, collapsible, translucent panel in the DOM
// and wires every control to the live `params` object. Changing a slider mutates
// params in place (the render loop reads it every frame) and fires `onParamChange`
// so the URL + HUD stay in sync — no pipeline rebuild required.

import type { Camera } from './camera';
import { LIQUID, PRESETS, type LiquidType, type Params } from './params';

type NumKey =
  | 'terrainHeight'
  | 'terrainRoughness'
  | 'domainWarp'
  | 'liquidLevel'
  | 'fogAmount'
  | 'atmosphere'
  | 'sunAzimuth'
  | 'sunElevation'
  | 'travelSpeed';

interface SliderSpec {
  key: NumKey;
  label: string;
  min: number;
  max: number;
  step: number;
}

const SLIDERS: SliderSpec[] = [
  { key: 'terrainHeight', label: 'Terrain height', min: 0.2, max: 2.0, step: 0.01 },
  { key: 'terrainRoughness', label: 'Terrain roughness', min: 0.0, max: 1.0, step: 0.01 },
  { key: 'domainWarp', label: 'Domain warping', min: 0.0, max: 2.0, step: 0.01 },
  { key: 'liquidLevel', label: 'Liquid level', min: -1.0, max: 1.0, step: 0.01 },
  { key: 'fogAmount', label: 'Fog amount', min: 0.0, max: 2.5, step: 0.01 },
  { key: 'atmosphere', label: 'Atmosphere density', min: 0.0, max: 2.0, step: 0.01 },
  { key: 'sunAzimuth', label: 'Sun direction', min: 0.0, max: 6.2832, step: 0.01 },
  { key: 'sunElevation', label: 'Sun height', min: -0.15, max: 1.3, step: 0.01 },
  { key: 'travelSpeed', label: 'Travel speed', min: 0.0, max: 3.0, step: 0.01 },
];

const LIQUID_LABELS: { type: LiquidType; label: string }[] = [
  { type: LIQUID.water, label: 'Water' },
  { type: LIQUID.mercury, label: 'Mercury' },
  { type: LIQUID.lava, label: 'Lava' },
];

export interface PanelCallbacks {
  onParamChange(): void;
  onPreset(id: string): void;
  onRandom(): void;
  onResetDefaults(): void;
  onResetCamera(): void;
  onTogglePause(): void;
  onScreenshot(): void;
  onFullscreen(): void;
  getShareLink(): string;
}

function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  cls?: string,
  text?: string,
): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
}

export class ControlPanel {
  readonly root: HTMLElement;
  private params: Params;
  private camera: Camera;
  private cb: PanelCallbacks;

  private sliderInputs = new Map<NumKey, HTMLInputElement>();
  private sliderValues = new Map<NumKey, HTMLElement>();
  private seedInput!: HTMLInputElement;
  private liquidButtons: HTMLButtonElement[] = [];
  private presetButtons = new Map<string, HTMLButtonElement>();
  private pauseBtn!: HTMLButtonElement;
  private body!: HTMLElement;
  private collapsed = false;

  constructor(params: Params, camera: Camera, cb: PanelCallbacks) {
    this.params = params;
    this.camera = camera;
    this.cb = cb;
    this.root = this.build();
    this.sync();
  }

  private build(): HTMLElement {
    const panel = el('div', 'panel');

    // Header (title + collapse toggle).
    const header = el('div', 'panel-header');
    const title = el('div', 'panel-title', 'Alien Landscape Lab');
    const collapseBtn = el('button', 'icon-btn', '▾');
    collapseBtn.title = 'Collapse / expand controls';
    collapseBtn.addEventListener('click', () => {
      this.collapsed = !this.collapsed;
      this.body.classList.toggle('collapsed', this.collapsed);
      collapseBtn.textContent = this.collapsed ? '▸' : '▾';
    });
    header.append(title, collapseBtn);
    panel.append(header);

    const body = el('div', 'panel-body');
    this.body = body;
    panel.append(body);

    // --- Presets ---
    body.append(el('div', 'section-label', 'Planet presets'));
    const presetGrid = el('div', 'preset-grid');
    for (const p of PRESETS) {
      const b = el('button', 'preset-btn', p.name);
      b.addEventListener('click', () => this.cb.onPreset(p.id));
      this.presetButtons.set(p.id, b);
      presetGrid.append(b);
    }
    body.append(presetGrid);

    const randomRow = el('div', 'row');
    const randomBtn = el('button', 'btn primary', '🎲 Random Planet');
    randomBtn.addEventListener('click', () => this.cb.onRandom());
    randomRow.append(randomBtn);
    body.append(randomRow);

    // --- Seed ---
    const seedRow = el('div', 'row seed-row');
    seedRow.append(el('label', 'inline-label', 'Seed'));
    const seed = el('input', 'seed-input') as HTMLInputElement;
    seed.type = 'number';
    seed.min = '0';
    seed.step = '1';
    seed.addEventListener('change', () => {
      const v = Math.max(0, Math.floor(Number(seed.value) || 0));
      this.params.seed = v;
      this.cb.onParamChange();
    });
    // Don't let scrolling over the field nudge the number (native spinner behaviour).
    seed.addEventListener('wheel', (e) => e.preventDefault(), { passive: false });
    this.seedInput = seed;
    seedRow.append(seed);
    body.append(seedRow);

    // --- Liquid type ---
    body.append(el('div', 'section-label', 'Liquid type'));
    const liquidRow = el('div', 'segmented');
    for (const { type, label } of LIQUID_LABELS) {
      const b = el('button', 'seg-btn', label);
      b.addEventListener('click', () => {
        this.params.liquidType = type;
        this.updateLiquidButtons();
        this.cb.onParamChange();
      });
      this.liquidButtons.push(b);
      liquidRow.append(b);
    }
    body.append(liquidRow);

    // --- Sliders ---
    body.append(el('div', 'section-label', 'Fine tuning'));
    for (const spec of SLIDERS) {
      body.append(this.buildSlider(spec));
    }

    // --- Camera / actions ---
    body.append(el('div', 'section-label', 'Camera & output'));

    const camRow = el('div', 'row');
    this.pauseBtn = el('button', 'btn', 'Pause');
    this.pauseBtn.addEventListener('click', () => this.cb.onTogglePause());
    const resetCam = el('button', 'btn', 'Reset Camera');
    resetCam.addEventListener('click', () => this.cb.onResetCamera());
    camRow.append(this.pauseBtn, resetCam);
    body.append(camRow);

    const actRow1 = el('div', 'row');
    const resetDef = el('button', 'btn', 'Reset Defaults');
    resetDef.addEventListener('click', () => this.cb.onResetDefaults());
    const fs = el('button', 'btn', 'Full Screen');
    fs.addEventListener('click', () => this.cb.onFullscreen());
    actRow1.append(resetDef, fs);
    body.append(actRow1);

    const actRow2 = el('div', 'row');
    const shot = el('button', 'btn', '📷 Screenshot');
    shot.addEventListener('click', () => this.cb.onScreenshot());
    const link = el('button', 'btn', '🔗 Copy Link');
    link.addEventListener('click', () => this.copyLink(link));
    actRow2.append(shot, link);
    body.append(actRow2);

    const hint = el('div', 'hint', 'Drag to look · Wheel to change speed');
    body.append(hint);

    return panel;
  }

  private buildSlider(spec: SliderSpec): HTMLElement {
    const wrap = el('div', 'slider');
    const top = el('div', 'slider-top');
    top.append(el('span', 'slider-label', spec.label));
    const val = el('span', 'slider-value', '');
    top.append(val);
    wrap.append(top);

    const input = el('input', '') as HTMLInputElement;
    input.type = 'range';
    input.min = String(spec.min);
    input.max = String(spec.max);
    input.step = String(spec.step);
    input.addEventListener('input', () => {
      const v = Number(input.value);
      (this.params[spec.key] as number) = v;
      this.setSliderValueText(spec.key, v);
      this.cb.onParamChange();
    });
    wrap.append(input);

    this.sliderInputs.set(spec.key, input);
    this.sliderValues.set(spec.key, val);
    return wrap;
  }

  private setSliderValueText(key: NumKey, v: number): void {
    const el = this.sliderValues.get(key);
    if (el) el.textContent = v.toFixed(2);
  }

  private updateLiquidButtons(): void {
    this.liquidButtons.forEach((b, i) => {
      b.classList.toggle('active', LIQUID_LABELS[i].type === this.params.liquidType);
    });
  }

  private updatePresetButtons(): void {
    for (const [id, b] of this.presetButtons) {
      b.classList.toggle('active', id === this.params.preset);
    }
  }

  private async copyLink(btn: HTMLButtonElement): Promise<void> {
    const link = this.cb.getShareLink();
    try {
      await navigator.clipboard.writeText(link);
      const prev = btn.textContent;
      btn.textContent = '✓ Copied!';
      setTimeout(() => (btn.textContent = prev), 1400);
    } catch {
      // Clipboard may be blocked; fall back to a prompt.
      window.prompt('Copy this planet link:', link);
    }
  }

  /** Refresh every control from the current params + camera state. */
  sync(): void {
    for (const spec of SLIDERS) {
      const input = this.sliderInputs.get(spec.key);
      const v = this.params[spec.key] as number;
      if (input) input.value = String(v);
      this.setSliderValueText(spec.key, v);
    }
    this.seedInput.value = String(this.params.seed);
    this.updateLiquidButtons();
    this.updatePresetButtons();
    this.setPaused(this.camera.paused);
  }

  setPaused(paused: boolean): void {
    this.pauseBtn.textContent = paused ? 'Resume' : 'Pause';
    this.pauseBtn.classList.toggle('active', paused);
  }
}
