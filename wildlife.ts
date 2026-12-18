import THREE from './deps_client.ts';
import { type Crossing, halfWidth, heightAt } from './course.ts';
import { Model, part, type Vec } from './models.ts';
import { seededRandom } from './random.ts';

const dark = 0x19172a, cream = 0xffedcb, white = 0xfffbef;
const chestnut = 0x98512a, coffee = 0x543020;

// Both animals face local +X. The whole group follows the slope of the snow.
function meadow(m: Model) {
  const random = seededRandom(407);
  const centre = 2.08;
  m.ball([centre, 0, 0], [0.81, 0.084, 0.58], 0x556e22);
  for (let i = 0; i < 13; i++) {
    const angle = i * Math.PI * 2 / 13;
    const x = centre + Math.cos(angle) * 0.82, z = 0.57 * Math.sin(angle);
    m.ball([x, 0, z], [0.19, 0.06 + random() * 0.09, 0.16], 0xf1f7ff, 0);
  }
  const greens = [0x39772a, 0x69a12c, 0xb1c936, 0x8ab728];
  for (let i = 0; i < 52; i++) {
    const angle = random() * Math.PI * 2, r = Math.sqrt(random());
    const x = centre + Math.cos(angle) * r * 0.7, z = Math.sin(angle) * r * 0.52;
    for (let j = -1; j <= 1; j++) {
      const tip: Vec = [x + 0.13 * j, 0.15 + random() * 0.24, z + 0.14 * (random() - 0.5)];
      m.triangle([x - 0.045, 0.04, z], [x + 0.045, 0.04, z + 0.036], tip, greens[i % 4]);
    }
  }
}

function reindeerBody() {
  const m = new Model();
  meadow(m);
  m.ball([0, 1.62, 0], [1.08, 0.56, 0.47], chestnut);
  m.ball([-0.19, 1.91, 0], [0.94, 0.32, 0.43], 0x754126);
  m.ball([-0.07, 1.32, 0], [0.78, 0.25, 0.39], 0xe0b983);
  m.ball([-0.93, 1.68, 0], [0.25, 0.37, 0.38], cream);
  m.rod([-0.99, 1.94, 0], [-1.26, 1.72, 0], 0.17, 0.08, coffee);
  m.ball([0.78, 1.65, 0], [0.45, 0.56, 0.47], cream);
  for (const side of [-1, 1]) {
    const z = side * 0.26;
    const back = -0.71 + side * 0.11, front = 0.66 - side * 0.09;
    m.ball([-0.69, 1.59, z], [0.42, 0.55, 0.24], chestnut);
    m.ball([0.6, 1.59, z], [0.37, 0.54, 0.24], 0xb26c39);
    // The back legs bend forward at the stifle and back out at the hock.
    m.rod([-0.67, 1.65, z], [back + 0.22, 1.04, z], 0.3, 0.163, chestnut);
    m.rod([back + 0.22, 1.04, z], [back - 0.12, 0.7, z], 0.16, 0.107, 0x70422c);
    m.rod([0.65, 1.55, z], [front - 0.05, 0.7, z], 0.226, 0.1, chestnut);
    for (const x of [back, front]) {
      const joint: Vec = [x - (x < 0 ? 0.12 : 0.05), 0.7, z];
      m.ball(joint, [0.124, 0.133, 0.116], coffee, 0);
      m.rod(joint, [x, 0.16, z], 0.095, 0.072, coffee);
      m.rod([x - 0.03, 0.32, z], [x, 0.11, z], 0.089, 0.103, cream);
      m.ball([x + 0.04, 0.08, z], [0.159, 0.11, 0.12], dark, 0);
    }
  }
  return m;
}

function antler(m: Model, side: number) {
  const base: Vec = [0.08, 0.19, side * 0.14];
  const brow: Vec = [-0.04, 0.48, side * 0.29];
  const fork: Vec = [-0.46, 0.82, side * 0.55];
  const crown: Vec = [-0.53, 1.18, side * 0.68];
  const horn = 0x85512f, ivory = 0xffd595;
  m.rod(base, brow, 0.095, 0.075, coffee);
  m.rod(brow, fork, 0.078, 0.064, horn);
  m.rod(fork, crown, 0.067, 0.05, 0xb17440);
  m.rod(brow, [0.33, 0.54, side * 0.39], 0.051, 0.038, horn);
  m.rod([0.33, 0.54, side * 0.39], [0.44, 0.76, side * 0.38], 0.04, 0.01, ivory);
  m.rod(fork, [-0.12, 1.14, side * 0.57], 0.044, 0.018, 0xdeae71);
  for (const i of [-1, 0, 1]) {
    const tine: Vec = [crown[0] + 0.21 * i, 1.36 - 0.08 * Math.abs(i), side * (0.76 + i * 0.035)];
    m.rod(crown, tine, 0.048, 0.04, 0xc58d53, 6);
    m.rod(tine, [tine[0] + 0.085 * i, tine[1] + 0.19, side * 0.73], 0.04, 0.006, ivory, 6);
  }
}

export function grazingReindeer(material: THREE.Material) {
  const group = new THREE.Group();
  const ruff = new Model(), face = new Model(), chin = new Model();
  ruff.rod([0, 0, 0], [1.18, 0, 0], 0.42, 0.225, 0x9c6339);
  ruff.rod([0.06, -0.17, 0], [1.18, -0.1, 0], 0.37, 0.18, cream);
  ruff.rod([0.62, 0, 0], [0.75, 0, 0], 0.397, 0.37, 0xc31927, 14);
  ruff.ball([0.7, -0.438, 0], [0.103, 0.12, 0.105], 0xffb111);
  face.ball([0.11, 0, 0], [0.44, 0.34, 0.294], chestnut);
  face.rod([0.26, -0.025, 0], [0.79, -0.045, 0], 0.234, 0.153, 0xbb7741);
  face.ball([0.74, -0.067, 0], [0.219, 0.17, 0.19], cream);
  face.ball([0.886, -0.015, 0], [0.122, 0.113, 0.18], dark);
  chin.ball([0.29, 0, 0], [0.34, 0.08, 0.137], 0xffe4b3);
  for (const side of [-1, 1]) {
    face.rod([-0.05, 0.07, side * 0.17], [-0.34, 0.29, side * 0.59], 0.132, 0.02, coffee);
    face.rod([-0.1, 0.14, side * 0.31], [-0.31, 0.29, side * 0.567], 0.087, 0.01, 0xf49e7c);
    face.ball([0.26, 0.047, side * 0.249], [0.129, 0.11, 0.046], 0xe6b477);
    face.ball([0.27, 0.057, side * 0.278], [0.072, 0.08, 0.038], dark);
    face.ball([0.295, 0.086, side * 0.312], [0.018, 0.021, 0.01], white, 0);
    antler(face, side);
  }
  const neck = part(ruff, material), head = part(face, material), jaw = part(chin, material);
  const poll = new THREE.Group();
  group.add(part(reindeerBody(), material), neck);
  neck.position.set(0.73, 1.75, 0);
  neck.add(poll);
  poll.position.x = 1.18;
  poll.add(head);
  head.add(jaw);
  jaw.position.set(0.26, -0.2, 0);
  return {
    group,
    pose(time: number, startledAt: number | undefined, side: number) {
      const age = startledAt === undefined ? -1 : time - startledAt;
      const lift = THREE.MathUtils.smoothstep(age, 0, 0.19);
      const glance = THREE.MathUtils.smoothstep(age, 0.064, 0.27);
      const chew = Math.sin(time * 15);
      neck.rotation.z = THREE.MathUtils.lerp(-0.835 + 0.031 * Math.sin(time * 3), 0.89, lift);
      // Cancel the neck rotation at the skull so the muzzle can turn independently.
      poll.rotation.z = -neck.rotation.z;
      head.rotation.set(
        0,
        -side * 0.74 * glance,
        THREE.MathUtils.lerp(-0.82 + 0.021 * chew, -0.17, lift),
        'YZX',
      );
      jaw.rotation.z = -0.046 + 0.055 * chew * (1 - lift) - 0.15 * lift;
    },
  };
}

// A tricolour mountain dog. Keep a white blaze, bib and socks legible
// against the dark saddle even when the dog is still across the run.
const coat = 0x202337, tan = 0xd3772e;
const stride = 5.4;
const segment = 0.595;
const stance = 0.19;

// Reveal prints at footfall, in one draw call. Each leg's offset is the
// fraction of the stride by which it leads the first leg.
export function footprints(
  kind: Crossing['kind'],
  legs: { offset: number; x: number; z: number }[],
  stride: number,
  stance: number,
) {
  const yeti = kind === 'yeti';
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#85a4cc';
  ctx.shadowColor = '#ffffff';
  ctx.shadowOffsetY = 3;
  ctx.beginPath();
  ctx.ellipse(21, 32, yeti ? 17 : 13, yeti ? 21 : 16, 0, 0, Math.PI * 2);
  if (yeti) ctx.ellipse(32, 32, 12, 25, 0, 0, Math.PI * 2);
  ctx.fill();
  const toes = yeti ? [[48, 12], [52, 25], [52, 39], [48, 52]] : [[36, 11], [47, 24], [47, 40], [36, 53]];
  for (const [x, y] of toes) {
    ctx.beginPath();
    ctx.ellipse(x, y, 8, 6, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const material = new THREE.MeshBasicMaterial({ map, transparent: true, opacity: 0.66, depthWrite: false });
  const steps: { at: number; x: number; z: number }[] = [];
  const cycles = Math.ceil(halfWidth / stride);
  for (let i = -cycles; i <= cycles; i++) {
    for (const leg of legs) {
      const at = (i - leg.offset) * stride;
      const x = at + leg.x + stance * stride / 2 + (yeti ? 0.29 : 0.042);
      if (Math.abs(x) < halfWidth - 4) steps.push({ at, x, z: leg.z });
    }
  }
  steps.sort((a, b) => a.at - b.at);
  const mark = yeti ? new THREE.PlaneGeometry(1.92, 1.24) : new THREE.PlaneGeometry(0.41, 0.34);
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

function dogLeg(front: boolean, side: number, material: THREE.Material) {
  const upper = new Model(), lower = new Model();
  upper.ball([0, -0.09, 0], [front ? 0.184 : 0.249, 0.31, 0.16], coat);
  upper.rod([0, 0, 0], [0, -segment, 0], front ? 0.151 : 0.182, 0.091, tan);
  upper.ball([0, -segment, 0], [0.103, 0.1, 0.108], tan, 0);
  lower.rod([0, 0, 0], [0, -segment * 0.6, 0], 0.096, 0.07, tan);
  lower.rod([0, -segment * 0.55, 0], [0, -segment, 0], 0.08, 0.09, white);
  const hip = part(upper, material), knee = part(lower, material);
  const paw = new Model();
  paw.ball([0.042, 0, 0], [0.153, 0.096, 0.114], white);
  const foot = part(paw, material);
  hip.add(knee);
  knee.position.y = -segment;
  knee.add(foot);
  foot.position.y = -segment;
  const offset = (front ? 0 : 0.5) + side * 0.054;
  const x = front ? 0.54 : -0.58, z = side * 0.204;
  return {
    hip,
    x,
    z,
    offset,
    pose(phase: number, height: number, tilt: number) {
      const cycle = (phase + offset + 1) % 1;
      const swing = Math.max(0, (cycle - stance) / (1 - stance)) * Math.PI;
      // During stance the paw travels backwards exactly as far as the dog
      // advances. Solve both limb angles from the paw's target on the snow.
      const contact = (0.5 * stance - cycle) * stride;
      const dx = cycle < stance
        ? contact
        : -0.5 * stance * stride * Math.cos(swing) - 0.38 * Math.sin(2 * swing);
      const y = height + x * Math.sin(tilt);
      const drop = y - 0.085 - 0.38 * Math.sin(swing) ** 2;
      const angle = Math.atan2(dx, drop);
      const bend = Math.acos(Math.min(1, Math.hypot(dx, drop) / (2 * segment))) * (front ? -1 : 1);
      hip.position.set(x, y, z);
      hip.rotation.z = angle + bend;
      knee.rotation.z = -2 * bend;
      foot.rotation.z = bend - angle - 0.28 * Math.sin(swing);
    },
  };
}

export function runningDog(material: THREE.Material) {
  const group = new THREE.Group();
  const torso = new Model(), face = new Model(), chin = new Model(), brush = new Model();
  torso.ball([-0.09, 0.09, 0], [0.892, 0.361, 0.341], coat);
  torso.ball([0.423, 0.053, 0], [0.508, 0.455, 0.397], coat);
  torso.ball([0.685, 0.072, 0], [0.35, 0.423, 0.346], white);
  torso.rod([0.53, 0.105, 0], [0.864, 0.423, 0], 0.36, 0.26, coat);
  torso.rod([0.68, 0.265, 0], [0.8, 0.37, 0], 0.369, 0.343, 0xf32923, 12);
  torso.ball([1.023, 0.163, 0], [0.025, 0.089, 0.088], 0xffbd12);
  face.ball([0.07, 0.013, 0], [0.36, 0.327, 0.31], coat);
  face.ball([0.302, 0.073, 0], [0.099, 0.253, 0.096], white);
  face.ball([0.353, -0.062, 0], [0.228, 0.158, 0.224], white);
  face.ball([0.515, -0.012, 0], [0.11, 0.091, 0.149], dark);
  for (const side of [-1, 1]) {
    face.ball([0.223, -0.082, side * 0.204], [0.132, 0.116, 0.086], tan);
    face.ball([0.25, 0.135, side * 0.199], [0.088, 0.066, 0.068], tan);
    face.ball([0.277, 0.058, side * 0.215], [0.067, 0.071, 0.048], dark);
    face.ball([0.301, 0.082, side * 0.253], [0.019, 0.019, 0.014], white, 0);
  }
  chin.ball([0.157, 0, 0], [0.193, 0.07, 0.161], white);
  chin.ball([0.177, 0.046, 0], [0.188, 0.047, 0.168], dark);
  chin.ball([0.308, 0.06, 0], [0.125, 0.038, 0.128], 0xff616e);
  chin.ball([0.408, 0.016, 0], [0.052, 0.083, 0.103], 0xff616e);
  brush.rod([0, 0, 0], [-0.54, 0.244, 0], 0.123, 0.174, coat);
  brush.rod([-0.53, 0.23, 0], [-0.805, 0.57, 0], 0.181, 0.13, coat);
  brush.rod([-0.78, 0.544, 0], [-0.889, 0.86, 0], 0.139, 0.027, white);
  const body = part(torso, material), head = part(face, material);
  const jaw = part(chin, material), tail = part(brush, material);
  group.add(body);
  body.add(head, tail);
  head.position.set(0.919, 0.485, 0);
  head.add(jaw);
  jaw.position.set(0.154, -0.193, 0);
  tail.position.set(-0.824, 0.18, 0);
  const ears = [-1, 1].map((side) => {
    const flap = new Model();
    flap.rod([0, 0, 0], [-0.177, -0.245, 0], 0.105, 0.13, 0x141628);
    flap.ball([-0.168, -0.237, 0], [0.132, 0.141, 0.1], 0x141628);
    const ear = part(flap, material);
    ear.position.set(-0.02, 0.179, side * 0.258);
    head.add(ear);
    return ear;
  });
  const legs = [true, false].flatMap((front) => [-1, 1].map((side) => dogLeg(front, side, material)));
  for (const leg of legs) group.add(leg.hip);
  const { tracks, showTracks } = footprints('dog', legs, stride, stance);
  return {
    group,
    tracks,
    pose(dog: Crossing, time: number) {
      // Clear the piste fence on entry. Keep looking along the traverse.
      const fence = (Math.abs(dog.x) - halfWidth - 0.84) / 5.5;
      group.position.y += 2.08 * Math.max(0, 1 - fence * fence);
      const travel = dog.x * dog.direction / stride;
      const phase = travel - Math.floor(travel);
      const beat = 2 * Math.PI * (phase - stance / 2);
      const height = 0.978 - 0.093 * Math.cos(beat * 2);
      const tilt = -0.09 * Math.cos(beat);
      const age = time - dog.calledAt;
      const bark = age < 0.23 ? Math.sin(age / 0.23 * Math.PI) : 0;
      body.position.y = height;
      body.rotation.z = tilt;
      head.rotation.z = 0.044 * Math.sin(beat) + 0.18 * bark - tilt;
      jaw.rotation.z = -0.19 - 0.37 * bark - 0.047 * Math.sin(beat);
      tail.rotation.set(0, 0.33 * Math.cos(beat), 0.21 + 0.255 * Math.sin(beat));
      ears[0].rotation.z = -0.62 + 0.34 * Math.cos(beat);
      ears[1].rotation.z = -0.62 + 0.34 * Math.cos(beat + 0.62);
      for (const leg of legs) leg.pose(phase, height, tilt);
      showTracks(dog, group.position.z);
    },
  };
}
