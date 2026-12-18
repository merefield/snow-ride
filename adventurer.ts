import THREE from './deps_client.ts';
import { chopDistance, gruntDistance } from './course.ts';
import { Model, part, type Vec } from './models.ts';

const ink = 0x20273d, boots = 0x572e21, tan = 0xe48d37, gold = 0xffbd22, cream = 0xffedc4;
const red = 0xef3021, plaid = 0x841933, pine = 0x17624f, hair = 0x6a2b18;
const hipX = -0.52, hipY = 1.37, block = 1.41;
const smooth = THREE.MathUtils.smoothstep;

// The chopping block and the log ends face uphill, towards the camera.
function woodpile() {
  const m = new Model();
  for (let row = 0; row < 3; row++) {
    for (let i = 0; i < 3 - row; i++) {
      const x = -1.82 + (i - 1 + row / 2) * 0.49, y = 0.22 + row * 0.417;
      const end = 0.49 + 0.11 * Math.sin(i * 6.6 + row * 4);
      m.rod([x, y, -0.83], [x, y, end], 0.25, 0.248, i % 2 ? 0x8b4723 : boots, 10);
      m.rod([x, y, end], [x, y, end + 0.01], 0.213, 0.21, 0xffca77, 10);
      m.rod([x, y, end + 0.01], [x, y, end + 0.02], 0.125, 0.125, tan);
      m.rod([x, y, end + 0.02], [x, y, end + 0.03], 0.096, 0.096, 0xffc173);
      if (row === 2) m.ball([x, y + 0.189, -0.14], [0.245, 0.124, 0.71], 0xf1f7ff);
    }
  }
  m.rod([block, -0.08, 0], [block, 0.78, 0], 0.633, 0.552, 0x86451f, 12);
  m.rod([block, 0.78, 0], [block, 0.8, 0], 0.505, 0.504, 0xf7b55f, 12);
  for (let i = 0; i < 12; i++) {
    const angle = i * Math.PI / 6;
    const x = Math.cos(angle), z = Math.sin(angle);
    m.rod([block + x * 0.59, 0, z * 0.59], [block + x * 0.53, 0.76, z * 0.53], 0.077, 0.036, boots, 5);
    m.box([block + 0.89 * x, 0.025, 0.78 * z], [0.118, 0.045, 0.086], i % 3 ? tan : cream);
  }
  return m;
}

function bootsAndLegs() {
  const m = new Model();
  for (const side of [-1, 1]) {
    const x = hipX - side * 0.24, z = 0.37 * side;
    m.box([x + 0.08, 0.069, z], [0.69, 0.13, 0.41], ink);
    m.ball([x + 0.1, 0.185, z], [0.379, 0.194, 0.23], boots);
    m.rod([x, 0.15, z], [x, 0.57, z], 0.22, 0.217, boots);
    for (const y of [0.3, 0.39]) m.box([x + 0.206, y, z], [0.06, 0.044, 0.281], gold);
    m.rod([x, 0.47, z], [x, 0.58, z], 0.237, 0.24, cream);
    const knee: Vec = [x + 0.195, 0.85, z * 0.87];
    m.rod([x, 0.545, z], knee, 0.218, 0.234, ink);
    m.ball(knee, [0.237, 0.224, 0.235], ink, 0);
    m.rod(knee, [hipX, hipY, 0.215 * side], 0.227, 0.268, ink);
  }
  m.ball([hipX, hipY - 0.08, 0], [0.418, 0.244, 0.495], ink);
  return m;
}

function flannelAndPack() {
  const m = new Model();
  // Woven checks wrap around the jacket. The pack, straps and sleeping
  // mat all move with the shoulders as he leans over the block.
  const point = (row: number, col: number): Vec => {
    const a = col * Math.PI / 8;
    return [0.43 * Math.cos(a), row * 0.201, (0.475 + row * 0.017) * Math.sin(a)];
  };
  for (let row = 0; row < 5; row++) {
    for (let col = 0; col < 16; col++) {
      const color = row % 2 ? (col % 2 ? 0x471e34 : plaid) : (col % 2 ? plaid : red);
      const a = point(row, col), b = point(row, col + 1);
      const c = point(row + 1, col + 1), d = point(row + 1, col);
      m.triangle(a, d, b, color);
      m.triangle(b, d, c, color);
    }
  }
  m.ball([0, 0.985, 0], [0.441, 0.211, 0.591], red);
  m.rod([0, -0.02, 0], [0, 0.09, 0], 0.49, 0.49, boots, 16);
  m.box([0.482, 0.043, 0], [0.068, 0.135, 0.231], gold);
  m.ball([-0.65, 0.552, 0], [0.399, 0.61, 0.547], pine);
  m.rod([-0.711, 1.074, -0.622], [-0.711, 1.074, 0.622], 0.225, 0.225, 0x009baf, 14);
  for (const side of [-1, 1]) {
    const z = side * 0.33;
    m.rod([0.24, 0.44, z], [0.322, 1.02, z], 0.08, 0.096, pine);
    m.rod([-0.71, 1.074, z], [-0.71, 1.074, z * 1.27], 0.234, 0.234, boots, 14);
    m.ball([-0.654, 0.443, 1.48 * z], [0.247, 0.255, 0.117], 0x2b9370);
    m.box([-0.65, 0.515, z * 1.81], [0.373, 0.069, 0.051], tan);
  }
  m.rod([-0.711, 1.074, 0.622], [-0.711, 1.074, 0.636], 0.154, 0.154, 0x075674);
  m.ball([0, 1.116, 0], [0.478, 0.196, 0.567], gold);
  return m;
}

function face() {
  const m = new Model();
  m.ball([0, 0, 0], [0.485, 0.505, 0.471], 0xec9c6d, 2);
  m.ball([0.014, -0.267, 0], [0.493, 0.383, 0.508], hair);
  for (const side of [-1, 1]) {
    const z = side * 0.25;
    m.ball([0.388, 0.014, z], [0.087, 0.076, 0.094], cream);
    m.ball([0.448, 0.01, z], [0.055, 0.057, 0.051], ink);
    m.rod([0.459, 0.073, 0.41 * z], [0.33, 0.167, 1.54 * z], 0.04, 0.061, boots);
    m.ball([0.379, -0.173, 0.92 * z], [0.156, 0.091, 0.163], 0x9f431d);
    m.rod([0.51, -0.142, 0], [0.451, -0.214, z], 0.079, 0.064, 0x9f431d);
    m.ball([-0.065, -0.019, side * 0.46], [0.185, 0.231, 0.109], boots);
  }
  m.ball([0.498, -0.068, 0], [0.153, 0.111, 0.132], 0xff8055);
  m.ball([-0.055, 0.282, 0], [0.526, 0.454, 0.515], gold, 2);
  m.rod([0, 0.201, 0], [0, 0.404, 0], 0.55, 0.543, gold, 18);
  m.rod([0, 0.253, 0], [0, 0.302, 0], 0.557, 0.557, red, 18);
  m.box([0.54, 0.305, 0], [0.054, 0.151, 0.178], cream);
  m.box([0.57, 0.312, 0], [0.018, 0.088, 0.104], pine);
  return m;
}

function splittingAxe() {
  const m = new Model();
  m.rod([-0.239, 0, 0], [1.291, 0, 0], 0.066, 0.083, tan, 9);
  m.rod([-0.245, 0, 0], [-0.168, 0, 0], 0.098, 0.082, boots);
  m.rod([0.9, 0, 0], [1.124, 0, 0], 0.091, 0.098, ink);
  m.box([1.165, 0.051, 0], [0.25, 0.398, 0.349], red);
  // The wedge narrows across the handle and flares out along the cutting edge.
  for (const side of [-1, 1]) {
    const a: Vec = [1.165 + side * 0.125, -0.126, -0.17];
    const b: Vec = [a[0], a[1], 0.17];
    const c: Vec = [1.165 + side * 0.041, -0.32, 0.277];
    const d: Vec = [c[0], c[1], -0.277];
    m.triangle(a, b, c, ink);
    m.triangle(a, c, d, ink);
    m.triangle(c, d, [1.165, -0.425, -0.298], 0xcbe9fb);
    m.triangle(c, [1.165, -0.425, -0.298], [1.165, -0.425, 0.298], 0xcbe9fb);
    const heel: Vec = [1.04, -0.126, side * 0.17];
    const left: Vec = [1.124, -0.32, side * 0.277], right: Vec = [1.206, -0.32, side * 0.277];
    m.triangle(heel, [1.29, -0.126, side * 0.17], right, ink);
    m.triangle(heel, right, left, ink);
    m.triangle(left, right, [1.165, -0.425, side * 0.298], 0xcbe9fb);
  }
  for (const x of [0, 0.333]) {
    m.ball([x, 0, 0], [0.161, 0.189, 0.193], gold);
    m.ball([x - 0.04, 0.129, 0.101], [0.107, 0.097, 0.086], tan, 0);
  }
  return m;
}

const down = new THREE.Vector3(0, -1, 0);
const bone = 0.71;

function sleeve(side: number, material: THREE.Material, group: THREE.Group) {
  const upper = new Model(), lower = new Model();
  upper.ball([0, 0, 0], [0.254, 0.257, 0.247], red);
  upper.rod([0, 0, 0], [0, -bone, 0], 0.244, 0.195, red);
  upper.rod([0, -0.228, 0], [0, -0.365, 0], 0.24, 0.224, plaid);
  lower.ball([0, 0, 0], [0.21, 0.211, 0.21], red);
  lower.rod([0, 0, 0], [0, -0.55, 0], 0.209, 0.157, red);
  lower.rod([0, -0.43, 0], [0, -0.613, 0], 0.179, 0.168, ink);
  const shoulder = part(upper, material), elbow = part(lower, material);
  group.add(shoulder, elbow);

  // Anchor the mitts to the shaft. The two equal arm segments meet in
  // a plane perpendicular to the shoulder-to-hand vector.
  const hand = new THREE.Vector3(), reach = new THREE.Vector3(), bend = new THREE.Vector3();
  return (body: THREE.Mesh, axe: THREE.Mesh) => {
    const start = shoulder.position.set(0, 0.962, side * 0.506);
    start.applyQuaternion(body.quaternion).add(body.position);
    hand.set(side === 1 ? 0 : 0.333, 0, side * 0.06).applyQuaternion(axe.quaternion).add(axe.position);
    reach.subVectors(hand, start);
    const offset = Math.sqrt(Math.max(0, bone ** 2 - reach.lengthSq() / 4));
    bend.set(-0.24, -1, side * 0.595).projectOnPlane(reach).setLength(offset);
    elbow.position.lerpVectors(start, hand, 0.5).add(bend);
    shoulder.quaternion.setFromUnitVectors(down, reach.subVectors(elbow.position, start).normalize());
    elbow.quaternion.setFromUnitVectors(down, reach.subVectors(hand, elbow.position).normalize());
  };
}

function firewood(material: THREE.Material, group: THREE.Group) {
  const halves = [-1, 1].map((side) => {
    const m = new Model();
    const start = side === 1 ? 0 : Math.PI;
    m.part(new THREE.CylinderGeometry(0.32, 0.336, 0.68, 8, 1, false, start, Math.PI), boots, [0, 0, 0]);
    m.part(new THREE.CylinderGeometry(0.284, 0.284, 0.012, 8, 1, false, start, Math.PI), tan, [0, 0.34, 0]);
    m.box([side * 0.014, 0, 0], [0.024, 0.669, 0.61], 0xffcf82);
    const log = part(m, material);
    group.add(log);
    return { log, side };
  });
  const chip = new Model();
  chip.box([0, 0, 0], [0.163, 0.053, 0.071], 0xffce77);
  const chips = new THREE.InstancedMesh(chip.build(), material, 14);
  const pose = new THREE.Object3D();
  chips.frustumCulled = false;
  group.add(chips);
  return (age: number) => {
    // Both halves kick up clear of the stump, then fall onto their bark.
    const fall = Math.max(0, Math.min(1, age / 0.46));
    const spread = 1 - (1 - fall) ** 2;
    const height = 1.14 + 0.89 * fall - 1.695 * fall ** 2;
    for (const { log, side } of halves) {
      log.position.set(block + side * spread, height, 0);
      log.rotation.z = -side * Math.PI / 2 * fall;
    }
    chips.visible = age > 0 && age < 0.72;
    if (!chips.visible) return;
    for (let i = 0; i < chips.count; i++) {
      const x = block + age * (1.6 + i % 4) * Math.cos(2.4 * i);
      const y = 1.39 + (2.3 + i % 5) * age - 12 * age ** 2;
      pose.position.set(x, y, age * 3.6 * Math.sin(2.4 * i));
      pose.rotation.set(age * 21, i, age * 14 + i * 3);
      pose.updateMatrix();
      chips.setMatrixAt(i, pose.matrix);
    }
    chips.instanceMatrix.needsUpdate = true;
  };
}

export function logSplitter(material: THREE.Material) {
  const group = new THREE.Group();
  const body = part(flannelAndPack(), material), head = part(face(), material);
  body.position.set(hipX, hipY, 0);
  head.position.set(0.038, 1.653, 0);
  const lips = new Model();
  lips.ball([0, 0, 0], [0.072, 0.106, 0.14], 0x381125);
  const mouth = part(lips, material);
  mouth.position.set(0.472, -0.282, 0);
  head.add(mouth);
  body.add(head);
  const axe = part(splittingAxe(), material);
  group.add(part(bootsAndLegs(), material), body, axe, part(woodpile(), material));
  const split = firewood(material, group);
  const arms = [-1, 1].map((side) => sleeve(side, material, group));
  return {
    group,
    pose(ahead: number, speed: number, reaction: number, facing: number, dx: number) {
      group.scale.x = facing;
      const age = (chopDistance - ahead) / speed;
      const lift = smooth(age, -1.34, -0.51);
      const strike = Math.min(1, Math.max(0, 1 + age / 0.36)) ** 2;
      const follow = smooth(age, 0, 0.087);
      // Look up between the split and the grunt, before a close pass
      // takes the face outside the narrower view on portrait phones.
      const notice = reaction > 0 ? 1 : 1 - smooth(Math.abs(dx), 10, 12);
      const glare = notice * (1 - smooth(ahead, gruntDistance, chopDistance));
      body.rotation.z = -0.145 + 0.19 * lift - 0.576 * strike + 0.27 * glare;
      const look = THREE.MathUtils.clamp(Math.atan2(Math.max(3, ahead), dx * facing), 0.89, 1.85);
      head.rotation.set(
        0,
        -0.234 - (look - 0.234) * glare,
        -0.27 - 0.12 * strike - body.rotation.z + 0.41 * glare,
        'ZYX',
      );
      mouth.scale.y = 0.19 + 1.06 * smooth(reaction, 0, 0.089) * (1 - smooth(reaction, 0.154, 0.297));
      const reach = 0.374 - 0.14 * strike + 0.265 * Math.sin(Math.PI * strike);
      axe.position.set(reach, 2.08 + 0.9 * lift - 1.236 * strike - 0.166 * follow, 0);
      axe.rotation.z = 0.741 + 0.927 * lift - 1.726 * strike - 0.28 * follow;
      for (const pose of arms) pose(body, axe);
      split(age);
    },
  };
}
