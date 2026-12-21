import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { ORGANS, ORGAN_MAP, VIEW_PRESETS } from '../data/organs';
import type {
  BodySystemId,
  CameraPreset,
  ClippingState,
  ControlMode,
  GenderMode,
  GLBLayerId,
  SearchableMeshItem,
  ViewPresetId,
} from '../types/anatomy';
import { matchOrganByMeshName, translateAnatomicalName } from '../utils/anatomyTranslator';
import { getPinyinInitials } from '../utils/pinyinHelper';
import { disposeObject3D } from '../utils/threeDispose';
import { buildBodySurfaceShell, type BodyShellBundle } from './bodyShell';

export const CLIPPING_RANGES = {
  axial: { min: 0.02, max: 1.74 }, // Y: 脚底 -> 头顶
  sagittal: { min: -0.32, max: 0.32 }, // X: 解剖右侧 -> 左侧
  coronal: { min: -0.22, max: 0.22 }, // Z: 背侧 -> 腹侧
} as const;

export interface SceneVisualState {
  gender: GenderMode;
  controlMode: ControlMode;
  exploded: boolean;
  selectedOrganId: string | null;
  selectedRawMeshName: string | null;
  highlightedOrganIds: string[];
  isolatedOrganId: string | null;
  hiddenOrganIds: Set<string>;
  visibleSystems: Set<BodySystemId>;
  skeletonOpacity: number;
  skinOpacity: number;
  clipping: ClippingState;
  showLabels: boolean;
  animatePhysiology: boolean;
}

export interface HoverPayload {
  rawMeshName: string | null;
  organId: string | null;
  glbLayer: GLBLayerId | null;
  x: number;
  y: number;
}

export interface SelectPayload {
  rawMeshName: string;
  organId: string | null;
  glbLayer: GLBLayerId;
}

export interface LabelProjection {
  organId: string;
  name: string;
  x: number;
  y: number;
  visible: boolean;
  active: boolean;
}

export interface LoadingState {
  loadingLayers: GLBLayerId[];
  loadedLayers: GLBLayerId[];
  failedLayers: GLBLayerId[];
  progress: number;
}

interface CameraFlight {
  startPos: THREE.Vector3;
  endPos: THREE.Vector3;
  startTarget: THREE.Vector3;
  endTarget: THREE.Vector3;
  startTime: number;
  duration: number;
}

interface IndexedMesh {
  mesh: THREE.Mesh;
  material: THREE.MeshPhysicalMaterial;
  rawName: string;
  glbLayer: GLBLayerId;
  organId: string | null;
  systemId: BodySystemId;
  genderOnly?: GenderMode;
  isMembrane: boolean;
  basePosition: THREE.Vector3;
  explodeOffset: THREE.Vector3;
}

const BASE = import.meta.env.BASE_URL || '/';
const GLB_URLS: Record<GLBLayerId, string> = {
  organs: `${BASE}models/organs.glb`,
  vascular: `${BASE}models/vascular.glb`,
  skeleton: `${BASE}models/skeleton.glb`,
  nervous: `${BASE}models/nervous.glb`,
};

const MEMBRANE_REGEX =
  /^(Pleura|Greater omentum|Lesser omentum|Mesocolon|Meso-appendix|Spinal dura|Falx cerebri|Tentorium cerebelli)/i;

const MALE_ONLY_REGEX =
  /(Prostate|Seminal gland|Testis|Epididymis|Ductus deferens|Ejaculatory duct|Corpus cavernosum|Corpus spongiosum|Glans penis)/i;

function pickAnatomicalColor(rawName: string, layer: GLBLayerId, organId: string | null): string {
  if (organId && ORGAN_MAP[organId]) {
    if (layer === 'vascular') {
      if (/(vein|vena cava|sinus)/i.test(rawName)) return '#346ba8';
      if (/(atrium|ventricle|papillary)/i.test(rawName)) return '#b8323c';
      return '#d63b40';
    }
    return ORGAN_MAP[organId].color;
  }

  const lower = rawName.toLowerCase();
  if (layer === 'vascular') {
    if (/(vein|vena cava|sinus)/.test(lower)) return '#346ba8';
    if (/(atrium|ventricle|papillary)/.test(lower)) return '#b8323c';
    return '#d63b40';
  }
  if (layer === 'skeleton') return '#d4dde6';
  if (layer === 'nervous') {
    if (/(nerve|ganglion|plexus|root|trunk|cord)/.test(lower)) return '#e0be6e';
    return '#d8ab92';
  }
  if (/(lung)/.test(lower)) return '#d48d8d';
  if (/(bronchus|trachea)/.test(lower)) return '#8db5c4';
  if (/(liver)/.test(lower)) return '#8f4438';
  if (/(gallbladder|bile)/.test(lower)) return '#5b8a4e';
  if (/(stomach|oesophagus)/.test(lower)) return '#cf7d65';
  if (/(colon|appendix|taenia)/.test(lower)) return '#b87c6a';
  if (/(duodenum|jejunum|ileum)/.test(lower)) return '#d49a80';
  if (/(kidney|renal|ureter)/.test(lower)) return '#96564b';
  if (/(pancreas)/.test(lower)) return '#d8b467';
  if (/(thyroid|parathyroid|gland)/.test(lower)) return '#c97b84';
  if (/(prostate|testis|epididymis|uterus|ovary)/.test(lower)) return '#c97b96';
  return '#c78c7d';
}

function inferSystemId(rawName: string, layer: GLBLayerId, organId: string | null): BodySystemId {
  if (organId && ORGAN_MAP[organId]) return ORGAN_MAP[organId].systemId;
  if (layer === 'vascular') return 'circulatory';
  if (layer === 'nervous') return 'nervous';
  if (layer === 'skeleton') return 'skeletal';
  if (MALE_ONLY_REGEX.test(rawName)) return 'reproductive';
  const lower = rawName.toLowerCase();
  if (/(lung|bronchus|trachea|epiglottis|nasal|pharynx)/.test(lower)) return 'respiratory';
  if (/(kidney|renal|ureter|bladder|urethra|thyroid|suprarenal|parathyroid|pineal|hypophysis)/.test(lower)) {
    return 'urinary';
  }
  return 'digestive';
}

/**
 * 构建精准定位在 BodyParts3D 真实女性盆腔坐标系中的女性生殖器官 3D 模型
 * 位置：Y ≈ 0.87（膀胱后上方、直肠前方），按真实人体米制比例缩放
 */
function buildFemalePelvicOrgans(): Array<{
  mesh: THREE.Mesh;
  rawName: string;
  organId: string;
  color: string;
}> {
  const results: Array<{ mesh: THREE.Mesh; rawName: string; organId: string; color: string }> = [];

  // 1. 子宫与宫颈（倒置梨形，微微前倾屈于膀胱上方）
  const uterusProfile: THREE.Vector2[] = [
    new THREE.Vector2(0.002, -0.042), // 宫颈外口
    new THREE.Vector2(0.014, -0.036), // 宫颈
    new THREE.Vector2(0.015, -0.018), // 峡部
    new THREE.Vector2(0.025, 0.006), // 宫体
    new THREE.Vector2(0.029, 0.026), // 宫底宽处
    new THREE.Vector2(0.018, 0.037),
    new THREE.Vector2(0.002, 0.04),
  ];
  const uterusGeo = new THREE.LatheGeometry(uterusProfile, 28);
  uterusGeo.scale(1.0, 1.0, 0.68);
  const uterusMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#c96f86'),
    roughness: 0.38,
    metalness: 0.03,
    clearcoat: 0.36,
    transparent: true,
    opacity: 1,
  });
  const uterusMesh = new THREE.Mesh(uterusGeo, uterusMat);
  uterusMesh.name = 'Female_Uterus';
  uterusMesh.position.set(0, 0.875, 0.008);
  uterusMesh.rotation.x = 0.48; // 生理性前倾前屈
  uterusMesh.renderOrder = 5;
  results.push({
    mesh: uterusMesh,
    rawName: 'Female Uterus',
    organId: 'uterus',
    color: '#c96f86',
  });

  // 2. 左右输卵管与卵巢
  const tubeMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#d48292'),
    roughness: 0.4,
    clearcoat: 0.32,
    transparent: true,
    opacity: 1,
  });
  const ovaryMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#d99878'),
    roughness: 0.36,
    clearcoat: 0.38,
    transparent: true,
    opacity: 1,
  });

  ([-1, 1] as const).forEach((side) => {
    const tubeCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.02, 0.902, 0.014),
      new THREE.Vector3(side * 0.052, 0.912, 0.005),
      new THREE.Vector3(side * 0.072, 0.896, -0.008),
      new THREE.Vector3(side * 0.068, 0.882, -0.012),
    ]);
    const tubeMesh = new THREE.Mesh(new THREE.TubeGeometry(tubeCurve, 22, 0.0055, 10, false), tubeMat.clone());
    tubeMesh.name = side === 1 ? 'Female_Fallopian.l' : 'Female_Fallopian.r';
    tubeMesh.renderOrder = 5;
    results.push({
      mesh: tubeMesh,
      rawName: 'Female Ovaries',
      organId: 'ovaries',
      color: '#d99878',
    });

    const ovaryGeo = new THREE.SphereGeometry(0.017, 20, 16);
    ovaryGeo.scale(1.18, 0.78, 0.72);
    const ovaryMesh = new THREE.Mesh(ovaryGeo, ovaryMat.clone());
    ovaryMesh.name = side === 1 ? 'Female_Ovaries.l' : 'Female_Ovaries.r';
    ovaryMesh.position.set(side * 0.062, 0.882, -0.006);
    ovaryMesh.rotation.z = side * -0.25;
    ovaryMesh.renderOrder = 5;
    results.push({
      mesh: ovaryMesh,
      rawName: 'Female Ovaries',
      organId: 'ovaries',
      color: '#d99878',
    });
  });

  return results;
}

export class AnatomyScene {
  private container: HTMLElement;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private renderer: THREE.WebGLRenderer;
  private controls: OrbitControls;
  private raycaster = new THREE.Raycaster();
  private pointer = new THREE.Vector2();
  private loader = new GLTFLoader();

  private layerGroups: Record<GLBLayerId, THREE.Group> = {
    organs: new THREE.Group(),
    vascular: new THREE.Group(),
    skeleton: new THREE.Group(),
    nervous: new THREE.Group(),
  };

  private indexedMeshes: IndexedMesh[] = [];
  private loadedLayers = new Set<GLBLayerId>();
  private loadingLayers = new Set<GLBLayerId>();
  private failedLayers = new Set<GLBLayerId>();
  private layerProgress: Record<GLBLayerId, number> = {
    organs: 0,
    vascular: 0,
    skeleton: 0,
    nervous: 0,
  };
  private highlightSet = new Set<string>();
  private organExplodeOffsets = new Map<string, THREE.Vector3>();
  private explodeProgress = 0;

  private readonly emissiveNone = new THREE.Color('#000000');
  private readonly emissiveSelected = new THREE.Color('#2dd4bf');
  private readonly emissiveAI = new THREE.Color('#38bdf8');
  private readonly emissiveHover = new THREE.Color('#e2f4ff');
  private readonly emissiveHeartbeat = new THREE.Color('#e11d48');
  private readonly tmpVecA = new THREE.Vector3();
  private readonly tmpVecB = new THREE.Vector3();
  private readonly tmpVecC = new THREE.Vector3();
  private readonly tmpRight = new THREE.Vector3();
  private readonly tmpUp = new THREE.Vector3();
  private readonly tmpForward = new THREE.Vector3();

  private bodyShells: Record<GenderMode, BodyShellBundle>;
  private activeClippingPlanes: THREE.Plane[] = [];
  private clipPlanes = {
    axial: new THREE.Plane(new THREE.Vector3(0, -1, 0), 1.15),
    sagittal: new THREE.Plane(new THREE.Vector3(-1, 0, 0), 0),
    coronal: new THREE.Plane(new THREE.Vector3(0, 0, -1), 0.02),
  };
  private clipHelpers: Record<'axial' | 'sagittal' | 'coronal', THREE.Group>;

  private hoveredMesh: IndexedMesh | null = null;
  private visualState: SceneVisualState = {
    gender: 'male',
    controlMode: 'rotate',
    exploded: false,
    selectedOrganId: null,
    selectedRawMeshName: null,
    highlightedOrganIds: [],
    isolatedOrganId: null,
    hiddenOrganIds: new Set(),
    visibleSystems: new Set([
      'circulatory',
      'respiratory',
      'digestive',
      'urinary',
      'reproductive',
      'nervous',
      'skeletal',
    ]),
    skeletonOpacity: 0.24,
    skinOpacity: 0.14,
    clipping: {
      axial: { enabled: false, value: 0.66, inverted: false },
      sagittal: { enabled: false, value: 0.5, inverted: false },
      coronal: { enabled: false, value: 0.55, inverted: false },
    },
    showLabels: false,
    animatePhysiology: true,
  };

  private flight: CameraFlight | null = null;
  private animFrameId = 0;
  private clock = new THREE.Clock();
  private paused = false;
  private disposed = false;

  private pointerDownPos = { x: 0, y: 0 };
  private isPointerDown = false;
  private lastClickTime = 0;
  private lastClickMeshName: string | null = null;

  private onHoverCallback?: (payload: HoverPayload) => void;
  private onSelectCallback?: (payload: SelectPayload | null) => void;
  private onDoubleClickCallback?: (payload: SelectPayload) => void;
  private onLabelsUpdateCallback?: (labels: LabelProjection[]) => void;
  private onLoadingChangeCallback?: (state: LoadingState) => void;
  private onCatalogUpdateCallback?: (items: SearchableMeshItem[]) => void;

  private resizeObserver: ResizeObserver;

  constructor(
    container: HTMLElement,
    callbacks: {
      onHover?: (payload: HoverPayload) => void;
      onSelect?: (payload: SelectPayload | null) => void;
      onDoubleClick?: (payload: SelectPayload) => void;
      onLabelsUpdate?: (labels: LabelProjection[]) => void;
      onLoadingChange?: (state: LoadingState) => void;
      onCatalogUpdate?: (items: SearchableMeshItem[]) => void;
    }
  ) {
    this.container = container;
    this.onHoverCallback = callbacks.onHover;
    this.onSelectCallback = callbacks.onSelect;
    this.onDoubleClickCallback = callbacks.onDoubleClick;
    this.onLabelsUpdateCallback = callbacks.onLabelsUpdate;
    this.onLoadingChangeCallback = callbacks.onLoadingChange;
    this.onCatalogUpdateCallback = callbacks.onCatalogUpdate;

    this.loader.setMeshoptDecoder(MeshoptDecoder);
    this.scene = new THREE.Scene();

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;
    this.camera = new THREE.PerspectiveCamera(38, width / height, 0.04, 30);
    this.camera.position.set(...VIEW_PRESETS.default.position);

    const isMobile = window.innerWidth < 768;
    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isMobile ? 1.5 : 2));
    this.renderer.setSize(width, height);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.localClippingEnabled = true;
    container.appendChild(this.renderer.domElement);

    const hemiLight = new THREE.HemisphereLight('#dcebf7', '#1a2433', 1.25);
    this.scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight('#fff8f2', 1.75);
    keyLight.position.set(2.4, 3.0, 2.8);
    this.scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight('#9ec7e8', 0.95);
    fillLight.position.set(-2.6, 1.6, 1.6);
    this.scene.add(fillLight);

    const rimLight = new THREE.DirectionalLight('#62c4d6', 0.9);
    rimLight.position.set(0.2, 2.2, -2.8);
    this.scene.add(rimLight);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.065;
    this.controls.enablePan = true;
    this.controls.screenSpacePanning = true;
    this.controls.rotateSpeed = 0.85;
    this.controls.zoomSpeed = 1.05;
    this.controls.panSpeed = 1.15;
    this.controls.minDistance = 0.16;
    this.controls.maxDistance = 4.6;
    this.controls.minPolarAngle = 0.1;
    this.controls.maxPolarAngle = Math.PI - 0.1;
    this.controls.target.set(...VIEW_PRESETS.default.target);
    this.controls.update();

    this.controls.addEventListener('start', () => {
      this.flight = null;
    });

    // 限制平移焦点保持在人体足底到头顶的可视范围内，避免模型被拖出视野
    const clampMin = new THREE.Vector3(-0.65, 0.02, -0.55);
    const clampMax = new THREE.Vector3(0.65, 1.75, 0.55);
    this.controls.addEventListener('change', () => {
      this.tmpVecA.copy(this.controls.target);
      this.controls.target.clamp(clampMin, clampMax);
      if (!this.tmpVecA.equals(this.controls.target)) {
        this.tmpVecB.copy(this.controls.target).sub(this.tmpVecA);
        this.camera.position.add(this.tmpVecB);
      }
    });

    (Object.keys(this.layerGroups) as GLBLayerId[]).forEach((layer) => {
      this.layerGroups[layer].name = `Layer_${layer}`;
      this.scene.add(this.layerGroups[layer]);
    });

    // 挂载半透明体表轮廓（男/女双版本）
    this.bodyShells = {
      male: buildBodySurfaceShell('male'),
      female: buildBodySurfaceShell('female'),
    };
    this.bodyShells.male.group.visible = true;
    this.bodyShells.female.group.visible = false;
    this.scene.add(this.bodyShells.male.group);
    this.scene.add(this.bodyShells.female.group);

    // 挂载实时 CT 三向剖切面空间参考框
    this.clipHelpers = {
      axial: this.createClipHelper(0.62, 0.44, '#2dd4bf'),
      sagittal: this.createClipHelper(0.46, 1.76, '#38bdf8'),
      coronal: this.createClipHelper(0.62, 1.76, '#f59e0b'),
    };
    this.clipHelpers.axial.rotation.x = -Math.PI / 2;
    this.clipHelpers.sagittal.rotation.y = Math.PI / 2;
    this.clipHelpers.sagittal.position.y = 0.88;
    this.clipHelpers.coronal.position.y = 0.88;
    Object.values(this.clipHelpers).forEach((helper) => {
      helper.visible = false;
      this.scene.add(helper);
    });

    // 挂载女性专属盆腔生殖器官（切换到女性模型时自动显示）
    this.mountFemalePelvicOrgans();

    // 底座极淡空间参考环
    const baseRingGeo = new THREE.RingGeometry(0.32, 0.34, 64);
    const baseRingMat = new THREE.MeshBasicMaterial({
      color: '#4ea8b8',
      transparent: true,
      opacity: 0.22,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const baseRing = new THREE.Mesh(baseRingGeo, baseRingMat);
    baseRing.rotation.x = -Math.PI / 2;
    baseRing.position.y = 0.01;
    this.scene.add(baseRing);

    this.bindEvents();
    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(container);

    void this.ensureLayerLoaded('organs');
    void this.ensureLayerLoaded('vascular');
    void this.ensureLayerLoaded('skeleton');
    void this.ensureLayerLoaded('nervous');

    this.animate();
  }

  private createClipHelper(width: number, height: number, hexColor: string): THREE.Group {
    const group = new THREE.Group();
    const planeGeo = new THREE.PlaneGeometry(width, height);
    const fillMat = new THREE.MeshBasicMaterial({
      color: hexColor,
      transparent: true,
      opacity: 0.06,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const fillMesh = new THREE.Mesh(planeGeo, fillMat);
    fillMesh.raycast = () => {};
    fillMesh.renderOrder = 20;
    group.add(fillMesh);

    const edges = new THREE.EdgesGeometry(planeGeo);
    const lineMat = new THREE.LineBasicMaterial({
      color: hexColor,
      transparent: true,
      opacity: 0.65,
    });
    const border = new THREE.LineSegments(edges, lineMat);
    border.raycast = () => {};
    border.renderOrder = 21;
    group.add(border);

    return group;
  }

  private mountFemalePelvicOrgans() {
    const items = buildFemalePelvicOrgans();
    for (const item of items) {
      this.layerGroups.organs.add(item.mesh);
      const basePos = item.mesh.position.clone();
      const explodeOffset = this.computeExplodeOffset(item.mesh, 'organs');
      const entry: IndexedMesh = {
        mesh: item.mesh,
        material: item.mesh.material as THREE.MeshPhysicalMaterial,
        rawName: item.rawName,
        glbLayer: 'organs',
        organId: item.organId,
        systemId: 'reproductive',
        genderOnly: 'female',
        isMembrane: false,
        basePosition: basePos,
        explodeOffset,
      };
      item.mesh.userData.indexedMesh = entry;
      this.indexedMeshes.push(entry);
    }
  }

  private computeExplodeOffset(mesh: THREE.Mesh, layer: GLBLayerId): THREE.Vector3 {
    if (layer === 'skeleton') return new THREE.Vector3(0, 0, 0);
    mesh.updateWorldMatrix(true, false);
    const box = new THREE.Box3().setFromObject(mesh);
    if (box.isEmpty()) return new THREE.Vector3(0, 0, 0);

    const center = new THREE.Vector3();
    box.getCenter(center);

    // 沿胸腹中轴线（X=0, Y=1.12, Z=0）向外放射展开，血管层略微加大偏移方便分层观察
    const origin = new THREE.Vector3(0, 1.12, 0);
    const dir = center.clone().sub(origin);
    if (dir.lengthSq() < 0.0001) dir.set(0, 0.1, 1);
    dir.normalize();

    const magnitude = layer === 'vascular' ? 0.24 : layer === 'nervous' ? 0.2 : 0.18;
    // 水平方向展开更明显，垂直方向略柔和防止模型拉得太长
    return new THREE.Vector3(dir.x * magnitude * 1.35, dir.y * magnitude * 0.55, dir.z * magnitude * 1.25);
  }

  public setPaused(paused: boolean) {
    if (this.paused === paused) return;
    this.paused = paused;
    if (paused) {
      cancelAnimationFrame(this.animFrameId);
      this.animFrameId = 0;
    } else if (!this.disposed) {
      this.clock.getDelta();
      this.animate();
    }
  }

  private resolveAnatomicalName(obj: THREE.Object3D): string {
    const candidates: string[] = [];
    let cur: THREE.Object3D | null = obj;
    while (cur && cur.name !== 'Scene' && !cur.name.startsWith('Layer_')) {
      if (cur.name) {
        const cleaned = cur.name
          .replace(/_\d+$/, '')
          .replace(/_/g, ' ')
          .replace(/\s+/g, ' ')
          .trim();
        candidates.push(cleaned, cur.name);
      }
      cur = cur.parent;
    }

    for (const name of candidates) {
      if (matchOrganByMeshName(name)) return name;
    }
    for (const name of candidates) {
      if (!/^(mesh|object|node|primitive)/i.test(name)) return name;
    }
    return candidates[0] || 'Anatomical Structure';
  }

  private notifyLoading() {
    const layers: GLBLayerId[] = ['organs', 'vascular', 'skeleton', 'nervous'];
    const total = layers.reduce((acc, l) => acc + this.layerProgress[l], 0);
    const progress = Math.round((total / layers.length) * 100);
    this.onLoadingChangeCallback?.({
      loadingLayers: Array.from(this.loadingLayers),
      loadedLayers: Array.from(this.loadedLayers),
      failedLayers: Array.from(this.failedLayers),
      progress,
    });
  }

  public retryFailedLayers() {
    const failed = Array.from(this.failedLayers);
    this.failedLayers.clear();
    for (const layer of failed) {
      this.layerProgress[layer] = 0;
      void this.ensureLayerLoaded(layer);
    }
    this.notifyLoading();
  }

  public async ensureLayerLoaded(layer: GLBLayerId): Promise<void> {
    if (this.loadedLayers.has(layer) || this.loadingLayers.has(layer) || this.disposed) {
      return;
    }

    this.failedLayers.delete(layer);
    this.loadingLayers.add(layer);
    this.notifyLoading();

    let lastReportedProgress = 0;

    try {
      const gltf = await this.loader.loadAsync(GLB_URLS[layer], (event) => {
        if (this.disposed) return;
        if (event.lengthComputable && event.total > 0) {
          const ratio = Math.min(0.98, event.loaded / event.total);
          if (ratio - lastReportedProgress >= 0.04) {
            lastReportedProgress = ratio;
            this.layerProgress[layer] = ratio;
            this.notifyLoading();
          }
        }
      });
      if (this.disposed) {
        disposeObject3D(gltf.scene);
        return;
      }

      const root = gltf.scene;
      this.layerGroups[layer].add(root);
      root.updateMatrixWorld(true);

      root.traverse((obj) => {
        if (!(obj instanceof THREE.Mesh)) return;

        const rawName = this.resolveAnatomicalName(obj);
        const isMembrane = MEMBRANE_REGEX.test(rawName);
        const matchedOrgan = matchOrganByMeshName(rawName);
        const organId = matchedOrgan?.id ?? null;
        const systemId = inferSystemId(rawName, layer, organId);
        const genderOnly: GenderMode | undefined =
          matchedOrgan?.genderOnly ?? (MALE_ONLY_REGEX.test(rawName) ? 'male' : undefined);
        const hex = pickAnatomicalColor(rawName, layer, organId);

        const isSkeleton = layer === 'skeleton';
        const mat = new THREE.MeshPhysicalMaterial({
          color: new THREE.Color(hex),
          emissive: new THREE.Color('#000000'),
          emissiveIntensity: 0,
          roughness: isSkeleton ? 0.55 : layer === 'vascular' ? 0.34 : 0.42,
          metalness: 0.03,
          clearcoat: isSkeleton ? 0.1 : 0.34,
          clearcoatRoughness: 0.38,
          transparent: true,
          opacity: isSkeleton ? this.visualState.skeletonOpacity : 1.0,
          depthWrite: !isSkeleton,
          clippingPlanes: this.activeClippingPlanes,
          side: this.activeClippingPlanes.length > 0 ? THREE.DoubleSide : THREE.FrontSide,
        });

        obj.material = mat;
        obj.renderOrder = isSkeleton ? 1 : layer === 'vascular' ? 6 : 5;

        const entry: IndexedMesh = {
          mesh: obj,
          material: mat,
          rawName,
          glbLayer: layer,
          organId,
          systemId,
          genderOnly,
          isMembrane,
          basePosition: obj.position.clone(),
          explodeOffset: this.computeExplodeOffset(obj, layer),
        };
        obj.userData.indexedMesh = entry;
        this.indexedMeshes.push(entry);
      });

      this.loadedLayers.add(layer);
      this.layerProgress[layer] = 1;
      this.rebuildOrganExplodeOffsets();
      this.applyVisibility();
      this.onCatalogUpdateCallback?.(this.getSearchableStructures());
    } catch (err) {
      this.failedLayers.add(layer);
      console.error(`Failed to load anatomy GLB layer "${layer}":`, err);
    } finally {
      this.loadingLayers.delete(layer);
      this.notifyLoading();
    }
  }

  private rebuildOrganExplodeOffsets() {
    const sums = new Map<string, { vec: THREE.Vector3; count: number }>();
    for (const entry of this.indexedMeshes) {
      if (!entry.organId || entry.glbLayer === 'skeleton') continue;
      let acc = sums.get(entry.organId);
      if (!acc) {
        acc = { vec: new THREE.Vector3(), count: 0 };
        sums.set(entry.organId, acc);
      }
      acc.vec.add(entry.explodeOffset);
      acc.count += 1;
    }
    this.organExplodeOffsets.clear();
    sums.forEach((acc, id) => {
      if (acc.count > 0) {
        this.organExplodeOffsets.set(id, acc.vec.divideScalar(acc.count));
      }
    });
  }

  public getSearchableStructures(): SearchableMeshItem[] {
    const seen = new Set<string>();
    const items: SearchableMeshItem[] = [];
    for (const entry of this.indexedMeshes) {
      if (entry.isMembrane) continue;
      // 仅收集未命中预置核心器官库的细分结构，或补充到统一全量搜索
      const key = `${entry.glbLayer}::${entry.rawName}`;
      if (seen.has(key)) continue;
      seen.add(key);

      const zhName = translateAnatomicalName(entry.rawName);
      items.push({
        rawMeshName: entry.rawName,
        zhName,
        pinyin: getPinyinInitials(zhName),
        glbLayer: entry.glbLayer,
        systemId: entry.systemId,
        organId: entry.organId,
        genderOnly: entry.genderOnly,
      });
    }
    return items;
  }

  public cloneStructureForCloseup(
    rawMeshName: string | null,
    organId: string | null
  ): THREE.Group | null {
    const matches = this.indexedMeshes.filter((entry) => {
      if (entry.isMembrane) return false;
      if (entry.genderOnly && entry.genderOnly !== this.visualState.gender) return false;
      if (organId && entry.organId === organId) return true;
      if (rawMeshName && entry.rawName === rawMeshName) return true;
      return false;
    });

    if (matches.length === 0) return null;

    const group = new THREE.Group();
    for (const entry of matches) {
      entry.mesh.updateWorldMatrix(true, false);
      const clonedGeo = entry.mesh.geometry.clone();
      clonedGeo.applyMatrix4(entry.mesh.matrixWorld);
      const clonedMat = entry.material.clone();
      clonedMat.opacity = 1;
      clonedMat.depthWrite = true;
      clonedMat.clippingPlanes = [];
      clonedMat.side = THREE.FrontSide;
      clonedMat.emissive.set('#000000');
      clonedMat.emissiveIntensity = 0;
      const mesh = new THREE.Mesh(clonedGeo, clonedMat);
      mesh.name = entry.rawName;
      group.add(mesh);
    }
    return group;
  }

  private bindEvents() {
    const dom = this.renderer.domElement;
    dom.addEventListener('pointermove', this.handlePointerMove);
    dom.addEventListener('pointerdown', this.handlePointerDown);
    dom.addEventListener('pointerup', this.handlePointerUp);
    dom.addEventListener('pointerleave', this.handlePointerLeave);
    window.addEventListener('keydown', this.handleKeyDown);
  }

  private unbindEvents() {
    const dom = this.renderer.domElement;
    dom.removeEventListener('pointermove', this.handlePointerMove);
    dom.removeEventListener('pointerdown', this.handlePointerDown);
    dom.removeEventListener('pointerup', this.handlePointerUp);
    dom.removeEventListener('pointerleave', this.handlePointerLeave);
    window.removeEventListener('keydown', this.handleKeyDown);
  }

  private handleKeyDown = (e: KeyboardEvent) => {
    if (this.paused || this.disposed) return;
    const target = e.target as HTMLElement | null;
    if (
      target &&
      (target.tagName === 'INPUT' ||
        target.tagName === 'TEXTAREA' ||
        target.tagName === 'SELECT' ||
        target.isContentEditable)
    ) {
      return;
    }

    const step = 0.08;
    let dx = 0;
    let dy = 0;
    if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') dy = step;
    else if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') dy = -step;
    else if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') dx = -step;
    else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') dx = step;
    else return;

    e.preventDefault();
    this.flight = null;
    this.panCameraScreenSpace(dx, dy);
  };

  private panCameraScreenSpace(dx: number, dy: number) {
    this.camera.matrixWorld.extractBasis(this.tmpRight, this.tmpUp, this.tmpForward);
    this.tmpVecA
      .copy(this.tmpRight)
      .multiplyScalar(dx)
      .addScaledVector(this.tmpUp, dy);
    this.camera.position.add(this.tmpVecA);
    this.controls.target.add(this.tmpVecA);
    this.controls.update();
  }

  private isPointClipped(point: THREE.Vector3): boolean {
    for (const plane of this.activeClippingPlanes) {
      if (plane.distanceToPoint(point) < 0) return true;
    }
    return false;
  }

  private getIntersectedMesh(clientX: number, clientY: number): IndexedMesh | null {
    const rect = this.renderer.domElement.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return null;

    this.pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;

    this.raycaster.setFromCamera(this.pointer, this.camera);

    const primaryTargets: THREE.Object3D[] = [];
    const skeletonTargets: THREE.Object3D[] = [];

    for (const entry of this.indexedMeshes) {
      if (!entry.mesh.visible) continue;
      if (entry.glbLayer === 'skeleton') {
        if (this.visualState.skeletonOpacity > 0.35) {
          skeletonTargets.push(entry.mesh);
        }
      } else {
        primaryTargets.push(entry.mesh);
      }
    }

    const primaryHits = this.raycaster.intersectObjects(primaryTargets, false);
    for (const hit of primaryHits) {
      if (this.activeClippingPlanes.length > 0 && this.isPointClipped(hit.point)) continue;
      return (hit.object.userData.indexedMesh as IndexedMesh) ?? null;
    }

    if (skeletonTargets.length > 0) {
      const skelHits = this.raycaster.intersectObjects(skeletonTargets, false);
      for (const hit of skelHits) {
        if (this.activeClippingPlanes.length > 0 && this.isPointClipped(hit.point)) continue;
        return (hit.object.userData.indexedMesh as IndexedMesh) ?? null;
      }
    }

    return null;
  }

  private getDefaultCursor(): string {
    return this.visualState.controlMode === 'pan' ? 'move' : 'grab';
  }

  private handlePointerMove = (e: PointerEvent) => {
    if (e.pointerType === 'touch') return;
    const hit = this.getIntersectedMesh(e.clientX, e.clientY);
    this.hoveredMesh = hit;
    this.renderer.domElement.style.cursor =
      this.visualState.controlMode === 'pan' ? 'move' : hit ? 'pointer' : 'grab';
    this.onHoverCallback?.({
      rawMeshName: hit?.rawName ?? null,
      organId: hit?.organId ?? null,
      glbLayer: hit?.glbLayer ?? null,
      x: e.clientX,
      y: e.clientY,
    });
  };

  private handlePointerDown = (e: PointerEvent) => {
    this.isPointerDown = true;
    this.pointerDownPos = { x: e.clientX, y: e.clientY };
    if (e.button === 0 && !this.hoveredMesh) {
      this.renderer.domElement.style.cursor = 'grabbing';
    }
  };

  private handlePointerUp = (e: PointerEvent) => {
    if (!this.isPointerDown) return;
    this.isPointerDown = false;

    const dist = Math.hypot(e.clientX - this.pointerDownPos.x, e.clientY - this.pointerDownPos.y);
    if (dist < 6 && e.button === 0) {
      const hit = this.getIntersectedMesh(e.clientX, e.clientY);
      if (!hit) {
        this.onSelectCallback?.(null);
      } else {
        const payload: SelectPayload = {
          rawMeshName: hit.rawName,
          organId: hit.organId,
          glbLayer: hit.glbLayer,
        };
        const now = performance.now();
        if (this.lastClickMeshName === hit.rawName && now - this.lastClickTime < 380) {
          this.onDoubleClickCallback?.(payload);
        } else {
          this.onSelectCallback?.(payload);
        }
        this.lastClickMeshName = hit.rawName;
        this.lastClickTime = now;
      }
    }

    this.renderer.domElement.style.cursor =
      this.visualState.controlMode === 'pan'
        ? 'move'
        : this.hoveredMesh
          ? 'pointer'
          : this.getDefaultCursor();
  };

  private handlePointerLeave = () => {
    this.hoveredMesh = null;
    this.isPointerDown = false;
    this.onHoverCallback?.({ rawMeshName: null, organId: null, glbLayer: null, x: 0, y: 0 });
  };

  private handleResize() {
    if (this.disposed) return;
    const width = this.container.clientWidth;
    const height = this.container.clientHeight;
    if (width === 0 || height === 0) return;

    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
  }

  private isEntryVisible(entry: IndexedMesh): boolean {
    if (entry.isMembrane) return false;
    if (entry.genderOnly && entry.genderOnly !== this.visualState.gender) return false;

    if (entry.glbLayer === 'skeleton') {
      return (
        this.visualState.visibleSystems.has('skeletal') &&
        this.visualState.skeletonOpacity > 0.01 &&
        !this.visualState.isolatedOrganId
      );
    }
    if (this.visualState.isolatedOrganId) {
      return entry.organId === this.visualState.isolatedOrganId;
    }
    if (entry.organId && this.visualState.hiddenOrganIds.has(entry.organId)) {
      return false;
    }
    return this.visualState.visibleSystems.has(entry.systemId);
  }

  private applyVisibility() {
    for (const entry of this.indexedMeshes) {
      entry.mesh.visible = this.isEntryVisible(entry);
    }
    this.applyBodyShell();
    this.applyClipping();
  }

  private applyBodyShell() {
    const { gender, skinOpacity, isolatedOrganId } = this.visualState;
    const show = skinOpacity > 0.005 && !isolatedOrganId;

    (['male', 'female'] as const).forEach((g) => {
      const bundle = this.bodyShells[g];
      bundle.group.visible = show && gender === g;
      for (const mat of bundle.materials) {
        mat.opacity = skinOpacity;
      }
    });
  }

  private applyClipping() {
    const { clipping } = this.visualState;
    const active: THREE.Plane[] = [];

    // 1. 横断面 (Axial / Y)
    const axialY = THREE.MathUtils.lerp(
      CLIPPING_RANGES.axial.min,
      CLIPPING_RANGES.axial.max,
      clipping.axial.value
    );
    if (clipping.axial.enabled) {
      const sign = clipping.axial.inverted ? 1 : -1;
      this.clipPlanes.axial.normal.set(0, sign, 0);
      this.clipPlanes.axial.constant = -sign * axialY;
      active.push(this.clipPlanes.axial);
      this.clipHelpers.axial.visible = true;
      this.clipHelpers.axial.position.y = axialY;
    } else {
      this.clipHelpers.axial.visible = false;
    }

    // 2. 矢状面 (Sagittal / X)
    const sagittalX = THREE.MathUtils.lerp(
      CLIPPING_RANGES.sagittal.min,
      CLIPPING_RANGES.sagittal.max,
      clipping.sagittal.value
    );
    if (clipping.sagittal.enabled) {
      const sign = clipping.sagittal.inverted ? 1 : -1;
      this.clipPlanes.sagittal.normal.set(sign, 0, 0);
      this.clipPlanes.sagittal.constant = -sign * sagittalX;
      active.push(this.clipPlanes.sagittal);
      this.clipHelpers.sagittal.visible = true;
      this.clipHelpers.sagittal.position.x = sagittalX;
    } else {
      this.clipHelpers.sagittal.visible = false;
    }

    // 3. 冠状面 (Coronal / Z)
    const coronalZ = THREE.MathUtils.lerp(
      CLIPPING_RANGES.coronal.min,
      CLIPPING_RANGES.coronal.max,
      clipping.coronal.value
    );
    if (clipping.coronal.enabled) {
      const sign = clipping.coronal.inverted ? 1 : -1;
      this.clipPlanes.coronal.normal.set(0, 0, sign);
      this.clipPlanes.coronal.constant = -sign * coronalZ;
      active.push(this.clipPlanes.coronal);
      this.clipHelpers.coronal.visible = true;
      this.clipHelpers.coronal.position.z = coronalZ;
    } else {
      this.clipHelpers.coronal.visible = false;
    }

    this.activeClippingPlanes = active;
    const meshSide = active.length > 0 ? THREE.DoubleSide : THREE.FrontSide;

    for (const entry of this.indexedMeshes) {
      entry.material.clippingPlanes = active;
      if (entry.material.side !== meshSide) {
        entry.material.side = meshSide;
        entry.material.needsUpdate = true;
      }
    }

    (['male', 'female'] as const).forEach((g) => {
      for (const mat of this.bodyShells[g].materials) {
        mat.clippingPlanes = active;
      }
    });
  }

  private applyControlMode() {
    const isPan = this.visualState.controlMode === 'pan';
    this.controls.mouseButtons = {
      LEFT: isPan ? THREE.MOUSE.PAN : THREE.MOUSE.ROTATE,
      MIDDLE: THREE.MOUSE.DOLLY,
      RIGHT: isPan ? THREE.MOUSE.ROTATE : THREE.MOUSE.PAN,
    };
    this.controls.touches = {
      ONE: isPan ? THREE.TOUCH.PAN : THREE.TOUCH.ROTATE,
      TWO: THREE.TOUCH.DOLLY_PAN,
    };
    this.renderer.domElement.style.cursor = this.getDefaultCursor();
  }

  public setVisualState(next: SceneVisualState) {
    this.visualState = next;
    this.highlightSet.clear();
    for (const id of next.highlightedOrganIds) {
      this.highlightSet.add(id);
    }

    if (next.visibleSystems.has('nervous')) {
      void this.ensureLayerLoaded('nervous');
    }
    if (next.visibleSystems.has('skeletal')) {
      void this.ensureLayerLoaded('skeleton');
    }
    if (next.visibleSystems.has('circulatory')) {
      void this.ensureLayerLoaded('vascular');
    }

    this.applyControlMode();
    this.applyVisibility();
  }

  public flyToPreset(presetId: ViewPresetId) {
    this.flyTo(VIEW_PRESETS[presetId], 850);
  }

  public flyToOrgan(organId: string) {
    const organ = ORGAN_MAP[organId];
    if (organ) {
      void this.ensureLayerLoaded(organ.glbLayer);
    }

    const box = new THREE.Box3();
    let found = false;
    for (const entry of this.indexedMeshes) {
      if (entry.organId === organId && entry.mesh.visible) {
        box.expandByObject(entry.mesh);
        found = true;
      }
    }

    if (found && !box.isEmpty()) {
      this.flyToBoundingBox(
        box,
        organId === 'kidneys' || organId === 'cerebellum' || organId === 'spinal-cord'
      );
      return;
    }

    if (organ) {
      this.flyTo(organ.cameraPreset, 900);
    }
  }

  public flyToRawMesh(rawMeshName: string) {
    const box = new THREE.Box3();
    let found = false;
    for (const entry of this.indexedMeshes) {
      if (entry.rawName === rawMeshName && entry.mesh.visible) {
        box.expandByObject(entry.mesh);
        found = true;
      }
    }
    if (found && !box.isEmpty()) {
      this.flyToBoundingBox(box, false);
    }
  }

  private flyToBoundingBox(box: THREE.Box3, preferBackView: boolean) {
    const center = new THREE.Vector3();
    const size = new THREE.Vector3();
    box.getCenter(center);
    box.getSize(size);

    const maxDim = Math.max(size.x, size.y, size.z, 0.12);
    const distance = THREE.MathUtils.clamp(maxDim * 2.55, 0.4, 1.55);
    const zSign = preferBackView ? -1 : 1;

    this.flyTo(
      {
        position: [
          center.x + distance * 0.24,
          center.y + distance * 0.1,
          center.z + zSign * distance,
        ],
        target: [center.x, center.y, center.z],
      },
      900
    );
  }

  public flyTo(preset: CameraPreset, duration = 880) {
    this.flight = {
      startPos: this.camera.position.clone(),
      endPos: new THREE.Vector3(...preset.position),
      startTarget: this.controls.target.clone(),
      endTarget: new THREE.Vector3(...preset.target),
      startTime: performance.now(),
      duration,
    };
  }

  private updateCameraFlight() {
    if (!this.flight) return;
    const elapsed = performance.now() - this.flight.startTime;
    const rawT = Math.min(elapsed / this.flight.duration, 1);
    const t = 1 - Math.pow(1 - rawT, 3);

    this.camera.position.lerpVectors(this.flight.startPos, this.flight.endPos, t);
    this.controls.target.lerpVectors(this.flight.startTarget, this.flight.endTarget, t);

    if (rawT >= 1) {
      this.flight = null;
    }
  }

  private updateVisuals(elapsedTime: number) {
    const {
      exploded,
      selectedOrganId,
      selectedRawMeshName,
      isolatedOrganId,
      skeletonOpacity,
      animatePhysiology,
    } = this.visualState;
    const highlightSet = this.highlightSet;
    const hasFocus = Boolean(selectedOrganId || selectedRawMeshName || highlightSet.size > 0);
    const aiPulse = 0.24 + 0.14 * Math.sin(elapsedTime * 3.8);

    // 心脏搏动双峰波形（模拟第一/第二心音）与肺部呼吸起伏波形
    const beatCycle = (elapsedTime * 1.18) % 1;
    const heartBeat = animatePhysiology
      ? Math.exp(-Math.pow((beatCycle - 0.12) * 14, 2)) * 1.0 +
        Math.exp(-Math.pow((beatCycle - 0.28) * 16, 2)) * 0.45
      : 0;
    const lungBreath = animatePhysiology ? Math.sin(elapsedTime * 1.45) : 0;

    // 爆炸视图平滑展开/收拢插值
    const targetExplode = exploded ? 1 : 0;
    const explodeNeedsUpdate = Math.abs(this.explodeProgress - targetExplode) > 0.001;
    if (explodeNeedsUpdate) {
      this.explodeProgress = THREE.MathUtils.lerp(this.explodeProgress, targetExplode, 0.11);
      if (Math.abs(this.explodeProgress - targetExplode) < 0.002) {
        this.explodeProgress = targetExplode;
      }
    }

    for (const entry of this.indexedMeshes) {
      const isHeart = entry.organId === 'heart';
      const isLung = entry.organId === 'left-lung' || entry.organId === 'right-lung';

      if (entry.glbLayer !== 'skeleton') {
        if (explodeNeedsUpdate || (animatePhysiology && (isHeart || isLung))) {
          entry.mesh.position
            .copy(entry.basePosition)
            .addScaledVector(entry.explodeOffset, this.explodeProgress);

          if (animatePhysiology && isHeart) {
            entry.mesh.position.z += heartBeat * 0.0045;
            entry.mesh.position.y -= heartBeat * 0.0018;
          } else if (animatePhysiology && isLung) {
            const side = entry.organId === 'left-lung' ? 1 : -1;
            entry.mesh.position.x += side * lungBreath * 0.0042;
            entry.mesh.position.z += lungBreath * 0.0038;
            entry.mesh.position.y += lungBreath * 0.002;
          }
        }
      }

      if (!entry.mesh.visible) continue;

      const isSelected =
        (selectedOrganId !== null && entry.organId === selectedOrganId) ||
        (selectedRawMeshName !== null && entry.rawName === selectedRawMeshName);
      const isHovered = this.hoveredMesh === entry;
      const isHighlighted = entry.organId !== null && highlightSet.has(entry.organId);

      let targetOpacity = entry.glbLayer === 'skeleton' ? skeletonOpacity : 1.0;

      if (isolatedOrganId) {
        targetOpacity = entry.organId === isolatedOrganId ? 1.0 : 0.0;
      } else if (hasFocus && !isSelected && !isHighlighted) {
        if (entry.glbLayer === 'skeleton') {
          targetOpacity = Math.min(skeletonOpacity, 0.1);
        } else {
          targetOpacity = isHovered ? 0.65 : 0.22;
        }
      }

      let targetEmissiveIntensity = 0;
      let targetEmissiveColor = this.emissiveNone;
      if (isSelected) {
        targetEmissiveIntensity = 0.38;
        targetEmissiveColor = this.emissiveSelected;
      } else if (isHighlighted) {
        targetEmissiveIntensity = aiPulse;
        targetEmissiveColor = this.emissiveAI;
      } else if (isHovered) {
        targetEmissiveIntensity = 0.28;
        targetEmissiveColor = this.emissiveHover;
      } else if (animatePhysiology && isHeart && !hasFocus) {
        targetEmissiveIntensity = heartBeat * 0.14;
        targetEmissiveColor = this.emissiveHeartbeat;
      }

      const mat = entry.material;
      if (Math.abs(mat.opacity - targetOpacity) > 0.002) {
        mat.opacity = THREE.MathUtils.lerp(mat.opacity, targetOpacity, 0.16);
        if (Math.abs(mat.opacity - targetOpacity) < 0.003) {
          mat.opacity = targetOpacity;
        }
        mat.depthWrite = mat.opacity > 0.72;
      }

      if (!mat.emissive.equals(targetEmissiveColor)) {
        mat.emissive.copy(targetEmissiveColor);
      }

      if (Math.abs(mat.emissiveIntensity - targetEmissiveIntensity) > 0.002) {
        mat.emissiveIntensity = THREE.MathUtils.lerp(
          mat.emissiveIntensity,
          targetEmissiveIntensity,
          0.2
        );
        if (Math.abs(mat.emissiveIntensity - targetEmissiveIntensity) < 0.003) {
          mat.emissiveIntensity = targetEmissiveIntensity;
        }
      }
    }
  }

  private update3DLabels() {
    if (!this.visualState.showLabels || !this.onLabelsUpdateCallback) return;

    const width = this.container.clientWidth;
    const height = this.container.clientHeight;
    const projected: LabelProjection[] = [];
    const vec = this.tmpVecC;

    for (const organ of ORGANS) {
      if (organ.genderOnly && organ.genderOnly !== this.visualState.gender) continue;
      if (!this.visualState.visibleSystems.has(organ.systemId)) continue;
      if (this.visualState.hiddenOrganIds.has(organ.id)) continue;
      if (this.visualState.isolatedOrganId && this.visualState.isolatedOrganId !== organ.id) {
        continue;
      }

      vec.set(...organ.anchor);
      if (this.explodeProgress > 0.001) {
        const offset = this.organExplodeOffsets.get(organ.id);
        if (offset) {
          vec.addScaledVector(offset, this.explodeProgress);
        }
      }
      vec.project(this.camera);

      projected.push({
        organId: organ.id,
        name: organ.name,
        x: (vec.x * 0.5 + 0.5) * width,
        y: (-vec.y * 0.5 + 0.5) * height,
        visible: vec.z < 1,
        active:
          this.visualState.selectedOrganId === organ.id ||
          this.highlightSet.has(organ.id),
      });
    }

    this.onLabelsUpdateCallback(projected);
  }

  private animate = () => {
    if (this.disposed || this.paused) return;
    this.animFrameId = requestAnimationFrame(this.animate);

    const elapsed = this.clock.getElapsedTime();
    this.updateCameraFlight();
    this.controls.update();
    this.updateVisuals(elapsed);
    this.renderer.render(this.scene, this.camera);
    this.update3DLabels();
  };

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.animFrameId);
    this.resizeObserver.disconnect();
    this.unbindEvents();
    this.controls.dispose();
    disposeObject3D(this.scene);
    this.indexedMeshes = [];
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
