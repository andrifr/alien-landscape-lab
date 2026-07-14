// WebGPU initialization and device management.
//
// Responsibilities:
//   * feature-detect WebGPU with clear, specific error messages
//   * acquire adapter + device and log what we got
//   * configure the canvas context / preferred format
//   * expose a device-loss hook so the app can recover gracefully

import { FatalError } from './errors';

export interface GPUContext {
  adapter: GPUAdapter;
  device: GPUDevice;
  canvas: HTMLCanvasElement;
  context: GPUCanvasContext;
  format: GPUTextureFormat;
}

export interface InitOptions {
  /** Called when the GPUDevice is lost (driver reset, tab backgrounded, etc.). */
  onDeviceLost?: (info: GPUDeviceLostInfo) => void;
}

export async function initWebGPU(
  canvas: HTMLCanvasElement,
  opts: InitOptions = {},
): Promise<GPUContext> {
  if (!('gpu' in navigator) || !navigator.gpu) {
    throw new FatalError(
      'WebGPU is not available in this browser.',
      'navigator.gpu is undefined. Use a recent Chrome/Edge (desktop) build, ' +
        'or enable the "Unsafe WebGPU" flag at chrome://flags.',
    );
  }

  let adapter: GPUAdapter | null = null;
  try {
    adapter = await navigator.gpu.requestAdapter({ powerPreference: 'high-performance' });
  } catch (e) {
    throw new FatalError('Failed to request a GPU adapter.', String(e));
  }
  if (!adapter) {
    // Fall back to the default power preference before giving up.
    adapter = await navigator.gpu.requestAdapter();
  }
  if (!adapter) {
    throw new FatalError(
      'No suitable GPU adapter was found.',
      'The browser exposes WebGPU but could not provide an adapter. ' +
        'This usually means the GPU is blocklisted or hardware acceleration is disabled.',
    );
  }

  logAdapterInfo(adapter);

  let device: GPUDevice;
  try {
    device = await adapter.requestDevice({ label: 'alien-landscape-device' });
  } catch (e) {
    throw new FatalError('Failed to create a GPU device.', String(e));
  }
  if (!device) {
    throw new FatalError('No GPU device available.', 'adapter.requestDevice() returned null.');
  }

  // Surface uncaptured GPU validation/OOM errors in the console.
  device.addEventListener('uncapturederror', (ev) => {
    const e = ev as GPUUncapturedErrorEvent;
    console.error('[WebGPU] Uncaptured error:', e.error.message);
  });

  // Device-loss handling. `reason === 'destroyed'` means we called destroy() on
  // purpose, so we ignore that; anything else is a real loss worth recovering from.
  device.lost.then((info) => {
    if (info.reason === 'destroyed') return;
    console.warn('[WebGPU] Device lost:', info.reason, info.message);
    opts.onDeviceLost?.(info);
  });

  const context = canvas.getContext('webgpu');
  if (!context) {
    throw new FatalError(
      'Could not get a WebGPU canvas context.',
      'canvas.getContext("webgpu") returned null.',
    );
  }

  const format = navigator.gpu.getPreferredCanvasFormat();
  context.configure({
    device,
    format,
    alphaMode: 'opaque',
  });

  console.log(
    `%c[Alien Landscape Lab] WebGPU ready`,
    'color:#7fd0ff;font-weight:bold',
    `\n  preferred format : ${format}`,
    `\n  max texture dim  : ${device.limits.maxTextureDimension2D}`,
    `\n  max buffer size  : ${device.limits.maxBufferSize}`,
  );

  return { adapter, device, canvas, context, format };
}

function logAdapterInfo(adapter: GPUAdapter): void {
  const info = adapter.info as GPUAdapterInfo | undefined;
  if (info) {
    console.log(
      '%c[WebGPU] Adapter',
      'color:#9fe6a0',
      `\n  vendor       : ${info.vendor || '(unknown)'}`,
      `\n  architecture : ${info.architecture || '(unknown)'}`,
      `\n  device       : ${info.device || '(unknown)'}`,
      `\n  description  : ${info.description || '(unknown)'}`,
    );
  }
  const features = [...adapter.features].join(', ') || '(none)';
  console.log('[WebGPU] Adapter features:', features);
}

/**
 * Compile a WGSL module and report any compilation messages. On error we throw a
 * FatalError containing the formatted diagnostics so the overlay can show them.
 */
export async function createShaderModule(
  device: GPUDevice,
  code: string,
  label: string,
): Promise<GPUShaderModule> {
  const module = device.createShaderModule({ code, label });

  // getCompilationInfo is widely supported; guard just in case.
  if (typeof module.getCompilationInfo === 'function') {
    const info = await module.getCompilationInfo();
    if (info.messages.length > 0) {
      const lines = info.messages.map(formatCompilationMessage.bind(null, code));
      const hasError = info.messages.some((m) => m.type === 'error');
      const text = lines.join('\n');
      if (hasError) {
        console.error(`[WGSL] Compilation errors in "${label}":\n${text}`);
        throw new FatalError(`Shader "${label}" failed to compile.`, text);
      } else {
        console.warn(`[WGSL] Compilation messages in "${label}":\n${text}`);
      }
    } else {
      console.log(`%c[WGSL] "${label}" compiled cleanly`, 'color:#9fe6a0');
    }
  }

  return module;
}

function formatCompilationMessage(code: string, m: GPUCompilationMessage): string {
  const codeLines = code.split('\n');
  const srcLine = codeLines[m.lineNum - 1] ?? '';
  const caret = m.linePos > 0 ? ' '.repeat(Math.max(0, m.linePos - 1)) + '^' : '';
  return (
    `${m.type.toUpperCase()} [line ${m.lineNum}:${m.linePos}] ${m.message}\n` +
    (srcLine ? `  ${srcLine}\n  ${caret}` : '')
  );
}
