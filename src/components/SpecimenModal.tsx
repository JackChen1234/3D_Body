import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import {
  Activity,
  Box,
  Layers,
  Microscope,
  Scissors,
  X,
} from 'lucide-react';
import type { SelectedStructure } from '../types/anatomy';
import { SpecimenScene } from '../three/SpecimenScene';

interface SpecimenModalProps {
  open: boolean;
  structure: SelectedStructure | null;
  clonedRealGroup: THREE.Group | null;
  onClose: () => void;
}

export function SpecimenModal({
  open,
  structure,
  clonedRealGroup,
  onClose,
}: SpecimenModalProps) {
  const canvasRef = useRef<HTMLDivElement | null>(null);
  const sceneRef = useRef<SpecimenScene | null>(null);

  const hasMicroModel = Boolean(structure && structure.specimenType !== 'mesh-closeup');
  const [viewMode, setViewMode] = useState<'micro' | 'real'>(hasMicroModel ? 'micro' : 'real');
  const [cutaway, setCutaway] = useState(true);
  const [wireframe, setWireframe] = useState(false);
  const [animateOn, setAnimateOn] = useState(true);

  useEffect(() => {
    if (!structure) return;
    setViewMode(structure.specimenType !== 'mesh-closeup' ? 'micro' : 'real');
    setCutaway(true);
    setWireframe(false);
  }, [structure]);

  useEffect(() => {
    if (!open || !canvasRef.current) return;
    const scene = new SpecimenScene(canvasRef.current);
    sceneRef.current = scene;
    return () => {
      scene.dispose();
      sceneRef.current = null;
    };
  }, [open]);

  useEffect(() => {
    if (!open || !structure || !sceneRef.current) return;
    sceneRef.current.loadSpecimen(structure.specimenType, {
      cutaway,
      useRealMesh: viewMode === 'real',
      clonedRealGroup,
      wireframe,
    });
  }, [open, structure, viewMode, cutaway, wireframe, clonedRealGroup]);

  useEffect(() => {
    sceneRef.current?.setAnimatePhysiology(animateOn);
  }, [animateOn]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open || !structure) return null;

  const supportsCutaway =
    viewMode === 'micro' &&
    ['artery', 'vein', 'heart', 'kidney', 'uterus', 'prostate'].includes(
      structure.specimenType
    );

  return (
    <div
      id="specimen-modal"
      className="specimen-overlay"
      role="dialog"
      aria-modal="true"
      aria-label={`${structure.displayName} 精细解剖特写视图`}
      onClick={onClose}
    >
      <div className="specimen-stage" onClick={(e) => e.stopPropagation()}>
        {/* 左侧高精 3D 特写画布 */}
        <div className="specimen-viewport-col">
          <div className="specimen-topbar">
            <div className="specimen-title-block">
              <div className="specimen-badge">
                <Microscope size={13} />
                <span>精细解剖特写实验室</span>
              </div>
              <h2>{structure.displayName}</h2>
              <span className="specimen-raw-name">{structure.rawMeshName}</span>
            </div>

            <button
              id="close-specimen-modal-btn"
              type="button"
              className="icon-btn"
              onClick={onClose}
              aria-label="退出精细特写视图"
            >
              <X size={17} />
            </button>
          </div>

          <div
            id="specimen-canvas-container"
            ref={canvasRef}
            className="specimen-canvas"
          />

          {/* 底部特写模式控制栏 */}
          <div className="specimen-controls">
            {hasMicroModel && (
              <div className="segmented-control">
                <button
                  id="specimen-mode-micro"
                  type="button"
                  className={viewMode === 'micro' ? 'is-active' : ''}
                  onClick={() => setViewMode('micro')}
                >
                  <Microscope size={14} />
                  <span>微观剖面 / 血管壁</span>
                </button>
                <button
                  id="specimen-mode-real"
                  type="button"
                  className={viewMode === 'real' ? 'is-active' : ''}
                  onClick={() => setViewMode('real')}
                  disabled={!clonedRealGroup}
                >
                  <Box size={14} />
                  <span>真实 3D 原模型</span>
                </button>
              </div>
            )}

            {supportsCutaway && (
              <button
                id="specimen-cutaway-btn"
                type="button"
                className={`view-btn ${cutaway ? 'is-active' : ''}`}
                onClick={() => setCutaway((v) => !v)}
              >
                <Scissors size={14} />
                <span>{cutaway ? '剖面切开' : '完整外廓'}</span>
              </button>
            )}

            {viewMode === 'real' && (
              <button
                type="button"
                className={`view-btn ${wireframe ? 'is-active' : ''}`}
                onClick={() => setWireframe((v) => !v)}
              >
                <Layers size={14} />
                <span>{wireframe ? '实体材质' : '网格拓扑'}</span>
              </button>
            )}

            <button
              type="button"
              className={`view-btn ${animateOn ? 'is-active' : ''}`}
              onClick={() => setAnimateOn((v) => !v)}
            >
              <Activity size={14} />
              <span>{animateOn ? '动态演示中' : '已暂停'}</span>
            </button>
          </div>
        </div>

        {/* 右侧组织分层与微观结构解读 */}
        <aside className="specimen-info-col">
          <div className="specimen-info-header">
            <Layers size={15} className="accent-icon" />
            <span>组织分层与微观结构</span>
          </div>

          <p className="specimen-desc">{structure.description}</p>

          {structure.tissueLayers.length > 0 ? (
            <div className="tissue-layer-list">
              {structure.tissueLayers.map((layer) => (
                <div key={layer.name} className="tissue-layer-card">
                  <div className="tissue-layer-title">
                    <span
                      className="tissue-swatch"
                      style={{ backgroundColor: layer.color }}
                    />
                    <span>{layer.name}</span>
                  </div>
                  <div className="tissue-layer-en">{layer.englishName}</div>
                  <p className="tissue-layer-desc">{layer.description}</p>
                </div>
              ))}
            </div>
          ) : (
            <div className="tissue-layer-card">
              <div className="tissue-layer-title">
                <span className="tissue-swatch" style={{ backgroundColor: '#2dd4bf' }} />
                <span>BodyParts3D 真实医学三维网格</span>
              </div>
              <p className="tissue-layer-desc">
                该模型直接提取自真实人体核磁共振切片重建数据（Z-Anatomy / BodyParts3D CC BY-SA 4.0），支持 360° 无遮挡放大旋转与网格拓扑查看。
              </p>
            </div>
          )}

          <p className="disclaimer-note">
            左键拖拽旋转 · 滚轮放大缩小 · 可随时切换“微观剖面/血管壁”与“真实 3D 原模型”。
          </p>
        </aside>
      </div>
    </div>
  );
}
