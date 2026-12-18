import THREE from './deps_client.ts';
import { type Crossing, halfWidth, heightAt } from './course.ts';

const caninePrint = { length: 0.41, width: 0.34, toe: 0.042 };
const prints = {
  dog: caninePrint,
  stBernard: caninePrint,
  fox: caninePrint,
  bear: { length: 0.8, width: 0.62, toe: 0.1 },
  hare: { length: 0.3, width: 0.18, toe: 0.042 },
  yeti: { length: 1.92, width: 1.24, toe: 0.29 },
};

// Reveal prints at footfall, in one draw call. Each leg's offset is the
// fraction of the stride by which it leads the first leg.
export function footprints(
  kind: Crossing['kind'],
  legs: { offset: number; x: number; z: number }[],
  stride: number,
  stance: number,
  size = 1,
) {
  const bear = kind === 'bear', hare = kind === 'hare';
  const yeti = kind === 'yeti';
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#85a4cc';
  ctx.shadowColor = '#ffffff';
  ctx.shadowOffsetY = 3;
  ctx.beginPath();
  ctx.ellipse(21, 32, yeti || hare ? 17 : 13, yeti ? 21 : hare ? 12 : 16, 0, 0, Math.PI * 2);
  if (yeti) ctx.ellipse(32, 32, 12, 25, 0, 0, Math.PI * 2);
  ctx.fill();
  const toes = yeti ? [[48, 12], [52, 25], [52, 39], [48, 52]] : [[36, 11], [47, 24], [47, 40], [36, 53]];
  if (bear) toes.splice(2, 0, [50, 32]);
  for (const [x, y] of toes) {
    ctx.beginPath();
    ctx.ellipse(x, hare ? 32 + 0.6 * (y - 32) : y, 8, bear ? 5 : 6, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const material = new THREE.MeshBasicMaterial({ map, transparent: true, opacity: 0.66, depthWrite: false });
  const steps: { at: number; x: number; z: number }[] = [];
  const { length, width, toe } = prints[kind];
  const cycles = Math.ceil(halfWidth / (stride * size));
  for (let i = -cycles; i <= cycles; i++) {
    for (const leg of legs) {
      const at = (i - leg.offset) * stride * size;
      const x = at + (leg.x + stance * stride / 2 + toe) * size;
      if (Math.abs(x) < halfWidth - 4) steps.push({ at, x, z: leg.z * size });
    }
  }
  steps.sort((a, b) => a.at - b.at);
  const mark = new THREE.PlaneGeometry(length * size, width * size);
  const tracks = new THREE.InstancedMesh(mark, material, steps.length);
  tracks.frustumCulled = false;
  const matrix = new THREE.Matrix4();
  let previous: Crossing | undefined;
  function showTracks(animal: Crossing, position: number) {
    const dir = animal.direction;
    tracks.position.z = position;
    if (animal !== previous) {
      previous = animal;
      tracks.count = 0;
      for (const [i, step] of steps.entries()) {
        const x = step.x * dir, z = step.z * dir, s = animal.s - z;
        const dx = heightAt(x + 0.5, s) - heightAt(x - 0.5, s);
        const ds = heightAt(x, s + 0.5) - heightAt(x, s - 0.5);
        // deno-fmt-ignore
        matrix.set(
          dir, 0, 0, x,
          dir * dx, dir * ds, 1, heightAt(x, s) + 0.022,
          0, -dir, 0, z,
          0, 0, 0, 1,
        );
        tracks.setMatrixAt(i, matrix);
      }
      tracks.instanceMatrix.needsUpdate = true;
    }
    while (tracks.count < steps.length && steps[tracks.count].at <= animal.x * dir) tracks.count++;
  }
  return { tracks, showTracks };
}

type Gait = { stride: number; stance: number; segment: number; pad: number; tuck: number };

// Two equal bone lengths. Plant each paw while its body travels forward,
// then fold the elbow or hock as the paw swings back into position.
export function legRig(
  hip: THREE.Mesh,
  knee: THREE.Mesh,
  foot: THREE.Mesh,
  gait: Gait,
  x: number,
  z: number,
  offset: number,
) {
  const { stride, stance, segment, pad, tuck } = gait;
  hip.add(knee);
  knee.position.y = -segment;
  knee.add(foot);
  foot.position.y = -segment;
  return {
    hip,
    x,
    z,
    offset,
    pose(phase: number, height: number, tilt: number) {
      const cycle = (phase + offset + 1) % 1;
      const swing = Math.max(0, (cycle - stance) / (1 - stance)) * Math.PI;
      const dx = cycle < stance
        ? (0.5 * stance - cycle) * stride
        : -0.5 * stance * stride * Math.cos(swing) - tuck * Math.sin(2 * swing);
      const y = height + x * Math.sin(tilt);
      const drop = Math.min(y - pad, 1.86 * segment) - tuck * Math.sin(swing) ** 2;
      const angle = Math.atan2(dx, drop);
      const bend = Math.acos(Math.min(1, Math.hypot(dx, drop) / (2 * segment))) * (x > 0 ? -1 : 1);
      hip.position.set(x, y, z);
      hip.rotation.z = angle + bend;
      knee.rotation.z = -2 * bend;
      foot.rotation.z = bend - angle - 0.28 * Math.sin(swing);
    },
  };
}

export function quadruped(
  kind: Exclude<Crossing['kind'], 'yeti'>,
  body: THREE.Mesh,
  legs: ReturnType<typeof legRig>[],
  gait: Gait,
  size: number,
  animate: (phase: number, age: number) => { height: number; tilt: number },
) {
  const { stride, stance } = gait;
  const group = new THREE.Group();
  group.scale.setScalar(size);
  group.add(body);
  for (const leg of legs) group.add(leg.hip);
  const { tracks, showTracks } = footprints(kind, legs, stride, stance, size);
  return {
    group,
    tracks,
    pose(animal: Crossing, time: number) {
      // Clear the piste fence on entry. Distance drives the whole gait so
      // pausing, changing frame rate and turning never move a planted foot.
      const fence = (Math.abs(animal.x) - halfWidth - 0.84) / 5.5;
      group.position.y += 2.08 * Math.max(0, 1 - fence * fence);
      const travel = animal.x * animal.direction / (stride * size);
      const phase = travel - Math.floor(travel);
      const { height, tilt } = animate(phase, time - animal.calledAt);
      body.position.y = height;
      body.rotation.z = tilt;
      for (const leg of legs) leg.pose(phase, height, tilt);
      showTracks(animal, group.position.z);
    },
  };
}
