import THREE from './deps_client.ts';
import {
  approachLength,
  backslopeLength,
  giftCount,
  heightAt,
  type Jump,
  maxTrees,
  type Point,
  type Run,
  sightDistance,
} from './course.ts';
import { seededRandom } from './random.ts';
import { snowSurface } from './stream.ts';

const shadowRadius = { dog: 1.29, stBernard: 1.83, fox: 1.12, hare: 0.78, bear: 2.36, yeti: 2.35 };

function powderTexture() {
  const random = seededRandom(1229);
  const canvas = document.createElement('canvas');
  const size = canvas.width = canvas.height = 1024;
  const ctx = canvas.getContext('2d')!;
  const pixels = ctx.createImageData(size, size);
  for (let i = 0; i < pixels.data.length; i += 4) {
    const grain = (random() - 0.5) * 20;
    pixels.data[i] = 241 + grain;
    pixels.data[i + 1] = 246 + grain;
    pixels.data[i + 2] = 254 + grain;
    pixels.data[i + 3] = 255;
  }
  ctx.putImageData(pixels, 0, 0);
  // Wind scours, flecks of shade and icy highlights at two different scales.
  for (let i = 0; i < 6500; i++) {
    const dark = random() < 0.54;
    ctx.fillStyle = dark ? '#7894be' : '#ffffff';
    ctx.globalAlpha = random() * (dark ? 0.22 : 0.9);
    const length = i < 200 ? 12 + random() * 75 : 0.8 + random() * 6;
    if (i < 200) ctx.globalAlpha *= 0.38;
    const x = random() * (size - 2 * length) + length;
    const y = random() * (size - 2 * length) + length;
    ctx.beginPath();
    ctx.ellipse(x, y, length, 0.5 + random() * length * 0.18, random() * 0.7 + 0.3, 0, 2 * Math.PI);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (const x of [88, 412, 871]) {
    for (const offset of [0, 16]) {
      ctx.fillStyle = '#c3d6ef99';
      ctx.fillRect(x + offset, 0, 6, size);
      ctx.fillStyle = '#96b1db88';
      ctx.fillRect(x + offset, 0, 2, size);
      ctx.fillStyle = '#ffffffcc';
      ctx.fillRect(x + offset + 5, 0, 2, size);
    }
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

// Stream a strip at a time, in world space. Adjacent strips evaluate the same
// heights, gradients and texture coordinates on their shared row.
const length = 80;
const columns = Array.from({ length: 65 }, (_, i) => {
  const n = 32 - i; // PlaneGeometry winds from the top left.
  return n * 2 + Math.sign(n) * 4 * Math.max(0, Math.abs(n) - 26) ** 2;
});
const rows = 33;

function makeStrip(material: THREE.Material) {
  const grid = new THREE.PlaneGeometry(1, 1, columns.length - 1, rows - 1);
  grid.setAttribute('color', new THREE.BufferAttribute(new Float32Array(columns.length * rows * 3), 3));
  const strip = new THREE.Mesh(grid, material);
  strip.receiveShadow = true;
  return strip;
}

function shapeStrip(geometry: THREE.PlaneGeometry, start: number, jump?: Jump) {
  const { position, normal, uv, color } = geometry.attributes;
  const n = new THREE.Vector3();
  for (let i = 0; i < rows; i++) {
    const z = length * i / (rows - 1);
    const s = start + z;
    const drift = 4.4 * Math.sin(s * 0.052) + 1.7 * Math.sin(s * 0.119);
    for (let j = 0; j < columns.length; j++) {
      const x = columns[j];
      const v = i * columns.length + j;
      position.setXYZ(v, x, snowSurface(x, s, jump), -z);
      n.set(
        snowSurface(x - 0.5, s, jump) - snowSurface(x + 0.5, s, jump),
        1,
        snowSurface(x, s + 0.5, jump) - snowSurface(x, s - 0.5, jump),
      )
        .normalize();
      normal.setXYZ(v, n.x, n.y, n.z);
      // Cool, wind-scoured troughs alternate with sunlit ridges.
      const shade = 0.05 * Math.sin(x * 0.27 + s * 0.08) +
        0.025 * Math.sin(x * 0.48 - s * 0.34) - 0.1 * Math.min(1, Math.abs(x) / 50);
      color.setXYZ(v, 0.98 + shade - n.z * 0.5, 0.995 + shade * 0.5, 0.995 + n.z * 0.18);
      uv.setXY(v, (x + drift + 1.2 * Math.sin(x * 0.12 + s * 0.07)) / 32, -z / 16);
    }
  }
  for (const attribute of [position, normal, uv, color]) attribute.needsUpdate = true;
  geometry.computeBoundingSphere();
}

// Paint the takeoff lane on the same 2 m by 2.5 m grid as the snow. Matching
// the diagonals as well as the heights keeps it flush on both sides of a seam.
function takeoffPaint(scene: THREE.Scene) {
  const canvas = document.createElement('canvas');
  canvas.width = 384;
  canvas.height = 768;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#ffffffb8';
  for (const x of [48, 328]) ctx.fillRect(x, 0, 8, 562);
  ctx.fillRect(48, 0, 288, 12);
  for (let i = 0; i < 3; i++) {
    ctx.translate(0, 145);
    ctx.fill(new Path2D('M 87 75 L 192 0 L 297 75 V 129 L 192 54 L 87 129 Z'));
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  const geometry = new THREE.PlaneGeometry(1, 1, 12, 16);
  const paint = new THREE.Mesh(
    geometry,
    new THREE.MeshBasicMaterial({
      map,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    }),
  );
  scene.add(paint);
  let previous: Jump | undefined;
  return (distance: number, jump?: Jump) => {
    paint.visible = !!jump && !jump.bridge && jump.s >= distance && jump.s - distance < sightDistance;
    if (!jump || !paint.visible) return;
    paint.position.z = distance - jump.s;
    if (jump === previous) return;
    previous = jump;
    paint.material.color.setHex(jump.high ? 0x831dea : 0x0072db);
    const { position, uv } = geometry.attributes;
    for (let i = 0; i < position.count; i++) {
      const x = Math.round(jump.x / 2) * 2 + 12 - 2 * (i % 13);
      const z = 40 - 2.5 * Math.floor(i / 13);
      position.setXYZ(i, x, heightAt(x, jump.s - z, jump), z);
      uv.setXY(i, 0.5 + (x - jump.x) / 20, 1 - z / 40);
    }
    position.needsUpdate = uv.needsUpdate = true;
    geometry.computeBoundingSphere();
  };
}

export class Snowfield {
  private strips: ReturnType<typeof makeStrip>[];
  private paint;

  constructor(scene: THREE.Scene) {
    const material = new THREE.MeshLambertMaterial({
      map: powderTexture(),
      vertexColors: true,
    });
    this.strips = Array.from(
      { length: Math.ceil((sightDistance + 12) / length) + 1 },
      () => makeStrip(material),
    );
    scene.add(...this.strips);
    this.paint = takeoffPaint(scene);
  }

  move(distance: number, jump?: Jump) {
    this.paint(distance, jump);
    const first = Math.floor((distance - 12) / length);
    for (let i = first; i < first + this.strips.length; i++) {
      const strip = this.strips[(i + this.strips.length) % this.strips.length];
      const start = i * length;
      strip.visible = start - distance < sightDistance;
      // Include the half-metre samples used for normals at a strip boundary.
      const mound = jump && jump.s + backslopeLength >= start - 0.5 &&
          jump.s - approachLength <= start + length + 0.5
        ? jump
        : undefined;
      if (strip.userData.start !== start || strip.userData.jump !== mound) {
        shapeStrip(strip.geometry, start, mound);
        strip.userData.start = start;
        strip.userData.jump = mound;
      }
      strip.position.z = distance - start;
    }
  }
}

/** Tight, diffuse contact shadows remain visible in blue shade and on crests.
 * Lay each patch on the tangent plane of its own bit of snow. */
export function contactShadows(scene: THREE.Scene) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  const gradient = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  gradient.addColorStop(0, '#254472aa');
  gradient.addColorStop(0.45, '#365e9f5c');
  gradient.addColorStop(1, '#4a77bc00');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 64, 64);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const material = new THREE.MeshBasicMaterial({
    map: texture,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });
  const patches = new THREE.InstancedMesh(new THREE.PlaneGeometry(2, 2), material, maxTrees + giftCount + 6);
  patches.frustumCulled = false;
  scene.add(patches);
  const matrix = new THREE.Matrix4();
  return (run: Run, distance: number) => {
    patches.count = 0;
    function shadow({ x, s }: Point, r: number) {
      const z = distance - s;
      if (z > 3 || z < -110) return;
      const dx = heightAt(x + 0.5, s) - heightAt(x - 0.5, s);
      const ds = heightAt(x, s + 0.5) - heightAt(x, s - 0.5);
      // deno-fmt-ignore
      matrix.set(
        r, 0, 0, x,
        dx * r, ds * r, 1, heightAt(x, s) + 0.025,
        0, -r, 0, z,
        0, 0, 0, 1,
      );
      patches.setMatrixAt(patches.count++, matrix);
    }
    for (const tree of run.trees) shadow(tree, 2.65);
    for (const gift of run.gifts) shadow(gift, 1.64);
    for (const obstacle of run.obstacles) {
      shadow(obstacle, obstacle.kind === 'groomer' ? 4.2 : obstacle.kind === 'adventurer' ? 2.7 : 1.75);
    }
    const moving = run.crossing;
    if (moving?.kind === 'snowball') {
      shadow(moving.father, 1.48);
      shadow(moving.child, 1.17);
      shadow(moving, 1.58);
    } else if (moving) {
      shadow(moving, shadowRadius[moving.kind]);
    }
    if (run.snowman) shadow(run.snowman, 1.87);
    patches.instanceMatrix.needsUpdate = true;
  };
}

export function snowfall(scene: THREE.Scene) {
  const random = seededRandom(981);
  const count = 1400;
  const geometry = new THREE.BufferGeometry();
  const positions = new Float32Array(count * 3);
  for (let i = 0; i < positions.length; i++) positions[i] = random();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const uniforms = {
    offset: { value: new THREE.Vector3() },
    time: { value: 0 },
    resolution: { value: 0 },
  };
  // A camera-centred volume of world-anchored flakes. Fade each flake as it
  // gets close to the lens so it never fills the screen or hides a gate.
  const material = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    vertexShader: `
      uniform vec3 offset;
      uniform float time;
      uniform float resolution;
      varying float alpha;
      void main() {
        vec3 box = vec3(80., 30., 65.);
        vec3 fall = vec3(0.65*time + sin(time + position.z*34.), -time*(1.+position.x*1.8), 0.);
        vec3 p = mod(position*box + fall - offset, box) - vec3(40., 7., 65.);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.);
        gl_PointSize = clamp(resolution*(0.034 + position.y*0.088)/max(1., -p.z), 1.3, 10.);
        alpha = smoothstep(1.5,8.,-p.z)*(1.-smoothstep(45.,64.,-p.z))*(0.4+position.y*0.55);
      }
    `,
    fragmentShader: `
      varying float alpha;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        gl_FragColor = vec4(1., 1., 1., alpha * (1. - smoothstep(0.22,0.5,d)));
      }
    `,
  });
  const flakes = new THREE.Points(geometry, material);
  flakes.frustumCulled = false;
  scene.add(flakes);
  return (camera: THREE.Camera, s: number, time: number, resolution: number) => {
    flakes.position.copy(camera.position);
    uniforms.offset.value.set(camera.position.x, camera.position.y, -s);
    uniforms.time.value = time;
    uniforms.resolution.value = resolution;
  };
}
