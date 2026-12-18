import THREE from './deps_client.ts';
import type { Crossing } from './course.ts';
import { Model, part, type Vec } from './models.ts';
import { footprints } from './wildlife.ts';

const white = 0xf7fdff, frost = 0xc1ddf2, blue = 0x90b9d9;
const skin = 0x365073, dark = 0x18243c, ivory = 0xffe4ad;

// Tapered locks break up the outline of the winter coat and overhang
// the joints. Local +Z is the direction of travel.
function fringe(m: Model, at: Vec, rx: number, rz: number, length: number, count: number, color: number) {
  for (let i = 0; i < count; i++) {
    const a = 2 * Math.PI * i / count;
    const x = Math.sin(a) * rx, z = Math.cos(a) * rz;
    const base: Vec = [at[0] + x, at[1], at[2] + z];
    const tip: Vec = [
      base[0] + x * 0.36 + Math.sin(7 * i) * 0.08,
      base[1] - length * (0.88 + Math.sin(4.1 * i) * 0.23),
      base[2] + z * 0.31,
    ];
    m.rod(base, tip, 3.8 * rx / count, 0.018, color, 6);
  }
}

function face(material: THREE.Material) {
  const skull = new Model(), chin = new Model();
  skull.ball([0, 0.09, 0], [1.02, 0.98, 0.94], white);
  skull.ball([0, -0.05, 0.61], [0.87, 0.78, 0.4], blue);
  skull.ball([0, 0.01, 0.74], [0.76, 0.61, 0.37], skin);
  skull.ball([0, -0.35, 0.87], [0.57, 0.44, 0.29], 0x330e2b);
  skull.ball([0, -0.116, 1.045], [0.6, 0.172, 0.232], skin);
  skull.ball([0, -0.016, 1.245], [0.29, 0.154, 0.15], dark);
  chin.ball([0, -0.27, 0.37], [0.61, 0.32, 0.55], frost);
  chin.ball([0, -0.17, 0.47], [0.575, 0.218, 0.46], skin);
  chin.ball([0, 0.016, 0.496], [0.388, 0.075, 0.268], 0xb8485b);
  fringe(chin, [0, -0.31, 0.36], 0.42, 0.38, 0.42, 9, white);
  for (const side of [-1, 1]) {
    skull.ball([side * 0.12, -0.055, 1.37], [0.066, 0.045, 0.029], 0x090f23);
    const eye = side * 0.346;
    skull.ball([eye, 0.218, 1.021], [0.259, 0.187, 0.104], dark);
    skull.ball([eye, 0.211, 1.098], [0.165, 0.112, 0.084], 0xff9b12);
    skull.ball([eye, 0.219, 1.155], [0.101, 0.094, 0.045], 0xffea51);
    skull.ball([eye - 0.031 * side, 0.213, 1.193], [0.043, 0.081, 0.026], 0x2e1428);
    skull.rod([side * 0.07, 0.295, 1.16], [side * 0.77, 0.564, 0.84], 0.121, 0.225, white);
    for (let i = 0; i < 3; i++) {
      skull.rod(
        [side * 0.77, 0.29 - i * 0.29, 0.54],
        [side * (1.21 - i * 0.12), -0.32 - i * 0.35, 0.78],
        0.32,
        0.016,
        i === 2 ? frost : white,
        7,
      );
      skull.rod(
        [side * (0.09 + i * 0.137), -0.22, 1.18],
        [side * (0.09 + i * 0.131), -0.35 - 0.031 * i, 1.2],
        0.085,
        0.009,
        ivory,
        6,
      );
    }
    // Upturned tusks on the moving jaw and a pair of swept mountain horns.
    chin.rod([side * 0.43, -0.13, 0.714], [side * 0.5, 0.22, 0.732], 0.138, 0.076, ivory);
    chin.rod([side * 0.5, 0.22, 0.732], [side * 0.469, 0.43, 0.646], 0.079, 0.01, white);
    skull.rod([side * 0.77, 0.48, 0], [side * 1.239, 0.655, -0.13], 0.286, 0.203, 0x354260);
    skull.rod([side * 1.229, 0.643, -0.13], [side * 1.47, 1.015, -0.24], 0.211, 0.144, 0x586585);
    skull.rod([side * 1.47, 1.015, -0.24], [side * 1.51, 1.518, -0.54], 0.146, 0.01, 0x9cacbf);
  }
  for (let i = -1; i <= 1; i++) {
    skull.rod([i * 0.29, 0.814, 0.2], [i * 0.46, 1.334 - Math.abs(i) * 0.21, -0.18], 0.24, 0.02, white, 6);
  }
  const head = part(skull, material), jaw = part(chin, material);
  jaw.position.set(0, -0.251, 0.59);
  head.add(jaw);
  return { head, jaw };
}

function arm(side: number, material: THREE.Material) {
  const upper = new Model(), lower = new Model();
  upper.ball([0, -0.16, 0], [0.69, 0.71, 0.77], white);
  upper.rod([0, -0.1, 0], [0, -1.39, 0], 0.61, 0.386, frost);
  fringe(upper, [0, -0.27, 0], 0.514, 0.54, 0.837, 11, white);
  lower.ball([0, -0.43, 0], [0.533, 0.904, 0.581], frost);
  fringe(lower, [0, -0.584, 0], 0.408, 0.425, 0.76, 10, white);
  lower.ball([0, -1.399, 0.044], [0.38, 0.462, 0.47], skin);
  lower.ball([-side * 0.17, -1.464, 0.448], [0.185, 0.34, 0.18], dark);
  for (let i = 0; i < 4; i++) {
    const z = (i - 1.5) * 0.21;
    lower.rod([side * 0.16, -1.45, z], [-0.03 * side, -1.9, z], 0.147, 0.112, skin);
    lower.rod([-0.03 * side, -1.898, z], [-0.19 * side, -2.04, z], 0.109, 0.013, ivory);
  }
  const shoulder = part(upper, material), elbow = part(lower, material);
  shoulder.position.set(side * 1.345, 1.584, 0);
  elbow.position.y = -1.322;
  shoulder.add(elbow);
  return { shoulder, elbow, side };
}

const stride = 5.25, stance = 0.57, bone = 1.25;

function leg(side: number, material: THREE.Material) {
  const thigh = new Model(), shin = new Model(), foot = new Model();
  thigh.rod([0, 0, 0], [0, -bone, 0], 0.55, 0.35, blue);
  thigh.ball([0, -0.48, 0], [0.527, 0.767, 0.537], frost);
  fringe(thigh, [0, -0.47, 0], 0.414, 0.421, 0.62, 10, frost);
  shin.ball([0, -0.48, 0], [0.45, 0.852, 0.466], frost);
  fringe(shin, [0, -0.5, 0], 0.328, 0.366, 0.706, 9, white);
  foot.ball([0, 0, 0.26], [0.53, 0.305, 0.773], skin);
  for (let i = 0; i < 4; i++) {
    const x = (i - 1.5) * 0.234;
    foot.ball([x, -0.045, 0.796], [0.161, 0.184, 0.297], dark, 0);
    foot.rod([x, -0.055, 0.95], [x, -0.125, 1.218], 0.122, 0.018, ivory, 6);
  }
  const hip = part(thigh, material), knee = part(shin, material), ankle = part(foot, material);
  hip.add(knee);
  knee.add(ankle);
  knee.position.y = ankle.position.y = -bone;
  const offset = side < 0 ? 0.5 : 0;
  const lateral = 0.586 * side;
  return {
    hip,
    offset,
    x: 0,
    z: -lateral,
    step(phase: number, height: number) {
      // Overlap the two planted feet briefly to transfer the weight. The
      // planted foot moves back at ground speed, then swings past the other.
      const cycle = (phase + offset) % 1;
      const swing = Math.PI * Math.max(0, cycle - stance) / (1 - stance);
      const forward = stride * (cycle < stance ? stance / 2 - cycle : -stance / 2 * Math.cos(swing));
      const drop = height - 0.272 - 0.485 * Math.sin(swing);
      const reach = Math.atan2(forward, drop);
      const bend = Math.acos(Math.min(1, Math.hypot(drop, forward) / (2 * bone)));
      hip.position.set(lateral, height, 0);
      hip.rotation.x = -reach - bend;
      knee.rotation.x = 2 * bend;
      ankle.rotation.x = reach - bend + 0.26 * Math.sin(2 * swing);
    },
  };
}

export function lumberingYeti(material: THREE.Material) {
  const group = new THREE.Group();
  const coat = new Model();
  coat.ball([0, 0.39, 0], [1.021, 1.052, 0.83], blue);
  coat.ball([0, 1.203, -0.094], [1.631, 1.199, 1.044], frost);
  coat.ball([0, 1.838, -0.224], [1.39, 0.86, 1.082], white);
  fringe(coat, [0, 0.348, 0], 0.86, 0.654, 0.744, 15, frost);
  fringe(coat, [0, 1.333, 0], 1.334, 0.814, 0.779, 18, white);
  coat.ball([0, 1.472, 0.621], [1.07, 0.793, 0.557], white);
  const body = part(coat, material);
  const { head, jaw } = face(material);
  head.position.set(0, 2.43, 0.89);
  body.add(head);
  group.add(body);
  const arms = [-1, 1].map((side) => arm(side, material));
  const legs = [-1, 1].map((side) => leg(side, material));
  const { tracks, showTracks } = footprints('yeti', legs, stride, stance);
  for (const { shoulder } of arms) body.add(shoulder);
  for (const { hip } of legs) group.add(hip);
  return {
    group,
    tracks,
    pose(yeti: Crossing, time: number, dx: number, ahead: number) {
      const dir = yeti.direction;
      const travel = yeti.x * dir / stride;
      const phase = travel - Math.floor(travel);
      const beat = 2 * Math.PI * (phase - stance / 2);
      const age = Number.isFinite(yeti.calledAt) ? time - yeti.calledAt : -1;
      const turn = THREE.MathUtils.smoothstep(age, 0, 0.33);
      const roar = turn * (1 - THREE.MathUtils.smoothstep(age, 1.38, 1.92));
      const sway = Math.cos(beat);
      const height = 2.061 + 0.105 * Math.cos(2 * beat);
      const twist = -dir * (0.25 + 0.22 * turn) + 0.12 * Math.sin(beat);
      body.position.set(0.173 * sway, height, 0);
      body.rotation.set(0.235 - 0.14 * roar, twist, -0.094 * sway, 'YXZ');
      const glance = THREE.MathUtils.clamp(Math.atan2(dx, Math.max(4, ahead)), -0.45, 0.45);
      head.rotation.set(
        -0.146 - 0.149 * roar,
        -dir * 0.282 + turn * (glance - dir * 0.791),
        0.05 * sway,
        'YXZ',
      );
      jaw.rotation.x = 0.09 + 0.045 * Math.sin(beat * 2) + roar * (0.74 + 0.049 * Math.sin(33 * age));
      for (const { shoulder, elbow, side } of arms) {
        shoulder.rotation.set(0.42 - side * 0.58 * Math.sin(beat), 0, side * (0.188 + 0.305 * roar));
        elbow.rotation.x = -0.698 + side * 0.134 * Math.cos(beat) - 0.205 * roar;
      }
      for (const limb of legs) limb.step(phase, height);
      showTracks(yeti, group.position.z);
    },
  };
}
