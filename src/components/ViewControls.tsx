import { RotateCcw, Tag } from 'lucide-react';
import type { ViewPresetId } from '../types/anatomy';

interface ViewControlsProps {
  showLabels: boolean;
  onSelectPreset: (preset: ViewPresetId) => void;
  onToggleLabels: () => void;
}

const PRESET_BUTTONS: Array<{ id: ViewPresetId; label: string }> = [
  { id: 'front', label: '正面' },
  { id: 'back', label: '背面' },
  { id: 'left', label: '左侧' },
  { id: 'right', label: '右侧' },
];

export function ViewControls({
  showLabels,
  onSelectPreset,
  onToggleLabels,
}: ViewControlsProps) {
  return (
    <div id="view-controls-bar" className="view-controls-bar" role="toolbar" aria-label="3D 视角控制">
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
        id="toggle-labels-btn"
        type="button"
        className={`view-btn icon-with-text ${showLabels ? 'is-active' : ''}`}
        onClick={onToggleLabels}
        title="显示/隐藏 3D 器官空间名称标注"
      >
        <Tag size={14} />
        <span>标注</span>
      </button>
    </div>
  );
}
