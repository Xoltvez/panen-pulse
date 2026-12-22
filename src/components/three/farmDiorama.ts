import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

// Decorations are batched by shape. The seed is local so the landscape stays
// in place while the user resizes the plot or reopens the farm.
export function buildDiorama(group: THREE.Group, beds: number, length: number) {
  const width = (beds - 1) * 2.4 + 3.4,
    depth = length + 2.05;
  const X = width / 2,
    Z = depth / 2;
  let seed = 823;
  function rand() {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  }
  function slab(w: number, h: number, d: number, y: number, color: number, r: number) {
    const block = new THREE.Mesh(
      new RoundedBoxGeometry(w, h, d, 2, r),
      new THREE.MeshStandardMaterial({ color, roughness: 1 })
    );
    block.position.y = y;
    block.castShadow = true;
    block.receiveShadow = true;
    group.add(block);
  }
  slab(width - 0.16, 0.41, depth - 0.16, -0.39, 0x875737, 0.15);
  slab(width - 0.055, 0.2, depth - 0.055, -0.21, 0xb87b49, 0.09);
  slab(width, 0.16, depth, -0.08, 0x729948, 0.07);
  const batches = {
    box: new THREE.BoxGeometry(),
    rock: new THREE.DodecahedronGeometry(0.5, 0),
    blade: new THREE.ConeGeometry(0.5, 1, 4),
    ball: new THREE.SphereGeometry(0.5, 9, 7),
  };
  type Shape = keyof typeof batches;
  const items = new Map<Shape, { matrix: THREE.Matrix4; color: THREE.Color }[]>();
  const obj = new THREE.Object3D();
  function add(
    shape: Shape,
    color: number,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    tilt = 0,
    yaw = 0
  ) {
    obj.position.set(x, y, z);
    obj.rotation.set(0, yaw, tilt);
    obj.scale.set(w, h, d);
    obj.updateMatrix();
    if (!items.has(shape)) items.set(shape, []);
    items
      .get(shape)!
      .push({ matrix: obj.matrix.clone(), color: new THREE.Color(color) });
  }
  const cream = 0xffe3b5,
    oak = 0xb37540;
  // Open the front side so the camera can see into each row.
  for (const side of [-1, 1]) {
    const x = side * (X - 0.18);
    const count = Math.ceil(depth / 1.2);
    for (let j = 0; j <= count; j++) {
      const z = -Z + 0.2 + ((depth - 0.4) * j) / count;
      add('box', cream, x, 0.245, z, 0.085, 0.49, 0.085);
      add('box', oak, x, 0.5, z, 0.105, 0.035, 0.105);
    }
    for (const y of [0.16, 0.36]) add('box', cream, x, y, 0, 0.048, 0.082, depth - 0.4);
  }
  for (const y of [0.16, 0.36])
    add('box', cream, 0, y, -Z + 0.18, width - 0.36, 0.082, 0.048);
  for (let j = 1; j < Math.ceil(width / 1.15); j++)
    add(
      'box',
      cream,
      (j / Math.ceil(width / 1.15) - 0.5) * (width - 0.36),
      0.245,
      -Z + 0.18,
      0.085,
      0.49,
      0.085
    );
  for (let b = 0; b < beds; b++) {
    const bx = (b - (beds - 1) / 2) * 2.4;
    for (const side of [-1, 1]) {
      add('box', 0xe3a566, bx + 0.73 * side, 0.293, 0, 0.065, 0.055, length + 0.06);
      add('box', 0xe3a566, bx, 0.293, (length / 2) * side, 1.5, 0.055, 0.065);
      for (const end of [-1, 1])
        add('box', oak, bx + side * 0.74, 0.17, (end * length) / 2, 0.115, 0.34, 0.115);
    }
    if (b < beds - 1) {
      const steps = Math.ceil(length / 0.6) + 2;
      for (let i = 0; i < steps; i++) {
        const z = (i - (steps - 1) / 2) * 0.55;
        add(
          'box',
          i % 2 ? 0xd1c49e : 0xc9b99a,
          bx + 1.2,
          0.015,
          z,
          0.58,
          0.044,
          0.46,
          0,
          (rand() - 0.5) * 0.12
        );
      }
    }
    for (let i = 0; i < 80; i++) {
      const scale = 0.018 + rand() * 0.04;
      add(
        'rock',
        i % 2 ? 0x986e4c : 0x775338,
        bx + (rand() - 0.5) * 1.23,
        0.304,
        (rand() - 0.5) * (length - 0.15),
        scale,
        scale * 0.58,
        scale
      );
    }
  }
  // Edge planting, field stones and tiny petals.
  for (let i = 0; i < Math.floor((width + depth) * 17); i++) {
    const side = rand() < 0.5 ? 1 : -1;
    const x =
      i % 2 ? (X - 0.11 - rand() * 0.43) * side : (rand() - 0.5) * (width - 0.22);
    const z =
      i % 2 ? (rand() - 0.5) * (depth - 0.26) : (Z - 0.09 - rand() * 0.35) * side;
    if (side === 1 && z > Z - 0.55 && Math.abs(x) < 0.53) continue;
    const h = 0.07 + rand() * 0.13;
    if (i % 6 === 0)
      add(
        'rock',
        i % 4 ? 0xaaa897 : 0xd6c6a6,
        x,
        0.027,
        z,
        h * 1.25,
        h * 0.74,
        h,
        rand()
      );
    else {
      for (let j = -1; j <= 1; j++)
        add(
          'blade',
          j ? 0x4c893d : 0x77a932,
          x + 0.025 * j,
          h * 0.35,
          z,
          0.055,
          h,
          0.052,
          -j * 0.58,
          rand() * 3
        );
      if (i % 5 === 0) {
        add('ball', i % 3 ? 0xffbd32 : 0xfff4da, x, h * 0.82, z, 0.078, 0.055, 0.078);
      }
    }
  }
  // A slatted harvest basket and fruit, independent of the plant records.
  const cx = -X + 0.84,
    cz = Z - 0.56;
  for (const sign of [-1, 1]) {
    for (const y of [0.075, 0.18, 0.285]) {
      add('box', 0xe89948, cx, y, cz + sign * 0.23, 0.67, 0.082, 0.04);
      add('box', 0xe89948, cx + sign * 0.32, y, cz, 0.04, 0.082, 0.43);
    }
    for (const end of [-1, 1])
      add('box', oak, cx + sign * 0.3, 0.17, cz + end * 0.2, 0.05, 0.34, 0.05);
  }
  for (let i = 0; i < 12; i++) {
    const x = cx + ((i % 4) - 1.5) * 0.14,
      z = cz + (Math.floor(i / 4) - 1) * 0.135,
      y = 0.3 + rand() * 0.054;
    add('ball', i % 3 ? 0xee4423 : 0xff8227, x, y, z, 0.15, 0.145, 0.15);
    add('blade', 0x438337, x, y + 0.08, z, 0.072, 0.055, 0.068);
  }

  // Layered border with low bushes, fruit trees and a hand-built water tank.
  for (let i = 0; i < 52; i++) {
    const x =
      i % 3 === 0
        ? (rand() - 0.5) * (width - 0.5)
        : (rand() > 0.5 ? 1 : -1) * (X - 0.48);
    const z = i % 3 === 0 ? -Z + 0.48 : (rand() - 0.5) * (depth - 1.3);
    const size = 0.16 + rand() * 0.27;
    add(
      'rock',
      [0x638f39, 0x518142, 0x89ab46][i % 3]!,
      x,
      size * 0.3,
      z,
      size * 1.32,
      size,
      size
    );
    if (i % 4 === 0)
      for (let j = 0; j < 4; j++)
        add(
          'ball',
          j % 2 ? 0xffce39 : 0xfff8eb,
          x + rand() * 0.15 - 0.07,
          size * 0.72,
          z + rand() * 0.15 - 0.07,
          0.065,
          0.063,
          0.065
        );
  }
  for (const [x, z, h] of [
    [-X + 0.41, -Z + 0.56, 1.9],
    [-X + 0.37, -Z + 1.4, 1.33],
    [X - 0.45, -Z + 0.48, 1.52],
  ] as const) {
    add('box', 0x8d5436, x, h * 0.33, z, 0.105, h * 0.66, 0.105);
    for (let i = 0; i < 11; i++) {
      const radius = (0.28 + rand() * 0.16) * h;
      const angle = (6.28 * i) / 11;
      add(
        'rock',
        [0x456f38, 0x78a63e, 0x598b42, 0x649c46][i % 4]!,
        x + Math.cos(angle) * 0.28,
        h * (0.66 + rand() * 0.24),
        z + Math.sin(angle) * 0.27,
        radius,
        radius * 1.32,
        radius,
        angle
      );
    }
  }
  // Small turquoise water barrel with reinforcing bands.
  const tx = X - 0.49,
    tz = Z - 0.54;
  for (let j = 0; j < 14; j++) {
    const rad = (j * Math.PI) / 7;
    add(
      'box',
      j % 2 ? 0x3d837d : 0x367873,
      tx + 0.25 * Math.sin(rad),
      0.32,
      tz + 0.25 * Math.cos(rad),
      0.12,
      0.64,
      0.025,
      0,
      rad
    );
    for (const y of [0.12, 0.54])
      add(
        'box',
        0x33494a,
        tx + 0.26 * Math.sin(rad),
        y,
        tz + 0.26 * Math.cos(rad),
        0.122,
        0.032,
        0.03,
        0,
        rad
      );
  }
  add('ball', 0x80cdda, tx, 0.59, tz, 0.5, 0.04, 0.5);

  // Surrounding grove, with the front kept open for plant selection.
  for(let i=0;i<22;i++){
    const angle=Math.PI+(i/21)*Math.PI;
    const x=Math.cos(angle)*(X+2.1), z=-Math.abs(Math.sin(angle))*(Z+2.4)-.5;
    const h=1.3+rand()*1.4;
    add('box',0x805136,x,h*.3-.45,z,.13,h*.6,.13);
    for(let j=0;j<5;j++) add('rock',[0x498c46,0x70aa4e,0x93bd58][j%3]!,x+(rand()-.5)*.7,h*.65+rand()*.45-.45,z+(rand()-.5)*.7,.9,1.1,.9);
  }
  for (const [shape, list] of items) {
    const mesh = new THREE.InstancedMesh(
      batches[shape],
      new THREE.MeshStandardMaterial({ roughness: shape === 'ball' ? 0.45 : 0.9 }),
      list.length
    );
    list.forEach(({ matrix, color }, i) => {
      mesh.setMatrixAt(i, matrix);
      mesh.setColorAt(i, color);
    });
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
  }
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(120, 120),
    new THREE.MeshStandardMaterial({ color: 0xa9c780, roughness: 1 })
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -0.5;
  floor.receiveShadow = true;
  group.add(floor);
}
