import * as THREE from 'three';

export interface BodyShellRig {
  group: THREE.Group;
  setOpacity: (opacity: number) => void;
}

/**
 * 构建半透明医学可视化人体外部轮廓 + 轻微胸廓与脊柱空间参照线
 * 坐标系：Y=0.0 为大腿中上部，0.60 为骨盆底，1.12 为胸腹中心，2.05 为头部中心
 */
export function createBodyShell(): BodyShellRig {
  const group = new THREE.Group();
  group.name = 'BodyShellGroup';

  const shellMaterial = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#7aa2c4'),
    emissive: new THREE.Color('#132436'),
    emissiveIntensity: 0.25,
    roughness: 0.35,
    metalness: 0.05,
    transmission: 0,
    transparent: true,
    opacity: 0.22,
    depthWrite: false,
    side: THREE.FrontSide,
  });

  // 1. 躯干主体（LatheGeometry + Z 轴压扁模拟真实胸腹前后厚度）
  const torsoProfile: THREE.Vector2[] = [
    new THREE.Vector2(0.01, 0.48),
    new THREE.Vector2(0.24, 0.52), // 骨盆下缘
    new THREE.Vector2(0.32, 0.64), // 髋部
    new THREE.Vector2(0.30, 0.80), // 髂嵴
    new THREE.Vector2(0.26, 0.96), // 腰部收窄
    new THREE.Vector2(0.29, 1.14), // 下胸廓
    new THREE.Vector2(0.34, 1.36), // 胸部
    new THREE.Vector2(0.38, 1.54), // 肩部宽阔处
    new THREE.Vector2(0.32, 1.63), // 斜方肌过渡
    new THREE.Vector2(0.11, 1.69), // 颈根
    new THREE.Vector2(0.095, 1.78), // 颈部
    new THREE.Vector2(0.098, 1.84), // 颈上端
    new THREE.Vector2(0.01, 1.86),
  ];
  const torsoGeo = new THREE.LatheGeometry(torsoProfile, 48);
  torsoGeo.scale(1.0, 1.0, 0.62); // 前后略扁更贴近人体比例
  const torsoMesh = new THREE.Mesh(torsoGeo, shellMaterial);
  torsoMesh.renderOrder = 10;
  group.add(torsoMesh);

  // 2. 头部轮廓
  const headGeo = new THREE.SphereGeometry(0.165, 36, 32);
  headGeo.scale(0.88, 1.16, 0.96);
  const headMesh = new THREE.Mesh(headGeo, shellMaterial);
  headMesh.position.set(0, 2.02, 0.01);
  headMesh.renderOrder = 10;
  group.add(headMesh);

  // 下颌微轮廓
  const jawGeo = new THREE.SphereGeometry(0.105, 24, 20);
  jawGeo.scale(0.82, 0.92, 0.95);
  const jawMesh = new THREE.Mesh(jawGeo, shellMaterial);
  jawMesh.position.set(0, 1.89, 0.045);
  jawMesh.renderOrder = 10;
  group.add(jawMesh);

  // 3. 左右上臂截断轮廓（增强人体空间辨识度）
  const createArm = (side: -1 | 1) => {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.35, 1.56, -0.01),
      new THREE.Vector3(side * 0.45, 1.38, -0.02),
      new THREE.Vector3(side * 0.48, 1.14, 0.0),
      new THREE.Vector3(side * 0.50, 0.92, 0.02),
    ]);
    const armGeo = new THREE.TubeGeometry(curve, 24, 0.082, 20, false);
    const armMesh = new THREE.Mesh(armGeo, shellMaterial);
    armMesh.renderOrder = 10;
    return armMesh;
  };
  group.add(createArm(-1), createArm(1));

  // 4. 左右大腿上部轮廓
  const createThigh = (side: -1 | 1) => {
    const thighGeo = new THREE.CylinderGeometry(0.135, 0.105, 0.44, 24);
    const thighMesh = new THREE.Mesh(thighGeo, shellMaterial);
    thighMesh.position.set(side * 0.155, 0.34, 0);
    thighMesh.rotation.z = side * -0.04;
    thighMesh.renderOrder = 10;
    return thighMesh;
  };
  group.add(createThigh(-1), createThigh(1));

  // 5. 极淡的脊柱与胸廓参考骨架线（帮助定位深层器官前后关系）
  const skeletonMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#9fb7cc'),
    roughness: 0.6,
    metalness: 0.1,
    transparent: true,
    opacity: 0.16,
    depthWrite: false,
  });

  // 脊柱参考柱
  const spineCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 1.82, -0.06),
    new THREE.Vector3(0, 1.54, -0.115),
    new THREE.Vector3(0, 1.24, -0.13),
    new THREE.Vector3(0, 0.94, -0.095),
    new THREE.Vector3(0, 0.64, -0.11),
  ]);
  const spineGeo = new THREE.TubeGeometry(spineCurve, 32, 0.024, 12, false);
  const spineMesh = new THREE.Mesh(spineGeo, skeletonMat);
  spineMesh.renderOrder = 1;
  group.add(spineMesh);

  // 6 对淡淡的肋骨参考弧
  for (let i = 0; i < 6; i++) {
    const t = i / 5;
    const y = 1.54 - t * 0.34;
    const rx = 0.24 + Math.sin(t * Math.PI * 0.85) * 0.08;
    const rz = 0.145 + Math.sin(t * Math.PI * 0.85) * 0.04;

    ([-1, 1] as const).forEach((side) => {
      const ribCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * 0.025, y + 0.02, -0.12),
        new THREE.Vector3(side * rx * 0.72, y + 0.01, -0.08),
        new THREE.Vector3(side * rx, y - 0.01, 0.02),
        new THREE.Vector3(side * rx * 0.65, y - 0.03, rz),
        new THREE.Vector3(side * 0.04, y - 0.025, rz + 0.01),
      ]);
      const ribGeo = new THREE.TubeGeometry(ribCurve, 20, 0.0075, 8, false);
      const ribMesh = new THREE.Mesh(ribGeo, skeletonMat);
      ribMesh.renderOrder = 2;
      group.add(ribMesh);
    });
  }

  return {
    group,
    setOpacity(opacity: number) {
      const clamped = THREE.MathUtils.clamp(opacity, 0, 0.65);
      shellMaterial.opacity = clamped;
      shellMaterial.visible = clamped > 0.005;
      skeletonMat.opacity = clamped * 0.65;
      skeletonMat.visible = clamped > 0.005;
    },
  };
}
