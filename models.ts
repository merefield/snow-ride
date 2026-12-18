import THREE from './deps_client.ts';
import { seededRandom } from './random.ts';

export type Vec = [number, number, number];
const up = new THREE.Vector3(0, 1, 0);

// Bake the coloured parts of a prop into one geometry, so a whole tree,
// snowman or gift can be drawn (and instanced) in a single call.
export class Model {
  private positions: number[] = [];
  private colors: number[] = [];
  private normals: number[] = [];

  part(geometry: THREE.BufferGeometry, color: number, at: Vec, tilt = new THREE.Quaternion()) {
    geometry.applyQuaternion(tilt).translate(...at);
    const { position, normal } = geometry.attributes;
    const tint = new THREE.Color(color);
    for (let i = 0; i < (geometry.index?.count ?? position.count); i++) {
      const j = geometry.index ? geometry.index.getX(i) : i;
      this.positions.push(position.getX(j), position.getY(j), position.getZ(j));
      this.normals.push(normal.getX(j), normal.getY(j), normal.getZ(j));
      this.colors.push(tint.r, tint.g, tint.b);
    }
  }

  triangle(a: Vec, b: Vec, c: Vec, color: number) {
    const tint = new THREE.Color(color);
    const normal = THREE.Triangle.getNormal(
      new THREE.Vector3(...a),
      new THREE.Vector3(...b),
      new THREE.Vector3(...c),
      new THREE.Vector3(),
    );
    this.positions.push(...a, ...b, ...c);
    for (let i = 0; i < 3; i++) {
      this.colors.push(tint.r, tint.g, tint.b);
      this.normals.push(normal.x, normal.y, normal.z);
    }
  }

  box(at: Vec, size: Vec, color: number) {
    this.part(new THREE.BoxGeometry(...size), color, at);
  }

  ball(at: Vec, size: Vec, color: number, detail = 1) {
    this.part(new THREE.DodecahedronGeometry(1, detail).scale(...size), color, at);
  }

  rod(a: Vec, b: Vec, radius: number, top: number, color: number, sides = 8) {
    const start = new THREE.Vector3(...a);
    const end = new THREE.Vector3(...b);
    const axis = end.clone().sub(start);
    this.part(
      new THREE.CylinderGeometry(top, radius, axis.length(), sides),
      color,
      start.lerp(end, 0.5).toArray(),
      new THREE.Quaternion().setFromUnitVectors(up, axis.normalize()),
    );
  }

  build() {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(this.colors, 3));
    geometry.setAttribute('normal', new THREE.Float32BufferAttribute(this.normals, 3));
    return geometry;
  }
}

export function part(model: Model, material: THREE.Material) {
  const mesh = new THREE.Mesh(model.build(), material);
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}

/** Irregular whorls of drooping boughs with individual overhanging snow caps. */
export function fir(seed: number) {
  const random = seededRandom(seed);
  const tree = new Model();
  const height = 11.8 + random() * 2.8;
  const radius = 2.25 + random() * 0.48;
  const snow = 0.64 + random() * 0.28;
  const layers = 11;
  const bark = 0x704537;
  tree.rod([0, -0.65, 0], [0, height, 0], 0.36, 0.045, bark, 9);
  tree.ball([0, 0.02, 0], [1.35, 0.39, 1.42], 0xe2ecff, 0);
  for (let i = 0; i < 8; i++) {
    const a = i * Math.PI / 4;
    const x = 0.32 * Math.cos(a), z = 0.32 * Math.sin(a);
    tree.rod([x, 0, z], [x * 0.8, 2 + random(), z * 0.8], 0.047, 0.025, 0x4b322e, 4);
  }
  for (let i = 0; i < layers; i++) {
    const t = i / layers;
    const y = 1.45 + t * (height - 1.65);
    const r = radius * Math.pow(1 - t, 0.74) + 0.12;
    const count = Math.round(10 - t * 4);
    const turn = random() * 6;
    for (let j = 0; j < count; j++) {
      const angle = turn + (j + random() * 0.32) * Math.PI * 2 / count;
      const dx = Math.cos(angle), dz = Math.sin(angle);
      const length = r * (0.79 + random() * 0.32);
      const width = length * 0.45;
      const offset = (random() - 0.5) * length * 0.24;
      const rise = Math.min(height - y, 1.25 + r * 0.4);
      const point = (along: number, side: number, h: number): Vec => [
        dx * along * length - dz * side * width,
        y + offset + h * rise,
        dz * along * length + dx * side * width,
      ];
      const root = point(0, 0, 0.98);
      const crest = point(0.6, 0, 0.44);
      const tip = point(1, 0, -0.12);
      const needles = random() < 0.45 ? 0x125057 : 0x146062;
      const capped = random() < snow || i === layers - 1;
      const cap = random() < 0.45 ? 0xe2edff : 0xf6faff;
      for (const side of [-1, 1]) {
        const wing = point(0.69, side, 0.04);
        const fringe = point(0.9, side * 0.52, -0.16);
        const base = point(0, 0, 0.08);

        tree.triangle(root, wing, crest, needles);
        tree.triangle(crest, wing, fringe, 0x0d4249);
        tree.triangle(crest, fringe, tip, needles);
        tree.triangle(wing, fringe, base, 0x0e3f48);
        tree.triangle(base, fringe, tip, 0x0b3740);
        // Project a smaller spray past the main branch on either side.
        tree.triangle(point(0.47, side * 0.34, 0.38), wing, point(0.84, side * 0.95, -0.14), 0x1c6565);
        if (capped) {
          const edge = point(0.63, side, 0.19);
          const lip = point(0.86, side * 0.56, 0.025 + random() * 0.065);
          const top = point(0.6, 0, 0.56);
          const end = point(0.99, 0, 0.015);
          tree.triangle(point(0, 0, 1.04), edge, top, cap);
          tree.triangle(top, edge, lip, cap);
          tree.triangle(top, lip, end, 0xf9faff);
          tree.triangle(wing, edge, lip, 0xc1d6f2);
          tree.triangle(lip, tip, end, 0xc8dcff);
        }
      }
    }
  }
  return tree.build();
}

export function gift() {
  const gift = new Model();
  const gold = 0xffb119, yellow = 0xffdf51;
  gift.box([0, 0.61, 0], [1.32, 1.22, 1.32], 0xf61a32);
  gift.box([0, 1.04, 0], [1.34, 0.08, 1.34], 0x99122c);
  gift.box([0, 1.2, 0], [1.43, 0.27, 1.43], 0xff3941);
  for (const side of [-1, 1]) {
    gift.box([side * 0.664, 0.52, 0], [0.02, 1.1, 0.25], gold);
    gift.box([0, 0.52, side * 0.664], [0.25, 1.1, 0.02], yellow);
    // A folded loop of gold foil, built as a curved strip.
    const curve = new THREE.CubicBezierCurve3(
      new THREE.Vector3(0, 1.42, 0),
      new THREE.Vector3(side * 0.66, 2.34, 0),
      new THREE.Vector3(side * 1.12, 1.26, 0),
      new THREE.Vector3(0, 1.39, 0),
    );
    const loop = curve.getPoints(14);
    for (let i = 0; i < loop.length - 1; i++) {
      const p = loop[i], q = loop[i + 1];
      gift.triangle([p.x, p.y, -0.15], [p.x, p.y, 0.15], [q.x, q.y, -0.15], yellow);
      gift.triangle([q.x, q.y, -0.15], [p.x, p.y, 0.15], [q.x, q.y, 0.15], yellow);
      gift.rod([p.x, p.y, 0.15], [q.x, q.y, 0.15], 0.022, 0.022, gold, 4);
    }
  }
  gift.box([0, 1.21, 0], [1.45, 0.29, 0.25], gold);
  gift.box([0, 1.22, 0], [0.25, 0.29, 1.45], yellow);
  gift.ball([0, 1.5, 0], [0.2, 0.16, 0.17], gold);
  return gift.build();
}

export function snowman() {
  const model = new Model();
  const coal = 0x192742, red = 0xff352a, white = 0xfffaf2;
  model.ball([0, 0.78, 0], [1.06, 1, 1.02], white, 2);
  model.ball([0, 1.96, 0], [0.83, 0.85, 0.82], white, 2);
  model.ball([0, 3.07, 0], [0.7, 0.7, 0.7], white, 2);
  for (const side of [-1, 1]) {
    model.ball([side * 0.256, 3.18, 0.645], [0.074, 0.092, 0.065], coal);
    model.ball([side * 0.256 - 0.013, 3.211, 0.709], [0.021, 0.021, 0.02], white, 0);
    model.ball([side * 0.4, 2.98, 0.56], [0.107, 0.06, 0.06], 0xff9078);
    const branch: Vec = [side * 1.46, 2.42, 0.14];
    model.rod([side * 0.63, 2.1, 0], branch, 0.072, 0.05, 0x5a342a);
    model.rod(branch, [side * 1.83, 2.81, 0.08], 0.06, 0.035, 0x50302b);
    model.rod(branch, [side * 1.95, 2.49, 0.21], 0.05, 0.015, 0x50302b);
    model.rod(branch, [side * 1.48, 2.74, 0.02], 0.05, 0.021, 0x50302b);
  }
  model.rod([0, 3.06, 0.67], [0.18, 3.02, 1.23], 0.132, 0.018, 0xff7e15);
  for (let i = -2; i <= 2; i++) {
    model.ball([i * 0.116, 2.81 + i * i * 0.021, 0.66 - i * i * 0.008], [0.038, 0.038, 0.038], coal, 0);
  }
  for (let i = 0; i < 3; i++) {
    model.ball([0, 1.6 + i * 0.32, i === 1 ? 0.81 : 0.75], [0.089, 0.089, 0.07], coal);
  }
  model.ball([0, 2.56, 0], [0.76, 0.21, 0.78], red);
  model.rod([-0.29, 2.59, 0.72], [-0.44, 1.86, 0.85], 0.14, 0.145, red);
  model.rod([-0.44, 1.9, 0.85], [-0.46, 1.82, 0.86], 0.15, 0.15, white);
  model.ball([0, 3.55, 0], [0.68, 0.58, 0.68], 0x0a4467);
  model.rod([0, 3.38, 0], [0, 3.61, 0], 0.718, 0.699, red, 20);
  model.rod([0, 3.43, 0], [0, 3.49, 0], 0.722, 0.716, white, 20);
  model.ball([-0.18, 4.08, 0], [0.224, 0.224, 0.224], red);
  return model.build();
}

export function fencePanel(length: number) {
  const panel = new Model();
  panel.box([0, 0.8, 0], [0.28, 2.2, 0.3], 0x60372a);
  panel.box([0, 1.62, 0], [0.3, 0.32, 0.32], 0xed391c);
  panel.box([0, 1.93, 0], [0.36, 0.125, 0.38], 0xf3f7ff);
  for (const y of [0.61, 1.29]) {
    panel.box([0, y, -length / 2], [0.225, 0.28, length], 0x91523a);
    panel.box([0, y + 0.19, -length / 2], [0.28, 0.14, length], 0xe8f1ff);
  }
  return panel.build();
}

export function gatePole(height: number) {
  const pole = new Model();
  pole.rod([0, -0.28, 0], [0, height, 0], 0.088, 0.062, 0x21324e);
  pole.rod([0, 0, 0], [0, 1.32, 0], 0.158, 0.148, 0xf52819);
  for (const y of [0.91, 1.14, 1.49, 1.74, height - 0.08]) {
    const r = y < 1.32 ? 0.159 : 0.095;
    pole.rod([0, y, 0], [0, y + 0.112, 0], r, r, 0xfffbef);
  }
  pole.ball([0, 0, 0], [0.49, 0.22, 0.45], 0xf4faff, 0);
  pole.ball([0, height + 0.074, 0], [0.108, 0.125, 0.108], 0xff3d22, 0);
  return pole.build();
}
