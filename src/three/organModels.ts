import * as THREE from 'three';
import { ORGANS } from '../data/organs';

export interface OrganMeshRig {
  organId: string;
  meshName: string;
  group: THREE.Group;
  materials: THREE.MeshPhysicalMaterial[];
  baseColor: THREE.Color;
  baseEmissive: THREE.Color;
}

function createOrganMaterial(hexColor: string, options?: { roughness?: number; clearcoat?: number }) {
  return new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(hexColor),
    emissive: new THREE.Color('#000000'),
    emissiveIntensity: 0,
    roughness: options?.roughness ?? 0.42,
    metalness: 0.04,
    clearcoat: options?.clearcoat ?? 0.35,
    clearcoatRoughness: 0.38,
    transparent: true,
    opacity: 1,
  });
}

/** 对球体施加有机脑沟/褶皱扰动 */
function displaceOrganic(geo: THREE.BufferGeometry, amp: number, freq: number) {
  const pos = geo.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const n =
      Math.sin(v.x * freq) * Math.cos(v.y * freq * 1.1) * Math.sin(v.z * freq * 0.9) +
      0.5 * Math.sin((v.x + v.z) * freq * 1.6);
    v.multiplyScalar(1 + n * amp);
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  geo.computeVertexNormals();
}

function buildBrain(mat: THREE.MeshPhysicalMaterial): THREE.Group {
  const g = new THREE.Group();
  ([-1, 1] as const).forEach((side) => {
    const hemiGeo = new THREE.SphereGeometry(0.088, 32, 24);
    hemiGeo.scale(0.68, 0.92, 1.18);
    displaceOrganic(hemiGeo, 0.045, 36);
    const hemi = new THREE.Mesh(hemiGeo, mat);
    hemi.position.set(side * 0.045, 2.045, 0.01);
    hemi.rotation.z = side * -0.06;
    g.add(hemi);
  });
  return g;
}

function buildCerebellum(mat: THREE.MeshPhysicalMaterial): THREE.Group {
  const g = new THREE.Group();
  ([-1, 1] as const).forEach((side) => {
    const lobeGeo = new THREE.SphereGeometry(0.042, 24, 18);
    lobeGeo.scale(1.15, 0.78, 0.88);
    displaceOrganic(lobeGeo, 0.035, 58);
    const lobe = new THREE.Mesh(lobeGeo, mat);
    lobe.position.set(side * 0.036, 1.915, -0.082);
    g.add(lobe);
  });
  // 脑干简略连接部
  const stemGeo = new THREE.CylinderGeometry(0.018, 0.014, 0.09, 14);
  const stem = new THREE.Mesh(stemGeo, mat);
  stem.position.set(0, 1.88, -0.045);
  stem.rotation.x = 0.22;
  g.add(stem);
  return g;
}

function buildTrachea(mat: THREE.MeshPhysicalMaterial): THREE.Group {
  const g = new THREE.Group();
  // 主气管
  const mainGeo = new THREE.CylinderGeometry(0.019, 0.02, 0.27, 20);
  const mainTube = new THREE.Mesh(mainGeo, mat);
  mainTube.position.set(0, 1.635, 0.018);
  g.add(mainTube);

  // 气管软骨环
  for (let i = 0; i < 8; i++) {
    const ringGeo = new THREE.TorusGeometry(0.021, 0.004, 8, 20);
    const ring = new THREE.Mesh(ringGeo, mat);
    ring.rotation.x = Math.PI / 2;
    ring.position.set(0, 1.74 - i * 0.028, 0.018);
    g.add(ring);
  }

  // 左/右主支气管
  const leftBranch = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 1.505, 0.018),
    new THREE.Vector3(0.055, 1.47, 0.015),
    new THREE.Vector3(0.115, 1.445, 0.01),
  ]);
  const rightBranch = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 1.505, 0.018),
    new THREE.Vector3(-0.055, 1.465, 0.015),
    new THREE.Vector3(-0.115, 1.435, 0.01),
  ]);
  g.add(
    new THREE.Mesh(new THREE.TubeGeometry(leftBranch, 16, 0.013, 12, false), mat),
    new THREE.Mesh(new THREE.TubeGeometry(rightBranch, 16, 0.014, 12, false), mat)
  );
  return g;
}

function buildLung(mat: THREE.MeshPhysicalMaterial, side: -1 | 1): THREE.Group {
  const g = new THREE.Group();
  // 肺轮廓：上窄下宽的圆润锥体变形
  const profile: THREE.Vector2[] = [
    new THREE.Vector2(0.005, -0.17),
    new THREE.Vector2(0.105, -0.155),
    new THREE.Vector2(0.125, -0.09),
    new THREE.Vector2(0.12, 0.02),
    new THREE.Vector2(0.098, 0.12),
    new THREE.Vector2(0.055, 0.19),
    new THREE.Vector2(0.005, 0.215),
  ];
  const geo = new THREE.LatheGeometry(profile, 32);
  // 左肺略窄以留出心脏心切迹空间
  const widthScale = side === 1 ? 0.86 : 0.96;
  geo.scale(widthScale, 1.0, 0.84);

  // 对内侧面做微弧度雕刻，形成更自然的胸腔贴合感
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    // 左肺内下侧心切迹凹陷
    if (side === 1 && x < 0 && y < 0.04) {
      pos.setX(i, x * 0.62);
    }
    // 底部膈面微微向上内凹
    if (y < -0.13) {
      pos.setY(i, y + Math.exp(-(x * x + z * z) * 40) * 0.022);
    }
  }
  geo.computeVertexNormals();

  const lungMesh = new THREE.Mesh(geo, mat);
  lungMesh.position.set(side * 0.165, 1.405, 0.005);
  lungMesh.rotation.z = side * 0.08;
  g.add(lungMesh);
  return g;
}

function buildHeart(mat: THREE.MeshPhysicalMaterial): THREE.Group {
  const g = new THREE.Group();
  // 心室主体（倾斜圆润梨形）
  const heartProfile: THREE.Vector2[] = [
    new THREE.Vector2(0.003, -0.095),
    new THREE.Vector2(0.045, -0.06),
    new THREE.Vector2(0.072, 0.0),
    new THREE.Vector2(0.076, 0.055),
    new THREE.Vector2(0.052, 0.09),
    new THREE.Vector2(0.004, 0.098),
  ];
  const bodyGeo = new THREE.LatheGeometry(heartProfile, 28);
  bodyGeo.scale(0.95, 1.05, 0.85);
  const body = new THREE.Mesh(bodyGeo, mat);
  body.position.set(0.045, 1.355, 0.078);
  body.rotation.z = -0.34;
  body.rotation.x = 0.14;
  g.add(body);

  // 主动脉弓
  const aortaCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.035, 1.42, 0.075),
    new THREE.Vector3(0.02, 1.495, 0.068),
    new THREE.Vector3(0.048, 1.505, 0.025),
    new THREE.Vector3(0.032, 1.42, -0.025),
  ]);
  const aorta = new THREE.Mesh(new THREE.TubeGeometry(aortaCurve, 24, 0.017, 14, false), mat);
  g.add(aorta);

  // 上腔静脉入口
  const venaCava = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.014, 0.085, 14), mat);
  venaCava.position.set(-0.012, 1.455, 0.06);
  g.add(venaCava);

  return g;
}

function buildEsophagus(mat: THREE.MeshPhysicalMaterial): THREE.Group {
  const g = new THREE.Group();
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 1.78, -0.025),
    new THREE.Vector3(0, 1.54, -0.038),
    new THREE.Vector3(0.015, 1.32, -0.022),
    new THREE.Vector3(0.06, 1.18, 0.035),
  ]);
  const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 32, 0.014, 14, false), mat);
  g.add(tube);
  return g;
}

function buildLiver(mat: THREE.MeshPhysicalMaterial): THREE.Group {
  const g = new THREE.Group();
  // 右叶（主体宽厚楔形）
  const rightLobeGeo = new THREE.SphereGeometry(0.125, 32, 24);
  rightLobeGeo.scale(1.22, 0.72, 0.88);
  const pos = rightLobeGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    // 左内侧逐渐收尖呈解剖学肝脏楔形
    if (x > 0) {
      pos.setY(i, y * (1 - x * 1.9));
    }
  }
  rightLobeGeo.computeVertexNormals();
  const rightLobe = new THREE.Mesh(rightLobeGeo, mat);
  rightLobe.position.set(-0.125, 1.135, 0.068);
  rightLobe.rotation.z = 0.24;
  rightLobe.rotation.y = 0.16;
  g.add(rightLobe);

  // 左叶延伸部
  const leftLobeGeo = new THREE.SphereGeometry(0.072, 24, 18);
  leftLobeGeo.scale(1.45, 0.52, 0.72);
  const leftLobe = new THREE.Mesh(leftLobeGeo, mat);
  leftLobe.position.set(0.005, 1.165, 0.095);
  leftLobe.rotation.z = 0.14;
  g.add(leftLobe);

  return g;
}

function buildGallbladder(mat: THREE.MeshPhysicalMaterial): THREE.Group {
  const g = new THREE.Group();
  const profile: THREE.Vector2[] = [
    new THREE.Vector2(0.002, -0.035),
    new THREE.Vector2(0.025, -0.02),
    new THREE.Vector2(0.022, 0.005),
    new THREE.Vector2(0.011, 0.028),
    new THREE.Vector2(0.004, 0.042),
  ];
  const sacGeo = new THREE.LatheGeometry(profile, 22);
  const sac = new THREE.Mesh(sacGeo, mat);
  sac.position.set(-0.125, 1.042, 0.095);
  sac.rotation.z = -0.35;
  sac.rotation.x = 0.25;
  g.add(sac);
  return g;
}

function buildStomach(mat: THREE.MeshPhysicalMaterial): THREE.Group {
  const g = new THREE.Group();
  // 经典 J 形胃囊
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.06, 1.18, 0.04),
    new THREE.Vector3(0.155, 1.165, 0.065),
    new THREE.Vector3(0.175, 1.09, 0.088),
    new THREE.Vector3(0.11, 1.035, 0.092),
    new THREE.Vector3(0.025, 1.055, 0.072),
  ]);
  const segments = 36;
  const radialSegs = 22;
  const tubeGeo = new THREE.TubeGeometry(curve, segments, 0.056, radialSegs, false);

  // 沿曲线调整粗细：胃底胃体较膨大，幽门端逐渐收窄
  const pos = tubeGeo.attributes.position;
  const frames = curve.computeFrenetFrames(segments, false);
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const center = curve.getPointAt(t);
    const scale = 0.55 + Math.sin(t * Math.PI * 0.92) * 0.68;
    for (let j = 0; j <= radialSegs; j++) {
      const idx = i * (radialSegs + 1) + j;
      const vx = pos.getX(idx) - center.x;
      const vy = pos.getY(idx) - center.y;
      const vz = pos.getZ(idx) - center.z;
      pos.setXYZ(idx, center.x + vx * scale, center.y + vy * scale, center.z + vz * scale);
    }
  }
  void frames;
  tubeGeo.computeVertexNormals();

  const stomachMesh = new THREE.Mesh(tubeGeo, mat);
  g.add(stomachMesh);

  // 封口圆润胃底
  const fundus = new THREE.Mesh(new THREE.SphereGeometry(0.054, 20, 16), mat);
  fundus.position.set(0.135, 1.165, 0.062);
  g.add(fundus);

  return g;
}

function buildPancreas(mat: THREE.MeshPhysicalMaterial): THREE.Group {
  const g = new THREE.Group();
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.045, 1.015, 0.005), // 胰头
    new THREE.Vector3(0.02, 1.032, 0.015), // 胰体
    new THREE.Vector3(0.115, 1.058, -0.015), // 胰尾
  ]);
  const geo = new THREE.TubeGeometry(curve, 24, 0.024, 16, false);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const bump = 1 + 0.08 * Math.sin(x * 85) * Math.cos(y * 85);
    pos.setXYZ(i, x, y * bump, z);
  }
  geo.computeVertexNormals();
  g.add(new THREE.Mesh(geo, mat));

  // 胰头加粗
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.032, 18, 14), mat);
  head.scale.set(1.1, 1.2, 0.8);
  head.position.set(-0.045, 1.01, 0.005);
  g.add(head);
  return g;
}

function buildSmallIntestine(mat: THREE.MeshPhysicalMaterial): THREE.Group {
  const g = new THREE.Group();
  // 多层盘曲小肠袢
  const points: THREE.Vector3[] = [];
  const rows = 5;
  for (let r = 0; r < rows; r++) {
    const y = 0.96 - r * 0.055;
    const dir = r % 2 === 0 ? 1 : -1;
    const span = 0.115 - Math.abs(r - 2) * 0.015;
    points.push(
      new THREE.Vector3(-dir * span, y, 0.055 + (r % 2) * 0.018),
      new THREE.Vector3(-dir * span * 0.35, y - 0.012, 0.082),
      new THREE.Vector3(dir * span * 0.35, y + 0.01, 0.072),
      new THREE.Vector3(dir * span, y - 0.015, 0.058)
    );
  }
  const curve = new THREE.CatmullRomCurve3(points);
  const tubeGeo = new THREE.TubeGeometry(curve, 120, 0.021, 12, false);
  g.add(new THREE.Mesh(tubeGeo, mat));
  return g;
}

function buildLargeIntestine(mat: THREE.MeshPhysicalMaterial): THREE.Group {
  const g = new THREE.Group();
  // 门字形结肠框架：盲肠 -> 升结肠 -> 横结肠 -> 降结肠 -> 乙状结肠 -> 直肠
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.165, 0.74, 0.035), // 盲肠
    new THREE.Vector3(-0.175, 0.87, 0.028), // 升结肠
    new THREE.Vector3(-0.165, 0.99, 0.038), // 肝曲
    new THREE.Vector3(-0.06, 0.975, 0.088), // 横结肠右
    new THREE.Vector3(0.06, 0.98, 0.088), // 横结肠左
    new THREE.Vector3(0.168, 1.005, 0.035), // 脾曲
    new THREE.Vector3(0.175, 0.86, 0.022), // 降结肠
    new THREE.Vector3(0.145, 0.73, 0.035), // 乙状结肠上
    new THREE.Vector3(0.04, 0.695, 0.015), // 乙状结肠下
    new THREE.Vector3(0.0, 0.61, -0.025), // 直肠
  ]);

  const segments = 96;
  const radialSegs = 14;
  const tubeGeo = new THREE.TubeGeometry(curve, segments, 0.031, radialSegs, false);

  // 结肠袋（Haustra）节段波纹起伏
  const pos = tubeGeo.attributes.position;
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const center = curve.getPointAt(t);
    const haustra = 0.9 + 0.16 * Math.sin(t * Math.PI * 26);
    for (let j = 0; j <= radialSegs; j++) {
      const idx = i * (radialSegs + 1) + j;
      pos.setXYZ(
        idx,
        center.x + (pos.getX(idx) - center.x) * haustra,
        center.y + (pos.getY(idx) - center.y) * haustra,
        center.z + (pos.getZ(idx) - center.z) * haustra
      );
    }
  }
  tubeGeo.computeVertexNormals();
  g.add(new THREE.Mesh(tubeGeo, mat));
  return g;
}

function buildKidneys(mat: THREE.MeshPhysicalMaterial): THREE.Group {
  const g = new THREE.Group();
  const buildBean = (side: -1 | 1, yOffset: number) => {
    const beanGeo = new THREE.SphereGeometry(0.046, 24, 20);
    beanGeo.scale(0.75, 1.32, 0.62);
    const pos = beanGeo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      // 肾门内侧凹陷形成经典蚕豆形
      if (side * x < 0) {
        const indent = Math.exp(-y * y * 420) * 0.014;
        pos.setX(i, x + side * indent);
      }
    }
    beanGeo.computeVertexNormals();
    const bean = new THREE.Mesh(beanGeo, mat);
    bean.position.set(side * 0.115, yOffset, -0.088);
    bean.rotation.z = side * -0.15;
    bean.rotation.y = side * -0.22;
    g.add(bean);

    // 输尿管向下延伸至膀胱
    const ureterCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.095, yOffset - 0.01, -0.08),
      new THREE.Vector3(side * 0.082, 0.82, -0.055),
      new THREE.Vector3(side * 0.04, 0.66, 0.03),
    ]);
    g.add(new THREE.Mesh(new THREE.TubeGeometry(ureterCurve, 20, 0.0055, 8, false), mat));
  };

  // 左肾略高于右肾（解剖学事实：右肾上方为肝脏）
  buildBean(1, 1.055);
  buildBean(-1, 1.02);
  return g;
}

function buildBladder(mat: THREE.MeshPhysicalMaterial): THREE.Group {
  const g = new THREE.Group();
  const geo = new THREE.SphereGeometry(0.055, 24, 20);
  geo.scale(1.08, 0.88, 0.94);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(0, 0.635, 0.058);
  g.add(mesh);
  return g;
}

/**
 * 构建所有 14 个内置精细程序化 3D 器官模型
 * 每个 Mesh 均挂载 userData.organId 供射线拾取与高亮控制使用
 */
export function createProceduralOrgans(): Map<string, OrganMeshRig> {
  const rigs = new Map<string, OrganMeshRig>();

  for (const organ of ORGANS) {
    const mat = createOrganMaterial(organ.color, {
      roughness: organ.id === 'trachea' ? 0.52 : 0.38,
      clearcoat: organ.id === 'heart' || organ.id === 'liver' ? 0.48 : 0.3,
    });

    let group: THREE.Group;
    switch (organ.id) {
      case 'brain':
        group = buildBrain(mat);
        break;
      case 'cerebellum':
        group = buildCerebellum(mat);
        break;
      case 'trachea':
        group = buildTrachea(mat);
        break;
      case 'right-lung':
        group = buildLung(mat, -1);
        break;
      case 'left-lung':
        group = buildLung(mat, 1);
        break;
      case 'heart':
        group = buildHeart(mat);
        break;
      case 'esophagus':
        group = buildEsophagus(mat);
        break;
      case 'liver':
        group = buildLiver(mat);
        break;
      case 'gallbladder':
        group = buildGallbladder(mat);
        break;
      case 'stomach':
        group = buildStomach(mat);
        break;
      case 'pancreas':
        group = buildPancreas(mat);
        break;
      case 'small-intestine':
        group = buildSmallIntestine(mat);
        break;
      case 'large-intestine':
        group = buildLargeIntestine(mat);
        break;
      case 'kidneys':
        group = buildKidneys(mat);
        break;
      case 'bladder':
        group = buildBladder(mat);
        break;
      default:
        group = new THREE.Group();
    }

    group.name = organ.meshName;
    group.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.userData.organId = organ.id;
        obj.castShadow = false;
        obj.receiveShadow = false;
        obj.renderOrder = 5;
      }
    });

    rigs.set(organ.id, {
      organId: organ.id,
      meshName: organ.meshName,
      group,
      materials: [mat],
      baseColor: new THREE.Color(organ.color),
      baseEmissive: new THREE.Color('#000000'),
    });
  }

  return rigs;
}
