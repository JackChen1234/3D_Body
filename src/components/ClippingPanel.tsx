import { ArrowLeftRight, RotateCcw, Scissors, X } from 'lucide-react';
import { CLIPPING_RANGES } from '../three/AnatomyScene';
import type { ClippingAxisId, ClippingState } from '../types/anatomy';

interface ClippingPanelProps {
  open: boolean;
  clipping: ClippingState;
  onToggleAxis: (axis: ClippingAxisId) => void;
  onChangeValue: (axis: ClippingAxisId, value: number) => void;
  onToggleInvert: (axis: ClippingAxisId) => void;
  onReset: () => void;
  onClose: () => void;
}

const AXES_META: Array<{
  id: ClippingAxisId;
  label: string;
  en: string;
  color: string;
  formatDepth: (value: number) => string;
}> = [
  {
    id: 'axial',
    label: '横断面',
    en: 'Axial · Y',
    color: '#2dd4bf',
    formatDepth: (v) => {
      const m = CLIPPING_RANGES.axial.min + (CLIPPING_RANGES.axial.max - CLIPPING_RANGES.axial.min) * v;
      return `高 ${Math.round(m * 100)} cm`;
    },
  },
  {
    id: 'sagittal',
    label: '矢状面',
    en: 'Sagittal · X',
    color: '#38bdf8',
    formatDepth: (v) => {
      const cm = Math.round(
        (CLIPPING_RANGES.sagittal.min + (CLIPPING_RANGES.sagittal.max - CLIPPING_RANGES.sagittal.min) * v) * 100
      );
      if (cm === 0) return '正中线 0 cm';
      return `${cm > 0 ? '偏左 +' : '偏右 '}${cm} cm`;
    },
  },
  {
    id: 'coronal',
    label: '冠状面',
    en: 'Coronal · Z',
    color: '#f59e0b',
    formatDepth: (v) => {
      const cm = Math.round(
        (CLIPPING_RANGES.coronal.min + (CLIPPING_RANGES.coronal.max - CLIPPING_RANGES.coronal.min) * v) * 100
      );
      if (cm === 0) return '中轴 0 cm';
      return `${cm > 0 ? '偏前 +' : '偏后 '}${cm} cm`;
    },
  },
];

export function ClippingPanel({
  open,
  clipping,
  onToggleAxis,
  onChangeValue,
  onToggleInvert,
  onReset,
  onClose,
}: ClippingPanelProps) {
  if (!open) return null;

  const activeCount = (['axial', 'sagittal', 'coronal'] as ClippingAxisId[]).filter(
    (k) => clipping[k].enabled
  ).length;

  return (
    <section id="clipping-panel" className="clipping-panel" aria-label="实时 CT 三向剖切面控制">
      <div className="clipping-header">
        <div className="clipping-title">
          <Scissors size={14} className="accent-icon" />
          <span>实时 CT 剖切面</span>
          {activeCount > 0 && <span className="clipping-badge">{activeCount} 轴已启用</span>}
        </div>
        <div className="clipping-header-actions">
          {activeCount > 0 && (
            <button
              id="clipping-reset-btn"
              type="button"
              className="text-action-btn"
              onClick={onReset}
              title="关闭所有剖切面并重置滑块"
            >
              <RotateCcw size={12} />
              <span>重置</span>
            </button>
          )}
          <button
            id="clipping-close-btn"
            type="button"
            className="icon-btn subtle"
            onClick={onClose}
            aria-label="收起剖切面控制面板"
          >
            <X size={14} />
          </button>
        </div>
      </div>

      <div className="clipping-axes-list">
        {AXES_META.map((axis) => {
          const state = clipping[axis.id];
          return (
            <div key={axis.id} className={`clipping-axis-row ${state.enabled ? 'is-enabled' : ''}`}>
              <div className="clipping-axis-top">
                <label className="clipping-toggle-label">
                  <input
                    id={`clip-toggle-${axis.id}`}
                    type="checkbox"
                    checked={state.enabled}
                    onChange={() => onToggleAxis(axis.id)}
                  />
                  <span className="clipping-axis-dot" style={{ backgroundColor: axis.color }} />
                  <span className="clipping-axis-name">{axis.label}</span>
                  <span className="clipping-axis-en">{axis.en}</span>
                </label>

                <div className="clipping-axis-right">
                  <span className="clipping-depth-readout">{axis.formatDepth(state.value)}</span>
                  <button
                    id={`clip-invert-${axis.id}`}
                    type="button"
                    className={`clipping-invert-btn ${state.inverted ? 'is-active' : ''}`}
                    onClick={() => onToggleInvert(axis.id)}
                    title="翻转保留侧（正反剖切方向）"
                    disabled={!state.enabled}
                  >
                    <ArrowLeftRight size={12} />
                  </button>
                </div>
              </div>

              <input
                id={`clip-slider-${axis.id}`}
                type="range"
                min={0}
                max={1}
                step={0.01}
                value={state.value}
                onChange={(e) => onChangeValue(axis.id, parseFloat(e.target.value))}
                className="range-slider"
                aria-label={`调节${axis.label}剖切深度`}
              />
            </div>
          );
        })}
      </div>
    </section>
  );
}
