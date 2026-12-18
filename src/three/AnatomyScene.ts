import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { ORGANS, ORGAN_MAP, VIEW_PRESETS } from '../data/organs';
import type { BodySystemId, CameraPreset, GLBLayerId, ViewPresetId } from '../types/anatomy';
import { matchOrganByMeshName } from '../utils/anatomyTranslator';

export interface SceneVisualState {
  selectedOrganId: string | null;
  selectedRawMeshName: string | null;
  highlightedOrganIds: string[];
  isolatedOrganId: string | null;
  hiddenOrganIds: Set<string>;
  visibleSystems: Set<BodySystemId>;
  skeletonOpacity: number;
  showLabels: boolean;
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
  isMembrane: boolean;
}

const GLB_URLS: Record<GLBLayerId, string> = {
  organs: '/models/organs.glb',
  vascular: '/models/vascular.glb',
  skeleton: '/models/skeleton.glb',
  nervous: '/models/nervous.glb',
};

const MEMBRANE_REGEX =
  /^(Pleura|Greater omentum|Lesser omentum|Mesocolon|Meso-appendix|Spinal dura|Falx cerebri|Tentorium cerebelli)/i;

function pickAnatomicalColor(rawName: string, layer: GLBLayerId, organId: string | null): string {
  if (organId && ORGAN_MAP[organId]) {
    // 血管系统内区分动脉鲜红、静脉深蓝、心脏深红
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
  // organs.glb 内其他精细组织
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
  return '#c78c7d';
}

function inferSystemId(rawName: string, layer: GLBLayerId, organId: string | null): BodySystemId {
  if (organId && ORGAN_MAP[organId]) return ORGAN_MAP[organId].systemId;
  if (layer === 'vascular') return 'circulatory';
  if (layer === 'nervous') return 'nervous';
  if (layer === 'skeleton') return 'skeletal';
  const lower = rawName.toLowerCase();
  if (/(lung|bronchus|trachea|epiglottis|nasal|pharynx)/.test(lower)) return 'respiratory';
  if (/(kidney|renal|ureter|bladder|urethra|thyroid|suprarenal|parathyroid|pineal|hypophysis)/.test(lower)) {
    return 'urinary';
  }
  return 'digestive';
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

  private hoveredMesh: IndexedMesh | null = null;
  private visualState: SceneVisualState = {
    selectedOrganId: null,
    selectedRawMeshName: null,
    highlightedOrganIds: [],
    isolatedOrganId: null,
    hiddenOrganIds: new Set(),
    visibleSystems: new Set(['circulatory', 'respiratory', 'digestive', 'urinary', 'skeletal']),
    skeletonOpacity: 0.24,
    showLabels: false,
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

  private resizeObserver: ResizeObserver;

  constructor(
    container: HTMLElement,
    callbacks: {
      onHover?: (payload: HoverPayload) => void;
      onSelect?: (payload: SelectPayload | null) => void;
      onDoubleClick?: (payload: SelectPayload) => void;
      onLabelsUpdate?: (labels: LabelProjection[]) => void;
      onLoadingChange?: (state: LoadingState) => void;
    }
  ) {
    this.container = container;
    this.onHoverCallback = callbacks.onHover;
    this.onSelectCallback = callbacks.onSelect;
    this.onDoubleClickCallback = callbacks.onDoubleClick;
    this.onLabelsUpdateCallback = callbacks.onLabelsUpdate;
    this.onLoadingChangeCallback = callbacks.onLoadingChange;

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
    container.appendChild(this.renderer.domElement);

    // 工作室医学级四向照明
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
    this.controls.rotateSpeed = 0.85;
    this.controls.zoomSpeed = 1.0;
    this.controls.panSpeed = 0.75;
    this.controls.minDistance = 0.28;
    this.controls.maxDistance = 4.2;
    this.controls.minPolarAngle = 0.14;
    this.controls.maxPolarAngle = Math.PI - 0.16;
    this.controls.target.set(...VIEW_PRESETS.default.target);
    this.controls.update();

    this.controls.addEventListener('start', () => {
      this.flight = null;
    });

    (Object.keys(this.layerGroups) as GLBLayerId[]).forEach((layer) => {
      this.layerGroups[layer].name = `Layer_${layer}`;
      this.scene.add(this.layerGroups[layer]);
    });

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

    // 首屏加载真实内脏、真实动静脉血管网与半透明骨骼参考
    void this.ensureLayerLoaded('organs');
    void this.ensureLayerLoaded('vascular');
    void this.ensureLayerLoaded('skeleton');

    this.animate();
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
        // Three.js GLTFLoader 会将节点名中的空格替换为下划线，还原为空格以精准匹配解剖名词
        const cleaned = cur.name
          .replace(/_\d+$/, '')
          .replace(/_/g, ' ')
          .replace(/\s+/g, ' ')
          .trim();
        candidates.push(cleaned, cur.name);
      }
      cur = cur.parent;
    }

    // 优先返回能命中核心知识库的节点名
    for (const name of candidates) {
      if (matchOrganByMeshName(name)) return name;
    }
    // 其次跳过泛化 Mesh 名称（如 Mesh / Object_1）
    for (const name of candidates) {
      if (!/^(mesh|object|node|primitive)/i.test(name)) return name;
    }
    return candidates[0] || 'Anatomical Structure';
  }

  private notifyLoading() {
    this.onLoadingChangeCallback?.({
      loadingLayers: Array.from(this.loadingLayers),
      loadedLayers: Array.from(this.loadedLayers),
    });
  }

  public async ensureLayerLoaded(layer: GLBLayerId): Promise<void> {
    if (this.loadedLayers.has(layer) || this.loadingLayers.has(layer) || this.disposed) {
      return;
    }

    this.loadingLayers.add(layer);
    this.notifyLoading();

    try {
      const gltf = await this.loader.loadAsync(GLB_URLS[layer]);
      if (this.disposed) return;

      const root = gltf.scene;
      root.traverse((obj) => {
        if (!(obj instanceof THREE.Mesh)) return;

        // 向上解析真实 BodyParts3D / Z-Anatomy 解剖节点名
        const rawName = this.resolveAnatomicalName(obj);
        const isMembrane = MEMBRANE_REGEX.test(rawName);
        const matchedOrgan = matchOrganByMeshName(rawName);
        const organId = matchedOrgan?.id ?? null;
        const systemId = inferSystemId(rawName, layer, organId);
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
          isMembrane,
        };
        obj.userData.indexedMesh = entry;
        this.indexedMeshes.push(entry);
      });

      this.layerGroups[layer].add(root);
      this.loadedLayers.add(layer);
      this.applyVisibility();
    } catch (err) {
      console.error(`Failed to load anatomy GLB layer "${layer}":`, err);
    } finally {
      this.loadingLayers.delete(layer);
      this.notifyLoading();
    }
  }

  /** 克隆指定原始 Mesh（或关联器官组）供精细特写舞台使用 */
  public cloneStructureForCloseup(
    rawMeshName: string | null,
    organId: string | null
  ): THREE.Group | null {
    const matches = this.indexedMeshes.filter((entry) => {
      if (entry.isMembrane) return false;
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
  }

  private unbindEvents() {
    const dom = this.renderer.domElement;
    dom.removeEventListener('pointermove', this.handlePointerMove);
    dom.removeEventListener('pointerdown', this.handlePointerDown);
    dom.removeEventListener('pointerup', this.handlePointerUp);
    dom.removeEventListener('pointerleave', this.handlePointerLeave);
  }

  private getIntersectedMesh(clientX: number, clientY: number): IndexedMesh | null {
    const rect = this.renderer.domElement.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return null;

    this.pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;

    this.raycaster.setFromCamera(this.pointer, this.camera);

    // 优先拾取内脏、血管与神经，其次再拾取半透明骨骼，避免外层肋骨挡住内部心脏/肺点击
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
    if (primaryHits.length > 0) {
      return (primaryHits[0].object.userData.indexedMesh as IndexedMesh) ?? null;
    }

    if (skeletonTargets.length > 0) {
      const skelHits = this.raycaster.intersectObjects(skeletonTargets, false);
      if (skelHits.length > 0) {
        return (skelHits[0].object.userData.indexedMesh as IndexedMesh) ?? null;
      }
    }

    return null;
  }

  private handlePointerMove = (e: PointerEvent) => {
    if (e.pointerType === 'touch') return;
    const hit = this.getIntersectedMesh(e.clientX, e.clientY);
    this.hoveredMesh = hit;
    this.renderer.domElement.style.cursor = hit ? 'pointer' : 'grab';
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

    this.renderer.domElement.style.cursor = this.hoveredMesh ? 'pointer' : 'grab';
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
  }

  public setVisualState(next: SceneVisualState) {
    this.visualState = next;

    // 当用户打开神经系统或骨骼系统时自动按需懒加载对应真实 GLB
    if (next.visibleSystems.has('nervous')) {
      void this.ensureLayerLoaded('nervous');
    }
    if (next.visibleSystems.has('skeletal')) {
      void this.ensureLayerLoaded('skeleton');
    }
    if (next.visibleSystems.has('circulatory')) {
      void this.ensureLayerLoaded('vascular');
    }

    this.applyVisibility();
  }

  public flyToPreset(presetId: ViewPresetId) {
    this.flyTo(VIEW_PRESETS[presetId], 850);
  }

  /** 根据真实 Mesh 的包围盒动态计算最佳特写相机位置并平滑飞入 */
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
      this.flyToBoundingBox(box, organId === 'kidneys' || organId === 'cerebellum' || organId === 'spinal-cord');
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
    const distance = THREE.MathUtils.clamp(maxDim * 2.55, 0.42, 1.55);
    const zSign = preferBackView ? -1 : 1;

    this.flyTo(
      {
        position: [center.x + distance * 0.24, center.y + distance * 0.1, center.z + zSign * distance],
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
      selectedOrganId,
      selectedRawMeshName,
      highlightedOrganIds,
      isolatedOrganId,
      skeletonOpacity,
    } = this.visualState;
    const highlightSet = new Set(highlightedOrganIds);
    const hasFocus = Boolean(selectedOrganId || selectedRawMeshName || highlightSet.size > 0);
    const aiPulse = 0.24 + 0.14 * Math.sin(elapsedTime * 3.8);

    for (const entry of this.indexedMeshes) {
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
      let emissiveHex = '#000000';
      if (isSelected) {
        targetEmissiveIntensity = 0.38;
        emissiveHex = '#2dd4bf';
      } else if (isHighlighted) {
        targetEmissiveIntensity = aiPulse;
        emissiveHex = '#38bdf8';
      } else if (isHovered) {
        targetEmissiveIntensity = 0.28;
        emissiveHex = '#e2f4ff';
      }

      const mat = entry.material;
      mat.opacity = THREE.MathUtils.lerp(mat.opacity, targetOpacity, 0.16);
      mat.depthWrite = mat.opacity > 0.72;
      mat.emissive.set(emissiveHex);
      mat.emissiveIntensity = THREE.MathUtils.lerp(
        mat.emissiveIntensity,
        targetEmissiveIntensity,
        0.2
      );
    }
  }

  private update3DLabels() {
    if (!this.visualState.showLabels || !this.onLabelsUpdateCallback) return;

    const width = this.container.clientWidth;
    const height = this.container.clientHeight;
    const projected: LabelProjection[] = [];
    const vec = new THREE.Vector3();

    for (const organ of ORGANS) {
      if (!this.visualState.visibleSystems.has(organ.systemId)) continue;
      if (this.visualState.hiddenOrganIds.has(organ.id)) continue;
      if (this.visualState.isolatedOrganId && this.visualState.isolatedOrganId !== organ.id) {
        continue;
      }

      vec.set(...organ.anchor);
      vec.project(this.camera);

      projected.push({
        organId: organ.id,
        name: organ.name,
        x: (vec.x * 0.5 + 0.5) * width,
        y: (-vec.y * 0.5 + 0.5) * height,
        visible: vec.z < 1,
        active:
          this.visualState.selectedOrganId === organ.id ||
          this.visualState.highlightedOrganIds.includes(organ.id),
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
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
