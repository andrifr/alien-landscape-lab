// Screenshot capture. Must be invoked right after a frame is rendered (in the
// same task) so the WebGPU swap-chain texture is still readable — main.ts calls
// this from inside the render loop, immediately after submitting the frame.

export function downloadCanvasPNG(canvas: HTMLCanvasElement, filename: string): void {
  canvas.toBlob((blob) => {
    if (!blob) {
      console.warn('[screenshot] canvas.toBlob returned null — capture failed.');
      return;
    }
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
    console.log(`[screenshot] saved ${filename} (${canvas.width}x${canvas.height})`);
  }, 'image/png');
}

export function screenshotName(seed: number, preset: string): string {
  const tag = preset && preset !== 'custom' ? preset : 'planet';
  return `alien-${tag}-seed${seed}.png`;
}
