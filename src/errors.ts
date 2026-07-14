// Fatal-error overlay helpers. Any unrecoverable WebGPU/WGSL problem is surfaced
// to the user here (rather than only in the console) so the failure is obvious.

export class FatalError extends Error {
  detail: string;
  constructor(message: string, detail = '') {
    super(message);
    this.name = 'FatalError';
    this.detail = detail;
  }
}

export function showFatalError(message: string, detail = ''): void {
  const overlay = document.getElementById('error-overlay');
  const msgEl = document.getElementById('error-message');
  const detailEl = document.getElementById('error-detail');
  if (msgEl) msgEl.textContent = message;
  if (detailEl) {
    detailEl.textContent = detail;
    detailEl.hidden = detail.trim().length === 0;
  }
  if (overlay) overlay.hidden = false;
  // Always log too, so devtools has the full story.
  console.error('[Alien Landscape Lab] FATAL:', message, detail ? `\n${detail}` : '');
}

export function hideFatalError(): void {
  const overlay = document.getElementById('error-overlay');
  if (overlay) overlay.hidden = true;
}
