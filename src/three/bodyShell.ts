import * as THREE from 'three';
import type { GenderMode } from '../types/anatomy';

export interface BodyShellBundle {
  group: THREE.Group;
  materials: THREE.MeshPhysicalMaterial[];
}

/**
 * 构建贴合 BodyParts3D 米制坐标系（脚底 Y≈0、头顶 Y≈1.72、胸腹中心 Y≈1.12）的
 * 半透明体表轮廓（皮肤参考壳），支持男/女体型细微差异，并响应实时 CT 剖切面。
 */
export function buildBodySurfaceShell(gender: GenderMode): BodyShellBundle {
  const isFemale = gender === 'female';
  const group = new THREE.Group();
  group.name = `BodySurfaceShell_${gender}`;

  const skinMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(isFemale ? '#8cc8d8' : '#7cbcd0'),
    emissive: new THREE.Color('#18485a'),
    emissiveIntensity: 0.25,
    roughness: 0.32,
    metalness: 0.05,
    clearcoat: 0.45,
    clearcoatRoughness: 0.28,
    transparent: true,
    opacity: 0.14,
    depthWrite: false,
    side: THREE.FrontSide,
  });

  const materials: THREE.MeshPhysicalMaterial[] = [skinMat];

  const addPart = (geo: THREE.BufferGeometry, pos?: [number, number, number], rot?: [number, number, number]) => {
    const mesh = new THREE.Mesh(geo, skinMat);
    if (pos) mesh.position.set(...pos);
    if (rot) mesh.rotation.set(...rot);
    mesh.renderOrder = 2;
    mesh.raycast = () => {}; // 体表轮廓不可拦截器官点击
    group.add(mesh);
    return mesh;
  };

  // 1. 躯干 + 颈部（Lathe 旋转体 + 扁平化 Z 轴比例）
  const shoulderW = isFemale ? 0.172 : 0.195;
  const chestW = isFemale ? 0.155 : 0.174;
  const waistW = isFemale ? 0.122 : 0.142;
  const hipW = isFemale ? 0.178 : 0.164;

  const torsoProfile: THREE.Vector2[] = [
    new THREE.Vector2(0.002, 0.775), // 会阴底端
    new THREE.Vector2(0.088, 0.795),
    new THREE.Vector2(hipW, 0.87), // 髋部/臀部
    new THREE.Vector2(hipW * 0.96, 0.94),
    new THREE.Vector2(waistW, 1.04), // 腰部
    new THREE.Vector2(chestW * 0.95, 1.16), // 肋弓
    new THREE.Vector2(chestW, 1.27), // 胸廓
    new THREE.Vector2(shoulderW, 1.39), // 肩胛/锁骨
    new THREE.Vector2(shoulderW * 0.62, 1.445), // 斜方肌斜坡
    new THREE.Vector2(0.058, 1.47), // 颈根
    new THREE.Vector2(0.052, 1.525), // 颈中
    new THREE.Vector2(0.056, 1.55), // 下颌过渡
    new THREE.Vector2(0.002, 1.56),
  ];
  const torsoGeo = new THREE.LatheGeometry(torsoProfile, 40);
  torsoGeo.scale(1.0, 1.0, isFemale ? 0.66 : 0.68);
  addPart(torsoGeo, [0, 0, -0.004]);

  // 2. 头部（颅骨 + 面部轮廓）
  const headGeo = new THREE.SphereGeometry(0.095, 32, 24);
  headGeo.scale(0.84, 1.14, 0.96);
  addPart(headGeo, [0, 1.618, 0.008]);

  // 3. 左右上肢（肩部、上臂、前臂、手部，沿身体两侧自然下垂）
  const armTopX = isFemale ? 0.185 : 0.208;
  ([-1, 1] as const).forEach((side) => {
    const armCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * (armTopX - 0.012), 1.40, -0.008),
      new THREE.Vector3(side * (armTopX + 0.025), 1.24, -0.01),
      new THREE.Vector3(side * (armTopX + 0.042), 1.08, 0.005),
      new THREE.Vector3(side * (armTopX + 0.058), 0.92, 0.022),
      new THREE.Vector3(side * (armTopX + 0.068), 0.78, 0.03),
    ]);
    const armGeo = new THREE.TubeGeometry(armCurve, 26, isFemale ? 0.036 : 0.041, 16, false);
    addPart(armGeo);

    // 肩峰圆润过渡
    const deltoidGeo = new THREE.SphereGeometry(isFemale ? 0.046 : 0.053, 18, 14);
    addPart(deltoidGeo, [side * (armTopX - 0.006), 1.39, -0.008]);

    // 手掌轮廓
    const handGeo = new THREE.SphereGeometry(0.032, 14, 12);
    handGeo.scale(0.65, 1.55, 0.9);
    addPart(handGeo, [side * (armTopX + 0.072), 0.74, 0.032]);
  });

  // 4. 左右下肢（大腿、膝盖、小腿、足部）
  const hipOffsetX = isFemale ? 0.094 : 0.09;
  ([-1, 1] as const).forEach((side) => {
    const legProfile: THREE.Vector2[] = [
      new THREE.Vector2(0.002, 0.015), // 脚踝底
      new THREE.Vector2(0.036, 0.065), // 踝关节
      new THREE.Vector2(0.042, 0.16),
      new THREE.Vector2(0.056, 0.30), // 小腿肚
      new THREE.Vector2(0.05, 0.44), // 膝关节
      new THREE.Vector2(0.064, 0.56), // 大腿中段
      new THREE.Vector2(isFemale ? 0.084 : 0.08, 0.74), // 大腿根
      new THREE.Vector2(isFemale ? 0.088 : 0.082, 0.82),
      new THREE.Vector2(0.002, 0.84),
    ];
    const legGeo = new THREE.LatheGeometry(legProfile, 24);
    legGeo.scale(0.95, 1.0, 1.02);
    addPart(legGeo, [side * hipOffsetX, 0, -0.004]);

    // 足部轮廓
    const footGeo = new THREE.SphereGeometry(0.042, 16, 12);
    footGeo.scale(0.88, 0.52, 2.05);
    addPart(footGeo, [side * (hipOffsetX + 0.006), 0.028, 0.042]);
  });

  return { group, materials };
}
