import * as T from "three";

type Point = [number, number, number];
const vector = (p: Point) => new T.Vector3(...p);

// Distances are in wheel radii. Both axles rotate around the local Z axis.
export function studio(canvas: HTMLCanvasElement) {
  const renderer = new T.WebGLRenderer({
    canvas,
    alpha: true,
    antialias: true,
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(25, 1, 0.1, 80);
  const bike = new T.Group();
  bike.position.y = -0.32;
  scene.add(bike);
  const mat = (color: string, metalness = 0.2, roughness = 0.4) =>
    new T.MeshStandardMaterial({ color, metalness, roughness });
  const frame = mat("#c2fa3d", 0.34, 0.23),
    tire = mat("#131417", 0.05, 0.86),
    rim = mat("#26272b", 0.42, 0.38),
    carbon = mat("#19191b", 0.25, 0.32),
    silver = mat("#a9aaab", 0.64, 0.32),
    chain = mat("#646468", 0.46),
    tan = mat("#b28a5c");
  function add(
    shape: T.BufferGeometry,
    m: T.Material,
    pos: Point,
    parent = bike,
  ) {
    const part = new T.Mesh(shape, m);
    part.position.set(...pos);
    parent.add(part);
    return part;
  }
  function tube(
    a: Point,
    b: Point,
    rad: number,
    m: T.Material,
    parent = bike,
    end = rad,
  ) {
    const dir = vector(b).sub(vector(a));
    const mesh = add(
      new T.CylinderGeometry(end, rad, dir.length(), rad < 0.014 ? 6 : 16),
      m,
      [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2],
      parent,
    );
    mesh.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), dir.normalize());
    return mesh;
  }
  function pipe(points: Point[], radius: number, m: T.Material) {
    const path = new T.CatmullRomCurve3(points.map(vector));
    add(new T.TubeGeometry(path, 44, radius, 12, false), m, [0, 0, 0]);
  }
  function hoop(
    center: Point,
    r: number,
    gauge: number,
    m: T.Material,
    parent = bike,
  ) {
    return add(new T.TorusGeometry(r, gauge, 12, 96), m, center, parent);
  }
  function disc(
    center: Point,
    r: number,
    width: number,
    m: T.Material,
    parent = bike,
  ) {
    const mesh = add(
      new T.CylinderGeometry(r, r, width, 72),
      m,
      center,
      parent,
    );
    mesh.rotation.x = Math.PI / 2;
    return mesh;
  }
  function wheel(x: number) {
    const wheel = new T.Group();
    wheel.position.x = x;
    bike.add(wheel);
    hoop([0, 0, 0], 0.965, 0.048, tire, wheel);
    hoop([0, 0, 0], 0.937, 0.039, tan, wheel);
    hoop([0, 0, 0], 0.865, 0.079, rim, wheel).scale.z = 0.57;
    hoop([0, 0, 0], 0.804, 0.018, carbon, wheel);
    disc([0, 0, 0], 0.067, 0.34, carbon, wheel);
    hoop([0, 0, -0.115], 0.214, 0.018, silver, wheel);
    for (let i = 0; i < 24; i++) {
      const a = (i * Math.PI) / 12;
      tube(
        [0, 0, i % 2 ? 0.106 : -0.106],
        [0.81 * Math.cos(a), 0.81 * Math.sin(a), 0],
        0.0055,
        chain,
        wheel,
      );
      if (i % 4 === 0)
        tube(
          [0, 0, -0.115],
          [0.21 * Math.cos(a + 0.45), 0.21 * Math.sin(a + 0.45), -0.115],
          0.014,
          silver,
          wheel,
        );
      if (i % 12 === 0)
        for (const z of [-0.067, 0.067]) {
          const decal = add(
            new T.TorusGeometry(0.867, 0.009, 6, 14, 0.275),
            silver,
            [0, 0, z],
            wheel,
          );
          decal.rotation.z = a + 0.17;
        }
    }
    return wheel;
  }
  const wheels = [wheel(-1.56), wheel(1.56)];
  const crank: Point = [-0.31, -0.13, 0],
    seat: Point = [-0.73, 1.22, 0],
    head: Point = [0.958, 1.37, 0],
    fork: Point = [1.107, 0.93, 0];
  tube(crank, seat, 0.102, frame, bike, 0.07);
  tube(seat, head, 0.057, frame, bike, 0.081);
  tube(crank, fork, 0.108, frame, bike, 0.09);
  tube(head, fork, 0.096, frame, bike, 0.113);
  tube([0.18, 0.233, 0], [0.51, 0.482, 0], 0.111, carbon, bike, 0.104);
  tube([0.56, 0.524, 0], [0.625, 0.571, 0], 0.102, carbon, bike, 0.101);
  tube(seat, [-0.907, 1.77, 0], 0.055, carbon);
  tube([-0.735, 1.22, 0], [-0.758, 1.29, 0], 0.076, carbon);
  add(new T.SphereGeometry(1, 32, 18), carbon, [-0.935, 1.8, 0]).scale.set(
    0.26,
    0.064,
    0.19,
  );
  add(new T.SphereGeometry(1, 32, 18), carbon, [-0.72, 1.788, 0]).scale.set(
    0.25,
    0.04,
    0.082,
  );
  tube([0.96, 1.37, 0], [0.916, 1.51, 0], 0.06, carbon);
  tube([0.91, 1.49, 0], [1.216, 1.54, 0], 0.056, carbon);
  tube([1.216, 1.54, -0.42], [1.216, 1.54, 0.42], 0.043, carbon);
  for (const sign of [-1, 1]) {
    const z = sign * 0.16;
    tube([-1.56, 0, z], [-0.636, 0.95, 0], 0.031, frame, bike, 0.041);
    tube([-1.56, 0, z], [-0.31, -0.13, z * 0.5], 0.04, frame, bike, 0.06);
    tube([1.56, 0, z], [1.106, 0.964, z * 0.32], 0.037, frame, bike, 0.069);
    tube([1.56, 0, z], [1.46, 0.215, z * 0.85], 0.041, carbon, bike, 0.052);
    const bend = sign * 0.57;
    pipe(
      [
        [1.216, 1.54, 0.38 * sign],
        [1.27, 1.54, bend],
        [1.54, 1.52, bend],
        [1.63, 1.39, bend],
        [1.58, 1.222, bend],
        [1.29, 1.17, bend],
      ],
      0.046,
      carbon,
    );
    tube([1.52, 1.5, bend], [1.59, 1.637, bend], 0.069, carbon, bike, 0.049);
    pipe(
      [
        [1.59, 1.59, bend],
        [1.69, 1.46, bend],
        [1.71, 1.27, bend],
      ],
      0.024,
      rim,
    );
    tube(
      [-0.31, -0.13, z],
      [-0.31 + 0.29 * sign, -0.13 - 0.32 * sign, z],
      0.044,
      carbon,
    );
    add(new T.BoxGeometry(0.24, 0.052, 0.19), carbon, [
      -0.31 + 0.29 * sign,
      -0.13 - 0.32 * sign,
      z * 1.65,
    ]);
  }
  disc([-0.31, -0.13, 0], 0.12, 0.36, carbon);
  hoop([-0.31, -0.13, 0.135], 0.25, 0.034, carbon);
  for (let i = 0; i < 5; i++) {
    const a = i * Math.PI * 0.4;
    tube(
      [-0.31, -0.13, 0.135],
      [-0.31 + 0.24 * Math.cos(a), -0.13 + 0.24 * Math.sin(a), 0.135],
      0.04,
      rim,
    );
  }
  for (let i = 0; i < 6; i++)
    disc([-1.56, 0, 0.06 + i * 0.014], 0.19 - 0.018 * i, 0.012, silver);
  tube([-1.56, 0.12, 0.15], [-0.31, 0.139, 0.15], 0.015, chain);
  tube([-1.56, -0.12, 0.15], [-0.31, -0.4, 0.15], 0.015, chain);
  hoop([-1.56, 0, 0.15], 0.12, 0.012, chain);
  hoop([-0.31, -0.13, 0.15], 0.268, 0.012, chain);
  scene.add(new T.HemisphereLight(0xffffff, 0xdde5ee, 1.64));
  for (const [x, y, z, power] of [
    [-5, 6, 4, 2.6],
    [3, 4, -5, 3.2],
    [2, 1, 5, 1.25],
  ]) {
    const light = new T.DirectionalLight(0xffffff, power);
    light.position.set(x, y, z);
    scene.add(light);
  }
  camera.position.set(0, 1.15, 10);
  camera.lookAt(0, 0, 0);
  let width = 0,
    height = 0;
  function paint(angle: number, finish: string) {
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    if (!w || !h) return;
    if (w !== width || h !== height) {
      renderer.setSize(w, h, false);
      width = w;
      height = h;
      camera.aspect = w / h;
      camera.zoom = Math.min(1.28, camera.aspect * 0.78);
      camera.updateProjectionMatrix();
    }
    bike.rotation.y = angle;
    wheels.forEach((wheel) => {
      wheel.rotation.z = -2 * angle;
    });
    frame.color.set(finish);
    renderer.render(scene, camera);
  }
  function dispose() {
    const materials = new Set<T.Material>();
    scene.traverse((part) => {
      if (part instanceof T.Mesh) {
        part.geometry.dispose();
        materials.add(part.material);
      }
    });
    materials.forEach((m) => m.dispose());
    renderer.dispose();
  }
  return { paint, dispose };
}
