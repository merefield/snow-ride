/// <reference lib="dom" />

import { turnStrength } from './steering.ts';

type Pad = {
  connected: boolean;
  buttons: readonly { pressed: boolean }[];
  axes: readonly number[];
  vibrationActuator?: Pick<GamepadHapticActuator, 'playEffect'> | null;
};

const deadZone = 0.15;
const extraTurnStart = 0.9;

export class GamepadControls {
  private active = -1;
  private held: boolean[] = [];
  private direction: number[] = [];
  private pad?: Pad;

  read(pads: readonly (Pad | null)[], start: () => void, fallback = 0) {
    // Browser slots can contain idle or virtual devices ahead of the real pad.
    // Track input changes per slot so a held button or stick can't take it back.
    let pressed: number | undefined;
    let turned: number | undefined;
    this.held.length = this.direction.length = pads.length;
    for (let i = 0; i < pads.length; i++) {
      const pad = pads[i];
      const down = !!pad?.connected && !!pad.buttons[0]?.pressed;
      const x = pad?.connected ? pad.axes[0] ?? 0 : 0;
      const direction = Math.abs(x) > deadZone ? Math.sign(x) : 0;
      if (down && !this.held[i]) pressed = i;
      if (direction && direction !== this.direction[i]) turned = i;
      this.held[i] = down;
      this.direction[i] = direction;
    }

    // A deliberate start press wins over simultaneous stick movement.
    this.active = pressed ?? turned ?? this.active;
    if (pressed !== undefined) start();
    const pad = pads[this.active];
    if (!pad?.connected || (fallback && !this.direction[this.active])) {
      this.active = -1;
      this.pad = undefined;
      return fallback;
    }
    this.pad = pad;
    const x = pad.axes[0] ?? 0;
    const tilt = Math.abs(x);
    if (tilt <= deadZone) return 0;
    const amount = (tilt - deadZone) / (1 - deadZone);
    const extra = (tilt - extraTurnStart) / (1 - extraTurnStart);
    return Math.sign(x) * turnStrength(amount, extra);
  }

  async land(force = 1) {
    try {
      await this.pad?.vibrationActuator?.playEffect?.('dual-rumble', {
        duration: Math.round(115 * force),
        strongMagnitude: 0.48 * force,
        weakMagnitude: 0.23 * force,
      });
    } catch {
      // Some drivers expose an actuator but reject vibration requests.
    }
  }
}
