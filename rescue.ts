import THREE from './deps_client.ts';
import { type Point, rescueFlight } from './course.ts';
import { Model } from './models.ts';

const rescueRed = 0xf32723;
const white = 0xfffcf2;
const yellow = 0xffc21c;
const carbon = 0x172638;
const steel = 0x5d7186;

// Each station gives the distance along the fuselage, half-beam, roof
// and floor. Wrap the cockpit glazing over the same curved nose as the hull.
function cabin(m: Model) {
  const stations = [
    [-3.48, 0.46, 0.85, -0.15],
    [-2.6, 1.06, 1.15, -1.14],
    [-1.75, 1.38, 1.34, -1.4],
    [-0.12, 1.44, 1.42, -1.44],
    [1.37, 1.41, 1.34, -1.4],
    [2.16, 1.24, 1.02, -1.32],
    [3.08, 0.88, 0.2, -1.15],
    [3.52, 0.41, -0.34, -0.9],
    [3.6, 0, -0.57, -0.61],
  ];
  const section = [[0, 0], [0.07, 0.67], [0.19, 0.93], [0.28, 0.98], [0.43, 1], [0.76, 0.97], [0.87, 0.83], [
    0.97,
    0.54,
  ], [1, 0]];
  for (const side of [-1, 1]) {
    const point = (i: number, j: number): [number, number, number] => {
      const [x, width, roof, floor] = stations[i];
      const [t, breadth] = section[j];
      return [x, floor + (roof - floor) * t, side * width * breadth];
    };
    for (let i = 0; i < stations.length - 1; i++) {
      for (let j = 0; j < section.length - 1; j++) {
        const glass = i >= 3 && i <= 5 && j >= 4 && (j <= 5 || i > 3);
        const hull = j < 2 ? white : j === 2 ? yellow : rescueRed;
        const tint = glass ? (j === 4 ? 0x123a53 : 0x23668a) : hull;
        const a = point(i, j), b = point(i + 1, j), c = point(i + 1, j + 1), d = point(i, j + 1);
        m.triangle(a, b, c, tint);
        m.triangle(c, d, a, glass && j === 5 ? 0x63a8c5 : tint);
      }
    }
    // Windscreen pillars, door rails and the white ski patrol insignia.
    for (const i of [3, 4, 6]) {
      for (let j = 4; j < (i === 3 ? 6 : 8); j++) {
        m.rod(point(i, j), point(i, j + 1), 0.055, 0.055, carbon, 5);
      }
    }
    m.rod(point(4, 8), point(5, 8), 0.045, 0.045, carbon, 5);
    m.rod(point(5, 8), point(6, 8), 0.045, 0.045, carbon, 5);
    m.rod(point(2, 6), point(3, 6), 0.043, 0.043, white);
    m.box([-0.92, 0.15, side * 1.386], [0.34, 1.13, 0.12], white);
    m.box([-0.92, 0.15, side * 1.386], [1.13, 0.34, 0.12], white);
    m.box([0.16, -0.32, side * 1.43], [0.33, 0.08, 0.1], carbon);
  }
}

function airframe() {
  const m = new Model();
  cabin(m);
  // Tapered tail boom, high fin, horizontal stabiliser and tail drive.
  m.rod([-2.78, 0.32, 0], [-9.03, 1.09, 0], 0.78, 0.226, white, 12);
  for (let i = 0; i < 3; i++) {
    const x = -6.43 - 0.64 * i, y = 0.32 - (x + 2.78) * 0.123;
    m.rod([x, y, 0], [x - 0.34, y + 0.042, 0], 0.48 - i * 0.056, 0.45 - i * 0.056, rescueRed, 12);
  }
  m.part(new THREE.BoxGeometry(0.88, 3.15, 0.26).rotateZ(0.35), rescueRed, [-9, 1.65, 0]);
  m.box([-9.5, 3.08, 0], [0.93, 0.28, 0.27], yellow);
  m.box([-6.9, 0.99, 0], [0.86, 0.12, 4.2], rescueRed);
  m.rod([-9.07, 1.47, -0.31], [-9.07, 1.47, 0.45], 0.18, 0.15, carbon);
  for (const side of [-1, 1]) {
    // Turbines and exhausts above the doors.
    const z = side * 0.62;
    m.ball([-1, 1.33, z], [1.8, 0.59, 0.56], rescueRed);
    m.rod([-1.96, 1.47, z], [-2.96, 1.54, z], 0.37, 0.31, steel, 12);
    m.rod([-2.96, 1.54, z], [-2.99, 1.54, z], 0.258, 0.254, carbon, 12);
    m.ball([0.28, 1.59, z], [0.24, 0.23, 0.33], carbon, 0);
    // Splayed undercarriage with upturned skids.
    for (const x of [-1.45, 1.23]) {
      m.rod([x, -1.03, z], [x, -2.11, 2 * z], 0.105, 0.09, carbon);
    }
    m.rod([-2.5, -2.11, 2 * z], [2.25, -2.11, 2 * z], 0.088, 0.1, carbon);
    m.rod([2.2, -2.11, 2 * z], [2.77, -1.73, 2 * z], 0.1, 0.078, carbon);
  }
  m.ball([2.08, -1.33, 0], [0.36, 0.37, 0.37], steel);
  m.ball([2.21, -1.52, 0], [0.243, 0.211, 0.24], 0xfff79c);
  m.rod([0, 1.25, 0], [0, 2.47, 0], 0.24, 0.11, steel);
  m.rod([0, 2.38, 0], [0, 2.58, 0], 0.42, 0.36, carbon);
  return m.build();
}

function rotor(material: THREE.Material) {
  const m = new Model();
  for (let i = 0; i < 3; i++) {
    const angle = i * Math.PI * 2 / 3;
    for (const [r, length, tint] of [[0.72, 1.3, steel], [4.11, 5.5, carbon], [7.16, 0.6, yellow]]) {
      m.part(new THREE.BoxGeometry(length, 0.058, 0.38).rotateY(angle), tint, [
        r * Math.cos(angle),
        0,
        -r * Math.sin(angle),
      ]);
    }
  }
  const blades = new THREE.Mesh(m.build(), material);
  // A faint swept disc keeps the rotor readable even at low frame rates.
  const sweep = new THREE.Mesh(
    new THREE.RingGeometry(1.32, 7.46, 48).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({
      color: carbon,
      transparent: true,
      opacity: 0.11,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  blades.add(sweep);
  return blades;
}

export function rescueHelicopter(scene: THREE.Scene, material: THREE.Material) {
  const helicopter = new THREE.Mesh(airframe(), material);
  helicopter.castShadow = true;
  helicopter.scale.setScalar(1.38);
  const main = rotor(material);
  main.position.y = 2.49;
  const tail = main.clone();
  tail.scale.setScalar(0.18);
  tail.position.set(-9.07, 1.47, 0.49);
  const beacon = new THREE.Mesh(
    new THREE.SphereGeometry(0.18, 8, 6),
    new THREE.MeshBasicMaterial({ color: 0xfff4ae }),
  );
  beacon.position.set(-9.6, 3.28, 0);
  helicopter.add(main, tail, beacon);
  scene.add(helicopter);
  return (player: Point, time: number) => {
    const flight = rescueFlight(player);
    helicopter.visible = !!flight && flight.ahead > -25;
    if (!flight || !helicopter.visible) return;
    helicopter.position.set(flight.x, flight.y, -flight.ahead);
    helicopter.rotation.set(0.084 * Math.sin(time), flight.yaw, -0.061 + 0.024 * Math.sin(time * 1.7), 'YXZ');
    const angle = time * 2 * Math.PI * 5.5;
    main.rotation.y = angle;
    tail.rotation.set(Math.PI / 2, angle * 4, 0);
    beacon.visible = time % 1.03 < 0.17;
  };
}
