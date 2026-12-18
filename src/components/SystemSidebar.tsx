import { useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  Eye,
  EyeOff,
  Layers,
  PanelLeftClose,
  PanelLeftOpen,
  RotateCcw,
  User,
  X,
} from 'lucide-react';
import { BODY_SYSTEMS, ORGANS } from '../data/organs';
import type { BodySystemId, GenderMode } from '../types/anatomy';

interface SystemSidebarProps {
  open: boolean;
  collapsed: boolean;
  onCloseMobile: () => void;
  onToggleCollapse: () => void;
  gender: GenderMode;
  onChangeGender: (gender: GenderMode) => void;
  selectedOrganId: string | null;
  highlightedOrganIds: string[];
  isolatedOrganId: string | null;
  hiddenOrganIds: Set<string>;
  visibleSystems: Set<BodySystemId>;
  skeletonOpacity: number;
  skinOpacity: number;
  onSelectOrgan: (organId: string) => void;
  onToggleSystem: (systemId: BodySystemId) => void;
  onToggleOrganHidden: (organId: string) => void;
  onChangeSkeletonOpacity: (opacity: number) => void;
  onChangeSkinOpacity: (opacity: number) => void;
  onRestoreAll: () => void;
}

export function SystemSidebar({
  open,
  collapsed,
  onCloseMobile,
  onToggleCollapse,
  gender,
  onChangeGender,
  selectedOrganId,
  highlightedOrganIds,
  isolatedOrganId,
  hiddenOrganIds,
  visibleSystems,
  skeletonOpacity,
  skinOpacity,
  onSelectOrgan,
  onToggleSystem,
  onToggleOrganHidden,
  onChangeSkeletonOpacity,
  onChangeSkinOpacity,
  onRestoreAll,
}: SystemSidebarProps) {
  const [expanded, setExpanded] = useState<Record<BodySystemId, boolean>>({
    circulatory: true,
    respiratory: true,
    digestive: true,
    urinary: false,
    reproductive: true,
    nervous: false,
    skeletal: false,
  });

  const hasCustomVisibility =
    hiddenOrganIds.size > 0 ||
    isolatedOrganId !== null ||
    visibleSystems.size < 7;

  const toggleExpand = (id: BodySystemId) => {
    setExpanded((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  return (
    <>
      {open && <div className="mobile-backdrop" onClick={onCloseMobile} />}

      {/* 桌面端折叠后的左上角悬浮展开按钮 */}
      {collapsed && (
        <button
          id="expand-sidebar-btn"
          type="button"
          className="sidebar-expand-fab desktop-only-flex"
          onClick={onToggleCollapse}
          title="展开左侧解剖图层目录"
          aria-label="展开左侧解剖图层目录"
        >
          <PanelLeftOpen size={16} />
          <span>解剖图层</span>
        </button>
      )}

      <aside
        id="system-sidebar"
        className={`sidebar-panel ${open ? 'is-open' : ''} ${collapsed ? 'is-collapsed' : ''}`}
        aria-label="生理系统与真实解剖图层"
      >
        <div className="sidebar-header">
          <div className="sidebar-title-group">
            <Layers size={16} className="accent-icon" />
            <span>真实解剖图层</span>
          </div>
          <div className="sidebar-header-actions">
            {hasCustomVisibility && (
              <button
                type="button"
                className="text-action-btn"
                onClick={onRestoreAll}
                title="恢复默认显示状态"
              >
                <RotateCcw size={13} />
                <span>恢复</span>
              </button>
            )}
            <button
              id="collapse-sidebar-btn"
              type="button"
              className="icon-btn subtle desktop-only-flex"
              onClick={onToggleCollapse}
              title="折叠左侧目录，扩大 3D 视野"
              aria-label="折叠左侧目录"
            >
              <PanelLeftClose size={15} />
            </button>
            <button
              type="button"
              className="icon-btn mobile-only"
              onClick={onCloseMobile}
              aria-label="关闭目录"
            >
              <X size={16} />
            </button>
          </div>
        </div>

        {/* 男/女解剖模型切换器 */}
        <div className="gender-switch-box">
          <div className="gender-switch-group" role="radiogroup" aria-label="切换男女性人体模型">
            <button
              id="gender-male-btn"
              type="button"
              role="radio"
              aria-checked={gender === 'male'}
              className={`gender-btn ${gender === 'male' ? 'is-active' : ''}`}
              onClick={() => onChangeGender('male')}
            >
              <User size={13} />
              <span>男性模型</span>
            </button>
            <button
              id="gender-female-btn"
              type="button"
              role="radio"
              aria-checked={gender === 'female'}
              className={`gender-btn ${gender === 'female' ? 'is-active' : ''}`}
              onClick={() => onChangeGender('female')}
            >
              <User size={13} />
              <span>女性模型</span>
            </button>
          </div>
        </div>

        {/* 骨骼轮廓 & 半透明体表轮廓透视滑块 */}
        <div className="shell-slider-box">
          <div className="shell-slider-row">
            <div className="shell-slider-header">
              <span>体表轮廓透视</span>
              <div className="shell-slider-right">
                <span className="shell-slider-value">{Math.round(skinOpacity * 100)}%</span>
                <button
                  id="toggle-skin-btn"
                  type="button"
                  className="icon-btn tiny"
                  onClick={() => onChangeSkinOpacity(skinOpacity > 0.01 ? 0 : 0.14)}
                  title={skinOpacity > 0.01 ? '隐藏体表轮廓' : '显示体表轮廓'}
                  aria-label={skinOpacity > 0.01 ? '隐藏体表轮廓' : '显示体表轮廓'}
                >
                  {skinOpacity > 0.01 ? <Eye size={12} /> : <EyeOff size={12} />}
                </button>
              </div>
            </div>
            <input
              id="skin-opacity-slider"
              type="range"
              min={0}
              max={0.45}
              step={0.01}
              value={skinOpacity}
              onChange={(e) => onChangeSkinOpacity(parseFloat(e.target.value))}
              className="range-slider"
              aria-label="调节半透明体表轮廓透明度"
            />
          </div>

          <div className="shell-slider-row">
            <div className="shell-slider-header">
              <span>骨骼参照透视</span>
              <span className="shell-slider-value">{Math.round(skeletonOpacity * 100)}%</span>
            </div>
            <input
              id="shell-opacity-slider"
              type="range"
              min={0}
              max={0.85}
              step={0.01}
              value={skeletonOpacity}
              onChange={(e) => onChangeSkeletonOpacity(parseFloat(e.target.value))}
              className="range-slider"
              aria-label="调节真实骨骼参照层透明度"
            />
          </div>
        </div>

        {/* 7 大生理系统树（自动按当前性别过滤男女专属生殖器官） */}
        <div className="sidebar-tree">
          {BODY_SYSTEMS.map((sys) => {
            const sysOrgans = ORGANS.filter(
              (o) => o.systemId === sys.id && (!o.genderOnly || o.genderOnly === gender)
            );
            const isSystemVisible = visibleSystems.has(sys.id);
            const isExpanded = expanded[sys.id];

            return (
              <div key={sys.id} className="system-group">
                <div className={`system-row ${!isSystemVisible ? 'is-muted' : ''}`}>
                  <button
                    type="button"
                    className="system-expand-btn"
                    onClick={() => toggleExpand(sys.id)}
                  >
                    {sysOrgans.length > 0 ? (
                      isExpanded ? (
                        <ChevronDown size={14} />
                      ) : (
                        <ChevronRight size={14} />
                      )
                    ) : (
                      <span style={{ width: 14, display: 'inline-block' }} />
                    )}
                    <span className="system-color-dot" style={{ backgroundColor: sys.color }} />
                    <span className="system-name">
                      {sys.id === 'reproductive'
                        ? gender === 'male'
                          ? '生殖系统（男）'
                          : '生殖系统（女）'
                        : sys.name}
                    </span>
                    <span className="system-count">
                      {sys.id === 'skeletal' ? '277 骨' : sysOrgans.length}
                    </span>
                  </button>
                  <button
                    id={`toggle-system-${sys.id}`}
                    type="button"
                    className="icon-btn subtle"
                    onClick={() => onToggleSystem(sys.id)}
                    title={isSystemVisible ? `隐藏${sys.name}` : `显示${sys.name}`}
                    aria-label={isSystemVisible ? `隐藏${sys.name}` : `显示${sys.name}`}
                  >
                    {isSystemVisible ? <Eye size={14} /> : <EyeOff size={14} />}
                  </button>
                </div>

                {isExpanded && sysOrgans.length > 0 && (
                  <div className="organ-list">
                    {sysOrgans.map((organ) => {
                      const isSelected = selectedOrganId === organ.id;
                      const isAIHighlighted = highlightedOrganIds.includes(organ.id);
                      const isHidden = hiddenOrganIds.has(organ.id) || !isSystemVisible;

                      return (
                        <div
                          key={organ.id}
                          className={`organ-row ${isSelected ? 'is-selected' : ''} ${
                            isAIHighlighted ? 'is-ai-highlighted' : ''
                          } ${isHidden ? 'is-hidden' : ''}`}
                        >
                          <button
                            type="button"
                            className="organ-select-btn"
                            onClick={() => {
                              onSelectOrgan(organ.id);
                              onCloseMobile();
                            }}
                          >
                            <span
                              className="organ-mini-dot"
                              style={{ backgroundColor: organ.color }}
                            />
                            <span className="organ-label-zh">{organ.name}</span>
                            {isAIHighlighted && <span className="ai-mini-badge">AI</span>}
                          </button>
                          <button
                            type="button"
                            className="icon-btn organ-eye-btn"
                            onClick={() => onToggleOrganHidden(organ.id)}
                            title={hiddenOrganIds.has(organ.id) ? '显示此器官' : '隐藏此器官'}
                            aria-label={hiddenOrganIds.has(organ.id) ? '显示此器官' : '隐藏此器官'}
                          >
                            {hiddenOrganIds.has(organ.id) ? (
                              <EyeOff size={13} />
                            ) : (
                              <Eye size={13} />
                            )}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        <div className="sidebar-footer-credit">
          3D 数据源：BodyParts3D / Z-Anatomy (CC BY-SA 4.0)
        </div>
      </aside>
    </>
  );
}
