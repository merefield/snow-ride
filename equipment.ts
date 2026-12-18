import THREE from './deps_client.ts';
import {
  bridgeHalfLength,
  bridgeRail,
  eyeHeight,
  flagHeight,
  type Gate,
  gateHalfWidth,
  gateSpacing,
  gatesPerLevel,
  giftCount,
  halfWidth,
  heightAt,
  type Jump,
  landingDuration,
  ringRadius,
  type Run,
  sightDistance,
  skiHeight,
} from './course.ts';
import { fencePanel, gatePole, Model } from './models.ts';
import { seededRandom } from './random.ts';

const navy = '#112d4b';
const red = '#ff3827';
const white = '#fffdf0';

function paint(width: number, height: number, draw: (c: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  draw(canvas.getContext('2d')!);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}

function mountain(ctx: CanvasRenderingContext2D, x: number, y: number, size: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size, size);
  ctx.fillStyle = white;
  ctx.fill(
    new Path2D(
      'M -1 .5 L -.34 -.36 L -.14 -.12 L .24 -.68 L 1 .5 L .65 .5 L .23 -.15 L -.2 .5 L -.67 .5 L -.33 .07 L -.42 -.04 L -.8 .5 Z M .03 .5 L .25 .18 L .49 .5 Z',
    ),
  );
  ctx.restore();
}

function flagMaterial(kind: 'race' | 'jump' | 'high' | 'bridge') {
  const jump = kind !== 'race';
  const map = paint(256, 512, (ctx) => {
    const gradient = ctx.createLinearGradient(0, 0, 256, 40);
    const colors = {
      race: ['#d71629', '#ff3921', '#f71b23', '#ff4526'],
      jump: ['#0553bb', '#009afc', '#0272e4', '#00a7f5'],
      high: ['#5723b9', '#a244ff', '#7419e4', '#bd40fa'],
      bridge: ['#00625f', '#00b8a8', '#00857d', '#00c7a1'],
    }[kind];
    [0, 0.24, 0.67, 1].forEach((stop, i) => gradient.addColorStop(stop, colors[i]));
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 256, 512);
    ctx.fillStyle = navy;
    ctx.fill(new Path2D('M0 0 H256 V64 L0 130 Z M0 500 L256 432 V512 H0 Z'));
    ctx.fillStyle = jump ? '#ffcf18' : white;
    ctx.fill(new Path2D('M0 142 L256 74 V92 L0 160 Z M0 463 L256 395 V412 L0 480 Z'));
    mountain(ctx, 118, 51, 58);
    // Right-hand banner faces in. The left banner uses the mirrored artwork.
    ctx.fillStyle = white;
    if (kind === 'bridge') {
      ctx.fill(new Path2D('M25 225 Q128 121 231 225 V309 H191 V253 Q128 185 65 253 V309 H25 Z'));
      ctx.strokeStyle = white;
      ctx.lineWidth = 19;
      for (const y of [334, 382]) {
        ctx.beginPath();
        ctx.moveTo(24, y);
        ctx.bezierCurveTo(95, y - 61, 143, y + 61, 232, y - 12);
        ctx.stroke();
      }
    } else if (kind === 'high') {
      ctx.save();
      for (let i = 0; i < 3; i++) {
        ctx.fillStyle = i === 0 ? '#ffdc26' : white;
        ctx.fill(new Path2D('M37 226L128 157L219 226V273L128 204L37 273Z'));
        ctx.translate(0, 73);
      }
      ctx.restore();
    } else if (jump) {
      ctx.fill(
        new Path2D('M40 254L128 169L216 254V317L128 234L40 317Z M40 355L128 270L216 355V418L128 335L40 418Z'),
      );
    } else {
      ctx.fill(new Path2D('M 44 304 L 132 184 H 207 L 121 304 L 207 400 H 132 Z'));
    }
    ctx.fillStyle = '#ffffff50';
    ctx.fillRect(7, 0, 3, 512);
    ctx.fillRect(245, 0, 3, 512);
  });
  return new THREE.MeshLambertMaterial({
    map,
    side: THREE.DoubleSide,
    emissiveMap: map,
    emissive: 0x999999,
  });
}

function signMaterial(text: string) {
  const map = paint(1536, 192, (ctx) => {
    ctx.fillStyle = navy;
    ctx.fillRect(0, 0, 1536, 192);
    ctx.fillStyle = red;
    ctx.fillRect(0, 180, 1536, 12);
    for (let i = 0; i < 4; i++) {
      for (let j = 0; j < 4; j++) {
        if ((i + j) % 2 === 0) continue;
        ctx.fillStyle = white;
        ctx.fillRect(i * 45, j * 45, 45, 45);
        ctx.fillRect(1491 - i * 45, j * 45, 45, 45);
      }
    }
    ctx.font = 'italic 900 94px Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = white;
    ctx.fillText(text, 768, 96, 1040);
  });
  return new THREE.MeshBasicMaterial({ map, side: THREE.DoubleSide });
}

function flag(material: THREE.Material, side: number) {
  const geometry = new THREE.PlaneGeometry(1, 1, 10, 6);
  const { position, uv } = geometry.attributes;
  for (let i = 0; i < position.count; i++) {
    const u = uv.getX(i), v = uv.getY(i);
    position.setXYZ(
      i,
      u * (1.68 + 0.22 * v),
      flagHeight - 0.13 - 3.62 * (1 - v) +
        u * (0.25 - 0.36 * v),
      Math.sin(u * 5 + v * 0.45) * 0.19 * u,
    );
  }
  geometry.computeVertexNormals();
  const cloth = new THREE.Mesh(geometry, material);
  cloth.scale.x = side;
  cloth.castShadow = true;
  return cloth;
}

export function courseMarkers(scene: THREE.Scene, painted: THREE.Material) {
  const poleShape = gatePole(flagHeight);
  const cloth = {
    race: flagMaterial('race'),
    mogul: flagMaterial('jump'),
    high: flagMaterial('high'),
    bridge: flagMaterial('bridge'),
  };
  const signs = [signMaterial('Merefield Technology'), signMaterial('https://merefield.tech')];
  const markers = Array.from({ length: Math.ceil(sightDistance / gateSpacing) }, () => {
    const group = new THREE.Group();
    const sides = [-1, 1].map((side) => {
      const support = new THREE.Group();
      const pole = new THREE.Mesh(poleShape, painted);
      const panel = flag(cloth.race, side);
      pole.castShadow = true;
      support.add(pole, panel);
      group.add(support);
      return { support, panel, side };
    });
    const banner = new THREE.Mesh(new THREE.PlaneGeometry(gateHalfWidth * 2, 1.82), signs[0]);
    banner.castShadow = true;
    group.add(banner);
    scene.add(group);
    return { group, sides, banner };
  });

  // The opening pair frames the start and is safely centred. Only the race
  // gates in run.gates count towards the next level.
  const start: Gate = { x: 0, s: 13.5, number: 0 };
  return (gates: Gate[], distance: number, time: number, field: number) => {
    start.s = field < 0.56 ? 52 : Math.max(13.5, 10.1 / field);
    const atStart = distance < start.s;
    markers.forEach(({ group, sides, banner }, i) => {
      const gate = atStart ? (i === 0 ? start : undefined) : gates[i];
      group.visible = !!gate && gate.s - distance < sightDistance;
      if (!gate || !group.visible) return;
      group.position.set(gate.x, 0, distance - gate.s);
      for (const { support, panel, side } of sides) {
        const offset = side * (gate.jump?.bridge ? bridgeRail : gateHalfWidth);
        support.position.set(offset, heightAt(gate.x + offset, gate.s, gate.jump), 0);
        panel.material = cloth[gate.jump?.kind ?? 'race'];
        panel.rotation.y = 0.083 * Math.sin(time * 2.8 + side);
      }
      banner.visible = gate.number > 0 && gate.number % gatesPerLevel === 0;
      if (banner.visible) {
        const [left, right] = sides.map(({ support }) => support.position.y);
        banner.material = signs[(gate.number / gatesPerLevel - 1) % 2];
        banner.rotation.z = Math.atan2(right - left, gateHalfWidth * 2);
        banner.position.y = (left + right) / 2 + flagHeight - 1.03;
      }
    });
  };
}

/** A free-standing bonus target at the middle of a jump. Its open centre
 * stays clear so the next gate remains visible through the hoop. */
export function goldenHoop(scene: THREE.Scene) {
  const rim = new Model();
  const r = ringRadius + 0.17;
  rim.part(new THREE.TorusGeometry(r, 0.19, 10, 72), 0xff9800, [0, 0, 0]);
  rim.part(new THREE.TorusGeometry(r, 0.115, 8, 72), 0xffe322, [0, 0, 0.12]);
  for (let i = 0; i < 8; i++) {
    const arc = new THREE.TorusGeometry(r, 0.123, 8, 6, 0.124);
    rim.part(arc.rotateZ(i * Math.PI / 4), 0xfffde5, [0, 0, 0.13]);
  }
  const hoop = new THREE.Mesh(
    rim.build(),
    new THREE.MeshLambertMaterial({
      vertexColors: true,
      emissive: 0x572000,
    }),
  );
  scene.add(hoop);
  return (distance: number, time: number, jump?: Jump) => {
    hoop.visible = !!jump && !jump.bridge && jump.ringS > distance && jump.ringS - distance < 210;
    if (!hoop.visible || !jump) return;
    hoop.position.set(jump.x, jump.altitude(jump.x, jump.ringS) + eyeHeight, distance - jump.ringS);
    hoop.rotation.z = time * 0.65;
  };
}

export function fencing(scene: THREE.Scene, painted: THREE.Material) {
  const length = 8;
  const count = 40;
  const panels = new THREE.InstancedMesh(fencePanel(length), painted, count * 2);
  const boards = new THREE.InstancedMesh(
    new THREE.PlaneGeometry(7.8, 1.12),
    signMaterial('Merefield Technology'),
    count,
  );
  panels.castShadow = panels.receiveShadow = true;
  panels.frustumCulled = boards.frustumCulled = false;
  scene.add(panels, boards);
  const matrix = new THREE.Matrix4();
  return (distance: number, jump?: Jump) => {
    panels.count = boards.count = 0;
    for (const side of [-1, 1]) {
      const x = (halfWidth + 0.84) * side;
      for (let i = 0; i < count; i++) {
        const section = Math.floor(distance / length) + i - 1;
        const s = length * section;
        if (jump?.bridge && Math.abs(s + length / 2 - jump.s) < bridgeHalfLength) continue;
        const y = heightAt(x, s);
        const slope = (heightAt(x, s + length) - y) / length;
        // Shear along the grade so adjacent rails join and posts stay upright.
        matrix.set(1, 0, 0, x, 0, 1, -slope, y, 0, 0, 1, distance - s, 0, 0, 0, 1);
        panels.setMatrixAt(panels.count++, matrix);
        if (section % 6 === 0) {
          // deno-fmt-ignore
          matrix.set(
            0, 0, -side, x - 0.16 * side,
            -slope * side, 1, 0, y + slope * length / 2 + 1,
            side, 0, 0, distance - s - length / 2,
            0, 0, 0, 1,
          );
          boards.setMatrixAt(boards.count++, matrix);
        }
      }
    }
    panels.instanceMatrix.needsUpdate = boards.instanceMatrix.needsUpdate = true;
  };
}

function ski() {
  const map = paint(128, 1280, (ctx) => {
    ctx.fillStyle = red;
    ctx.fillRect(0, 0, 128, 1280);
    ctx.fillStyle = navy;
    ctx.fill(new Path2D('M0 0 H128 V42 Q64 24 0 42 Z M0 281 L128 223 V1280 H0 Z'));
    ctx.fillStyle = white;
    ctx.fill(new Path2D('M0 250 L128 192 V215 L0 273 Z M0 221 L128 163 V174 L0 232 Z'));
    mountain(ctx, 64, 102, 41);
    ctx.fillStyle = '#0b2138';
    ctx.fillRect(0, 0, 6, 1280);
    ctx.fillRect(122, 0, 6, 1280);
  });
  const geometry = new THREE.PlaneGeometry(1, 1, 6, 72);
  const { position, uv } = geometry.attributes;
  for (let i = 0; i < position.count; i++) {
    const u = uv.getX(i) * 2 - 1;
    // Denser rows at the upturned shovel keep the rounded tip smooth.
    const v = 1 - (1 - uv.getY(i)) ** 1.5;
    uv.setY(i, v);
    const rim = Math.abs(u) === 1;
    const lift = Math.max(0, (v - 0.77) / 0.23) ** 2;
    const width = (0.125 + lift * 0.043) * Math.sqrt(Math.max(0, 1 - Math.max(0, (v - 0.95) / 0.05) ** 2));
    position.setXYZ(
      i,
      (rim ? u : u * 1.42) * width,
      lift * 0.43 + (rim ? 0.008 : 0.062 + 0.012 * (1 - u * u)),
      -3.34 * v,
    );
    uv.setX(i, rim ? (u + 1) / 2 : 0.5 + u * 0.66);
  }
  geometry.computeVertexNormals();
  const result = new THREE.Mesh(geometry, new THREE.MeshLambertMaterial({ map, side: THREE.DoubleSide }));
  result.castShadow = result.receiveShadow = true;
  return result;
}

// The first points loop while carving. Draw the extra powder only during
// touchdown, using the same buffer and draw call on each ski.
const carvingFlecks = 96;
const landingFlecks = 288;

function spray() {
  const random = seededRandom(134);
  const seeds = Float32Array.from({ length: (carvingFlecks + landingFlecks) * 3 }, random);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(seeds, 3));
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      lean: { value: 0 },
      time: { value: 0 },
      resolution: { value: 0 },
      landing: { value: 0 },
      force: { value: 1 },
    },
    vertexShader: `
      uniform float lean;
      uniform float landing;
      uniform float force;
      uniform float time;
      uniform float resolution;
      varying vec4 color;
      varying float softness;
      void main() {
        if (gl_VertexID >= ${carvingFlecks}) {
          // Throw snow off the outside edge of each ski. Stagger the release
          // and let the larger, softer clouds expand behind the ice crystals.
          float side = sign(modelMatrix[3].x - cameraPosition.x);
          vec3 seed = fract(position + max(0.,side)*vec3(.44,.78,.23));
          float t = clamp((landing - .24*seed.x*seed.x) / (.44+.32*seed.z), 0., 1.);
          float arc = 4.*t*(1.-t);
          float power = (1.-.36*seed.x)*sqrt(force);
          vec3 p = vec3(side*(.12+t*power*(.54+2.8*seed.y)),
                        .06+arc*power*(.46+1.48*seed.z),
                        -2.94+t*(.7+1.05*seed.y));
          gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.);
          softness = gl_VertexID % 3 == 0 ? 1. : 0.;
          float size = mix(.003+.008*seed.x, .082+.15*t, softness);
          gl_PointSize = clamp(resolution*size*sqrt(force), 1.6, 144.);
          float alpha = smoothstep(0.,.09,t)*(1.-smoothstep(.32,.94,t));
          vec3 tint = mix(vec3(.68,.81,.95), vec3(1.), smoothstep(.05,.7,seed.z));
          color = vec4(tint, alpha*mix(.98,.46,softness));
          return;
        }
        softness = 0.;
        float t = fract(position.x + time*(4.+position.z*2.) + modelMatrix[3].z*0.85);
        float turn = min(1.,abs(lean));
        vec3 p = vec3(-sign(lean)*(.14 + t*turn*(.27+position.y*.7)),
                      .07 + 4.*t*(1.-t)*turn*(.23+position.z*.48),
                      -2.94 + t*(.46+position.y*.68));
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.);
        gl_PointSize = clamp(resolution*(.002 + position.z*.006), 1.6, 19.);
        vec3 tint = mix(vec3(.63,.78,1.), vec3(1.), smoothstep(.05,.52,position.x));
        color = vec4(tint, smoothstep(.08,.9,turn)*(1.-t*t));
      }
    `,
    fragmentShader: `
      varying vec4 color;
      varying float softness;
      void main() {
        float opacity = 1.-smoothstep(.19*(1.-softness),.5,length(gl_PointCoord-.5));
        vec3 powder = mix(vec3(1.), vec3(.54,.72,.94), smoothstep(.2,.9,gl_PointCoord.y));
        gl_FragColor = vec4(mix(color.rgb, powder, .76*softness), color.a*opacity);
      }
    `,
  });
  const plume = new THREE.Points(geometry, material);
  plume.frustumCulled = false;
  return plume;
}

export function skis(scene: THREE.Scene) {
  const left = ski(), right = left.clone();
  const plume = spray();
  left.add(plume);
  right.add(plume.clone());
  scene.add(left, right);
  return (
    run: Run,
    s: number,
    lean: number,
    tangent: number,
    time: number,
    resolution: number,
    dip: number,
  ) => {
    const { player: { x }, jump, flight } = run;
    const progress = flight ? (s - flight.s) / flight.length : 0;
    const tuck = Math.sin(Math.PI * progress) * (flight?.bridge ? 0.45 : 1);
    const landing = Math.min(1, (run.time - run.landedAt) / landingDuration);
    plume.geometry.setDrawRange(0, carvingFlecks + (landing < 1 ? landingFlecks : 0));
    const { uniforms } = plume.material;
    const onDeck = jump?.bridge && s >= jump.s - bridgeHalfLength;
    uniforms.lean.value = flight || onDeck ? 0 : lean;
    uniforms.landing.value = landing;
    uniforms.force.value = run.landingForce;
    uniforms.time.value = time;
    uniforms.resolution.value = resolution;
    const scale = Math.min(1, 0.72 / (tangent + 0.095));
    for (const [i, blade] of [left, right].entries()) {
      const side = i * 2 - 1;
      const centre = x + side * ((0.62 - tuck * 0.07 + 0.14 * dip) * scale);
      blade.scale.set(Math.sqrt(scale), 1, scale);
      const y = skiHeight(centre, s, jump);
      // A ski outside a missed gate should follow the shoulder, even when
      // its tip has crossed the line and the player hasn't reached it yet.
      const path = jump && !flight && Math.abs(x - jump.x) > gateHalfWidth ? heightAt : skiHeight;
      let grade = (path(centre + lean * 0.5, s + 3, jump) - y) / 3;
      if (flight) {
        const slope = (heightAt(centre, flight.end + 3) - heightAt(centre, flight.end)) / 3;
        grade = THREE.MathUtils.lerp(grade, slope, THREE.MathUtils.smoothstep(progress, 0.58, 0.96));
      }
      blade.position.set(
        centre,
        y + Math.abs(lean) * 0.025 + tuck * (0.12 + side * 0.06),
        side * lean * 0.09,
      );
      blade.rotation.set(
        Math.atan(grade) + 0.09 * tuck,
        -lean * 0.16 * scale - side * (0.012 + 0.08 * tuck),
        -lean * 0.22 + side * 0.12 * tuck,
        'YXZ',
      );
    }
  };
}

export function rewardSparkles(scene: THREE.Scene) {
  const map = paint(64, 64, (ctx) => {
    const halo = ctx.createRadialGradient(32, 32, 3, 32, 32, 32);
    halo.addColorStop(0, '#fff4a3');
    halo.addColorStop(0.55, '#ffbf3022');
    halo.addColorStop(1, '#ffbf3000');
    ctx.fillStyle = halo;
    ctx.fillRect(0, 0, 64, 64);
    ctx.fillStyle = '#ffbc15';
    ctx.fill(new Path2D('M32 0 L38 23 L58 32 L38 40 L32 64 L26 40 L6 32 L26 23Z'));
    ctx.fillStyle = '#ffffec';
    ctx.fill(new Path2D('M32 8 L36 27 L50 32 L36 37 L32 56 L28 37 L14 32 L28 27Z'));
  });
  const ringStars = 14;
  const stars = new THREE.InstancedMesh(
    new THREE.PlaneGeometry(1, 1),
    new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false }),
    giftCount * 5 + ringStars,
  );
  stars.frustumCulled = false;
  scene.add(stars);
  const matrix = new THREE.Matrix4();
  return ({ gifts, jump, player }: Run, distance: number, time: number) => {
    stars.count = 0;
    for (const { x, s } of gifts) {
      const z = distance - s;
      if (z < -90 || z > -1) continue;
      const y = heightAt(x, s);
      for (let i = 0; i < 5; i++) {
        const a = i * 0.78;
        const t = time * 4 + i * 2 + s;
        const size = 0.32 + 0.24 * Math.sin(t);
        matrix.makeScale(size, size, size).setPosition(
          x + 1.05 * Math.cos(a),
          y + 1.02 + 1.32 * Math.sin(a) + 0.16 * Math.sin(t / 2),
          z,
        );
        stars.setMatrixAt(stars.count++, matrix);
      }
    }
    if (jump && !jump.bridge && Math.abs(jump.ringS - distance) < 65) {
      const ahead = jump.ringS - distance;
      // The rim glints on approach. A hit sends a short shower of stars past
      // the skier, leaving the line down the middle clear for the next turn.
      const t = jump.collected ? -ahead / 24 : 0;
      if (ahead > 0 || (jump.collected && t < 1)) {
        const x = jump.collected ? player.x : jump.x;
        const y = jump.altitude(x, jump.collected ? distance : jump.ringS) + eyeHeight;
        for (let i = 0; i < ringStars; i++) {
          const a = i * 2 * Math.PI / ringStars + time * 0.65;
          const r = ringRadius + 0.2 + t * (3 + i % 4);
          const size = (0.35 + 0.21 * Math.sin(i * 4 + time * 7)) * (1 - t);
          matrix.makeScale(size, size, size).setPosition(
            x + r * Math.cos(a),
            y + r * Math.sin(a) - 1.3 * t,
            jump.collected ? -10 + 5 * t : -ahead + 0.24,
          );
          stars.setMatrixAt(stars.count++, matrix);
        }
      }
    }
    stars.instanceMatrix.needsUpdate = true;
  };
}
