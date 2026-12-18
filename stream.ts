import THREE from './deps_client.ts';
import {
  bridgeHalfLength,
  bridgeRail as rail,
  halfWidth,
  heightAt,
  type Jump,
  sightDistance,
} from './course.ts';
import { Model, part, type Vec } from './models.ts';
import { seededRandom } from './random.ts';

const snow = 0xf5faff, timber = 0x774021, bark = 0x4b2819, iron = 0x374158;
const bend = (x: number) => 1.54 * Math.sin(x * 0.117) + 0.68 * Math.sin(x * 0.362);
const width = (x: number) =>
  7.2 + 2.65 * THREE.MathUtils.smoothstep(Math.abs(x), rail, 14) + 0.86 * Math.cos(x * 0.29) +
  0.51 * Math.sin(x * 0.76);
const waterLevel = -0.12;

// The snow grid dips below the water, even under the bridge. The skis follow
// the raised deck instead. Both banks wind back under the snow beyond the fence.
export function snowSurface(x: number, s: number, jump?: Jump) {
  if (!jump?.bridge) return heightAt(x, s, jump);
  const dx = x - jump.x;
  const shore = Math.abs(s - jump.s - bend(dx)) - width(dx);
  const depth = (1 - THREE.MathUtils.smoothstep(shore, -1.4, 2.3)) *
    (1 - THREE.MathUtils.smoothstep(Math.abs(x), halfWidth, halfWidth + 4));
  return heightAt(x, s) - 1.24 * depth;
}

function footbridge() {
  const random = seededRandom(2192);
  const m = new Model(), lights = new Model();
  const wood = [0xae6534, 0xba7542, 0xc58049, 0xb26839, 0xd18c51];
  const end = bridgeHalfLength;
  // Split the boards at the centre to pick up the slight crossfall.
  for (let i = 0; i < 2 * end; i++) {
    const z = i - end + 0.5;
    const color = wood[Math.floor(random() * wood.length)];
    for (const side of [-1, 1]) {
      m.box([side * 3.4, -0.14, z], [6.8, 0.31, 0.978], color);
      m.box([side * 3.4, -0.012, z + 0.47], [6.8, 0.054, 0.044], 0xe7ab74);
      m.box([side * (rail - 0.69), 0.029, z], [0.13, 0.037, 0.13], iron);
      for (let j = 0; j < 4; j++) {
        const x = side * (0.2 + random() * 4.4), dz = z + 0.73 * (random() - 0.5);
        m.triangle([x, 0.029, dz], [x, 0.029, dz + 0.042], [x + side * 1.75, 0.029, dz - 0.02], 0x95542e);
      }
    }
  }
  for (const side of [-1, 1]) {
    const x = rail * side;
    for (let z = -end; z <= end; z += 3) {
      const terminal = Math.abs(z) === end;
      const h = terminal ? 1.95 : 1.62;
      const thickness = terminal ? 0.57 : 0.38;
      m.box([x, h / 2 - 0.3, z], [thickness, h + 0.6, thickness], timber);
      m.box([x, h - 0.17, z], [thickness + 0.04, 0.13, thickness + 0.04], iron);
      m.ball([x, h, z], [thickness * 0.86, 0.14, thickness * 0.81], snow);
      if (terminal) {
        for (const y of [0.36, 0.72, 1.08]) {
          m.box([x, y, z], [0.605, 0.18, 0.605], 0xffb116);
        }
        m.box([x, h + 0.1, z], [0.84, 0.16, 0.84], iron);
        lights.box([x, h + 0.54, z], [0.6, 0.78, 0.6], 0xffdf74);
        for (const dx of [-0.31, 0.31]) {
          m.box([x + dx, h + 0.53, z], [0.069, 0.79, 0.68], bark);
        }
        m.rod([x, h + 0.92, z], [x, h + 1.33, z], 0.65, 0.13, iron, 6);
        m.rod([x, h + 1.03, z], [x, h + 1.39, z], 0.626, 0.11, snow, 6);
      }
      if (z === end) continue;
      m.box([x, -0.35, z + 1.5], [0.52, 0.86, 3.04], bark);
      m.box([x, 0.16, z + 1.5], [0.44, 0.31, 3.03], timber);
      m.box([x, 1.36, z + 1.5], [0.37, 0.26, 3.02], timber);
      m.box([x, 1.533, z + 1.5], [0.398, 0.09, 3], snow);
      m.rod([x, 0.22, z], [x, 1.31, z + 3], 0.11, 0.11, 0x9f5b30);
      m.rod([x, 1.31, z], [x, 0.22, z + 3], 0.11, 0.11, 0x9f5b30);
    }
  }
  return { woodwork: m, lights };
}

// Broken streaks of foam move downstream, independent of the skier's speed.
function current() {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#81e6ed';
  ctx.fillRect(0, 0, 1024, 512);
  const random = seededRandom(272);
  for (let i = 0; i < 850; i++) {
    const x = random() * 1024, y = random() * 512;
    const length = 9 + random() ** 2 * 138;
    const drift = (random() - 0.5) * 13;
    ctx.strokeStyle = i % 4 ? '#006e9775' : '#ffffffdd';
    ctx.lineWidth = 1 + random() ** 3 * 6;
    for (const start of [x, x - 1024]) {
      ctx.beginPath();
      ctx.moveTo(start, y);
      ctx.quadraticCurveTo(start + 0.42 * length, y - drift, start + length, y + drift * 0.5);
      ctx.stroke();
    }
  }
  const map = new THREE.CanvasTexture(canvas);
  map.wrapS = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  const material = new THREE.MeshLambertMaterial({ map, vertexColors: true });
  const geometry = new THREE.PlaneGeometry(1, 1, 180, 14);
  const { position, uv } = geometry.attributes;
  const color = new THREE.BufferAttribute(new Float32Array(position.count * 3), 3);
  geometry.setAttribute('color', color);
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i) * 180, across = position.getY(i) * 2;
    const d = bend(x) + across * (width(x) + 3.6);
    const shore = Math.abs(across);
    const light = 0.84 + 0.13 * Math.sin(x * 0.43 + d);
    position.setXYZ(i, x, waterLevel - 0.5 * shore ** 16, -d);
    uv.setXY(i, x / 28, 0.5 + 0.5 * across);
    color.setXYZ(i, 0.08 + shore * 0.7, (0.55 + shore * 0.52) * light, 0.83 + shore * 0.18);
  }
  const mesh = new THREE.Mesh(geometry, material);
  mesh.receiveShadow = true;
  return mesh;
}

function riverbank() {
  const rocks = new Model();
  const random = seededRandom(168);
  for (const side of [-1, 1]) {
    for (let x = -85; x < 85; x += (side < 0 ? 5 : 2) + random() * 4.5) {
      if (Math.abs(x) < rail + 2.8) continue;
      const d = bend(x) + side * (width(x) + random() * 3 - 1);
      const size = 0.43 + random() ** 2 * (side < 0 ? 0.55 : 1.15);
      const centre: Vec = [x, -0.27, -d];
      const scale: Vec = [size, size * 0.75, size * 0.86];
      rocks.ball(centre, scale, random() > 0.5 ? 0x4d6276 : 0x71849b, 0);
      rocks.ball([x - 0.04, size * 0.36 - 0.17, -d], [size * 0.93, size * 0.47, size * 0.84], snow);
      rocks.ball([x + 0.71 * size, -0.12, -d + side * size], [size * 0.44, 0.4, size * 0.47], 0x52667a, 0);
    }
  }
  // Split the current around partly submerged stones. Foam trails off
  // downstream as the animated water flows underneath it.
  for (let x = -84; x < 84; x += 4 + random() * 7) {
    if (Math.abs(x) < rail + 3) continue;
    const z = -bend(x) + (random() - 0.5) * width(x);
    const r = 0.44 + random() * 0.75;
    rocks.ball([x, waterLevel - 0.15, z], [r, r * 0.79, r * 0.86], 0x405774, 0);
    for (const side of [-1, 1]) {
      const p = (dx: number, dz: number, y = 0.054): Vec => [x + dx * r, waterLevel + y, z + side * dz * r];
      const crest = p(-0.72, 0.74, 0.21 * r), tip = p(0.31, 1.18);
      rocks.triangle(p(-1.24, 0), p(-0.83, 0), crest, 0xd9ffff);
      rocks.triangle(p(-1.24, 0), crest, tip, 0x86ebf9);
      rocks.triangle(crest, p(2.8, 0.62), tip, snow);
      rocks.triangle(p(0.7, 1.25), p(1.5, 1.27), p(3.6 + random(), 0.8), 0xaffbff);
    }
  }
  return rocks;
}

// Keep a copy of each model's local heights. Bend it to the new site only
// once per crossing, then scroll the whole scene with the terrain.
function followGround(mesh: THREE.Mesh, deck: boolean) {
  const { geometry } = mesh;
  const position = geometry.attributes.position;
  const original = new Float32Array(position.count);
  for (let i = 0; i < position.count; i++) original[i] = position.getY(i);
  return (jump: Jump) => {
    for (let i = 0; i < position.count; i++) {
      const x = position.getX(i) + mesh.position.x;
      const s = jump.s - position.getZ(i);
      const sink = deck ? 0 : Math.max(0, Math.abs(x) - halfWidth - 2);
      position.setY(i, original[i] + heightAt(x, s, deck ? jump : undefined) - sink);
    }
    position.needsUpdate = true;
    geometry.computeVertexNormals();
    geometry.computeBoundingSphere();
  };
}

export function mountainStream(scene: THREE.Scene, painted: THREE.Material) {
  const group = new THREE.Group();
  const { woodwork, lights } = footbridge();
  const wood = painted.clone();
  wood.shadowSide = THREE.BackSide;
  const deck = part(woodwork, wood);
  const lamps = new THREE.Mesh(lights.build(), new THREE.MeshBasicMaterial({ vertexColors: true }));
  const water = current();
  const rocks = part(riverbank(), painted);
  const alignDeck = followGround(deck, true), alignLights = followGround(lamps, true);
  const alignRocks = followGround(rocks, false), alignWater = followGround(water, false);
  group.add(deck, lamps, water, rocks);
  scene.add(group);
  let previous: Jump | undefined;
  return (jump: Jump | undefined, distance: number, time: number) => {
    group.visible = !!jump?.bridge && jump.s - distance < sightDistance + bridgeHalfLength;
    if (!jump || !group.visible) return;
    if (previous !== jump) {
      previous = jump;
      for (const mesh of group.children) mesh.position.x = jump.x;
      alignDeck(jump);
      alignLights(jump);
      alignWater(jump);
      alignRocks(jump);
    }
    group.position.z = distance - jump.s;
    water.material.map!.offset.x = -time * 0.16;
  };
}
