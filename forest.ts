import THREE from './deps_client.ts';
import { halfWidth, heightAt, maxTrees, type Point, sightDistance } from './course.ts';
import { fir } from './models.ts';
import { seededRandom } from './random.ts';

const variants = 4;
const borderCount = 460;
const period = 360;

export function grove(
  scene: THREE.Scene,
  renderer: THREE.WebGLRenderer,
  material: THREE.Material,
  lights: THREE.Light[],
) {
  const random = seededRandom(716);
  const border = Array.from({ length: borderCount }, (_, i) => ({
    x: (i % 2 ? -1 : 1) * (halfWidth + 3 + random() ** 2 * 82),
    s: random() * period,
    size: 0.55 + random() * 1.2,
  }));
  const sizes = Array.from({ length: maxTrees }, () => 0.82 + random() * 0.36);

  // Render the same lit model once for each variant. The skier always faces
  // down the run, so distant trees can use two triangles per silhouette.
  const studio = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-3.75, 3.75, 15.5, -0.5, 0.1, 24);
  camera.position.z = 12;
  for (const light of lights) {
    const copy = light.clone();
    copy.castShadow = false;
    studio.add(copy);
  }
  const capacity = Math.ceil((borderCount + maxTrees) / variants);
  const card = new THREE.PlaneGeometry(7.5, 16).translate(0, 7.5, 0);
  const trees = Array.from({ length: variants }, (_, i) => {
    const geometry = fir(i * 3363 + 42);
    const target = new THREE.WebGLRenderTarget(192, 384, {
      generateMipmaps: true,
      minFilter: THREE.LinearMipmapLinearFilter,
    });
    const capture = new THREE.Mesh(geometry, material);
    const far = new THREE.InstancedMesh(
      card,
      new THREE.MeshBasicMaterial({ map: target.texture, alphaTest: 0.48 }),
      capacity,
    );
    const near = new THREE.InstancedMesh(geometry, material, capacity);
    near.castShadow = near.receiveShadow = true;
    near.frustumCulled = far.frustumCulled = false;
    far.renderOrder = 2;
    scene.add(near, far);
    return { capture, target, near, far };
  });
  function bake() {
    renderer.setClearAlpha(0);
    for (const { capture, target } of trees) {
      studio.add(capture);
      renderer.setRenderTarget(target);
      renderer.render(studio, camera);
      studio.remove(capture);
    }
    renderer.setRenderTarget(null);
    renderer.setClearAlpha(1);
  }
  bake();
  renderer.domElement.addEventListener('webglcontextrestored', bake);

  const matrix = new THREE.Matrix4();
  return (pines: Point[], distance: number, view: THREE.PerspectiveCamera, station?: Point) => {
    for (const { near, far } of trees) near.count = far.count = 0;
    const spread = 1.18 * view.aspect * Math.tan(THREE.MathUtils.degToRad(view.fov / 2));
    function plant(i: number, x: number, s: number, size: number) {
      const ahead = s - distance;
      const side = Math.abs(x - view.position.x);
      // Trees to the right can cast shadows into the view from off screen.
      if (ahead > sightDistance || ahead < -4 || side > 8 + ahead * spread + (x > view.position.x ? 15 : 0)) {
        return;
      }
      const { near, far } = trees[i % variants];
      const close = ahead * ahead + side * side < (Math.abs(x) < halfWidth ? 90 : 55) ** 2;
      const mesh = close ? near : far;
      matrix.makeScale(size, size, size).setPosition(x, heightAt(x, s), -ahead);
      mesh.setMatrixAt(mesh.count++, matrix);
    }
    pines.forEach(({ x, s }, i) => plant(i, x, s, sizes[i]));
    border.forEach((tree, i) => {
      const s = tree.s + period * Math.ceil((distance - 16 - tree.s) / period);
      if (station && Math.abs(tree.x - station.x) < 18 && s > station.s - 44 && s < station.s + 19) return;
      plant(i, tree.x, s, tree.size);
    });
    for (const { near, far } of trees) {
      near.instanceMatrix.needsUpdate = far.instanceMatrix.needsUpdate = true;
    }
  };
}
