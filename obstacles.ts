import { logSplitter } from './adventurer.ts';
import { boundingAnimal } from './bounds.ts';
import THREE from './deps_client.ts';
import { groomerYaw, halfWidth, heightAt, type Run, sightDistance } from './course.ts';
import { snowballFamily } from './family.ts';
import { Model, part } from './models.ts';
import { grazingReindeer, runningCanine } from './wildlife.ts';
import { lumberingYeti } from './yeti.ts';

const ink = 0x192743;
const white = 0xfff9ef;
const pink = 0xfa196a;
const plum = 0x492964;
const aqua = 0x00cdd5;
const steel = 0x63758c;

// Skis across the fall line, knees flexed, weight on the downhill ski.
function legs() {
  const m = new Model();
  for (const side of [-1, 1]) {
    const x = side * 0.33, z = -side * 0.245;
    m.box([x, 0.057, z], [3.2, 0.095, 0.25], ink);
    m.box([x, 0.116, z], [3.19, 0.034, 0.244], aqua);
    m.part(new THREE.BoxGeometry(0.42, 0.09, 0.24).rotateZ(-0.38), pink, [x - 1.76, 0.137, z]);
    m.box([x, 0.18, z], [0.86, 0.144, 0.245], plum);
    m.box([x - 0.04, 0.29, z], [0.59, 0.21, 0.27], white);
    m.rod([x, 0.31, z], [x - 0.035, 0.63, z], 0.16, 0.17, white);
    for (const y of [0.4, 0.53]) m.box([x - 0.03, y, z], [0.31, 0.05, 0.31], pink);
    const knee: [number, number, number] = [x - 0.15, 0.97, z + 0.13];
    m.rod([x - 0.035, 0.61, z], knee, 0.164, 0.179, plum);
    m.ball(knee, [0.18, 0.19, 0.178], plum, 0);
    m.rod(knee, [0.04 + side * 0.19, 1.51, z * 0.48], 0.18, 0.227, plum);
  }
  m.ball([0, 1.41, 0], [0.42, 0.26, 0.326], plum);
  return m;
}

function jacket() {
  const m = new Model();
  m.part(new THREE.CylinderGeometry(0.344, 0.456, 0.49, 12).scale(1, 1, 0.8), pink, [0, 0.22, 0]);
  m.part(new THREE.CylinderGeometry(0.44, 0.34, 0.48, 12).scale(1, 1, 0.8), pink, [0, 0.68, 0]);
  m.ball([0, 0.887, 0], [0.487, 0.187, 0.36], pink);
  for (const side of [-1, 1]) {
    m.rod([0, 0.53, 0.292], [side * 0.39, 0.815, 0.154], 0.052, 0.058, white, 5);
    m.rod([side * 0.19, 0.12, 0.31], [side * 0.25, 0.29, 0.24], 0.018, 0.021, plum, 5);
  }
  m.rod([0, 0, 0.355], [0, 0.44, 0.282], 0.018, 0.018, plum);
  m.rod([0, 0.44, 0.282], [0, 0.95, 0.361], 0.018, 0.018, plum);
  m.ball([0, 1.01, 0], [0.365, 0.187, 0.343], aqua);
  m.ball([0, 1.109, 0], [0.331, 0.14, 0.334], 0x008fa7);
  return m;
}

function helmet() {
  const m = new Model();
  const skin = 0xffb78e, hair = 0xe77d22;
  m.ball([0, 0, -0.053], [0.427, 0.447, 0.387], hair);
  m.ball([0, -0.025, 0.053], [0.377, 0.411, 0.369], skin, 2);
  m.ball([0, 0.223, -0.024], [0.484, 0.374, 0.475], white, 2);
  m.rod([0, 0.13, -0.024], [0, 0.212, -0.024], 0.481, 0.488, pink, 18);
  m.ball([0, 0.232, 0.32], [0.422, 0.072, 0.254], white);
  for (const side of [-1, 1]) {
    m.ball([side * 0.407, 0.004, 0], [0.104, 0.177, 0.146], plum);
    m.ball([side * 0.47, 0.004, 0], [0.05, 0.114, 0.092], aqua);
    m.ball([side * 0.216, -0.155, 0.333], [0.072, 0.039, 0.038], 0xf9726b);
    // Braids swing forward over the collar.
    for (let i = 0; i < 7; i++) {
      const x = side * (0.337 + 0.025 * Math.sin(i * 2.75));
      m.ball(
        [x, -0.14 - i * 0.105, 0.094 + i * 0.045],
        [0.09, 0.115, 0.089],
        i === 5 ? pink : (i % 2 ? 0xffbb42 : hair),
        0,
      );
    }
  }
  // Dark gasket and a gold mirrored lens with a sliver of reflected sky.
  m.ball([0, 0.048, 0.303], [0.449, 0.194, 0.203], ink);
  m.ball([0, 0.052, 0.33], [0.413, 0.157, 0.197], 0xff851d);
  m.triangle([-0.28, 0.121, 0.464], [-0.11, 0.153, 0.495], [-0.219, -0.013, 0.506], white);
  m.ball([0, -0.13, 0.415], [0.056, 0.043, 0.055], skin, 0);
  return m;
}

function arm(side: number) {
  const m = new Model();
  const elbow: [number, number, number] = [side * 0.25, -0.41, 0.04];
  const hand: [number, number, number] = [side * 0.406, -0.34, 0.47];
  m.ball([0, 0, 0], [0.177, 0.186, 0.182], pink);
  m.rod([0, 0, 0], elbow, 0.178, 0.143, pink);
  m.rod([side * 0.07, -0.11, 0.01], [side * 0.132, -0.214, 0.024], 0.175, 0.172, white);
  m.ball(elbow, [0.148, 0.15, 0.154], pink, 0);
  m.rod(elbow, hand, 0.156, 0.127, pink);
  m.rod([side * 0.689, -2.43, 0.72], hand, 0.022, 0.032, ink);
  m.rod([side * 0.66, -2.2, 0.7], [side * 0.66, -2.15, 0.7], 0.11, 0.095, plum);
  m.rod(hand, [side * 0.38, -0.154, 0.44], 0.05, 0.054, ink);
  m.ball(hand, [0.136, 0.164, 0.16], plum);
  m.ball([hand[0] - side * 0.099, -0.28, 0.53], [0.067, 0.079, 0.09], aqua, 0);
  return m;
}

function stoppedSkier(material: THREE.Material) {
  const group = new THREE.Group();
  const torso = part(jacket(), material);
  torso.position.y = 1.46;
  group.add(part(legs(), material), torso);
  const head = part(helmet(), material);
  head.position.set(0, 1.465, 0.05);
  const mouth = new THREE.Mesh(
    new THREE.SphereGeometry(0.071, 10, 8),
    new THREE.MeshBasicMaterial({ color: 0x5a2036 }),
  );
  mouth.position.set(0, -0.252, 0.365);
  head.add(mouth);
  torso.add(head);
  const arms = [-1, 1].map((side) => {
    const sleeve = part(arm(side), material);
    sleeve.position.set(side * 0.39, 0.86, 0);
    torso.add(sleeve);
    return sleeve;
  });
  return {
    group,
    pose(dx: number, ahead: number, time: number, startled: boolean) {
      const react = startled ? 1 : (1 - THREE.MathUtils.smoothstep(ahead, 7, 22)) *
        (1 - THREE.MathUtils.smoothstep(Math.abs(dx), 6, 10));
      torso.rotation.x = 0.08 - react * 0.29;
      torso.rotation.z = 0.044 * Math.sin(time * 2.1) + 0.13 * react * Math.sign(dx);
      head.rotation.y = Math.atan2(dx, Math.max(6, ahead)) * 0.82;
      head.rotation.x = 0.09 + react * 0.14;
      mouth.scale.set(1, 0.21 + 1.15 * react, 0.38);
      arms[0].rotation.z = -0.86 * react;
      arms[1].rotation.z = 0.65 * react;
    },
  };
}

function groomer(material: THREE.Material) {
  const group = new THREE.Group();
  const m = new Model();
  const orange = 0xff4613, glass = 0x0a415c;
  m.box([0, 0.72, 0], [3.37, 0.95, 3.86], steel);
  m.box([0, 1.18, 0], [4.53, 0.32, 4.18], orange);
  m.box([0, 1.58, -1.31], [3.64, 0.58, 1.56], orange);
  m.box([0, 2.17, 0.32], [3.28, 1.74, 2.47], orange);
  m.box([0, 3.32, 0.32], [3.65, 0.22, 2.91], orange);
  m.box([0, 3.47, 0.32], [3.62, 0.1, 2.78], white);
  m.part(new THREE.BoxGeometry(3.05, 1.42, 0.49).rotateX(0.15), glass, [0, 2.56, 1.48]);
  m.triangle([-1.5, 2, 1.665], [-1.5, 3.21, 1.85], [0.16, 3.21, 1.85], 0x518eb0);
  m.rod([0, 1.85, 1.65], [0, 3.23, 1.85], 0.057, 0.054, ink);
  m.box([0, 1.59, 2.102], [1.22, 0.366, 0.05], ink);
  for (const y of [1.51, 1.61, 1.71]) m.box([0, y, 2.14], [1.18, 0.036, 0.04], steel);
  for (const side of [-1, 1]) {
    // Tracks, cleats and wheel hubs.
    const x = 1.84 * side;
    m.box([x, 0.53, 0], [1.08, 1.03, 4.03], ink);
    for (let i = -5; i <= 5; i++) {
      m.box([x, 0.5, i * 0.394], [1.14, 1.074, 0.096], 0x344359);
    }
    for (let i = -2; i <= 2; i++) {
      m.rod([2.32 * side, 0.46, i * 0.74], [2.44 * side, 0.46, i * 0.74], 0.342, 0.33, steel);
      m.box([x, 0.5 + i * 0.208, 2.05], [1.125, 0.063, 0.1], steel);
    }
    m.box([side * 1.65, 2.54, 0.36], [0.08, 1.21, 2.06], glass);
    m.box([side * 1.69, 2.54, 0.16], [0.07, 1.32, 0.11], orange);
    m.rod([side * 1.54, 3.14, 1.43], [side * 2.02, 2.81, 1.46], 0.051, 0.057, ink);
    m.box([side * 2, 2.68, 1.45], [0.29, 0.44, 0.16], ink);
    m.rod([side * 0.23, 1.86, 1.67], [side * 0.91, 2.48, 1.773], 0.024, 0.027, ink, 5);
    m.rod([side * 0.6, 2.22, 1.73], [side * 1.18, 2.74, 1.808], 0.037, 0.036, ink, 5);
    m.box([side * 1.04, 1.536, 2.11], [0.81, 0.34, 0.21], ink);
    m.box([side * 1.04, 1.55, 2.23], [0.68, 0.226, 0.062], 0xfff5aa);
    m.rod([side * 0.78, 1.12, 1.78], [side * 1.7, 0.58, 2.8], 0.124, 0.112, steel);
    m.rod([side * 1.26, 3.47, 0.7], [side * 1.26, 3.66, 0.7], 0.23, 0.2, ink);
    m.box([side * 3.04, 0.72, 3.03], [0.147, 1.11, 0.45], orange);
    for (const x of [0.48, 1.36, 2.28]) m.box([x * side, 0.64, 2.97], [0.09, 0.82, 0.096], 0xb32a14);
    m.rod([side * 2.96, 1.32, 2.91], [side * 2.96, 2.08, 2.91], 0.024, 0.024, ink);
    m.rod([side * 2.96, 2.08, 2.91], [side * 2.96, 2.34, 2.91], 0.034, 0.034, 0xffcc26);
  }
  m.rod([-1.22, 1.25, -1.47], [-1.22, 3.91, -1.47], 0.126, 0.126, steel);
  m.box([0, 0.66, 2.81], [6.18, 1.22, 0.28], orange);
  m.box([0, 0.124, 2.99], [6.26, 0.22, 0.33], steel);
  m.box([0, 1.155, 2.99], [6.29, 0.29, 0.245], ink);
  m.box([0, 1.332, 2.98], [6.26, 0.1, 0.27], white);
  for (let i = -5; i <= 5; i++) {
    m.part(new THREE.BoxGeometry(0.214, 0.223, 0.046).rotateZ(-0.53), 0xffc322, [i * 0.565, 1.153, 3.13]);
    m.ball([i * 0.565, 0.14, 3.163], [0.035, 0.035, 0.017], ink, 0);
  }
  group.add(part(m, material));
  const lamp = new THREE.Mesh(
    new THREE.CylinderGeometry(0.143, 0.167, 0.28, 12),
    new THREE.MeshBasicMaterial({ color: 0xffbd23 }),
  );
  lamp.position.set(1.26, 3.78, 0.7);
  const second = lamp.clone();
  second.position.x *= -1;
  group.add(lamp, second);
  return {
    group,
    flash(time: number) {
      lamp.material.color.setHex(Math.sin(time * 12) > 0.28 ? 0xfff792 : 0xff8000);
    },
  };
}

export function trailObstacles(scene: THREE.Scene, material: THREE.Material) {
  const skier = stoppedSkier(material);
  const cat = groomer(material);
  const deer = grazingReindeer(material);
  const animals = {
    dog: runningCanine(material, 'dog'),
    stBernard: runningCanine(material, 'stBernard'),
    fox: runningCanine(material, 'fox'),
    bear: boundingAnimal(material, 'bear'),
    hare: boundingAnimal(material, 'hare'),
  };
  const yeti = lumberingYeti(material);
  const family = snowballFamily(material);
  const adventurer = logSplitter(material);
  const models = [
    skier.group,
    cat.group,
    deer.group,
    adventurer.group,
    family.group,
    ...Object.values(animals).flatMap(({ group, tracks }) => [group, tracks]),
    yeti.group,
    yeti.tracks,
  ];
  scene.add(...models);

  function place(model: THREE.Group, x: number, s: number, ahead: number, yaw: number) {
    model.visible = true;
    model.position.set(x, heightAt(x, s), -ahead);
    model.rotation.set(
      (heightAt(x, s + 1) - heightAt(x, s - 1)) / 2,
      yaw,
      (heightAt(x + 1, s) - heightAt(x - 1, s)) / 2,
      'ZXY',
    );
  }

  return (run: Run, distance: number) => {
    const { obstacles, player, time } = run;
    for (const model of models) model.visible = false;
    for (const obstacle of obstacles) {
      const ahead = obstacle.s - distance;
      if (ahead > sightDistance || ahead < -6) continue;
      const { kind, x, s, startledAt } = obstacle;
      if (kind === 'adventurer') {
        place(adventurer.group, x, s, ahead, 0);
        const reaction = startledAt === undefined ? 0 : time - startledAt;
        adventurer.pose(s - player.s, run.speed, reaction, x < 0 ? 1 : -1, player.x - x);
      } else if (kind === 'reindeer') {
        place(deer.group, x, s, ahead, x < 0 ? -0.28 : Math.PI + 0.28);
        deer.pose(time, startledAt, x < 0 ? 1 : -1);
      } else if (kind === 'skier') {
        place(skier.group, x, s, ahead, 0.13 * Math.sign(x));
        skier.pose(player.x - x, ahead, time, startledAt !== undefined);
      } else {
        place(cat.group, x, s, ahead, groomerYaw(x));
        cat.flash(time);
      }
    }
    const crossing = run.crossing;
    if (crossing && crossing.s - distance < sightDistance && Math.abs(crossing.x) < halfWidth + 7) {
      const { x, s, direction } = crossing;
      if (crossing.kind === 'snowball') {
        family.group.visible = true;
        family.pose(crossing, distance, time);
      } else if (crossing.kind === 'yeti') {
        place(yeti.group, x, s, s - distance, direction * Math.PI / 2);
        yeti.tracks.visible = true;
        yeti.pose(crossing, time, player.x - x, s - distance);
      } else {
        const animal = animals[crossing.kind];
        place(animal.group, x, s, s - distance, direction > 0 ? 0 : Math.PI);
        animal.tracks.visible = true;
        animal.pose(crossing, time);
      }
    }
  };
}
