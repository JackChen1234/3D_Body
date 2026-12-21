import { Activity, Expand, GraduationCap, Move, RotateCcw, Scissors, Tag } from 'lucide-react';
import type { ControlMode, ViewPresetId } from '../types/anatomy';

interface ViewControlsProps {
  controlMode: ControlMode;
  activeRegion: ViewPresetId;
  showLabels: boolean;
  exploded: boolean;
  animatePhysiology: boolean;
  quizActive: boolean;
  clippingOpen: boolean;
  clippingActiveCount: number;
  onSelectPreset: (preset: ViewPresetId) => void;
  onToggleControlMode: () => void;
  onToggleLabels: () => void;
  onToggleExplode: () => void;
  onTogglePhysiology: () => void;
  onToggleClipping: () => void;
  onToggleQuiz: () => void;
}

const PRESET_BUTTONS: Array<{ id: ViewPresetId; label: string }> = [
  { id: 'front', label: '正面' },
  { id: 'back', label: '背面' },
  { id: 'left', label: '左侧' },
  { id: 'right', label: '右侧' },
];

const REGION_BUTTONS: Array<{ id: ViewPresetId; label: string }> = [
  { id: 'default', label: '全身' },
  { id: 'head', label: '头部' },
  { id: 'chest', label: '胸腔' },
  { id: 'abdomen', label: '腹腔' },
  { id: 'pelvis', label: '盆腔' },
  { id: 'legs', label: '下肢·足部' },
];

export function ViewControls({
  controlMode,
  activeRegion,
  showLabels,
  exploded,
  animatePhysiology,
  quizActive,
  clippingOpen,
  clippingActiveCount,
  onSelectPreset,
  onToggleControlMode,
  onToggleLabels,
  onToggleExplode,
  onTogglePhysiology,
  onToggleClipping,
  onToggleQuiz,
}: ViewControlsProps) {
  return (
    <>
      {/* 部位直达快捷视角条：一键聚焦全身 / 头部 / 胸腔 / 腹腔 / 盆腔 / 下肢足部 */}
      {!clippingOpen && (
        <div
          id="region-quick-bar"
          className="region-quick-bar"
          role="toolbar"
          aria-label="解剖部位快捷视角"
        >
          {REGION_BUTTONS.map((btn) => (
            <button
              key={btn.id}
              id={`region-${btn.id}-btn`}
              type="button"
              className={`region-chip-btn ${activeRegion === btn.id ? 'is-active' : ''}`}
              onClick={() => onSelectPreset(btn.id)}
            >
              {btn.label}
            </button>
          ))}
        </div>
      )}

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
          id="toggle-pan-mode-btn"
          type="button"
          className={`view-btn icon-with-text ${controlMode === 'pan' ? 'is-active' : ''}`}
          onClick={onToggleControlMode}
          title={
            controlMode === 'pan'
              ? '当前为移动平移模式（左键/单指拖拽上下左右移动模型），点击切回旋转'
              : '切换为移动平移模式（左键/单指即可上下左右移动查看头脚）'
          }
        >
          <Move size={14} />
          <span>{controlMode === 'pan' ? '移动中' : '移动'}</span>
        </button>

        <button
          id="view-reset-btn"
          type="button"
          className="view-btn icon-with-text"
          onClick={() => onSelectPreset('default')}
          title="复位全身默认 3D 视角"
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
          id="toggle-physiology-btn"
          type="button"
          className={`view-btn icon-with-text ${animatePhysiology ? 'is-active' : ''}`}
          onClick={onTogglePhysiology}
          title={animatePhysiology ? '暂停心脏搏动与肺部呼吸律动' : '开启心脏搏动与肺部呼吸律动'}
        >
          <Activity size={14} />
          <span>律动</span>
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
    </>
  );
}
