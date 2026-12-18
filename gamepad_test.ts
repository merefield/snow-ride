import { GamepadControls } from './gamepad.ts';
import { touchTurn } from './steering.ts';

function pad(x = 0, pressed = false) {
  return { connected: true, axes: [x], buttons: [{ pressed }] };
}

function assert(ok: boolean, message: string) {
  if (!ok) throw new Error(message);
}

Deno.test('sliding either thumb towards an edge covers the same continuous range as the stick', () => {
  const controls = new GamepadControls();
  const start = () => {};
  // Portrait phone, landscape phone and tablet. Positions are CSS pixels from the edge.
  for (const [width, neutral, full] of [[390, 130, 23.4], [844, 216, 48], [1366, 216, 48]]) {
    for (const side of [-1, 1]) {
      const position = (distance: number) => side < 0 ? distance : width - distance;
      for (let step = 0; step <= 20; step++) {
        const fraction = step / 20;
        const x = position(neutral + fraction * (full - neutral));
        const axis = side * (0.15 + fraction * 0.85);
        const stick = controls.read([pad(axis)], start);
        const touch = controls.read([pad(0.08)], start, touchTurn(x, width));
        assert(Math.abs(touch - stick) < 1e-9, 'thumb and stick differ at ' + fraction);
      }
      for (const distance of [15, 0, -20]) {
        assert(touchTurn(position(distance), width) === side * 1.25, 'edge did not hold full lock');
      }
    }
  }
});

Deno.test('sliding across the screen eases through neutral and reverses direction', () => {
  for (const width of [320, 393, 844, 1024]) {
    let previous = -1.25;
    for (let x = 0; x <= width; x++) {
      const turn = touchTurn(x, width);
      assert(turn >= previous && turn - previous < 0.02, 'abrupt or reversed turn');
      if (Math.abs(x - width / 2) < width / 6) assert(turn === 0, 'centre drift');
      previous = turn;
    }
    assert(previous === 1.25, 'right edge lost steering');
  }
});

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
