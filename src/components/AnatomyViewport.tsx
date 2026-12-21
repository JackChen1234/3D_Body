import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import * as THREE from 'three';
import { Loader2 } from 'lucide-react';
import { ORGAN_MAP } from '../data/organs';
import type { GLBLayerId, SearchableMeshItem, ViewPresetId } from '../types/anatomy';
import {
  AnatomyScene,
  type HoverPayload,
  type LabelProjection,
  type LoadingState,
  type SceneVisualState,
  type SelectPayload,
} from '../three/AnatomyScene';
import { translateAnatomicalName } from '../utils/anatomyTranslator';

export interface AnatomyViewportHandle {
  flyToOrgan: (organId: string) => void;
  flyToRawMesh: (rawMeshName: string) => void;
  flyToPreset: (presetId: ViewPresetId) => void;
  cloneStructureForCloseup: (rawMeshName: string | null, organId: string | null) => THREE.Group | null;
  retryFailedLayers: () => void;
}

interface AnatomyViewportProps {
  visualState: SceneVisualState;
  paused?: boolean;
  onSelectStructure: (payload: SelectPayload | null) => void;
  onDoubleClickStructure: (payload: SelectPayload) => void;
  onCatalogUpdate?: (items: SearchableMeshItem[]) => void;
}

const LAYER_LABELS: Record<GLBLayerId, string> = {
  organs: '真实内脏器官',
  vascular: '动静脉血管网',
  skeleton: '骨骼参照',
  nervous: '神经系统',
};

export const AnatomyViewport = forwardRef<AnatomyViewportHandle, AnatomyViewportProps>(
  function AnatomyViewport(
    { visualState, paused = false, onSelectStructure, onDoubleClickStructure, onCatalogUpdate },
    ref
  ) {
    const containerRef = useRef<HTMLDivElement | null>(null);
    const sceneRef = useRef<AnatomyScene | null>(null);

    const onSelectRef = useRef(onSelectStructure);
    onSelectRef.current = onSelectStructure;
    const onDblClickRef = useRef(onDoubleClickStructure);
    onDblClickRef.current = onDoubleClickStructure;
    const onCatalogRef = useRef(onCatalogUpdate);
    onCatalogRef.current = onCatalogUpdate;

    const [hoverState, setHoverState] = useState<HoverPayload>({
      rawMeshName: null,
      organId: null,
      glbLayer: null,
      x: 0,
      y: 0,
    });
    const [labelItems, setLabelItems] = useState<LabelProjection[]>([]);
    const [loadingState, setLoadingState] = useState<LoadingState>({
      loadingLayers: ['organs', 'vascular', 'skeleton', 'nervous'],
      loadedLayers: [],
      failedLayers: [],
      progress: 0,
    });

    useImperativeHandle(ref, () => ({
      flyToOrgan(organId: string) {
        sceneRef.current?.flyToOrgan(organId);
      },
      flyToRawMesh(rawMeshName: string) {
        sceneRef.current?.flyToRawMesh(rawMeshName);
      },
      flyToPreset(presetId: ViewPresetId) {
        sceneRef.current?.flyToPreset(presetId);
      },
      cloneStructureForCloseup(rawMeshName, organId) {
        return sceneRef.current?.cloneStructureForCloseup(rawMeshName, organId) ?? null;
      },
      retryFailedLayers() {
        sceneRef.current?.retryFailedLayers();
      },
    }));

    useEffect(() => {
      const el = containerRef.current;
      if (!el) return;

      let lastLabelSync = 0;

      const scene = new AnatomyScene(el, {
        onHover(payload) {
          setHoverState(payload);
        },
        onSelect(payload) {
          onSelectRef.current(payload);
        },
        onDoubleClick(payload) {
          onDblClickRef.current(payload);
        },
        onLabelsUpdate(labels) {
          const now = performance.now();
          if (now - lastLabelSync > 32) {
            lastLabelSync = now;
            setLabelItems(labels);
          }
        },
        onLoadingChange(state) {
          setLoadingState(state);
        },
        onCatalogUpdate(items) {
          onCatalogRef.current?.(items);
        },
      });

      sceneRef.current = scene;

      return () => {
        scene.dispose();
        sceneRef.current = null;
      };
    }, []);

    useEffect(() => {
      sceneRef.current?.setVisualState(visualState);
      if (!visualState.showLabels) {
        setLabelItems([]);
      }
    }, [visualState]);

    useEffect(() => {
      sceneRef.current?.setPaused(paused);
    }, [paused]);

    const hoveredOrgan = hoverState.organId ? ORGAN_MAP[hoverState.organId] : null;
    const hoverTitle = hoveredOrgan
      ? hoveredOrgan.name
      : hoverState.rawMeshName
      ? translateAnatomicalName(hoverState.rawMeshName)
      : null;
    const hoverSub = hoverState.rawMeshName || '';
    const hoverColor =
      hoveredOrgan?.color ??
      (hoverState.glbLayer === 'vascular'
        ? /(vein|vena cava|sinus)/i.test(hoverSub)
          ? '#3b73b5'
          : '#d93838'
        : hoverState.glbLayer === 'nervous'
        ? '#e0be6e'
        : '#9fb7cc');

    return (
      <div className="viewport-root">
        <div
          id="anatomy-canvas-container"
          ref={containerRef}
          className="viewport-canvas"
          aria-label="真实人体 3D 器官与血管交互画布"
        />

        {/* GLB 模型异步加载状态与进度提示 */}
        {loadingState.loadingLayers.length > 0 && (
          <div className="loading-pill" role="status">
            <Loader2 size={14} className="spin-icon" />
            <span>
              正在加载真实 3D 数据（{loadingState.progress}%）：
              {loadingState.loadingLayers.map((l) => LAYER_LABELS[l]).join(' · ')}
            </span>
          </div>
        )}

        {/* GLB 加载失败重试提示 */}
        {loadingState.loadingLayers.length === 0 && loadingState.failedLayers.length > 0 && (
          <div className="loading-pill is-error" role="alert">
            <span>
              部分 3D 图层加载失败：
              {loadingState.failedLayers.map((l) => LAYER_LABELS[l]).join(' · ')}
            </span>
            <button
              type="button"
              className="loading-retry-btn"
              onClick={() => sceneRef.current?.retryFailedLayers()}
            >
              重试
            </button>
          </div>
        )}

        {/* 3D 空间名称标注覆盖层 */}
        {visualState.showLabels && (
          <div className="labels-overlay">
            {labelItems.map(
              (item) =>
                item.visible && (
                  <button
                    key={item.organId}
                    type="button"
                    className={`organ-3d-label ${item.active ? 'is-active' : ''}`}
                    style={{
                      transform: `translate3d(${item.x}px, ${item.y}px, 0) translate(-50%, -50%)`,
                    }}
                    onClick={() => {
                      const organ = ORGAN_MAP[item.organId];
                      onSelectStructure({
                        rawMeshName: organ?.englishName ?? item.name,
                        organId: item.organId,
                        glbLayer: organ?.glbLayer ?? 'organs',
                      });
                    }}
                  >
                    <span className="organ-3d-dot" />
                    <span>{item.name}</span>
                  </button>
                )
            )}
          </div>
        )}

        {/* 桌面端悬停真实解剖结构名称气泡 */}
        {hoverTitle && (
          <div
            className="hover-tooltip"
            style={{
              transform: `translate3d(${hoverState.x + 16}px, ${hoverState.y - 12}px, 0)`,
            }}
          >
            <span className="hover-tooltip-dot" style={{ backgroundColor: hoverColor }} />
            <span className="hover-tooltip-zh">{hoverTitle}</span>
            {hoverSub && <span className="hover-tooltip-en">{hoverSub}</span>}
          </div>
        )}
      </div>
    );
  }
);
