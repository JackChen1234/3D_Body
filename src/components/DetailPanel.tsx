import { useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ChevronDown,
  ChevronUp,
  Crosshair,
  Eye,
  EyeOff,
  Focus,
  HeartPulse,
  Lightbulb,
  MapPin,
  Sparkles,
  X,
} from 'lucide-react';
import { ORGAN_MAP } from '../data/organs';
import type { OrganData, SymptomAnalysisResult } from '../types/anatomy';

interface DetailPanelProps {
  selectedOrgan: OrganData | null;
  aiResult: SymptomAnalysisResult | null;
  aiError: string | null;
  isAnalyzing: boolean;
  activeTab: 'organ' | 'ai';
  isolatedOrganId: string | null;
  onSwitchTab: (tab: 'organ' | 'ai') => void;
  onClose: () => void;
  onFocusOrgan: (organId: string) => void;
  onSelectOrgan: (organId: string) => void;
  onToggleIsolate: (organId: string) => void;
  onHideOrgan: (organId: string) => void;
  onHighlightAllAIOrgans: () => void;
  onOpenAISettings: () => void;
}

export function DetailPanel({
  selectedOrgan,
  aiResult,
  aiError,
  isAnalyzing,
  activeTab,
  isolatedOrganId,
  onSwitchTab,
  onClose,
  onFocusOrgan,
  onSelectOrgan,
  onToggleIsolate,
  onHideOrgan,
  onHighlightAllAIOrgans,
  onOpenAISettings,
}: DetailPanelProps) {
  const [mobileExpanded, setMobileExpanded] = useState(false);

  const hasContent = Boolean(selectedOrgan || aiResult || aiError || isAnalyzing);
  if (!hasContent) return null;

  const showingAI = activeTab === 'ai' && (isAnalyzing || aiResult || aiError);
  const isIsolated = selectedOrgan ? isolatedOrganId === selectedOrgan.id : false;

  return (
    <section
      id="detail-panel"
      className={`detail-panel ${mobileExpanded ? 'is-expanded-mobile' : ''}`}
      aria-label={showingAI ? 'AI 症状分析结果' : '器官科普详情'}
    >
      {/* 移动端顶部上拉手柄 */}
      <button
        type="button"
        className="mobile-sheet-handle"
        onClick={() => setMobileExpanded((v) => !v)}
        aria-label={mobileExpanded ? '收起详情面板' : '展开详情面板'}
      >
        <span className="sheet-grabber" />
        <span className="sheet-handle-hint">
          {mobileExpanded ? (
            <>
              <ChevronDown size={13} /> 收起面板
            </>
          ) : (
            <>
              <ChevronUp size={13} /> 展开完整内容
            </>
          )}
        </span>
      </button>

      {/* 顶部模式切换与关闭栏 */}
      <div className="detail-topbar">
        <div className="detail-tab-group">
          {aiResult && selectedOrgan && activeTab === 'organ' && (
            <button
              type="button"
              className="back-to-ai-btn"
              onClick={() => onSwitchTab('ai')}
            >
              <ArrowLeft size={13} />
              <span>返回 AI 分析</span>
            </button>
          )}
          {showingAI ? (
            <span className="detail-mode-label">
              <Sparkles size={14} className="accent-icon" />
              AI 智能症状分析
            </span>
          ) : selectedOrgan ? (
            <span className="detail-system-pill">
              <span
                className="detail-system-dot"
                style={{ backgroundColor: selectedOrgan.color }}
              />
              {selectedOrgan.systemName}
            </span>
          ) : null}
        </div>
        <button
          id="close-detail-panel-btn"
          type="button"
          className="icon-btn"
          onClick={onClose}
          aria-label="关闭详情面板"
        >
          <X size={16} />
        </button>
      </div>

      {/* 内容滚动区 */}
      <div className="detail-scroll">
        {showingAI ? (
          <div className="ai-panel-body">
            {isAnalyzing && (
              <div className="ai-loading-box">
                <div className="ai-spinner" />
                <div>
                  <div className="ai-loading-title">正在分析症状与解剖关联...</div>
                  <div className="ai-loading-sub">将为您总结可能原因并标注 3D 器官定位</div>
                </div>
              </div>
            )}

            {aiError && !isAnalyzing && (
              <div className="ai-error-box">
                <AlertTriangle size={16} />
                <div>
                  <div className="ai-error-title">外部大模型调用失败</div>
                  <p className="ai-error-desc">{aiError}</p>
                  <button
                    type="button"
                    className="inline-link-btn"
                    onClick={onOpenAISettings}
                  >
                    检查 AI 模型接口配置 →
                  </button>
                </div>
              </div>
            )}

            {aiResult && !isAnalyzing && (
              <>
                <div className="ai-query-quote">“{aiResult.query}”</div>
                <div className="ai-provider-meta">
                  <span>引擎：{aiResult.providerName}</span>
                  <button
                    type="button"
                    className="inline-link-btn"
                    onClick={onOpenAISettings}
                  >
                    切换外部大模型
                  </button>
                </div>

                {/* 问题分析总结 */}
                <div className="detail-block">
                  <h3 className="block-title">综合分析总结</h3>
                  <p className="block-text">{aiResult.summary}</p>
                </div>

                {/* 可点击定位的相关器官 */}
                {aiResult.relatedOrgans.length > 0 && (
                  <div className="detail-block">
                    <div className="block-title-row">
                      <h3 className="block-title">可能涉及的器官（点击定位）</h3>
                      {aiResult.relatedOrgans.length > 1 && (
                        <button
                          type="button"
                          className="inline-link-btn"
                          onClick={onHighlightAllAIOrgans}
                        >
                          全部高亮
                        </button>
                      )}
                    </div>
                    <div className="ai-organ-cards">
                      {aiResult.relatedOrgans.map((rec) => {
                        const organ = ORGAN_MAP[rec.organId];
                        if (!organ) return null;
                        return (
                          <button
                            key={rec.organId}
                            type="button"
                            className="ai-organ-card"
                            onClick={() => onSelectOrgan(rec.organId)}
                          >
                            <div className="ai-organ-card-top">
                              <div className="ai-organ-card-name">
                                <span
                                  className="organ-mini-dot"
                                  style={{ backgroundColor: organ.color }}
                                />
                                <span>{organ.name}</span>
                                <span
                                  className={`relevance-tag ${
                                    rec.relevance === 'high' ? 'is-high' : 'is-medium'
                                  }`}
                                >
                                  {rec.relevance === 'high' ? '高相关' : '可能相关'}
                                </span>
                              </div>
                              <span className="locate-cta">
                                <Crosshair size={13} /> 定位
                              </span>
                            </div>
                            <p className="ai-organ-card-reason">{rec.reason}</p>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* 可能原因归纳 */}
                {aiResult.possibleCauses.length > 0 && (
                  <div className="detail-block">
                    <h3 className="block-title">常见可能原因</h3>
                    <ul className="bullet-list">
                      {aiResult.possibleCauses.map((cause, idx) => (
                        <li key={idx}>{cause}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {/* 日常护理建议 */}
                <div className="detail-block">
                  <h3 className="block-title">日常观察与缓解建议</h3>
                  <p className="block-text">{aiResult.careTips}</p>
                </div>

                {/* 就医红旗警示 */}
                <div className="redflag-box">
                  <div className="redflag-header">
                    <AlertTriangle size={14} />
                    <span>就医警示信号</span>
                  </div>
                  <p>{aiResult.redFlags}</p>
                </div>

                <p className="disclaimer-note">{aiResult.disclaimer}</p>
              </>
            )}
          </div>
        ) : selectedOrgan ? (
          <div className="organ-detail-body">
            {/* 器官标题 */}
            <div className="organ-hero">
              <h2 className="organ-title">{selectedOrgan.name}</h2>
              <div className="organ-subtitle">
                {selectedOrgan.englishName} · <em>{selectedOrgan.latinName}</em>
              </div>
              <p className="organ-summary">{selectedOrgan.summary}</p>
            </div>

            {/* 快捷 3D 操作栏 */}
            <div className="organ-action-row">
              <button
                type="button"
                className="action-pill"
                onClick={() => onFocusOrgan(selectedOrgan.id)}
              >
                <Crosshair size={14} />
                <span>聚焦视角</span>
              </button>
              <button
                type="button"
                className={`action-pill ${isIsolated ? 'is-active' : ''}`}
                onClick={() => onToggleIsolate(selectedOrgan.id)}
              >
                <Focus size={14} />
                <span>{isIsolated ? '退出单独查看' : '单独查看'}</span>
              </button>
              <button
                type="button"
                className="action-pill"
                onClick={() => onHideOrgan(selectedOrgan.id)}
              >
                {isIsolated ? <Eye size={14} /> : <EyeOff size={14} />}
                <span>隐藏此器官</span>
              </button>
            </div>

            {/* 基础解剖档案 */}
            <div className="detail-block">
              <h3 className="block-title">
                <MapPin size={13} />
                <span>解剖位置与参数</span>
              </h3>
              <p className="block-text">{selectedOrgan.location}</p>
              <div className="metrics-grid">
                <div className="metric-item">
                  <span className="metric-label">形态尺寸</span>
                  <span className="metric-value">{selectedOrgan.metrics.size}</span>
                </div>
                <div className="metric-item">
                  <span className="metric-label">参考重量</span>
                  <span className="metric-value">{selectedOrgan.metrics.weight}</span>
                </div>
              </div>
            </div>

            {/* 核心功能 */}
            <div className="detail-block">
              <h3 className="block-title">核心生理功能</h3>
              <ul className="bullet-list">
                {selectedOrgan.functions.map((fn, idx) => (
                  <li key={idx}>{fn}</li>
                ))}
              </ul>
            </div>

            {/* 毗邻与协同器官 */}
            {selectedOrgan.relatedOrgans.length > 0 && (
              <div className="detail-block">
                <h3 className="block-title">毗邻与协同器官</h3>
                <div className="related-chip-row">
                  {selectedOrgan.relatedOrgans.map((relId) => {
                    const rel = ORGAN_MAP[relId];
                    if (!rel) return null;
                    return (
                      <button
                        key={relId}
                        type="button"
                        className="related-organ-chip"
                        onClick={() => onSelectOrgan(relId)}
                      >
                        <span
                          className="chip-dot"
                          style={{ backgroundColor: rel.color }}
                        />
                        <span>{rel.name}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* 健康护养贴士 */}
            <div className="detail-block">
              <h3 className="block-title">
                <HeartPulse size={13} />
                <span>健康护养贴士</span>
              </h3>
              <p className="block-text">{selectedOrgan.healthTips}</p>
            </div>

            {/* 趣味冷知识 */}
            <div className="funfact-box">
              <div className="funfact-header">
                <Lightbulb size={14} />
                <span>趣味冷知识</span>
              </div>
              <p>{selectedOrgan.funFact}</p>
            </div>

            <p className="disclaimer-note">
              内容仅供医学科普与解剖学习参考，不作为临床医疗诊断依据。
            </p>
          </div>
        ) : null}
      </div>
    </section>
  );
}
