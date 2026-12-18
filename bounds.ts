import { boundStride } from './course.ts';
import THREE from './deps_client.ts';
import { legRig, quadruped } from './gait.ts';
import { Model, part } from './models.ts';

const ink = 0x211723, ivory = 0xfff8e9;
const cinnamon = 0x874321, cocoa = 0x60301e, chocolate = 0x402324, honey = 0xd99148;
const fawn = 0xb48158, sable = 0x825841, buff = 0xf1cd93;

function grizzly(material: THREE.Material) {
  const torso = new Model(), face = new Model(), chin = new Model();
  torso.ball([-0.08, 0.157, 0], [1.46, 0.862, 0.825], cocoa, 2);
  torso.ball([-0.774, 0.25, 0], [0.882, 0.821, 0.795], cocoa);
  torso.ball([-1.557, 0.517, 0], [0.276, 0.244, 0.259], chocolate);
  torso.ball([0.618, 0.389, 0], [0.958, 0.985, 0.868], cinnamon, 2);
  torso.ball([0.914, 0.038, 0], [0.643, 0.756, 0.722], cocoa);
  torso.rod([0.685, 0.414, 0], [1.392, 0.629, 0], 0.81, 0.607, cinnamon, 12);
  for (const side of [-1, 1]) {
    // Layered guard hairs break up the shoulder hump and the cheeks.
    for (let i = 0; i < 5; i++) {
      const y = 0.88 - 0.207 * i, z = side * (0.603 + 0.178 * Math.sin(0.65 * i));
      torso.rod([0.627, y, z], [0.042 - 0.028 * i, y - 0.286, z], 0.191, 0.009, i < 3 ? cinnamon : cocoa, 6);
    }
    face.ball([-0.189, 0.482, side * 0.395], [0.235, 0.268, 0.201], chocolate);
    face.ball([-0.151, 0.488, side * 0.491], [0.154, 0.181, 0.131], honey);
    face.rod([-0.064, -0.012, side * 0.486], [-0.384, -0.592, side * 0.518], 0.217, 0.035, cinnamon);
    face.rod([0.02, -0.13, side * 0.439], [-0.08, -0.636, side * 0.447], 0.24, 0.021, cocoa);
    face.rod([0.16, 0.212, side * 0.561], [0.487, 0.166, side * 0.433], 0.101, 0.083, cocoa);
    face.ball([0.363, 0.083, side * 0.507], [0.127, 0.124, 0.099], honey);
    face.ball([0.389, 0.092, side * 0.534], [0.112, 0.107, 0.094], ink);
    face.ball([0.428, 0.133, side * 0.61], [0.034, 0.035, 0.027], ivory, 0);
  }
  face.ball([0.016, -0.003, 0], [0.657, 0.63, 0.617], cinnamon, 2);
  face.rod([0.361, -0.164, 0], [0.892, -0.13, 0], 0.398, 0.264, honey, 12);
  face.ball([0.759, -0.185, 0], [0.331, 0.278, 0.312], honey);
  face.ball([0.986, -0.023, 0], [0.191, 0.158, 0.236], ink);
  face.ball([1.063, 0.038, 0.051], [0.068, 0.031, 0.095], 0x634a41, 0);
  chin.ball([0.292, 0.002, 0], [0.375, 0.147, 0.296], cocoa);
  chin.ball([0.34, 0.092, 0], [0.355, 0.085, 0.275], ink);
  chin.ball([0.487, 0.117, 0], [0.148, 0.046, 0.198], 0xc44655);
  const body = part(torso, material), head = part(face, material), jaw = part(chin, material);
  body.add(head);
  head.position.set(1.391, 0.74, 0);
  head.add(jaw);
  jaw.position.set(0.324, -0.462, 0);
  return {
    body,
    pose(phase: number, tilt: number, age: number) {
      const huff = age < 0.72 ? Math.sin(Math.PI * age / 0.72) : 0;
      const bob = Math.sin(2 * Math.PI * phase - 0.55);
      head.position.y = 0.74 - 0.073 * bob;
      head.rotation.z = -0.66 * tilt - 0.071 * bob + 0.14 * huff;
      jaw.rotation.z = 0.048 - 0.44 * huff - 0.056 * bob;
    },
  };
}

function snowshoeHare(material: THREE.Material) {
  const torso = new Model(), face = new Model();
  torso.ball([-0.074, 0.092, 0], [0.539, 0.326, 0.259], fawn);
  torso.ball([-0.284, 0.145, 0], [0.349, 0.344, 0.298], sable);
  torso.ball([-0.068, -0.035, 0], [0.438, 0.225, 0.249], ivory);
  torso.ball([0.237, 0.139, 0], [0.271, 0.308, 0.241], buff);
  torso.ball([0.352, 0.124, 0], [0.175, 0.233, 0.196], ivory);
  torso.ball([-0.612, 0.187, 0], [0.175, 0.173, 0.193], ivory);
  face.ball([0.013, 0, 0], [0.312, 0.294, 0.258], fawn);
  face.ball([0.202, -0.042, 0], [0.211, 0.191, 0.199], buff);
  for (const side of [-1, 1]) {
    face.ball([0.246, -0.108, side * 0.115], [0.164, 0.127, 0.122], ivory);
    face.ball([0.136, 0.062, side * 0.21], [0.119, 0.118, 0.067], buff);
    face.ball([0.15, 0.053, side * 0.229], [0.092, 0.1, 0.07], ink);
    face.ball([0.176, 0.091, side * 0.287], [0.028, 0.026, 0.018], ivory, 0);
    for (let i = -1; i <= 1; i++) {
      face.rod(
        [0.35, -0.078, side * 0.118],
        [0.125, -0.108 + 0.071 * i, side * 0.406],
        0.007,
        0.002,
        sable,
        5,
      );
    }
  }
  face.ball([0.397, -0.042, 0], [0.047, 0.036, 0.063], 0xb04b5a);
  const body = part(torso, material), head = part(face, material);
  body.add(head);
  head.position.set(0.386, 0.411, 0);
  const ears = [-1, 1].map((side) => {
    const blade = new Model();
    blade.ball([0, 0.373, 0], [0.123, 0.402, 0.085], sable);
    blade.rod([0, 0.571, 0], [-0.016, 0.842, 0], 0.105, 0.022, ink);
    blade.ball([0.015, 0.393, side * 0.042], [0.103, 0.326, 0.067], buff);
    blade.ball([0.02, 0.385, side * 0.062], [0.072, 0.283, 0.059], 0xfc918e);
    const ear = part(blade, material);
    ear.position.set(-0.092, 0.174, side * 0.111);
    ear.rotation.x = side * 0.151;
    head.add(ear);
    return ear;
  });
  return {
    body,
    pose(phase: number, tilt: number) {
      const beat = phase * 2 * Math.PI;
      head.rotation.z = -0.87 * tilt - 0.046 * Math.cos(beat);
      // Ears fold back in flight, then spring upright on landing.
      ears[0].rotation.z = 0.624 - 0.437 * Math.cos(beat - 0.922);
      ears[1].rotation.z = 0.951 - 0.356 * Math.cos(beat - 1.078);
    },
  };
}

const pawDelay = 0.021; // Fraction of a bound between the left and right paws.
const bounds = {
  bear: {
    stride: boundStride.bear,
    stance: 0.17,
    segment: 0.813,
    pad: 0.158,
    tuck: 0.408,
    front: 0.871,
    side: 0.481,
    rearDelay: 0.187,
    height: 1.412,
    crouch: 0.322,
    rise: 1.212,
    pitch: 0.173,
  },
  hare: {
    stride: boundStride.hare,
    stance: 0.104,
    segment: 0.346,
    pad: 0.067,
    tuck: 0.163,
    front: 0.294,
    side: 0.146,
    rearDelay: 0.123,
    height: 0.561,
    crouch: 0.169,
    rise: 0.611,
    pitch: 0.228,
  },
};

type Bounder = keyof typeof bounds;

function boundingLeg(material: THREE.Material, kind: Bounder, front: boolean, side: number) {
  const gait = bounds[kind];
  const { segment } = gait;
  const upper = new Model(), lower = new Model(), paw = new Model();
  if (kind === 'bear') {
    upper.ball([0, -0.047, 0], [front ? 0.461 : 0.525, 0.671, 0.409], cocoa);
    upper.rod([0, 0, 0], [0, -segment, 0], 0.41, 0.297, cocoa);
    upper.ball([0, -segment, 0], [0.301, 0.29, 0.303], cocoa);
    lower.rod([0, 0, 0], [0, -segment, 0], 0.303, 0.227, chocolate);
    paw.ball([0.087, 0.034, 0], [0.367, 0.217, 0.29], chocolate);
    for (let i = -2; i <= 2; i++) {
      const x = 0.319 - 0.019 * i * i;
      paw.ball([x, -0.029, i * 0.103], [0.139, 0.134, 0.094], chocolate, 0);
      paw.rod([x + 0.054, -0.044, i * 0.103], [x + 0.21, -0.13, i * 0.108], 0.061, 0.008, 0xf6cf92, 6);
    }
  } else {
    upper.ball([0, -0.034, 0], [front ? 0.104 : 0.213, 0.261, front ? 0.092 : 0.163], fawn);
    upper.rod([0, 0, 0], [0, -segment, 0], front ? 0.086 : 0.146, 0.061, fawn);
    lower.rod([0, 0, 0], [0, -segment, 0], 0.069, 0.054, ivory);
    paw.ball([front ? 0.044 : 0.091, 0, 0], [front ? 0.129 : 0.188, 0.074, 0.078], ivory);
  }
  const offset = -(front ? 0 : gait.rearDelay) - (side > 0 ? pawDelay : 0);
  return legRig(
    part(upper, material),
    part(lower, material),
    part(paw, material),
    gait,
    front ? gait.front : -gait.front,
    side * gait.side,
    offset,
  );
}

// A brief fan of powder under the front paws. Remove the travel of the
// animal from each particle's path to leave the burst at the landing site.
function powderBurst(material: THREE.Material, kind: Bounder) {
  const { front, side, stride, stance } = bounds[kind];
  const scale = kind === 'bear' ? 1 : 0.41;
  const snow = new Model();
  snow.ball([0, 0, 0], [0.108, 0.102, 0.093], 0xeaf6ff, 0);
  const spray = new THREE.InstancedMesh(snow.build(), material, 14);
  spray.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  spray.frustumCulled = false;
  const matrix = new THREE.Matrix4();
  function update(phase: number) {
    const t = phase / 0.353;
    spray.visible = t < 1;
    if (!spray.visible) return;
    const hit = front + (stance / 2 - phase) * stride;
    const size = scale * (1 - t);
    for (let i = 0; i < spray.count; i++) {
      const angle = 2.4 * i;
      const x = hit + Math.cos(angle) * scale * t;
      const y = scale * (1.4 + 0.363 * (i % 6)) * t * (1 - t);
      const z = (i % 2 ? 1 : -1) * (side + scale * (1 + 0.71 * Math.sin(angle)) * t);
      matrix.makeScale(size, size, size).setPosition(x, y, z);
      spray.setMatrixAt(i, matrix);
    }
    spray.instanceMatrix.needsUpdate = true;
  }
  return { spray, update };
}

export function boundingAnimal(material: THREE.Material, kind: Bounder) {
  const gait = bounds[kind];
  const model = kind === 'bear' ? grizzly(material) : snowshoeHare(material);
  const legs = [true, false].flatMap((front) =>
    [-1, 1].map((side) => boundingLeg(material, kind, front, side))
  );
  const powder = powderBurst(material, kind);
  const launch = gait.rearDelay + gait.stance + pawDelay;
  const animal = quadruped(kind, model.body, legs, gait, 1, (phase, age) => {
    // Compress through the paws in sequence, then follow a ballistic arc
    // from the last hind foot lifting to the first forepaw hitting snow.
    const push = Math.min(1, phase / launch);
    const air = Math.max(0, (phase - launch) / (1 - launch));
    const height = gait.height - gait.crouch * Math.sin(Math.PI * push) + 4 * gait.rise * air * (1 - air);
    const tilt = -gait.pitch * (Math.cos(Math.PI * push) + 2 * air);
    model.pose(phase, tilt, age);
    powder.update(phase);
    return { height, tilt };
  });
  animal.group.add(powder.spray);
  return animal;
}
