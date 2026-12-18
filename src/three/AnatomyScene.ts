import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { ORGANS, ORGAN_MAP, VIEW_PRESETS } from '../data/organs';
import type { BodySystemId, CameraPreset, ViewPresetId } from '../types/anatomy';
import { createBodyShell, type BodyShellRig } from './bodyShell';
import { createProceduralOrgans, type OrganMeshRig } from './organModels';

export interface SceneVisualState {
  selectedOrganId: string | null;
  highlightedOrganIds: string[];
  isolatedOrganId: string | null;
  hiddenOrganIds: Set<string>;
  visibleSystems: Set<BodySystemId>;
  shellOpacity: number;
  showLabels: boolean;
}

export interface HoverPayload {
  organId: string | null;
  x: number;
  y: number;
}

export interface LabelProjection {
  organId: string;
  name: string;
  x: number;
  y: number;
  visible: boolean;
  active: boolean;
}

interface CameraFlight {
  startPos: THREE.Vector3;
  endPos: THREE.Vector3;
  startTarget: THREE.Vector3;
  endTarget: THREE.Vector3;
  startTime: number;
  duration: number;
}

export class AnatomyScene {
  private container: HTMLElement;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private renderer: THREE.WebGLRenderer;
  private controls: OrbitControls;
  private raycaster = new THREE.Raycaster();
  private pointer = new THREE.Vector2();

  private bodyShell: BodyShellRig;
  private organRigs: Map<string, OrganMeshRig>;
  private organsGroup = new THREE.Group();

  private hoveredOrganId: string | null = null;
  private visualState: SceneVisualState = {
    selectedOrganId: null,
    highlightedOrganIds: [],
    isolatedOrganId: null,
    hiddenOrganIds: new Set(),
    visibleSystems: new Set(['nervous', 'circulatory', 'respiratory', 'digestive', 'urinary']),
    shellOpacity: 0.22,
    showLabels: false,
  };

  private flight: CameraFlight | null = null;
  private animFrameId = 0;
  private clock = new THREE.Clock();
  private disposed = false;

  private pointerDownPos = { x: 0, y: 0 };
  private isPointerDown = false;

  private onHoverCallback?: (payload: HoverPayload) => void;
  private onSelectCallback?: (organId: string | null) => void;
  private onLabelsUpdateCallback?: (labels: LabelProjection[]) => void;

  private resizeObserver: ResizeObserver;

  constructor(
    container: HTMLElement,
    callbacks: {
      onHover?: (payload: HoverPayload) => void;
      onSelect?: (organId: string | null) => void;
      onLabelsUpdate?: (labels: LabelProjection[]) => void;
    }
  ) {
    this.container = container;
    this.onHoverCallback = callbacks.onHover;
    this.onSelectCallback = callbacks.onSelect;
    this.onLabelsUpdateCallback = callbacks.onLabelsUpdate;

    // 1. 场景与相机
    this.scene = new THREE.Scene();

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;
    this.camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 40);
    this.camera.position.set(...VIEW_PRESETS.default.position);

    // 2. 渲染器（移动端自动限制 DPR 保障帧率与温控）
    const isMobile = window.innerWidth < 768;
    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isMobile ? 1.5 : 2));
    this.renderer.setSize(width, height);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    container.appendChild(this.renderer.domElement);

    // 3. 工作室级三点照明 + 半球环境光
    const hemiLight = new THREE.HemisphereLight('#d6e6f5', '#1b2430', 1.15);
    this.scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight('#fff8f0', 1.75);
    keyLight.position.set(2.8, 3.4, 3.2);
    this.scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight('#9ec7e8', 0.9);
    fillLight.position.set(-3.0, 1.8, 1.8);
    this.scene.add(fillLight);

    const rimLight = new THREE.DirectionalLight('#62c4d6', 0.85);
    rimLight.position.set(0.2, 2.4, -3.2);
    this.scene.add(rimLight);

    // 4. 轨道控制器
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.065;
    this.controls.rotateSpeed = 0.85;
    this.controls.zoomSpeed = 0.95;
    this.controls.panSpeed = 0.75;
    this.controls.minDistance = 0.72;
    this.controls.maxDistance = 5.2;
    this.controls.minPolarAngle = 0.18;
    this.controls.maxPolarAngle = Math.PI - 0.22;
    this.controls.target.set(...VIEW_PRESETS.default.target);
    this.controls.update();

    // 用户手动接管交互时，立即中止自动飞行动画
    this.controls.addEventListener('start', () => {
      this.flight = null;
    });

    // 5. 加载人体半透明外壳与 14 个内置器官模型
    this.bodyShell = createBodyShell();
    this.scene.add(this.bodyShell.group);

    this.organRigs = createProceduralOrgans();
    this.organRigs.forEach((rig) => {
      this.organsGroup.add(rig.group);
    });
    this.scene.add(this.organsGroup);

    // 6. 底座极淡空间参考环（增强悬浮医学模型纵深感）
    const baseRingGeo = new THREE.RingGeometry(0.42, 0.445, 64);
    const baseRingMat = new THREE.MeshBasicMaterial({
      color: '#4ea8b8',
      transparent: true,
      opacity: 0.22,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const baseRing = new THREE.Mesh(baseRingGeo, baseRingMat);
    baseRing.rotation.x = -Math.PI / 2;
    baseRing.position.y = 0.1;
    this.scene.add(baseRing);

    // 7. 事件监听与自适应尺寸
    this.bindEvents();
    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(container);

    // 8. 启动渲染循环
    this.animate();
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

  private getIntersectedOrganId(clientX: number, clientY: number): string | null {
    const rect = this.renderer.domElement.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return null;

    this.pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;

    this.raycaster.setFromCamera(this.pointer, this.camera);

    const pickable: THREE.Object3D[] = [];
    this.organRigs.forEach((rig) => {
      if (rig.group.visible) {
        pickable.push(rig.group);
      }
    });

    const hits = this.raycaster.intersectObjects(pickable, true);
    for (const hit of hits) {
      const organId = hit.object.userData?.organId as string | undefined;
      if (organId && this.isOrganVisible(organId)) {
        return organId;
      }
    }
    return null;
  }

  private handlePointerMove = (e: PointerEvent) => {
    if (e.pointerType === 'touch') return;
    const organId = this.getIntersectedOrganId(e.clientX, e.clientY);
    this.hoveredOrganId = organId;
    this.renderer.domElement.style.cursor = organId ? 'pointer' : 'grab';
    this.onHoverCallback?.({ organId, x: e.clientX, y: e.clientY });
  };

  private handlePointerDown = (e: PointerEvent) => {
    this.isPointerDown = true;
    this.pointerDownPos = { x: e.clientX, y: e.clientY };
    if (e.button === 0 && !this.hoveredOrganId) {
      this.renderer.domElement.style.cursor = 'grabbing';
    }
  };

  private handlePointerUp = (e: PointerEvent) => {
    if (!this.isPointerDown) return;
    this.isPointerDown = false;

    const dx = e.clientX - this.pointerDownPos.x;
    const dy = e.clientY - this.pointerDownPos.y;
    const dist = Math.hypot(dx, dy);

    // 仅当位移小于 6px 才判定为有效点击，避免拖拽旋转误触发选中
    if (dist < 6 && e.button === 0) {
      const organId = this.getIntersectedOrganId(e.clientX, e.clientY);
      this.onSelectCallback?.(organId);
    }

    this.renderer.domElement.style.cursor = this.hoveredOrganId ? 'pointer' : 'grab';
  };

  private handlePointerLeave = () => {
    this.hoveredOrganId = null;
    this.isPointerDown = false;
    this.onHoverCallback?.({ organId: null, x: 0, y: 0 });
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

  private isOrganVisible(organId: string): boolean {
    const organ = ORGAN_MAP[organId];
    if (!organ) return false;
    if (this.visualState.isolatedOrganId) {
      return this.visualState.isolatedOrganId === organId;
    }
    if (this.visualState.hiddenOrganIds.has(organId)) return false;
    return this.visualState.visibleSystems.has(organ.systemId);
  }

  public setVisualState(next: SceneVisualState) {
    this.visualState = next;
    this.bodyShell.setOpacity(next.isolatedOrganId ? Math.min(next.shellOpacity, 0.08) : next.shellOpacity);

    this.organRigs.forEach((rig, organId) => {
      rig.group.visible = this.isOrganVisible(organId);
    });
  }

  public flyToPreset(presetId: ViewPresetId) {
    this.flyTo(VIEW_PRESETS[presetId], 850);
  }

  public flyToOrgan(organId: string) {
    const organ = ORGAN_MAP[organId];
    if (!organ) return;
    this.flyTo(organ.cameraPreset, 920);
  }

  public flyTo(preset: CameraPreset, duration = 900) {
    this.flight = {
      startPos: this.camera.position.clone(),
      endPos: new THREE.Vector3(...preset.position),
      startTarget: this.controls.target.clone(),
      endTarget: new THREE.Vector3(...preset.target),
      startTime: performance.now(),
      duration,
    };
  }

  /**
   * 预留外部高精度 GLB 医疗模型加载接口（按 PRD 方案 C 混合演进架构）
   * 若 GLB 内部 Mesh 命名符合 Organ_Heart / Organ_Liver 等规则，可自动映射至现有交互引擎
   */
  public async loadExternalGLB(url: string): Promise<void> {
    const loader = new GLTFLoader();
    const gltf = await loader.loadAsync(url);

    this.scene.remove(this.organsGroup);
    this.organsGroup = new THREE.Group();
    this.organRigs.clear();

    const meshNameToOrganId = new Map(ORGANS.map((o) => [o.meshName, o.id]));

    gltf.scene.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        const organId = meshNameToOrganId.get(obj.name);
        if (organId) {
          obj.userData.organId = organId;
          const mat =
            obj.material instanceof THREE.MeshPhysicalMaterial
              ? obj.material
              : new THREE.MeshPhysicalMaterial({ color: '#c87d7d', transparent: true });
          mat.transparent = true;
          obj.material = mat;

          const existing = this.organRigs.get(organId);
          if (existing) {
            existing.materials.push(mat);
          } else {
            const wrapper = new THREE.Group();
            wrapper.add(obj);
            this.organRigs.set(organId, {
              organId,
              meshName: obj.name,
              group: wrapper,
              materials: [mat],
              baseColor: mat.color.clone(),
              baseEmissive: new THREE.Color('#000000'),
            });
          }
        }
      }
    });

    this.organsGroup.add(gltf.scene);
    this.scene.add(this.organsGroup);
    this.setVisualState(this.visualState);
  }

  private updateCameraFlight() {
    if (!this.flight) return;
    const elapsed = performance.now() - this.flight.startTime;
    const rawT = Math.min(elapsed / this.flight.duration, 1);
    // Cubic ease-out 缓动
    const t = 1 - Math.pow(1 - rawT, 3);

    this.camera.position.lerpVectors(this.flight.startPos, this.flight.endPos, t);
    this.controls.target.lerpVectors(this.flight.startTarget, this.flight.endTarget, t);

    if (rawT >= 1) {
      this.flight = null;
    }
  }

  private updateOrganVisuals(elapsedTime: number) {
    const { selectedOrganId, highlightedOrganIds, isolatedOrganId } = this.visualState;
    const highlightSet = new Set(highlightedOrganIds);
    const hasFocus = Boolean(selectedOrganId || highlightSet.size > 0);

    // 生理微动效：心脏节律搏动（~72 bpm）与肺部呼吸起伏
    const heartRig = this.organRigs.get('heart');
    if (heartRig && heartRig.group.visible) {
      const beatCycle = (elapsedTime * 1.2) % 1;
      const pulse =
        Math.exp(-Math.pow((beatCycle - 0.12) * 14, 2)) * 0.035 +
        Math.exp(-Math.pow((beatCycle - 0.28) * 16, 2)) * 0.018;
      const s = 1 + pulse;
      heartRig.group.scale.set(s, s, s);
    }

    const breathScale = 1 + Math.sin(elapsedTime * 1.45) * 0.014;
    (['left-lung', 'right-lung'] as const).forEach((id) => {
      const lungRig = this.organRigs.get(id);
      if (lungRig && lungRig.group.visible) {
        lungRig.group.scale.set(breathScale, 1 + (breathScale - 1) * 0.45, breathScale);
      }
    });

    const aiPulse = 0.22 + 0.14 * Math.sin(elapsedTime * 3.8);

    this.organRigs.forEach((rig, organId) => {
      if (!rig.group.visible) return;

      const isSelected = selectedOrganId === organId;
      const isHovered = this.hoveredOrganId === organId;
      const isHighlighted = highlightSet.has(organId);

      let targetOpacity = 1.0;
      if (isolatedOrganId) {
        targetOpacity = isolatedOrganId === organId ? 1.0 : 0.0;
      } else if (hasFocus && !isSelected && !isHighlighted) {
        // 防遮挡智能透视：非焦点器官适度半透明，确保深层器官一览无余
        targetOpacity = isHovered ? 0.62 : 0.24;
      }

      let targetEmissiveIntensity = 0;
      let emissiveHex = '#000000';
      if (isSelected) {
        targetEmissiveIntensity = 0.34;
        emissiveHex = '#2dd4bf';
      } else if (isHighlighted) {
        targetEmissiveIntensity = aiPulse;
        emissiveHex = '#38bdf8';
      } else if (isHovered) {
        targetEmissiveIntensity = 0.24;
        emissiveHex = '#e2f1f8';
      }

      for (const mat of rig.materials) {
        mat.opacity = THREE.MathUtils.lerp(mat.opacity, targetOpacity, 0.14);
        mat.depthWrite = mat.opacity > 0.72;
        mat.emissive.set(emissiveHex);
        mat.emissiveIntensity = THREE.MathUtils.lerp(mat.emissiveIntensity, targetEmissiveIntensity, 0.18);
      }
    });
  }

  private update3DLabels() {
    if (!this.visualState.showLabels || !this.onLabelsUpdateCallback) return;

    const width = this.container.clientWidth;
    const height = this.container.clientHeight;
    const projected: LabelProjection[] = [];
    const vec = new THREE.Vector3();

    for (const organ of ORGANS) {
      const visible = this.isOrganVisible(organ.id);
      if (!visible) continue;

      vec.set(...organ.anchor);
      vec.project(this.camera);

      // 过滤在相机背后的点
      const inFront = vec.z < 1;
      projected.push({
        organId: organ.id,
        name: organ.name,
        x: (vec.x * 0.5 + 0.5) * width,
        y: (-vec.y * 0.5 + 0.5) * height,
        visible: inFront,
        active:
          this.visualState.selectedOrganId === organ.id ||
          this.visualState.highlightedOrganIds.includes(organ.id),
      });
    }

    this.onLabelsUpdateCallback(projected);
  }

  private animate = () => {
    if (this.disposed) return;
    this.animFrameId = requestAnimationFrame(this.animate);

    const elapsed = this.clock.getElapsedTime();
    this.updateCameraFlight();
    this.controls.update();
    this.updateOrganVisuals(elapsed);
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
