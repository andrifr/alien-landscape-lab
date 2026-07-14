// Camera state and automatic movement.
//
// The camera cruises slowly forward along its heading with a gentle sideways
// sway, as if a probe were drifting over the landscape. Mouse drag adjusts the
// look direction (yaw/pitch); the travel direction follows the yaw so you move
// roughly where you look.

import type { Params } from './params';

const DEFAULT_POS: [number, number, number] = [0, 3.0, 0];
const DEFAULT_YAW = 0.0;
const DEFAULT_PITCH = -0.22;

export class Camera {
  pos: [number, number, number] = [...DEFAULT_POS];
  yaw = DEFAULT_YAW;
  pitch = DEFAULT_PITCH;
  fov = 1.15; // vertical field of view (radians)
  paused = false;

  private swayPhase = 0;

  reset(): void {
    this.pos = [...DEFAULT_POS];
    this.yaw = DEFAULT_YAW;
    this.pitch = DEFAULT_PITCH;
    this.swayPhase = 0;
  }

  /** Advance the automatic motion. `dt` is seconds since last frame. */
  update(dt: number, params: Params): void {
    if (this.paused) return;
    // Clamp dt so a stall (tab switch) doesn't teleport the camera.
    dt = Math.min(dt, 0.05);

    const speed = params.travelSpeed;
    const s = Math.sin(this.yaw);
    const c = Math.cos(this.yaw);

    // Forward along heading (xz-plane).
    this.pos[0] += s * speed * dt;
    this.pos[2] += c * speed * dt;

    // Gentle lateral sway (a slow strafe oscillation).
    this.swayPhase += dt * 0.18;
    const right = [c, -s];
    const swayVel = Math.cos(this.swayPhase) * speed * 0.4;
    this.pos[0] += right[0] * swayVel * dt;
    this.pos[2] += right[1] * swayVel * dt;
  }

  /** Apply a mouse-drag delta (in pixels) to the look direction. */
  applyDrag(dxPixels: number, dyPixels: number): void {
    this.yaw += dxPixels * 0.004;
    this.pitch = clamp(this.pitch - dyPixels * 0.004, -1.3, 0.6);
  }
}

function clamp(x: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, x));
}
