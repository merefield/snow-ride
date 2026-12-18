import THREE from './deps_client.ts';
import { Model, part, type Vec } from './models.ts';

const white = 0xfff9e7, russet = 0xb95421, mask = 0x402521, ink = 0x1b1722;
const copper = 0xe78738, brass = 0xffbf32, red = 0xea202a;

function rumCask() {
  const oak = new Model();
  // Twelve bowed oak staves, iron hoops, brass rims and a bung.
  const ring = (x: number, r: number, i: number): Vec => {
    const angle = (i + 0.5) * Math.PI / 6;
    return [x, Math.sin(angle) * r, Math.cos(angle) * r];
  };
  const wood = [0xa44d1a, 0xd27928, 0xb85d17, 0xe19037];
  for (let i = 0; i < 12; i++) {
    for (const side of [-1, 1]) {
      const a = ring(0, 0.218, i), b = ring(0, 0.218, i + 1);
      const c = ring(side * 0.313, 0.179, i + 1), d = ring(side * 0.313, 0.179, i);
      oak.triangle(a, b, c, wood[i % 4]);
      oak.triangle(c, d, a, wood[i % 4]);
    }
  }
  for (const side of [-1, 1]) {
    const band = (x: number, width: number, r: number, color: number) => {
      oak.rod([side * x, 0, 0], [side * (x + width), 0, 0], r, r, color, 16);
    };
    band(0.167, 0.069, 0.205, ink);
    band(0.224, 0.012, 0.207, brass);
    band(0.294, 0.025, 0.187, ink);
    band(0.318, 0.008, 0.15, copper);
    // Paint the stencil both ways so it reads from either side of the piste.
    const label = ['11010110001', '10110111011', '11010110101', '10110110001', '10111110001'];
    for (const [row, line] of label.entries()) {
      for (let col = 0; col < line.length; col++) {
        if (line[col] === '0') continue;
        const x = (col - 5) * 0.023 + (Math.min(2, Math.floor(col / 3)) - 1) * 0.016;
        oak.box(
          [side * x, (2 - row) * 0.027, side * (0.212 - 0.12 * Math.abs(x))],
          [0.023, 0.027, 0.014],
          white,
        );
      }
    }
  }
  oak.rod([0, 0.201, 0], [0, 0.261, 0], 0.048, 0.042, 0x6f2e18);
  return oak;
}

function rescueCoat() {
  const m = new Model();
  m.ball([-0.059, 0.045, 0], [0.966, 0.407, 0.411], white);
  m.ball([-0.331, 0.117, 0], [0.703, 0.403, 0.435], russet);
  m.ball([0.24, 0.203, 0], [0.612, 0.332, 0.401], russet);
  m.ball([0.55, 0.075, 0], [0.478, 0.507, 0.464], white);
  m.rod([0.602, 0.145, 0], [0.946, 0.609, 0], 0.424, 0.333, white);
  for (const side of [-1, 1]) {
    m.ball([-0.547, 0.011, side * 0.324], [0.325, 0.331, 0.128], russet);
    for (let i = 0; i < 5; i++) {
      const z = side * (0.162 + 0.059 * i);
      m.rod([0.77 - 0.058 * i, 0.045, z], [0.61 - 0.1 * i, -0.423 + 0.034 * i, z], 0.138, 0.012, white, 6);
    }
  }
  m.rod([0.705, 0.321, 0], [0.81, 0.462, 0], 0.452, 0.438, red, 16);
  for (const side of [-1, 1]) {
    m.box([0.758, 0.396, side * 0.436], [0.139, 0.146, 0.043], brass);
    m.ball([0.938, 0.246, side * 0.35], [0.041, 0.043, 0.044], brass, 0);
  }
  m.ball([1.113, 0.21, 0], [0.094, 0.097, 0.113], brass);
  return m;
}

function maskedFace() {
  const m = new Model();
  m.ball([0.031, 0.05, 0], [0.439, 0.416, 0.406], russet, 2);
  m.ball([0.228, 0.184, 0], [0.249, 0.284, 0.124], white);
  for (const side of [-1, 1]) {
    const z = side * 0.257;
    m.ball([0.234, 0.078, z], [0.231, 0.256, 0.181], mask);
    m.ball([0.319, 0.222, side * 0.375], [0.093, 0.048, 0.066], copper);
    m.ball([0.349, 0.098, side * 0.382], [0.094, 0.097, 0.063], 0xc57b40);
    m.ball([0.365, 0.106, side * 0.399], [0.079, 0.081, 0.067], ink);
    m.ball([0.392, 0.136, side * 0.453], [0.025, 0.025, 0.018], white, 0);
    m.ball([0.316, -0.119, z], [0.208, 0.176, 0.102], white);
    m.ball([0.497, -0.12, side * 0.127], [0.211, 0.187, 0.168], white);
    for (let i = 0; i < 3; i++) {
      m.ball([0.495 + 0.055 * i, -0.115 - (i % 2) * 0.068, 0.284 * side], [0.016, 0.016, 0.016], mask, 0);
    }
  }
  m.ball([0.537, 0.013, 0], [0.184, 0.137, 0.22], white);
  m.ball([0.689, 0.038, 0], [0.131, 0.111, 0.18], ink);
  return m;
}

export function saintBernard(material: THREE.Material) {
  const body = part(rescueCoat(), material);
  const head = part(maskedFace(), material);
  head.position.set(1.073, 0.698, 0);
  const ears = [-1, 1].map((side) => {
    const flap = new Model();
    flap.ball([0, -0.077, 0], [0.197, 0.172, 0.136], mask);
    flap.rod([0, -0.085, 0], [-0.149, -0.412, 0], 0.187, 0.138, mask);
    flap.ball([-0.146, -0.386, 0], [0.154, 0.15, 0.145], mask);
    const ear = part(flap, material);
    ear.position.set(-0.109, 0.272, side * 0.342);
    head.add(ear);
    return ear;
  });
  const chin = new Model(), brush = new Model();
  chin.ball([0.197, -0.034, 0], [0.231, 0.093, 0.196], white);
  chin.ball([0.243, 0.049, 0], [0.262, 0.069, 0.205], ink);
  chin.ball([0.405, 0.066, 0], [0.15, 0.05, 0.143], 0xff5170);
  chin.ball([0.521, 0.007, 0], [0.071, 0.109, 0.128], 0xff5170);
  const jaw = part(chin, material);
  jaw.position.set(0.17, -0.214, 0);
  head.add(jaw);
  brush.rod([0, 0, 0], [-0.49, 0.084, 0], 0.139, 0.21, russet);
  brush.ball([-0.524, 0.114, 0], [0.218, 0.198, 0.177], russet);
  brush.rod([-0.461, 0.084, 0], [-0.844, 0.31, 0], 0.21, 0.164, russet);
  brush.rod([-0.802, 0.284, 0], [-1.131, 0.677, 0], 0.192, 0.026, white);
  for (let i = 0; i < 4; i++) {
    brush.rod(
      [-0.27 - 0.15 * i, 0.092 + i * 0.04, 0],
      [-0.61 - 0.13 * i, -0.149 + i * 0.068, 0],
      0.14,
      0.01,
      russet,
    );
  }
  const tail = part(brush, material);
  tail.position.set(-0.84, 0.185, 0);
  const leather = new Model();
  for (const side of [-1, 1]) {
    leather.rod([0, 0, side * 0.083], [0.325 + 0.195 * side, -0.48, 0], 0.033, 0.043, mask);
  }
  const hanger = part(leather, material), cask = part(rumCask(), material);
  hanger.position.set(1.11, 0.205, 0);
  cask.position.set(0.325, -0.48, 0);
  hanger.add(cask);
  body.add(head, tail, hanger);
  return {
    body,
    pose(beat: number, tilt: number, bark: number) {
      head.rotation.z = 0.024 * Math.sin(beat) + 0.14 * bark - tilt;
      jaw.rotation.z = -0.14 - 0.314 * bark - 0.061 * Math.sin(beat);
      tail.rotation.set(0, 0.262 * Math.cos(beat), 0.048 + 0.19 * Math.sin(beat));
      ears[0].rotation.z = -0.26 + 0.283 * Math.cos(beat - 0.42);
      ears[1].rotation.z = -0.26 + 0.283 * Math.cos(beat - 0.1);
      // The sling lags each stride and the barrel rocks inside the sling.
      const swing = 0.264 * Math.sin(beat - 0.93);
      hanger.rotation.z = swing - tilt;
      cask.rotation.set(0.092 * Math.sin(beat), 0.16, -0.63 * swing + 0.042 * Math.sin(beat * 2));
    },
  };
}
