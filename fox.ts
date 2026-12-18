import THREE from './deps_client.ts';
import { Model, part, type Vec } from './models.ts';

const orange = 0xf3610c, flame = 0xff8d17, rust = 0xb8340a, cream = 0xfff6de, black = 0x291a22;

function pointedEar(side: number) {
  const ear = new Model();
  const tip: Vec = [-0.098, 0.465, side * 0.151];
  const front: Vec = [0.189, -0.052, side * 0.151];
  const back: Vec = [-0.19, -0.052, side * 0.151];
  const base: Vec = [-0.032, -0.099, -side * 0.173];
  ear.triangle(front, back, tip, black);
  ear.triangle(back, base, tip, black);
  ear.triangle(base, front, tip, orange);
  ear.triangle(base, back, front, orange);
  ear.triangle(
    [0.107, 0.013, side * 0.157],
    [-0.121, 0.013, side * 0.157],
    [-0.081, 0.352, side * 0.157],
    0xffb49d,
  );
  return ear;
}

// Keep the brush low behind the fox and let the white tip trail each turn.
function brush() {
  const m = new Model();
  m.rod([0, 0, 0], [-0.55, -0.245, 0], 0.13, 0.273, rust);
  m.rod([-0.45, -0.209, 0], [-1.115, -0.287, 0], 0.278, 0.306, orange);
  m.ball([-0.827, -0.248, 0], [0.49, 0.323, 0.295], orange);
  m.rod([-1.05, -0.287, 0], [-1.42, -0.192, 0], 0.318, 0.229, flame);
  for (const side of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      m.rod(
        [-0.52 - 0.29 * i, -0.31, side * 0.157],
        [-0.94 - 0.27 * i, -0.58 + 0.043 * i, side * 0.164],
        0.136,
        0.009,
        i === 2 ? flame : orange,
        6,
      );
    }
  }
  return m;
}

export function redFox(material: THREE.Material) {
  const torso = new Model(), face = new Model(), chin = new Model();
  torso.ball([-0.03, 0.032, 0], [0.962, 0.323, 0.309], orange);
  torso.ball([-0.417, 0.144, 0], [0.532, 0.25, 0.313], rust);
  torso.ball([0.509, 0.037, 0], [0.445, 0.395, 0.347], orange);
  torso.rod([0.508, 0.044, 0], [0.974, 0.38, 0], 0.337, 0.225, orange);
  torso.ball([0.689, -0.02, 0], [0.316, 0.371, 0.298], cream);
  torso.rod([0.717, 0.04, 0], [0.561, -0.452, 0], 0.259, 0.017, cream);
  torso.rod([0.689, -0.01, 0], [1.078, 0.235, 0], 0.286, 0.181, cream);
  face.ball([0, 0, 0], [0.415, 0.351, 0.356], orange);
  face.rod([0.216, -0.051, 0], [0.664, -0.082, 0], 0.221, 0.081, flame);
  face.rod([0.242, -0.152, 0], [0.634, -0.121, 0], 0.169, 0.059, cream);
  face.ball([0.666, -0.059, 0], [0.086, 0.075, 0.109], black);
  for (const side of [-1, 1]) {
    const z = side * 0.284;
    face.ball([0.079, -0.122, z], [0.256, 0.153, 0.119], cream);
    face.rod([0.017, -0.129, z], [-0.35, -0.182, side * 0.394], 0.15, 0.012, cream, 6);
    face.rod([-0.061, 0.019, z], [-0.396, -0.044, side * 0.363], 0.152, 0.01, orange, 6);
    face.rod([0.114, 0.148, z], [0.343, 0.103, side * 0.235], 0.041, 0.064, flame);
    face.ball([0.259, 0.049, z], [0.082, 0.073, 0.058], black);
    face.ball([0.287, 0.069, side * 0.333], [0.022, 0.021, 0.014], cream, 0);
    face.rod([0.246, 0.049, side * 0.323], [0.129, 0.093, side * 0.336], 0.035, 0.005, black);
  }
  chin.rod([0, 0, 0], [0.392, 0.005, 0], 0.087, 0.042, cream);
  chin.rod([0, 0.062, 0], [0.386, 0.025, 0], 0.08, 0.044, black);
  const body = part(torso, material), head = part(face, material), jaw = part(chin, material);
  const tail = part(brush(), material);
  const tuft = new Model();
  tuft.rod([0, 0, 0], [-0.376, 0.123, 0], 0.28, 0.166, cream);
  tuft.rod([-0.278, 0.07, 0], [-0.642, 0.384, 0], 0.202, 0.014, cream);
  const tip = part(tuft, material);
  tail.add(tip);
  tip.position.set(-1.304, -0.232, 0);
  body.add(head, tail);
  head.position.set(0.999, 0.389, 0);
  tail.position.set(-0.749, 0.104, 0);
  head.add(jaw);
  jaw.position.set(0.203, -0.226, 0);
  const ears = [-1, 1].map((side) => {
    const ear = part(pointedEar(side), material);
    ear.position.set(-0.068, 0.241, side * 0.204);
    head.add(ear);
    return ear;
  });
  return {
    body,
    pose(beat: number, tilt: number, yip: number) {
      head.rotation.z = 0.028 * Math.sin(beat) + 0.18 * yip - tilt;
      jaw.rotation.z = 0.032 - 0.36 * yip;
      tail.rotation.set(0, 0.214 * Math.sin(beat), -tilt + 0.123 * Math.cos(beat + 0.6));
      tip.rotation.set(0, -0.182 * Math.cos(beat), 0.141 * Math.sin(beat));
      ears[0].rotation.z = 0.233 + 0.112 * Math.sin(beat) - 0.27 * yip;
      ears[1].rotation.z = 0.182 + 0.086 * Math.sin(beat + 0.6) - 0.21 * yip;
    },
  };
}
