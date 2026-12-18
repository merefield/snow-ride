import { GamepadControls } from './gamepad.ts';

function pad(x = 0, pressed = false) {
  return { connected: true, axes: [x], buttons: [{ pressed }] };
}

function assert(ok: boolean, message: string) {
  if (!ok) throw new Error(message);
}

Deno.test('A and the stick work behind an idle device and an empty slot', () => {
  const controls = new GamepadControls();
  let starts = 0;
  const start = () => starts++;
  const idle = pad(0.1);
  assert(controls.read([idle, null, pad(-1, true)], start) === -1.25, 'left');
  assert(controls.read([idle, null, pad(1, true)], start) === 1.25, 'right');
  assert(starts === 1, 'holding A repeated start');
  assert(controls.read([idle, null, pad(0.15)], start) === 0, 'drift blocked keyboard or touch');
  const partial = controls.read([idle, null, pad(-0.575, true)], start);
  assert(Math.abs(partial + 0.625) < 1e-9 && starts === 2, 'analogue scaling or second press');
});

Deno.test('a fresh press or stick movement takes control from a held input', () => {
  const controls = new GamepadControls();
  let starts = 0;
  const start = () => starts++;
  const held = pad(-1, true);
  assert(controls.read([held, pad()], start) === -1.25, 'first pad');
  assert(controls.read([held, pad(0, true)], start) === 0, 'held stick overrode A');
  assert(starts === 2, 'held A hid a new press on another controller');
  assert(controls.read([held, pad(1)], start) === 1.25, 'second stick');
  assert(controls.read([held, pad()], start) === 0, 'parked stick took over');
  assert(controls.read([pad(1, true), pad()], start) === 1.25, 'switch by steering');
  assert(controls.read([pad(0, true), pad(-1)], start) === -1.25, 'steer without pressing A');
  assert(starts === 2, 'switching sticks started a run');
});

Deno.test('disconnects clear held controls and reused slots can start a new run', () => {
  const controls = new GamepadControls();
  let starts = 0;
  const start = () => starts++;
  const xbox = pad(1, true);
  for (const missing of [[null], [{ ...xbox, connected: false }], []]) {
    assert(controls.read([xbox], start) === 1.25, 'reconnected pad');
    assert(controls.read(missing, start) === 0, 'ghost steering after disconnect');
  }
  assert(starts === 3, 'stale press on reused slot');
});

Deno.test('only the active controller feels a landing and rumble failures are harmless', async () => {
  const controls = new GamepadControls();
  const start = () => {};
  const pulses: number[] = [];
  function controller(id: number, pressed: boolean) {
    return {
      ...pad(0, pressed),
      vibrationActuator: {
        playEffect: () => {
          pulses.push(id);
          return Promise.reject(new Error('Vibration unavailable'));
        },
      },
    };
  }
  const pads = [controller(0, false), controller(1, true)];
  controls.read(pads, start);
  await controls.land();
  assert(pulses.join() === '1', 'wrong controller');
  assert(controls.read(pads, start, -1) === -1, 'keyboard fallback');
  await controls.land();
  pads[0].buttons[0].pressed = true;
  controls.read(pads, start);
  await controls.land();
  controls.read([], start);
  await controls.land();
  assert(pulses.join() === '1,0', 'rumble on an idle or disconnected controller');
});

Deno.test('a higher landing gives a stronger, longer controller pulse', async () => {
  const controls = new GamepadControls();
  const pulses: GamepadEffectParameters[] = [];
  const vibrationActuator = {
    playEffect: (_type: string, params: GamepadEffectParameters = {}) => {
      pulses.push(params);
      return Promise.resolve('complete' as const);
    },
  };
  controls.read([{ ...pad(0, true), vibrationActuator }], () => {});
  await controls.land();
  await controls.land(1.45);
  const [normal, high] = pulses;
  assert(high.duration! > normal.duration!, 'same duration');
  for (const motor of ['strongMagnitude', 'weakMagnitude'] as const) {
    assert(high[motor]! > normal[motor]! && high[motor]! <= 1, 'invalid rumble strength');
  }
});
