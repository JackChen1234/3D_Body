import { Expand, GraduationCap, RotateCcw, Scissors, Tag } from 'lucide-react';
import type { ViewPresetId } from '../types/anatomy';

interface ViewControlsProps {
  showLabels: boolean;
  exploded: boolean;
  quizActive: boolean;
  clippingOpen: boolean;
  clippingActiveCount: number;
  onSelectPreset: (preset: ViewPresetId) => void;
  onToggleLabels: () => void;
  onToggleExplode: () => void;
  onToggleClipping: () => void;
  onToggleQuiz: () => void;
}

const PRESET_BUTTONS: Array<{ id: ViewPresetId; label: string }> = [
  { id: 'front', label: '正面' },
  { id: 'back', label: '背面' },
  { id: 'left', label: '左侧' },
  { id: 'right', label: '右侧' },
];

export function ViewControls({
  showLabels,
  exploded,
  quizActive,
  clippingOpen,
  clippingActiveCount,
  onSelectPreset,
  onToggleLabels,
  onToggleExplode,
  onToggleClipping,
  onToggleQuiz,
}: ViewControlsProps) {
  return (
    <div id="view-controls-bar" className="view-controls-bar" role="toolbar" aria-label="3D 视角与模式控制">
      <div className="view-preset-group">
        {PRESET_BUTTONS.map((btn) => (
          <button
            key={btn.id}
            id={`view-preset-${btn.id}`}
            type="button"
            className="view-btn"
            onClick={() => onSelectPreset(btn.id)}
          >
            {btn.label}
          </button>
        ))}
      </div>

      <span className="view-divider" />

      <button
        id="view-reset-btn"
        type="button"
        className="view-btn icon-with-text"
        onClick={() => onSelectPreset('default')}
        title="复位默认 3D 视角"
      >
        <RotateCcw size={14} />
        <span>复位</span>
      </button>

      <button
        id="toggle-clipping-btn"
        type="button"
        className={`view-btn icon-with-text ${clippingOpen || clippingActiveCount > 0 ? 'is-active' : ''}`}
        onClick={onToggleClipping}
        title="开启实时 CT 三向剖切面（横断/矢状/冠状）"
      >
        <Scissors size={14} />
        <span>剖切{clippingActiveCount > 0 ? `(${clippingActiveCount})` : ''}</span>
      </button>

      <button
        id="toggle-explode-btn"
        type="button"
        className={`view-btn icon-with-text ${exploded ? 'is-active' : ''}`}
        onClick={onToggleExplode}
        title="一键展开/收拢重叠内脏与血管（爆炸视图）"
      >
        <Expand size={14} />
        <span>爆炸</span>
      </button>

      <button
        id="toggle-labels-btn"
        type="button"
        className={`view-btn icon-with-text ${showLabels ? 'is-active' : ''}`}
        onClick={onToggleLabels}
        title="显示/隐藏 3D 器官空间名称标注"
      >
        <Tag size={14} />
        <span>标注</span>
      </button>

      <button
        id="toggle-quiz-btn"
        type="button"
        className={`view-btn icon-with-text ${quizActive ? 'is-active' : ''}`}
        onClick={onToggleQuiz}
        title="开启 3D 解剖互动随堂测验"
      >
        <GraduationCap size={14} />
        <span>测验</span>
      </button>
    </div>
  );
}
