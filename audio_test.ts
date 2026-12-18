/// <reference lib="dom" />

import { flightWind } from './audio.ts';
import { firstGate, gateSpacing, Jump, startSpeed } from './course.ts';

function assert(ok: boolean, message: string) {
  if (!ok) throw new Error(message);
}

Deno.test('the wind swells with clearance and dies away at touchdown on every jump', () => {
  for (const speed of [startSpeed, 70, 95]) {
    for (let s = firstGate; s < 9000; s += gateSpacing) {
      for (const x of [-24, 0, 24]) {
        let previous = { rush: 0, whistle: 0 };
        for (const kind of ['bridge', 'mogul', 'high'] as const) {
          const jump = new Jump(x, s, speed, kind);
          const wind = (t: number) => flightWind(jump, { x, s: s + t * jump.length });
          for (const t of [0, 1]) {
            const { rush, whistle } = wind(t);
            assert(rush < 1e-6 && whistle < 1e-6, 'air sound at surface level');
          }
          let peak = wind(0);
          for (let i = 1; i < 40; i++) {
            const sample = wind(i / 40);
            assert(sample.whistle > 0 && sample.rush > 0, 'silent mid-flight');
            if (sample.rush > peak.rush) peak = sample;
          }
          assert(peak.rush > previous.rush && peak.whistle > previous.whistle, 'higher jump too quiet');
          assert(peak.frequency > wind(0.94).frequency, 'pitch did not fall before landing');
          previous = peak;
        }
      }
    }
  }
});
