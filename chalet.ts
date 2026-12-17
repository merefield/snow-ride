import THREE from './deps_client.ts';
import { firstGate, heightAt, liftSpacing, sightDistance } from './course.ts';
import { Model } from './models.ts';

const timber = 0x743c28;
const beam = 0x4d2930;
const snow = 0xf7fcff;
const red = 0xef3320;
const steel = 0x526078;

function patrolLodge() {
  const m = new Model();
  // Deep foundations let the hut sit on either bank without levelling it.
  m.box([0, -1, 0], [14.6, 5, 10.6], 0x877672);
  m.box([0, 3.4, 0], [14.4, 4.1, 10.3], 0xffecd1);
  for (let i = 0; i < 6; i++) m.box([0, 5.2 + i * 0.37, 0], [14.6, 0.35, 10.6], timber);
  m.box([0, 6.1, 0], [14.5, 2.2, 10.45], beam);
  for (const side of [-1, 1]) {
    const z = 5.26 * side;
    m.triangle([-7.3, 7.2, z], [7.3, 7.2, z], [0, 11.84, z], timber);
    const angle = -side * 0.564;
    for (const [y, thick, color] of [[9.32, 0.44, beam], [9.79, 0.69, snow]]) {
      m.part(new THREE.BoxGeometry(10.62, thick, 13.3).rotateZ(angle), color, [side * 4.32, y, 0]);
    }
    // Exposed gable trusses and overhanging snow caps.
    m.box([0, 7.11, 5.45 * side], [14.96, 0.43, 0.43], beam);
    m.box([side * 7.19, 4.22, 5.14], [0.43, 6.21, 0.5], beam);
    m.box([side * 7.29, 4.88, 0], [0.4, 0.38, 11], timber);
    m.box([side * 8.65, 7.02, 0], [0.72, 0.6, 13.45], snow);
    m.rod([side * 3.3, 7.36, 5.39], [side * 4.57, 8.95, 5.39], 0.17, 0.2, beam, 4);
    for (const x of [1.4, 4.6, 7.45]) {
      m.box([side * x, 11.56 - x * 0.63, 5.91], [0.36, 0.34, 1.16], beam);
    }
    // Lit panes, dark mullions and open red shutters.
    for (const d of [-1, 1]) {
      m.box([4.34 * side + d * 1.49, 3.39, 5.22], [0.76, 2.26, 0.18], red);
      m.box([7.22 * side, 3.39, d * 2.16], [0.2, 2.34, 2.15], beam);
      m.box([7.32 * side, 3.39, d * 2.16], [0.07, 1.91, 1.76], 0xffaf46);
      m.box([7.36 * side, 3.39, d * 2.16], [0.08, 2, 0.13], beam);
    }
    m.box([side * 4.34, 3.39, 5.21], [2.16, 2.34, 0.21], beam);
    m.box([side * 4.34, 3.39, 5.34], [1.83, 1.97, 0.065], 0xffc054);
    m.box([side * 4.34, 3.39, 5.4], [0.11, 2.04, 0.07], timber);
    m.box([side * 4.34, 3.62, 5.4], [1.86, 0.11, 0.07], timber);
    m.box([side * 4.34, 2.22, 5.42], [2.5, 0.25, 0.56], snow);
    // Split porch and stairs leading up to the door.
    m.box([side * 4.55, 1.93, 6.57], [5.77, 0.24, 0.25], timber);
    m.box([side * 4.55, 2.09, 6.57], [5.85, 0.18, 0.31], snow);
    for (let i = 0; i < 10; i++) m.box([side * (1.94 + i * 0.59), 1.4, 6.57], [0.21, 1, 0.22], beam);
  }
  m.box([0, 0.39, 5.93], [15.05, 1.39, 1.89], timber);
  m.box([0, 1.11, 5.93], [15.1, 0.18, 1.94], snow);
  for (let i = 0; i < 4; i++) m.box([0, -0.8 - i * 0.3, 7 + i * 0.42], [3.2, 3.4, 0.46], timber);
  m.box([0, 3, 5.24], [2.55, 3.91, 0.25], beam);
  m.box([0, 2.94, 5.41], [2.11, 3.54, 0.14], red);
  m.box([0, 3.61, 5.51], [1.52, 1.48, 0.11], 0xffcd75);
  m.box([0.74, 2.61, 5.56], [0.22, 0.18, 0.21], steel);
  m.box([0, 7.87, 5.78], [3.58, 3.58, 0.32], red);
  m.box([0, 7.87, 5.97], [0.86, 2.8, 0.11], snow);
  m.box([0, 7.87, 5.97], [2.8, 0.86, 0.11], snow);
  m.box([-4.2, 10.46, -1.7], [1.62, 4.31, 1.53], 0xa0583e);
  m.box([-4.2, 12.48, -1.7], [1.88, 0.44, 1.81], beam);
  m.box([-4.2, 12.79, -1.7], [2.06, 0.31, 1.99], snow);
  m.rod([4.66, 8, -2.1], [4.66, 17.1, -2.1], 0.107, 0.077, steel);
  return m.build();
}

function windsock() {
  const m = new Model();
  for (const y of [-1, 1]) m.rod([0, 0, 0], [1.18, y * 0.88, 0], 0.04, 0.04, steel);
  for (let i = 0; i < 5; i++) {
    const x = 1.18 + i * 1.23;
    m.rod([x, 0, 0], [x + 1.23, 0, 0], 0.88 - i * 0.1, 0.78 - i * 0.1, i % 2 ? snow : red, 12);
  }
  return m.build();
}

export function patrolStation(scene: THREE.Scene, material: THREE.Material) {
  const lodge = new THREE.Mesh(patrolLodge(), material);
  lodge.castShadow = lodge.receiveShadow = true;
  const sock = new THREE.Mesh(windsock(), material);
  sock.position.set(4.66, 16.87, -2.1);
  lodge.add(sock);
  scene.add(lodge);
  const first = firstGate + 120;
  const spacing = 2 * liftSpacing;
  return (distance: number, time: number) => {
    const index = Math.round((distance - first) / spacing);
    const s = first + index * spacing;
    const ahead = s - distance;
    lodge.visible = ahead > -18 && ahead < sightDistance + 18;
    if (ahead < -50 || ahead > sightDistance + 50) return;
    const side = index % 2 ? -1 : 1;
    const x = side * 64;
    lodge.position.set(x, heightAt(x, s), -ahead);
    lodge.rotation.y = -side * 0.54;
    sock.rotation.set(0, 0.47 * Math.sin(time * 1.8), -0.19 + 0.096 * Math.sin(time * 4.6), 'YXZ');
    return { x, s };
  };
}
