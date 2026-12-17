import THREE from './deps_client.ts';
import { firstLift, heightAt, liftSpacing, sightDistance } from './course.ts';
import { Model } from './models.ts';

const steel = 0x394f65;
const white = 0xf4faff;
const span = 132;

// Repeat the shallow sag between pylons. The pulley on top of each cabin
// samples the same curve as the suspended cable.
function cable(x: number) {
  const t = x / span - Math.round(x / span);
  return 26 + 17 * t * t + 0.052 * x;
}

function gondola() {
  const car = new Model();
  const red = 0xf12a1e;
  car.rod([0, -0.23, 0], [0, -1.84, 0], 0.105, 0.14, steel);
  car.box([0, -0.08, 0], [1.12, 0.33, 0.34], steel);
  car.box([0, -1.87, 0], [1.56, 0.26, 1.24], steel);
  car.box([0, -2.15, 0], [4.02, 0.36, 2.98], white);
  car.box([0, -2.42, 0], [4.22, 0.27, 3.12], red);
  car.box([0, -3.6, 0], [3.96, 2.12, 2.91], 0x12314b);
  car.box([0, -4.62, 0], [4.08, 0.14, 3.04], white);
  car.box([0, -5.03, 0], [4.12, 0.74, 3.06], red);
  car.box([0, -5.49, 0], [3.74, 0.21, 2.64], steel);
  for (const side of [-1, 1]) {
    car.box([side * 1.92, -3.53, 0], [0.18, 2.02, 3.02], red);
    car.box([side * 0.12, -3.55, 0], [0.085, 2.05, 2.98], steel);
    car.box([side * 1.95, -3.6, 0], [0.12, 2.06, 0.14], steel);
    const x = side === 1 ? 0.18 : -1.78;
    car.triangle([x, -3.8, 1.46], [x, -2.61, 1.46], [x + 1.24, -2.61, 1.46], 0x427493);
    car.box([side * 1.56, -5, 1.54], [0.27, 0.12, 0.05], white);
  }
  return car.build();
}

export function lift(scene: THREE.Scene, material: THREE.Material) {
  const crossing = new THREE.Group();
  const towers = new Model();
  for (const x of [-span / 2, span / 2]) {
    const h = cable(x);
    towers.rod([x, -10, 0], [x, h - 3, 0], 0.72, 0.38, steel);
    towers.box([x, h - 0.92, 0], [0.74, 0.57, 11.5], steel);
    towers.box([x, h - 0.58, 0], [0.82, 0.13, 11.5], white);
    for (const side of [-1, 1]) {
      towers.rod([x, h - 5, 0], [x, h - 1, 4.4 * side], 0.29, 0.24, steel);
      towers.box([x, h - 0.33, side * 4], [3.5, 0.62, 0.68], 0x17324a);
    }
  }
  crossing.add(new THREE.Mesh(towers.build(), material));
  const lines = new THREE.BufferGeometry();
  const ends: number[] = [];
  for (const z of [-4, 4]) {
    for (let x = -330; x < 330; x += 6) ends.push(x, cable(x), z, x + 6, cable(x + 6), z);
  }
  lines.setAttribute('position', new THREE.Float32BufferAttribute(ends, 3));
  crossing.add(new THREE.LineSegments(lines, new THREE.LineBasicMaterial({ color: steel })));
  const cars = new THREE.InstancedMesh(gondola(), material, 20);
  cars.frustumCulled = false;
  cars.castShadow = true;
  crossing.add(cars);
  scene.add(crossing);
  const matrix = new THREE.Matrix4();
  return (distance: number, time: number) => {
    const s = firstLift + liftSpacing * Math.ceil((distance - firstLift - 15) / liftSpacing);
    crossing.visible = s - distance < sightDistance;
    if (!crossing.visible) return;
    crossing.position.set(0, heightAt(0, s), distance - s);
    cars.count = 0;
    for (const dir of [-1, 1]) {
      for (let i = -5; i < 5; i++) {
        const x = dir * (i * 66 + (time * 6 + 16) % 66);
        matrix.makeRotationZ(0.016 * Math.sin(time * 1.3 + x / 32)).setPosition(x, cable(x), dir * 4);
        cars.setMatrixAt(cars.count++, matrix);
      }
    }
    cars.instanceMatrix.needsUpdate = true;
  };
}
