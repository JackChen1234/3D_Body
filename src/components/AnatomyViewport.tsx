import { useEffect, useImperativeHandle, useRef, useState, forwardRef } from 'react';
import { ORGAN_MAP } from '../data/organs';
import type { ViewPresetId } from '../types/anatomy';
import {
  AnatomyScene,
  type HoverPayload,
  type LabelProjection,
  type SceneVisualState,
} from '../three/AnatomyScene';

export interface AnatomyViewportHandle {
  flyToOrgan: (organId: string) => void;
  flyToPreset: (presetId: ViewPresetId) => void;
}

interface AnatomyViewportProps {
  visualState: SceneVisualState;
  onSelectOrgan: (organId: string | null) => void;
}

export const AnatomyViewport = forwardRef<AnatomyViewportHandle, AnatomyViewportProps>(
  function AnatomyViewport({ visualState, onSelectOrgan }, ref) {
    const containerRef = useRef<HTMLDivElement | null>(null);
    const sceneRef = useRef<AnatomyScene | null>(null);
    const labelsLayerRef = useRef<HTMLDivElement | null>(null);
    const onSelectRef = useRef(onSelectOrgan);
    onSelectRef.current = onSelectOrgan;

    const [hoverState, setHoverState] = useState<HoverPayload>({ organId: null, x: 0, y: 0 });
    const [labelItems, setLabelItems] = useState<LabelProjection[]>([]);

    useImperativeHandle(ref, () => ({
      flyToOrgan(organId: string) {
        sceneRef.current?.flyToOrgan(organId);
      },
      flyToPreset(presetId: ViewPresetId) {
        sceneRef.current?.flyToPreset(presetId);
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
        onSelect(organId) {
          onSelectRef.current(organId);
        },
        onLabelsUpdate(labels) {
          // 节流同步 3D 标注坐标，保持丝滑且低 CPU 占用
          const now = performance.now();
          if (now - lastLabelSync > 32) {
            lastLabelSync = now;
            setLabelItems(labels);
          }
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

    const hoveredOrgan = hoverState.organId ? ORGAN_MAP[hoverState.organId] : null;

    return (
      <div className="viewport-root">
        <div
          id="anatomy-canvas-container"
          ref={containerRef}
          className="viewport-canvas"
          aria-label="3D 人体器官交互画布"
        />

        {/* 3D 器官空间标注覆盖层 */}
        {visualState.showLabels && (
          <div ref={labelsLayerRef} className="labels-overlay">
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
                    onClick={() => onSelectOrgan(item.organId)}
                  >
                    <span className="organ-3d-dot" />
                    <span>{item.name}</span>
                  </button>
                )
            )}
          </div>
        )}

        {/* 桌面端悬停器官名称气泡 */}
        {hoveredOrgan && (
          <div
            className="hover-tooltip"
            style={{
              transform: `translate3d(${hoverState.x + 16}px, ${hoverState.y - 12}px, 0)`,
            }}
          >
            <span className="hover-tooltip-dot" style={{ backgroundColor: hoveredOrgan.color }} />
            <span className="hover-tooltip-zh">{hoveredOrgan.name}</span>
            <span className="hover-tooltip-en">{hoveredOrgan.englishName}</span>
          </div>
        )}
      </div>
    );
  }
);
