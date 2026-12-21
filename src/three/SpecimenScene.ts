import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import type { DetailSpecimenType } from '../types/anatomy';
import { disposeObject3D } from '../utils/threeDispose';

interface BloodCell {
  mesh: THREE.Mesh;
  zOffset: number;
  speed: number;
  radius: number;
  angle: number;
  rotSpeed: number;
}

/** 创建双凹圆盘状红细胞几何体 */
function createRedBloodCellGeometry(): THREE.BufferGeometry {
  const geo = new THREE.SphereGeometry(0.065, 18, 14);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const r2 = (x * x + z * z) / (0.065 * 0.065);
    // 中心凹陷、边缘隆起的经典双凹圆盘
    const pinch = 0.24 + 0.36 * Math.sin(Math.min(r2, 1) * Math.PI * 0.72);
    pos.setY(i, y * pinch);
  }
  geo.computeVertexNormals();
  return geo;
}

/** 创建三层血管壁剖面 + 血流动画（动脉 / 静脉） */
function buildVesselSpecimen(
  isArtery: boolean,
  cutaway: boolean
): { group: THREE.Group; bloodCells: BloodCell[]; valves: THREE.Mesh[] } {
  const group = new THREE.Group();
  const length = 2.5;
  const arc = cutaway ? Math.PI * 1.28 : Math.PI * 2;
  const startAngle = cutaway ? Math.PI * 0.36 : 0;

  // 动脉管壁更厚实、管腔相对紧致；静脉管腔更宽、平滑肌中膜更薄
  const outerR = isArtery ? 0.62 : 0.68;
  const mediaR = isArtery ? 0.53 : 0.59;
  const intimaR = isArtery ? 0.39 : 0.52;
  const lumenR = isArtery ? 0.35 : 0.49;

  const makeLayerShell = (
    rOuter: number,
    rInner: number,
    len: number,
    colorHex: string,
    roughness: number
  ) => {
    const shape = new THREE.Shape();
    shape.absarc(0, 0, rOuter, startAngle, startAngle + arc, false);
    if (cutaway) {
      shape.absarc(0, 0, rInner, startAngle + arc, startAngle, true);
      shape.closePath();
    } else {
      const hole = new THREE.Path();
      hole.absarc(0, 0, rInner, 0, Math.PI * 2, true);
      shape.holes.push(hole);
    }

    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: len,
      bevelEnabled: true,
      bevelSegments: 2,
      steps: 1,
      bevelSize: 0.006,
      bevelThickness: 0.006,
      curveSegments: 48,
    });
    geo.translate(0, 0, -len / 2);

    const mat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(colorHex),
      roughness,
      metalness: 0.04,
      clearcoat: 0.32,
      clearcoatRoughness: 0.4,
    });
    return new THREE.Mesh(geo, mat);
  };

  // 1. 外膜（Tunica externa）— 稍微缩短显露阶梯式层次感
  const externa = makeLayerShell(
    outerR,
    mediaR,
    length * 0.86,
    isArtery ? '#d89a7e' : '#6c8eb5',
    0.58
  );
  group.add(externa);

  // 2. 平滑肌中膜（Tunica media）— 动脉明显厚实
  const media = makeLayerShell(
    mediaR,
    intimaR,
    length * 0.94,
    isArtery ? '#c6464e' : '#4a70a0',
    0.42
  );
  group.add(media);

  // 3. 内皮内膜与内弹力膜（Tunica intima）
  const intima = makeLayerShell(
    intimaR,
    lumenR,
    length,
    isArtery ? '#f0b8a8' : '#9ab9db',
    0.26
  );
  group.add(intima);

  // 外膜表面的微小滋养血管（Vasa vasorum）
  const vasaMat = new THREE.MeshPhysicalMaterial({
    color: isArtery ? '#e04248' : '#3a6ea8',
    roughness: 0.35,
    clearcoat: 0.4,
  });
  for (let i = 0; i < 4; i++) {
    const baseAngle = startAngle + 0.25 + i * 0.72;
    const pts: THREE.Vector3[] = [];
    for (let s = 0; s <= 12; s++) {
      const t = s / 12;
      const a = baseAngle + Math.sin(t * Math.PI * 3) * 0.14;
      const z = -length * 0.4 + t * length * 0.8;
      pts.push(new THREE.Vector3(Math.cos(a) * (outerR + 0.012), Math.sin(a) * (outerR + 0.012), z));
    }
    const curve = new THREE.CatmullRomCurve3(pts);
    group.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 28, 0.011, 8, false), vasaMat));
  }

  // 静脉特有结构：双叶单向静脉瓣膜（Venous Valve）
  const valves: THREE.Mesh[] = [];
  if (!isArtery) {
    const valveMat = new THREE.MeshPhysicalMaterial({
      color: '#b7d0ea',
      roughness: 0.3,
      transparent: true,
      opacity: 0.82,
      side: THREE.DoubleSide,
    });
    ([-1, 1] as const).forEach((side) => {
      const cuspGeo = new THREE.SphereGeometry(lumenR * 0.78, 20, 14, 0, Math.PI, 0, Math.PI * 0.55);
      cuspGeo.scale(0.85, 0.55, 1.15);
      const cusp = new THREE.Mesh(cuspGeo, valveMat);
      cusp.position.set(0, side * lumenR * 0.42, 0.1);
      cusp.rotation.x = side * 0.65;
      group.add(cusp);
      valves.push(cusp);
    });
  }

  // 管腔内的红细胞、白细胞与血小板血流动画
  const rbcGeo = createRedBloodCellGeometry();
  const rbcMat = new THREE.MeshPhysicalMaterial({
    color: isArtery ? '#e02830' : '#7a2940',
    roughness: 0.28,
    clearcoat: 0.55,
  });
  const wbcGeo = new THREE.IcosahedronGeometry(0.075, 1);
  const wbcMat = new THREE.MeshPhysicalMaterial({
    color: '#e8eef5',
    roughness: 0.45,
  });

  const bloodCells: BloodCell[] = [];
  const count = 34;
  for (let i = 0; i < count; i++) {
    const isWBC = i % 11 === 0;
    const mesh = new THREE.Mesh(isWBC ? wbcGeo : rbcGeo, isWBC ? wbcMat : rbcMat);
    const radius = Math.random() * (lumenR * 0.68);
    const angle = Math.random() * Math.PI * 2;
    const zOffset = (Math.random() - 0.5) * length * 0.92;
    mesh.position.set(Math.cos(angle) * radius, Math.sin(angle) * radius, zOffset);
    mesh.rotation.set(Math.random() * Math.PI, Math.random() * Math.PI, Math.random() * Math.PI);
    group.add(mesh);
    bloodCells.push({
      mesh,
      zOffset,
      speed: (isArtery ? 0.95 : 0.48) * (0.75 + Math.random() * 0.45),
      radius,
      angle,
      rotSpeed: (Math.random() - 0.5) * 1.8,
    });
  }

  group.rotation.y = -0.45;
  group.rotation.x = 0.2;
  return { group, bloodCells, valves };
}

/** 创建心脏四腔室剖面 + 冠状血管特写 */
function buildHeartSpecimen(cutaway: boolean): THREE.Group {
  const group = new THREE.Group();

  // 外心肌壁（剖开前半部以露出四腔室与室间隔）
  const wallGeo = new THREE.SphereGeometry(
    0.78,
    40,
    32,
    cutaway ? Math.PI * 0.22 : 0,
    cutaway ? Math.PI * 1.56 : Math.PI * 2
  );
  wallGeo.scale(0.92, 1.16, 0.85);
  const wallMat = new THREE.MeshPhysicalMaterial({
    color: '#b8323c',
    roughness: 0.36,
    clearcoat: 0.42,
    side: THREE.DoubleSide,
  });
  const wall = new THREE.Mesh(wallGeo, wallMat);
  wall.rotation.z = -0.22;
  group.add(wall);

  // 内部心内膜腔室与室间隔
  const septumMat = new THREE.MeshPhysicalMaterial({
    color: '#d96b6e',
    roughness: 0.42,
  });
  const septum = new THREE.Mesh(new THREE.BoxGeometry(0.11, 1.25, 0.58), septumMat);
  septum.position.set(0.04, -0.05, -0.04);
  septum.rotation.z = -0.18;
  group.add(septum);

  // 横向房室隔 + 瓣膜环（二尖瓣 / 三尖瓣）
  const avRingMat = new THREE.MeshPhysicalMaterial({ color: '#f0cfc5', roughness: 0.32 });
  const avPlate = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.08, 0.54), septumMat);
  avPlate.position.set(0, 0.16, -0.04);
  avPlate.rotation.z = -0.18;
  group.add(avPlate);

  ([-0.28, 0.32] as const).forEach((x) => {
    const valve = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.028, 12, 24), avRingMat);
    valve.rotation.x = Math.PI / 2;
    valve.position.set(x, 0.16, 0.05);
    group.add(valve);
  });

  // 主动脉弓与上腔静脉
  const aortaCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.05, 0.55, 0.02),
    new THREE.Vector3(-0.08, 1.15, 0.05),
    new THREE.Vector3(0.28, 1.22, -0.15),
    new THREE.Vector3(0.32, 0.45, -0.45),
  ]);
  const aortaMat = new THREE.MeshPhysicalMaterial({ color: '#d93838', roughness: 0.32, clearcoat: 0.45 });
  group.add(new THREE.Mesh(new THREE.TubeGeometry(aortaCurve, 32, 0.13, 18, false), aortaMat));

  const svcMat = new THREE.MeshPhysicalMaterial({ color: '#386ea8', roughness: 0.38, clearcoat: 0.35 });
  const svc = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.12, 0.72, 18), svcMat);
  svc.position.set(-0.38, 0.88, -0.08);
  group.add(svc);

  // 心外膜冠状动脉树
  const coronaryMat = new THREE.MeshPhysicalMaterial({ color: '#ef4444', roughness: 0.3, clearcoat: 0.5 });
  const ladCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.05, 0.62, 0.58),
    new THREE.Vector3(0.12, 0.25, 0.68),
    new THREE.Vector3(0.24, -0.25, 0.58),
    new THREE.Vector3(0.35, -0.68, 0.34),
  ]);
  group.add(new THREE.Mesh(new THREE.TubeGeometry(ladCurve, 24, 0.026, 10, false), coronaryMat));

  return group;
}

/** 创建肾脏冠状剖面特写（肾皮质 / 髓质锥体 / 肾盂 / 肾动静脉） */
function buildKidneySpecimen(cutaway: boolean): THREE.Group {
  const group = new THREE.Group();

  // 肾皮质外壳（半剖显示内部结构）
  const cortexGeo = new THREE.SphereGeometry(
    0.85,
    36,
    28,
    cutaway ? Math.PI * 0.5 : 0,
    cutaway ? Math.PI : Math.PI * 2
  );
  cortexGeo.scale(0.76, 1.22, 0.56);
  const cortexMat = new THREE.MeshPhysicalMaterial({
    color: '#a8594c',
    roughness: 0.42,
    clearcoat: 0.3,
    side: THREE.DoubleSide,
  });
  group.add(new THREE.Mesh(cortexGeo, cortexMat));

  // 7 个扇形排列的肾髓质锥体（Renal Pyramids）
  const pyramidMat = new THREE.MeshPhysicalMaterial({ color: '#7a332d', roughness: 0.48 });
  for (let i = 0; i < 7; i++) {
    const angle = -Math.PI * 0.42 + (i / 6) * Math.PI * 0.84;
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.34, 14), pyramidMat);
    cone.position.set(Math.cos(angle) * 0.34, Math.sin(angle) * 0.62, 0.02);
    cone.rotation.z = angle + Math.PI / 2;
    group.add(cone);
  }

  // 肾盂与输尿管（金黄集尿漏斗）
  const pelvisMat = new THREE.MeshPhysicalMaterial({ color: '#d9c094', roughness: 0.4 });
  const pelvis = new THREE.Mesh(new THREE.SphereGeometry(0.18, 20, 16), pelvisMat);
  pelvis.scale.set(1.1, 1.35, 0.65);
  pelvis.position.set(-0.22, -0.02, 0.02);
  group.add(pelvis);

  const ureterCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.26, -0.08, 0.02),
    new THREE.Vector3(-0.55, -0.35, 0.02),
    new THREE.Vector3(-0.62, -1.05, 0.02),
  ]);
  group.add(new THREE.Mesh(new THREE.TubeGeometry(ureterCurve, 20, 0.055, 12, false), pelvisMat));

  // 肾动脉（红）与肾静脉（蓝）
  const arteryMat = new THREE.MeshPhysicalMaterial({ color: '#d93838', roughness: 0.32, clearcoat: 0.4 });
  const veinMat = new THREE.MeshPhysicalMaterial({ color: '#386ea8', roughness: 0.36, clearcoat: 0.35 });

  const raCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.95, 0.14, 0.06),
    new THREE.Vector3(-0.35, 0.1, 0.05),
    new THREE.Vector3(0.08, 0.28, 0.04),
  ]);
  const rvCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.95, -0.04, 0.12),
    new THREE.Vector3(-0.32, -0.02, 0.09),
    new THREE.Vector3(0.06, -0.24, 0.04),
  ]);
  group.add(
    new THREE.Mesh(new THREE.TubeGeometry(raCurve, 18, 0.052, 12, false), arteryMat),
    new THREE.Mesh(new THREE.TubeGeometry(rvCurve, 18, 0.06, 12, false), veinMat)
  );

  return group;
}

/** 创建细支气管树 + 葡萄串状肺泡囊与毛细血管网 */
function buildLungSpecimen(): THREE.Group {
  const group = new THREE.Group();

  const bronchioleMat = new THREE.MeshPhysicalMaterial({ color: '#8db5c4', roughness: 0.45 });
  const mainStem = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.1, 0.9, 18), bronchioleMat);
  mainStem.position.set(0, 0.65, 0);
  group.add(mainStem);

  for (let i = 0; i < 4; i++) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.018, 10, 20), bronchioleMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.set(0, 0.95 - i * 0.2, 0);
    group.add(ring);
  }

  // 葡萄串状肺泡囊群
  const alveoliMat = new THREE.MeshPhysicalMaterial({
    color: '#e59a9a',
    roughness: 0.32,
    clearcoat: 0.45,
    transparent: true,
    opacity: 0.88,
  });

  const centers: Array<[number, number, number]> = [
    [-0.42, -0.1, 0.12],
    [0.42, -0.12, 0.08],
    [0, -0.35, -0.18],
  ];

  const capRed = new THREE.MeshPhysicalMaterial({ color: '#e03a40', roughness: 0.3 });
  const capBlue = new THREE.MeshPhysicalMaterial({ color: '#3b73b5', roughness: 0.35 });

  centers.forEach(([cx, cy, cz]) => {
    // 连接分支气道
    const branch = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.25, 0),
      new THREE.Vector3(cx * 0.55, cy + 0.22, cz * 0.55),
      new THREE.Vector3(cx, cy + 0.08, cz),
    ]);
    group.add(new THREE.Mesh(new THREE.TubeGeometry(branch, 16, 0.05, 10, false), bronchioleMat));

    // 每簇 14 个肺泡球
    for (let k = 0; k < 14; k++) {
      const phi = Math.acos(1 - (2 * (k + 0.5)) / 14);
      const theta = Math.PI * (1 + Math.sqrt(5)) * k;
      const r = 0.22;
      const sac = new THREE.Mesh(new THREE.SphereGeometry(0.135, 18, 14), alveoliMat);
      sac.position.set(
        cx + Math.sin(phi) * Math.cos(theta) * r,
        cy + Math.cos(phi) * r,
        cz + Math.sin(phi) * Math.sin(theta) * r
      );
      group.add(sac);
    }

    // 缠绕肺泡簇的毛细血管交换网
    const netCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(cx - 0.32, cy + 0.18, cz + 0.2),
      new THREE.Vector3(cx, cy + 0.32, cz + 0.3),
      new THREE.Vector3(cx + 0.32, cy, cz + 0.22),
      new THREE.Vector3(cx, cy - 0.32, cz + 0.25),
      new THREE.Vector3(cx - 0.28, cy - 0.12, cz - 0.25),
    ]);
    group.add(
      new THREE.Mesh(
        new THREE.TubeGeometry(netCurve, 32, 0.018, 8, false),
        cx < 0 ? capRed : capBlue
      )
    );
  });

  return group;
}

/** 创建六边形肝小叶微观结构 + 门管区三联管（肝动脉/门静脉/胆管） */
function buildLiverSpecimen(): THREE.Group {
  const group = new THREE.Group();

  const lobuleMat = new THREE.MeshPhysicalMaterial({
    color: '#94473b',
    roughness: 0.44,
    clearcoat: 0.28,
  });
  const centralVeinMat = new THREE.MeshPhysicalMaterial({ color: '#3b6ea8', roughness: 0.35 });
  const arteryMat = new THREE.MeshPhysicalMaterial({ color: '#d93838', roughness: 0.32 });
  const bileMat = new THREE.MeshPhysicalMaterial({ color: '#5c8f4b', roughness: 0.38 });

  const offsets: Array<[number, number]> = [
    [0, 0],
    [0.95, 0],
    [-0.95, 0],
    [0.475, 0.82],
    [-0.475, 0.82],
    [0.475, -0.82],
    [-0.475, -0.82],
  ];

  offsets.forEach(([ox, oz], idx) => {
    const height = idx === 0 ? 0.72 : 0.56;
    const hex = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, height, 6), lobuleMat);
    hex.position.set(ox, 0, oz);
    group.add(hex);

    // 肝小叶中央静脉
    const cv = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, height + 0.18, 14), centralVeinMat);
    cv.position.set(ox, 0.06, oz);
    group.add(cv);
  });

  // 中心小叶六个顶点的经典“门管区三联管”（红肝动脉 + 蓝门静脉 + 绿胆管）
  for (let c = 0; c < 6; c++) {
    const a = (c / 6) * Math.PI * 2 + Math.PI / 6;
    const vx = Math.cos(a) * 0.54;
    const vz = Math.sin(a) * 0.54;
    const pVein = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.92, 10), centralVeinMat);
    pVein.position.set(vx, 0.05, vz);
    const pArt = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.96, 10), arteryMat);
    pArt.position.set(vx + 0.055, 0.07, vz);
    const pBile = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.94, 10), bileMat);
    pBile.position.set(vx - 0.045, 0.06, vz + 0.04);
    group.add(pVein, pArt, pBile);
  }

  group.rotation.x = 0.45;
  return group;
}

/** 创建胃壁四层剖面（黏膜皱襞 / 黏膜下层 / 三层平滑肌 / 浆膜） */
function buildStomachSpecimen(): THREE.Group {
  const group = new THREE.Group();
  const layers = [
    { y: -0.34, h: 0.08, color: '#d4b8ae' }, // 浆膜
    { y: -0.2, h: 0.18, color: '#b5564a' }, // 三层平滑肌
    { y: -0.02, h: 0.16, color: '#d9a48f' }, // 黏膜下层
  ];

  layers.forEach((l) => {
    const geo = new THREE.BoxGeometry(1.75, l.h, 1.25);
    const mat = new THREE.MeshPhysicalMaterial({ color: l.color, roughness: 0.42 });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.y = l.y;
    group.add(mesh);
  });

  // 顶层波浪状胃黏膜皱襞（Rugae）
  const rugaeGeo = new THREE.BoxGeometry(1.75, 0.22, 1.25, 36, 4, 24);
  const pos = rugaeGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    if (y > 0) {
      const wave = Math.sin(x * 9.5 + Math.cos(z * 4.5)) * 0.095;
      pos.setY(i, y + wave);
    }
  }
  rugaeGeo.computeVertexNormals();
  const rugaeMat = new THREE.MeshPhysicalMaterial({
    color: '#e08876',
    roughness: 0.3,
    clearcoat: 0.5,
  });
  const rugae = new THREE.Mesh(rugaeGeo, rugaeMat);
  rugae.position.y = 0.16;
  group.add(rugae);

  group.rotation.x = 0.35;
  group.rotation.y = -0.35;
  return group;
}

/** 创建小肠环形皱襞与指状小肠绒毛（内含毛细血管与乳糜管） */
function buildIntestineSpecimen(): THREE.Group {
  const group = new THREE.Group();
  const baseMat = new THREE.MeshPhysicalMaterial({ color: '#c9826c', roughness: 0.45 });
  const base = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.22, 1.2), baseMat);
  base.position.y = -0.32;
  group.add(base);

  const villusMat = new THREE.MeshPhysicalMaterial({
    color: '#e6a68e',
    roughness: 0.32,
    transparent: true,
    opacity: 0.72,
  });
  const capMat = new THREE.MeshPhysicalMaterial({ color: '#d93838', roughness: 0.3 });
  const lactealMat = new THREE.MeshPhysicalMaterial({ color: '#78b068', roughness: 0.4 });

  for (let ix = -2; ix <= 2; ix++) {
    for (let iz = -1; iz <= 1; iz++) {
      const vx = ix * 0.32;
      const vz = iz * 0.34;
      const villus = new THREE.Mesh(new THREE.CapsuleGeometry(0.1, 0.44, 10, 14), villusMat);
      villus.position.set(vx, 0.08, vz);
      group.add(villus);

      // 绒毛内部毛细血管与中央乳糜管
      const lacteal = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.44, 8), lactealMat);
      lacteal.position.set(vx, 0.06, vz);
      const cap = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.011, 8, 16), capMat);
      cap.position.set(vx, 0.14, vz);
      group.add(lacteal, cap);
    }
  }

  group.rotation.x = 0.35;
  group.rotation.y = -0.3;
  return group;
}

/** 创建大脑皮层灰质/白质剖面与软脑膜微血管 */
function buildBrainSpecimen(): THREE.Group {
  const group = new THREE.Group();
  const cortexGeo = new THREE.SphereGeometry(0.86, 40, 32, 0, Math.PI * 1.45);
  const pos = cortexGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const n = Math.sin(x * 16) * Math.cos(y * 16) * Math.sin(z * 16);
    const scale = 1 + n * 0.06;
    pos.setXYZ(i, x * scale, y * scale, z * scale);
  }
  cortexGeo.computeVertexNormals();
  const cortexMat = new THREE.MeshPhysicalMaterial({
    color: '#d9a48c',
    roughness: 0.4,
    clearcoat: 0.35,
    side: THREE.DoubleSide,
  });
  group.add(new THREE.Mesh(cortexGeo, cortexMat));

  // 内部髓质白质核心
  const whiteMat = new THREE.MeshPhysicalMaterial({ color: '#ede4da', roughness: 0.45 });
  const whiteCore = new THREE.Mesh(new THREE.SphereGeometry(0.68, 28, 22), whiteMat);
  group.add(whiteCore);

  // 软脑膜红色微血管网
  const vesselMat = new THREE.MeshPhysicalMaterial({ color: '#cf383f', roughness: 0.3 });
  for (let i = 0; i < 4; i++) {
    const a = i * 0.85;
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(Math.cos(a) * 0.88, -0.35, Math.sin(a) * 0.88),
      new THREE.Vector3(Math.cos(a + 0.25) * 0.9, 0.15, Math.sin(a + 0.25) * 0.9),
      new THREE.Vector3(Math.cos(a + 0.5) * 0.85, 0.55, Math.sin(a + 0.5) * 0.85),
    ]);
    group.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 20, 0.016, 8, false), vesselMat));
  }

  return group;
}

/** 创建子宫与卵巢剖面特写（外膜 / 厚实子宫肌层 / 粉红子宫内膜 / 输卵管伞端 / 卵巢卵泡） */
function buildUterusSpecimen(cutaway: boolean): THREE.Group {
  const group = new THREE.Group();

  // 子宫肌层外壁（前壁剖开露出内膜与宫腔）
  const myoGeo = new THREE.SphereGeometry(
    0.72,
    36,
    28,
    cutaway ? Math.PI * 0.22 : 0,
    cutaway ? Math.PI * 1.56 : Math.PI * 2
  );
  myoGeo.scale(0.92, 1.24, 0.72);
  const myoMat = new THREE.MeshPhysicalMaterial({
    color: '#b8536d',
    roughness: 0.38,
    clearcoat: 0.36,
    side: THREE.DoubleSide,
  });
  const myo = new THREE.Mesh(myoGeo, myoMat);
  myo.position.y = 0.08;
  group.add(myo);

  // 内层子宫内膜（Endometrium）与三角形宫腔
  const endoGeo = new THREE.SphereGeometry(
    0.48,
    28,
    22,
    cutaway ? Math.PI * 0.25 : 0,
    cutaway ? Math.PI * 1.5 : Math.PI * 2
  );
  endoGeo.scale(0.82, 1.15, 0.56);
  const endoMat = new THREE.MeshPhysicalMaterial({
    color: '#e895a8',
    roughness: 0.32,
    clearcoat: 0.45,
    side: THREE.DoubleSide,
  });
  const endo = new THREE.Mesh(endoGeo, endoMat);
  endo.position.y = 0.1;
  group.add(endo);

  // 宫颈下端
  const cervix = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.2, 0.42, 22), myoMat);
  cervix.position.y = -0.82;
  group.add(cervix);

  // 双侧输卵管 + 伞端 + 杏仁状卵巢与卵泡
  const tubeMat = new THREE.MeshPhysicalMaterial({ color: '#d48292', roughness: 0.38, clearcoat: 0.35 });
  const ovaryMat = new THREE.MeshPhysicalMaterial({ color: '#e6b18f', roughness: 0.36, clearcoat: 0.38 });
  const follicleMat = new THREE.MeshPhysicalMaterial({ color: '#f5d9b8', roughness: 0.25, clearcoat: 0.5 });

  ([-1, 1] as const).forEach((side) => {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.48, 0.52, 0),
      new THREE.Vector3(side * 0.95, 0.68, -0.06),
      new THREE.Vector3(side * 1.28, 0.46, -0.14),
      new THREE.Vector3(side * 1.24, 0.18, -0.1),
    ]);
    group.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 24, 0.085, 14, false), tubeMat));

    const ovary = new THREE.Mesh(new THREE.SphereGeometry(0.24, 22, 18), ovaryMat);
    ovary.scale.set(1.25, 0.82, 0.72);
    ovary.position.set(side * 1.08, 0.18, -0.06);
    group.add(ovary);

    // 卵巢表面可见发育中的卵泡
    for (let k = 0; k < 4; k++) {
      const f = new THREE.Mesh(new THREE.SphereGeometry(0.055, 12, 10), follicleMat);
      f.position.set(
        side * (1.02 + (k % 2) * 0.14),
        0.14 + Math.floor(k / 2) * 0.12,
        0.09
      );
      group.add(f);
    }
  });

  return group;
}

/** 创建前列腺剖面与贯穿尿道特写（外周带 / 移行带 / 后尿道） */
function buildProstateSpecimen(cutaway: boolean): THREE.Group {
  const group = new THREE.Group();

  const peripheralGeo = new THREE.SphereGeometry(
    0.76,
    34,
    26,
    cutaway ? Math.PI * 0.25 : 0,
    cutaway ? Math.PI * 1.5 : Math.PI * 2
  );
  peripheralGeo.scale(1.12, 0.92, 0.88);
  const peripheralMat = new THREE.MeshPhysicalMaterial({
    color: '#c47b82',
    roughness: 0.42,
    side: THREE.DoubleSide,
  });
  group.add(new THREE.Mesh(peripheralGeo, peripheralMat));

  // 中央移行带
  const transitionGeo = new THREE.SphereGeometry(
    0.46,
    26,
    20,
    cutaway ? Math.PI * 0.25 : 0,
    cutaway ? Math.PI * 1.5 : Math.PI * 2
  );
  const transitionMat = new THREE.MeshPhysicalMaterial({
    color: '#e0a6ac',
    roughness: 0.36,
    side: THREE.DoubleSide,
  });
  group.add(new THREE.Mesh(transitionGeo, transitionMat));

  // 中央贯穿的前列腺部尿道
  const urethraMat = new THREE.MeshPhysicalMaterial({ color: '#d9c094', roughness: 0.34, clearcoat: 0.4 });
  const urethra = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.095, 1.85, 20), urethraMat);
  group.add(urethra);

  return group;
}

export class SpecimenScene {
  private container: HTMLElement;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private renderer: THREE.WebGLRenderer;
  private controls: OrbitControls;
  private contentGroup = new THREE.Group();

  private bloodCells: BloodCell[] = [];
  private valves: THREE.Mesh[] = [];
  private currentSpecimenType: DetailSpecimenType = 'artery';
  private animatePhysiology = true;
  private animFrameId = 0;
  private clock = new THREE.Clock();
  private disposed = false;
  private resizeObserver: ResizeObserver;

  constructor(container: HTMLElement) {
    this.container = container;
    this.scene = new THREE.Scene();

    const width = container.clientWidth || 640;
    const height = container.clientHeight || 480;
    this.camera = new THREE.PerspectiveCamera(40, width / height, 0.05, 30);
    this.camera.position.set(1.65, 1.15, 2.35);

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(width, height);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.18;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    container.appendChild(this.renderer.domElement);

    // 显微级高对比三点工作室灯光
    this.scene.add(new THREE.HemisphereLight('#e6f2ff', '#16202e', 1.25));
    const key = new THREE.DirectionalLight('#fff8f0', 1.9);
    key.position.set(3, 4, 3);
    this.scene.add(key);

    const fill = new THREE.DirectionalLight('#93c5fd', 0.9);
    fill.position.set(-3, 2, 2);
    this.scene.add(fill);

    const rim = new THREE.DirectionalLight('#2dd4bf', 0.85);
    rim.position.set(0, 2, -3.5);
    this.scene.add(rim);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.065;
    this.controls.minDistance = 0.85;
    this.controls.maxDistance = 5.5;
    this.controls.autoRotate = true;
    this.controls.autoRotateSpeed = 0.85;

    this.scene.add(this.contentGroup);

    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(container);
    this.animate();
  }

  public setAnimatePhysiology(enabled: boolean) {
    this.animatePhysiology = enabled;
    this.controls.autoRotate = enabled;
  }

  public loadSpecimen(
    type: DetailSpecimenType,
    options: {
      cutaway: boolean;
      useRealMesh: boolean;
      clonedRealGroup: THREE.Group | null;
      wireframe?: boolean;
    }
  ) {
    this.currentSpecimenType = type;
    this.bloodCells = [];
    this.valves = [];
    disposeObject3D(this.contentGroup);
    this.contentGroup.clear();

    if (options.useRealMesh && options.clonedRealGroup) {
      // 将真实 BodyParts3D Mesh 居中并归一化到特写舞台大小
      const clone = options.clonedRealGroup.clone(true);
      const box = new THREE.Box3().setFromObject(clone);
      const center = new THREE.Vector3();
      const size = new THREE.Vector3();
      box.getCenter(center);
      box.getSize(size);
      const maxDim = Math.max(size.x, size.y, size.z, 0.001);
      const scale = 1.65 / maxDim;

      clone.position.sub(center.multiplyScalar(scale));
      clone.scale.setScalar(scale);

      clone.traverse((obj) => {
        if (obj instanceof THREE.Mesh && obj.material instanceof THREE.MeshPhysicalMaterial) {
          obj.material = obj.material.clone();
          obj.material.wireframe = Boolean(options.wireframe);
        }
      });

      this.contentGroup.add(clone);
      this.camera.position.set(0.95, 0.65, 2.35);
      this.controls.target.set(0, 0, 0);
      this.controls.update();
      return;
    }

    switch (type) {
      case 'artery': {
        const res = buildVesselSpecimen(true, options.cutaway);
        this.contentGroup.add(res.group);
        this.bloodCells = res.bloodCells;
        break;
      }
      case 'vein': {
        const res = buildVesselSpecimen(false, options.cutaway);
        this.contentGroup.add(res.group);
        this.bloodCells = res.bloodCells;
        this.valves = res.valves;
        break;
      }
      case 'heart':
        this.contentGroup.add(buildHeartSpecimen(options.cutaway));
        break;
      case 'kidney':
        this.contentGroup.add(buildKidneySpecimen(options.cutaway));
        break;
      case 'lung':
        this.contentGroup.add(buildLungSpecimen());
        break;
      case 'liver':
        this.contentGroup.add(buildLiverSpecimen());
        break;
      case 'stomach':
        this.contentGroup.add(buildStomachSpecimen());
        break;
      case 'intestine':
        this.contentGroup.add(buildIntestineSpecimen());
        break;
      case 'brain':
        this.contentGroup.add(buildBrainSpecimen());
        break;
      case 'uterus':
        this.contentGroup.add(buildUterusSpecimen(options.cutaway));
        break;
      case 'prostate':
        this.contentGroup.add(buildProstateSpecimen(options.cutaway));
        break;
      default: {
        // 默认若无专用微观模型则展示真实克隆 Mesh
        if (options.clonedRealGroup) {
          this.loadSpecimen(type, { ...options, useRealMesh: true });
        }
      }
    }

    this.camera.position.set(1.55, 0.95, 2.25);
    this.controls.target.set(0, 0, 0);
    this.controls.update();
  }

  private handleResize() {
    if (this.disposed) return;
    const width = this.container.clientWidth;
    const height = this.container.clientHeight;
    if (width === 0 || height === 0) return;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
  }

  private animate = () => {
    if (this.disposed) return;
    this.animFrameId = requestAnimationFrame(this.animate);

    const dt = Math.min(this.clock.getDelta(), 0.05);
    const elapsed = this.clock.getElapsedTime();

    if (this.animatePhysiology) {
      // 血管内红细胞脉冲流动动画
      if (this.bloodCells.length > 0) {
        const systolicBoost =
          this.currentSpecimenType === 'artery' ? 1 + 0.42 * Math.max(0, Math.sin(elapsed * 6.5)) : 1;
        for (const cell of this.bloodCells) {
          cell.zOffset += dt * cell.speed * systolicBoost;
          if (cell.zOffset > 1.15) cell.zOffset = -1.15;
          cell.mesh.position.z = cell.zOffset;
          cell.mesh.rotation.x += dt * cell.rotSpeed;
          cell.mesh.rotation.y += dt * cell.rotSpeed * 0.7;
        }
      }

      // 静脉瓣膜节律微开合
      if (this.valves.length === 2) {
        const openAngle = 0.55 + 0.16 * Math.sin(elapsed * 2.4);
        this.valves[0].rotation.x = -openAngle;
        this.valves[1].rotation.x = openAngle;
      }

      // 心脏节律收缩 / 肺泡呼吸起伏
      if (this.currentSpecimenType === 'heart') {
        const cycle = (elapsed * 1.2) % 1;
        const beat =
          Math.exp(-Math.pow((cycle - 0.12) * 14, 2)) * 0.04 +
          Math.exp(-Math.pow((cycle - 0.28) * 16, 2)) * 0.02;
        this.contentGroup.scale.setScalar(1 + beat);
      } else if (this.currentSpecimenType === 'lung') {
        this.contentGroup.scale.setScalar(1 + Math.sin(elapsed * 1.6) * 0.025);
      } else {
        this.contentGroup.scale.setScalar(1);
      }
    }

    this.controls.update();
    this.renderer.render(this.scene, this.camera);
  };

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.animFrameId);
    this.resizeObserver.disconnect();
    this.controls.dispose();
    disposeObject3D(this.scene);
    this.contentGroup.clear();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
