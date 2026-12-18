import THREE from './deps_client.ts';
import { heightAt, type Snowball, snowballRadius } from './course.ts';
import { Model, part, type Vec } from './models.ts';
import { seededRandom } from './random.ts';

const navy = 0x162845, cream = 0xfff8db, red = 0xf12d35, gold = 0xffb012, teal = 0x00cec2;
const hip = 1.43;

// Model both figures looking along +X. Turn the whole pose around for a
// leftward push, keeping the child between the parent and the ball.
function face(child: boolean, hat: number) {
  const m = new Model();
  const skin = child ? 0xffc498 : 0xeaa072, hair = child ? 0xad4d1c : 0x52271d;
  m.ball([-0.1, 0.03, 0], [0.436, 0.487, 0.483], hair);
  m.ball([0.052, 0, 0], [0.465, 0.495, 0.467], skin, 2);
  if (!child) {
    m.ball([0.101, -0.25, 0], [0.446, 0.356, 0.465], hair);
    m.ball([0.356, -0.26, 0], [0.197, 0.085, 0.222], cream);
    m.rod([0.5, 0.06, -0.18], [0.5, 0.06, 0.18], 0.046, 0.046, navy);
  } else {
    m.ball([0.466, -0.204, 0], [0.038, 0.078, 0.13], 0x86233a);
  }
  m.ball([0.486, -0.062, 0], [0.121, 0.096, 0.108], 0xfd956e);
  for (const side of [-1, 1]) {
    m.ball([-0.08, -0.04, 0.445 * side], [0.118, 0.144, 0.088], skin);
    if (child) {
      m.ball([0.291, -0.12, 0.356 * side], [0.108, 0.062, 0.045], 0xfa7864);
      m.ball([0.403, 0.049, 0.286 * side], [0.062, 0.092, 0.058], navy);
      m.ball([0.427, 0.083, 0.33 * side], [0.018, 0.026, 0.019], cream, 0);
      m.ball([0.22, 0.183, 0.349 * side], [0.147, 0.147, 0.099], hair);
    } else {
      m.rod([-0.142, 0.1, 0.47 * side], [0.417, 0.076, 0.386 * side], 0.041, 0.058, navy);
      m.ball([0.392, 0.058, 0.266 * side], [0.128, 0.137, 0.215], navy);
      m.ball([0.434, 0.071, 0.28 * side], [0.099, 0.1, 0.181], 0x216ba5);
      m.rod([0.457, 0.087, 0.446 * side], [0.498, 0.144, 0.344 * side], 0.011, 0.018, cream);
      m.ball([0.477, -0.173, 0.102 * side], [0.108, 0.078, 0.17], hair);
    }
  }
  m.ball([-0.067, 0.314, 0], [0.514, 0.434, 0.512], hat, 2);
  m.rod([0, 0.17, 0], [0, 0.39, 0], 0.544, 0.54, hat, 20);
  for (const y of [0.207, 0.312]) {
    m.rod([0, y, 0], [0, y + 0.042, 0], 0.55, 0.55, cream, 20);
  }
  m.ball([-0.175, 0.798, 0], [0.174, 0.165, 0.17], child ? red : gold);
  return m;
}

function scarfTail(color: number) {
  const m = new Model();
  const point = (t: number): Vec => [-1.42 * t, -0.36 * t - 0.09 * Math.sin(5 * t), 0];
  for (let i = 0; i < 14; i++) {
    const a = point(i / 14), b = point((i + 1) / 14);
    const angle = Math.atan2(a[1] - b[1], a[0] - b[0]);
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    m.part(
      new THREE.BoxGeometry(length + 0.027, 0.235, 0.101).rotateZ(angle),
      i === 10 || i === 12 ? cream : color,
      point((i + 0.5) / 14),
    );
  }
  for (let i = -2; i <= 2; i++) {
    const y = point(1)[1] + i * 0.049;
    m.rod([-1.405, y, 0], [-1.57, y - 0.063, 0], 0.021, 0.015, color, 5);
  }
  return m;
}

function bundledUp(child: boolean, material: THREE.Material) {
  const coat = child ? gold : 0x126cec, trim = child ? 0xff6224 : 0x0b45a3;
  const pants = child ? 0x822985 : navy, scarf = child ? teal : red;
  const mitt = child ? red : gold;
  const group = new THREE.Group();
  const legs = new Model(), jacket = new Model();
  for (const side of [-1, 1]) {
    const x = side * (child ? 0.35 : 0.245), z = side * 0.26;
    legs.ball([x + 0.076, 0.146, z], [0.346, 0.151, 0.195], navy);
    legs.box([x + 0.072, 0.057, z], [0.614, 0.095, 0.356], 0x35223a);
    legs.rod([x, 0.15, z], [x, 0.49, z], 0.183, 0.212, trim);
    legs.rod([x, 0.34, z], [x, 0.42, z], 0.21, 0.216, cream);
    const knee: Vec = [0.136 + x * 0.6, 0.81, z];
    legs.rod([x, 0.46, z], knee, 0.229, 0.199, pants);
    legs.ball(knee, [0.213, 0.204, 0.213], pants, 0);
    legs.rod(knee, [0, hip, 0.21 * side], 0.209, 0.254, pants);
  }
  legs.ball([0, hip - 0.079, 0], [0.406, 0.225, 0.486], pants);
  for (let row = 0; row < 4; row++) {
    jacket.ball([0, 0.072 + 0.287 * row, 0], [0.456, 0.308, 0.536], row === 0 ? trim : coat);
  }
  jacket.rod([0.442, 0, 0], [0.442, 1, 0], 0.029, 0.029, navy);
  jacket.ball([0.454, 0.873, 0], [0.055, 0.085, 0.049], cream);
  jacket.ball([-0.161, 1.013, 0], [0.468, 0.271, 0.578], trim);
  jacket.ball([0, 1.117, 0], [0.544, 0.195, 0.578], scarf);
  jacket.ball([0, 1.228, 0], [0.51, 0.115, 0.558], scarf);
  const torso = part(jacket, material);
  torso.position.y = hip;
  group.add(part(legs, material), torso);
  const head = part(face(child, scarf), material);
  head.position.set(0.06, 1.66, 0);
  if (child) {
    group.scale.setScalar(0.704);
    head.scale.setScalar(1.15);
  }
  const tail = part(scarfTail(scarf), material);
  if (child) tail.scale.x = 0.79;
  tail.position.set(-0.375, 1.155, 0);
  torso.add(head, tail);
  const arms = [-1, 1].map((side) => {
    const sleeve = new Model(), cuff = new Model();
    sleeve.ball([0, 0, 0], [0.213, 0.217, 0.216], coat);
    sleeve.rod([0, 0, 0], [0, -0.53, 0], 0.218, 0.176, coat);
    sleeve.rod([0, -0.17, 0], [0, -0.274, 0], 0.212, 0.209, cream);
    cuff.ball([0, 0, 0], [0.186, 0.192, 0.186], coat);
    cuff.rod([0, 0, 0], [0, -0.44, 0], 0.188, 0.15, coat);
    cuff.rod([0, -0.328, 0], [0, -0.442, 0], 0.17, 0.169, trim);
    cuff.ball([0, -0.56, 0], [0.17, 0.21, 0.159], mitt);
    cuff.ball([0.114, -0.523, -0.05 * side], [0.108, 0.128, 0.099], mitt, 0);
    const shoulder = part(sleeve, material), elbow = part(cuff, material);
    shoulder.position.set(0, 0.882, side * 0.464);
    elbow.position.y = -0.53;
    shoulder.add(elbow);
    torso.add(shoulder);
    return { shoulder, elbow, side };
  });
  return {
    group,
    pose(age: number, time: number, dir: number) {
      const sway = Math.sin(time * 5 + (child ? 2 : 0));
      const push = THREE.MathUtils.smoothstep(age, -0.06, 0.12);
      const release = THREE.MathUtils.smoothstep(age, 0.12, 0.56);
      const effort = push - release;
      torso.rotation.z = child ? -0.28 - 0.15 * effort + 0.32 * release : -0.18 + 0.14 * release;
      head.rotation.z = -torso.rotation.z - (child ? 0.03 : 0.32) + 0.11 * release + 0.029 * sway;
      head.rotation.y = -dir * (0.21 + 0.14 * release);
      tail.rotation.z = 0.12 * sway - 0.218 * effort;
      for (const { shoulder, elbow, side } of arms) {
        const near = side === dir;
        shoulder.rotation.x = -side * 0.09;
        if (child) {
          shoulder.rotation.z = 1.07 + 0.83 * effort + release * (near ? -0.7 : 0.7 + 0.12 * sway);
          elbow.rotation.z = 0.88 - 0.737 * effort - 0.49 * release;
        } else {
          shoulder.rotation.z = near ? -0.19 + 0.042 * sway : 0.9 + 1.04 * release;
          elbow.rotation.z = near ? 0.6 : 0.355 + 0.5 * release;
        }
      }
    },
  };
}

function packedSnow() {
  const m = new Model(), r = snowballRadius;
  const random = seededRandom(639);
  m.ball([0, 0, 0], [r, r, r], 0xe5f3ff, 3);
  // Uneven clumps of loose snow and darker compacted patches make the
  // rotation visible against the white piste.
  for (let i = 0; i < 62; i++) {
    const a = random() * 2 * Math.PI, z = random() * 2 - 1;
    const size = 0.128 + random() * 0.182;
    const d = r - (i % 4 ? 0.38 : 0.58) * size, xy = d * Math.sqrt(1 - z * z);
    const center: Vec = [xy * Math.cos(a), xy * Math.sin(a), d * z];
    m.ball(center, [size, size * 0.72, size * 0.81], i % 4 ? 0xf7fcff : 0x95bbdf, 0);
  }
  return m;
}

function snowTrack() {
  const rows = 60;
  const strip = new THREE.PlaneGeometry(1, 1, 4, rows);
  const { position } = strip.attributes;
  const colors: number[] = [];
  const shades = [0xffffff, 0xa0bfdf, 0x88a9cd, 0xa0bfdf, 0xffffff].map((c) => new THREE.Color(c));
  for (let i = 0; i < position.count; i++) {
    const fade = Math.min(1, Math.floor(i / 5) / 3);
    colors.push(...shades[i % 5].toArray(), (0.53 + 0.13 * Math.sin(i * 41)) * fade);
  }
  strip.setAttribute('color', new THREE.Float32BufferAttribute(colors, 4));
  const track = new THREE.Mesh(
    strip,
    new THREE.MeshBasicMaterial({
      vertexColors: true,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  let previous: Snowball | undefined;
  function extend(ball: Snowball, travel: number) {
    if (ball !== previous) {
      previous = ball;
      for (let row = 0; row <= rows; row++) {
        const x = ball.startX + ball.direction * (row / 4 - 0.38);
        for (let i = 0; i < 5; i++) {
          const z = (i - 2) * (0.365 + 0.033 * Math.sin(row * 17 + i));
          position.setXYZ(5 * row + i, x, heightAt(x, ball.s - z) + 0.024, z);
        }
      }
      position.needsUpdate = true;
      strip.computeBoundingSphere();
    }
    strip.setDrawRange(0, Math.min(rows, Math.floor(travel * 4)) * 24);
  }
  return { track, extend };
}

export function snowballFamily(material: THREE.Material) {
  const group = new THREE.Group();
  const child = bundledUp(true, material), father = bundledUp(false, material);
  const sphere = part(packedSnow(), material);
  const { track, extend } = snowTrack();
  const flakes = new THREE.InstancedMesh(
    new THREE.DodecahedronGeometry(1, 0),
    new THREE.MeshLambertMaterial({ color: 0xf4faff }),
    28,
  );
  flakes.frustumCulled = false;
  const matrix = new THREE.Matrix4();
  group.add(father.group, child.group, sphere, track, flakes);
  return {
    group,
    pose(ball: Snowball, distance: number, time: number) {
      const { x, s, direction } = ball;
      const age = ball.pushAge(distance);
      const travel = Math.abs(x - ball.startX);
      group.position.z = distance - s;
      for (const figure of [father, child]) {
        const p = figure === father ? ball.father : ball.child;
        figure.group.position.set(p.x, heightAt(p.x, p.s), s - p.s);
        figure.group.rotation.y = direction > 0 ? 0 : Math.PI;
        figure.pose(age, time, direction);
      }
      sphere.position.set(x, heightAt(x, s) + snowballRadius - 0.032, 0);
      sphere.rotation.z = (ball.startX - x) / snowballRadius;
      extend(ball, travel);
      flakes.count = 0;
      for (let i = 0; i < 28; i++) {
        const phase = (travel / 3.3 + i * 0.618) % 1;
        if (phase * 3.3 > travel) continue;
        const dx = x - direction * (0.21 + phase * (1.8 + Math.sin(i)));
        const z = (i % 2 ? 1 : -1) * (0.47 + phase * (1.1 + 0.38 * Math.sin(i * 4)));
        const y = heightAt(dx, s - z) + 4 * phase * (1 - phase) * (0.45 + 0.21 * Math.cos(i));
        const size = (0.093 + 0.042 * Math.cos(i * 3)) * (1 - phase);
        flakes.setMatrixAt(flakes.count++, matrix.makeScale(size, size, size).setPosition(dx, y, z));
      }
      flakes.instanceMatrix.needsUpdate = true;
    },
  };
}
