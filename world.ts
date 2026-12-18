import THREE from './deps_client.ts';
import { patrolStation } from './chalet.ts';
import {
  cameraPitch,
  eyeHeight,
  flagHeight,
  type Gate,
  giftCount,
  heightAt,
  landingDip,
  maxFrameTime,
  type Run,
  sightDistance,
  skiHeight,
} from './course.ts';
import { courseMarkers, fencing, goldenHoop, rewardSparkles, skis } from './equipment.ts';
import { gift, snowman } from './models.ts';
import { grove } from './forest.ts';
import { lift } from './lift.ts';
import { trailObstacles } from './obstacles.ts';
import { rescueHelicopter } from './rescue.ts';
import { contactShadows, snowfall, Snowfield } from './snow.ts';
import { mountainStream } from './stream.ts';

const sunlight = new THREE.Vector3(64, 78, -112);
const shadowRight = new THREE.Vector3(0, 1, 0).cross(sunlight).normalize();
const shadowUp = sunlight.clone().cross(shadowRight).normalize();
const turnBank = THREE.MathUtils.degToRad(2.25);
const jumpPitch = {
  mogul: { up: 0.06, down: 0.118 },
  high: { up: 0.1, down: 0.155 },
  bridge: { up: 0.038, down: 0.05 },
};

export class World {
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(64, 1, 0.08, 1100);
  private target = new THREE.Vector3();
  private renderer = new THREE.WebGLRenderer({ antialias: devicePixelRatio < 1.5 });
  private sun = new THREE.DirectionalLight(0xffdb96, 4.3);
  private sky = new THREE.Mesh(
    new THREE.PlaneGeometry(3.3, 3.6),
    new THREE.MeshBasicMaterial({ fog: false }),
  );
  private snow = new Snowfield(this.scene);
  private contacts = contactShadows(this.scene);
  private flakes = snowfall(this.scene);
  private painted = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  private stream = mountainStream(this.scene, this.painted);
  private trees;
  private gifts = new THREE.InstancedMesh(gift(), this.painted, giftCount);
  private giftPose = new THREE.Object3D();
  private snowman = new THREE.Mesh(snowman(), this.painted);
  private glints = rewardSparkles(this.scene);
  private markers = courseMarkers(this.scene, this.painted);
  private hoop = goldenHoop(this.scene);
  private fences = fencing(this.scene, this.painted);
  private lift = lift(this.scene, this.painted);
  private obstacles = trailObstacles(this.scene, this.painted);
  private helicopter = rescueHelicopter(this.scene, this.painted);
  private station = patrolStation(this.scene, this.painted);
  private skis = skis(this.scene);
  private lean = 0;
  readonly reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  private frameCount = 0;
  private sampleTime = 0;
  private pixelRatio = 1;
  private minPixelRatio = 1;

  constructor(parent: HTMLElement) {
    const { scene, renderer, sky, sun } = this;
    scene.background = new THREE.Color(0xb4d7f9);
    scene.fog = new THREE.Fog(0xc1d8f5, 10, sightDistance);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    parent.appendChild(renderer.domElement);
    const skyLight = new THREE.HemisphereLight(0xafcfff, 0xbed9ff, 2.16);
    const bounce = new THREE.DirectionalLight(0xfff0d5, 1.24);
    bounce.position.set(-0.5, 0.055, 1);
    scene.add(skyLight, bounce);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, { left: -72, right: 72, top: 72, bottom: -72, near: 0.5, far: 280 });
    sun.shadow.camera.updateProjectionMatrix();
    sun.shadow.bias = -0.00018;
    sun.shadow.normalBias = 0.055;
    sun.position.copy(sunlight);
    scene.add(sun, sun.target);
    this.trees = grove(scene, renderer, this.painted, [skyLight, bounce, sun]);
    new THREE.TextureLoader().load('/assets/alps.webp', (map) => {
      // Overscan the sky for uphill sections and cornering.
      map.repeat.set(1.1, 3.6);
      map.offset.set(-0.05, -1.3);
      map.colorSpace = THREE.SRGBColorSpace;
      sky.material.map = map;
      sky.material.needsUpdate = true;
      sky.renderOrder = 4;
      scene.add(sky);
    });
    this.gifts.frustumCulled = false;
    this.gifts.castShadow = this.snowman.castShadow = true;
    this.gifts.receiveShadow = this.snowman.receiveShadow = true;
    scene.add(this.gifts, this.snowman);
    this.resize();
  }

  resize() {
    const { camera, renderer } = this;
    camera.aspect = innerWidth / innerHeight;
    // Preserve enough horizontal view to steer through the flags on a phone.
    camera.fov = THREE.MathUtils.clamp(THREE.MathUtils.radToDeg(2 * Math.atan(0.49 / camera.aspect)), 64, 96);
    camera.updateProjectionMatrix();
    // Bound fill cost on high-DPI phones and large displays.
    const area = innerWidth * innerHeight;
    this.pixelRatio = Math.min(1.65, devicePixelRatio, Math.sqrt(2_600_000 / area));
    // Keep small screens legible and still allow 4K displays to downsample.
    const minPixels = THREE.MathUtils.clamp(area * 0.46, 320_000, 900_000);
    this.minPixelRatio = Math.min(this.pixelRatio, 1, Math.sqrt(minPixels / area));
    renderer.setPixelRatio(this.pixelRatio);
    this.frameCount = this.sampleTime = 0;
    renderer.setSize(innerWidth, innerHeight);
    const h = 2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * 450;
    const scale = h * Math.max((camera.aspect + 0.28) / 3, Math.min(0.67, camera.aspect * 0.78));
    this.sky.scale.set(scale, scale, 1);
  }

  /** Trade some drawing resolution for responsiveness on slower devices.
   * Sample multiple frames so a single long pause never changes quality. */
  adjustResolution(dt: number) {
    if (!dt) return;
    this.sampleTime += Math.min(dt, 0.15);
    this.frameCount++;
    if (this.sampleTime < 0.8 || this.frameCount < 8) return;
    const fps = this.frameCount / this.sampleTime;
    const current = this.renderer.getPixelRatio();
    if (fps < 26 && current > this.minPixelRatio) {
      this.renderer.setPixelRatio(Math.max(this.minPixelRatio, current * 0.78));
    } else if (fps > 54 && current < this.pixelRatio) {
      this.renderer.setPixelRatio(Math.min(this.pixelRatio, current * 1.12));
    }
    this.frameCount = this.sampleTime = 0;
  }

  viewWidth(distance: number) {
    return distance * this.camera.aspect * Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2));
  }

  projectGate({ x, s, jump }: Gate, ahead: number) {
    return this.target.set(x, heightAt(x, s, jump) + flagHeight + 0.9, -ahead).project(this.camera);
  }

  reset() {
    this.lean = 0;
  }

  // Centre the shadow map just ahead of the skier. Round to texels in the
  // light's frame before converting back to camera-relative Z, so moving
  // the camera doesn't cause the shadows to crawl across the snow.
  private placeSun(x: number, s: number) {
    const { sun } = this;
    const { camera, mapSize } = sun.shadow;
    const texel = (camera.right - camera.left) / mapSize.x;
    const centre = sun.target.position.set(x, 0, -s - 38);
    for (const axis of [shadowRight, shadowUp]) {
      const offset = centre.dot(axis);
      centre.addScaledVector(axis, Math.round(offset / texel) * texel - offset);
    }
    centre.z += s;
    sun.position.copy(centre).add(sunlight);
  }

  draw(run: Run, time: number, dt: number, steering: number) {
    const { camera, renderer, sky, gifts, snowman } = this;
    const { x } = run.player;
    // Frame the accident from just up the run instead of freezing the
    // results screen inside a branch or trunk after a long frame.
    const s = run.player.s - (run.failure ? 6 + maxFrameTime * run.speed : 0);
    const { jump, flight } = run;
    const reduced = this.reducedMotion.matches;
    const dip = reduced ? 0 : landingDip(run.time - run.landedAt, run.landingForce);
    let pitch = 0;
    if (flight) {
      const t = (s - flight.s) / flight.length;
      const { up, down } = jumpPitch[flight.kind];
      pitch = up * (1 - t) ** 2 - down * Math.sin(t * Math.PI);
    } else if (jump) pitch = jumpPitch[jump.kind].up * jump.rise(x, s) / jump.lip;
    this.lean = THREE.MathUtils.damp(this.lean, steering * (flight ? 0.3 : 1), 8, dt);
    // Follow the skis' smoothed lean, including the extra 25% at full stick.
    const bank = reduced ? 0 : -turnBank * this.lean;
    camera.position.set(x, skiHeight(x, s, jump) + eyeHeight - dip, 0);
    camera.rotation.set(cameraPitch(x, s) - 0.088 + pitch - 0.12 * dip, -0.035 * this.lean, bank, 'YXZ');
    sky.position.set(x * 0.98, camera.position.y + sky.scale.y * 0.215, -450);
    this.placeSun(x, s);
    this.snow.move(s, jump);
    this.stream(jump, s, run.time);
    this.contacts(run, s);
    this.flakes(camera, s, time, renderer.domElement.height);
    const station = this.station(s, time);
    this.trees(run.trees, s, camera, station);
    this.fences(s, jump);
    this.lift(s, time);
    this.helicopter(run.player, time);
    this.obstacles(run, s);
    this.markers(run.gates, s, time, this.viewWidth(1));
    this.hoop(s, time, jump);
    this.skis(
      run,
      s,
      this.lean,
      this.viewWidth(1) / camera.aspect,
      time,
      renderer.domElement.height,
      dip,
    );
    this.glints(run, s, time);
    gifts.count = 0;
    for (const p of run.gifts) {
      if (p.s < s - 2 || p.s - s > sightDistance) continue;
      const pose = this.giftPose;
      pose.position.set(p.x, heightAt(p.x, p.s) - 0.028, s - p.s);
      pose.rotation.set(
        heightAt(p.x, p.s + 0.5) - heightAt(p.x, p.s - 0.5),
        -0.32 + 0.14 * Math.sin(1.65 * time + p.s),
        heightAt(p.x + 0.5, p.s) - heightAt(p.x - 0.5, p.s),
        'ZXY',
      );
      pose.updateMatrix();
      gifts.setMatrixAt(gifts.count++, pose.matrix);
    }
    gifts.instanceMatrix.needsUpdate = true;
    snowman.visible = !!run.snowman && run.snowman.s - s <= sightDistance;
    if (run.snowman && snowman.visible) {
      const p = run.snowman;
      snowman.rotation.y = Math.atan2(x - p.x, Math.max(8, p.s - s)) + 0.14;
      snowman.position.set(p.x, heightAt(p.x, p.s), s - p.s);
    }
    renderer.render(this.scene, camera);
  }
}
