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
  Layers,
  Lightbulb,
  MapPin,
  Microscope,
  Sparkles,
  X,
} from 'lucide-react';
import { ORGAN_MAP } from '../data/organs';
import type { SelectedStructure, SymptomAnalysisResult } from '../types/anatomy';

interface DetailPanelProps {
  selectedStructure: SelectedStructure | null;
  aiResult: SymptomAnalysisResult | null;
  aiError: string | null;
  isAnalyzing: boolean;
  activeTab: 'organ' | 'ai';
  isolatedOrganId: string | null;
  onSwitchTab: (tab: 'organ' | 'ai') => void;
  onClose: () => void;
  onFocusStructure: () => void;
  onSelectOrgan: (organId: string) => void;
  onToggleIsolate: (organId: string) => void;
  onHideOrgan: (organId: string) => void;
  onHighlightAllAIOrgans: () => void;
  onOpenSpecimen: () => void;
  onOpenAISettings: () => void;
}

export function DetailPanel({
  selectedStructure,
  aiResult,
  aiError,
  isAnalyzing,
  activeTab,
  isolatedOrganId,
  onSwitchTab,
  onClose,
  onFocusStructure,
  onSelectOrgan,
  onToggleIsolate,
  onHideOrgan,
  onHighlightAllAIOrgans,
  onOpenSpecimen,
  onOpenAISettings,
}: DetailPanelProps) {
  const [mobileExpanded, setMobileExpanded] = useState(false);

  const hasContent = Boolean(selectedStructure || aiResult || aiError || isAnalyzing);
  if (!hasContent) return null;

  const showingAI = activeTab === 'ai' && (isAnalyzing || aiResult || aiError);
  const organ = selectedStructure?.organ ?? null;
  const isIsolated = organ ? isolatedOrganId === organ.id : false;

  const specimenBtnLabel =
    selectedStructure?.specimenType === 'artery'
      ? '放大查看动脉三层血管壁与血流'
      : selectedStructure?.specimenType === 'vein'
      ? '放大查看静脉血管壁与静脉瓣'
      : selectedStructure?.specimenType === 'heart'
      ? '放大查看心脏四腔室剖面特写'
      : selectedStructure?.specimenType === 'kidney'
      ? '放大查看肾脏冠状剖面与肾盂'
      : selectedStructure?.specimenType === 'lung'
      ? '放大查看肺泡囊与毛细血管网'
      : selectedStructure?.specimenType === 'liver'
      ? '放大查看肝小叶与门管三联管'
      : selectedStructure?.specimenType === 'stomach'
      ? '放大查看胃壁四层与黏膜皱襞'
      : selectedStructure?.specimenType === 'intestine'
      ? '放大查看小肠绒毛与微血管网'
      : selectedStructure?.specimenType === 'brain'
      ? '放大查看脑皮层灰白质与微血管'
      : selectedStructure?.specimenType === 'uterus'
      ? '放大查看子宫三层剖面与卵巢卵泡'
      : selectedStructure?.specimenType === 'prostate'
      ? '放大查看前列腺剖面与尿道结构'
      : '放大检视真实 3D 精细模型';

  return (
    <section
      id="detail-panel"
      className={`detail-panel ${mobileExpanded ? 'is-expanded-mobile' : ''}`}
      aria-label={showingAI ? 'AI 症状分析结果' : '器官与组织科普详情'}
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
          {aiResult && selectedStructure && activeTab === 'organ' && (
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
          ) : selectedStructure ? (
            <span className="detail-system-pill">
              <span
                className="detail-system-dot"
                style={{
                  backgroundColor:
                    organ?.color ??
                    (selectedStructure.glbLayer === 'vascular' ? '#dc5b5b' : '#2dd4bf'),
                }}
              />
              {organ?.systemName ??
                (selectedStructure.glbLayer === 'vascular'
                  ? '循环与血管系统'
                  : selectedStructure.glbLayer === 'nervous'
                  ? '神经系统'
                  : selectedStructure.glbLayer === 'skeleton'
                  ? '骨骼系统'
                  : '精细内脏组织')}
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

                <div className="detail-block">
                  <h3 className="block-title">综合分析总结</h3>
                  <p className="block-text">{aiResult.summary}</p>
                </div>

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
                        const recOrgan = ORGAN_MAP[rec.organId];
                        if (!recOrgan) return null;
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
                                  style={{ backgroundColor: recOrgan.color }}
                                />
                                <span>{recOrgan.name}</span>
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

                <div className="detail-block">
                  <h3 className="block-title">日常观察与缓解建议</h3>
                  <p className="block-text">{aiResult.careTips}</p>
                </div>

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
        ) : selectedStructure ? (
          <div className="organ-detail-body">
            {/* 标题区 */}
            <div className="organ-hero">
              <h2 className="organ-title">{selectedStructure.displayName}</h2>
              <div className="organ-subtitle">
                {organ ? (
                  <>
                    {organ.englishName} · <em>{organ.latinName}</em>
                  </>
                ) : (
                  <em>{selectedStructure.rawMeshName}</em>
                )}
              </div>
              <p className="organ-summary">{selectedStructure.description}</p>
            </div>

            {/* 核心亮点入口：一键放大进入高精 3D 剖面 / 血管壁特写实验室 */}
            <button
              id="open-specimen-btn"
              type="button"
              className="btn-specimen-cta"
              onClick={onOpenSpecimen}
            >
              <Microscope size={16} />
              <span>{specimenBtnLabel}</span>
            </button>

            {/* 快捷 3D 操作栏 */}
            <div className="organ-action-row">
              <button
                type="button"
                className="action-pill"
                onClick={onFocusStructure}
              >
                <Crosshair size={14} />
                <span>聚焦视角</span>
              </button>
              {organ && (
                <>
                  <button
                    type="button"
                    className={`action-pill ${isIsolated ? 'is-active' : ''}`}
                    onClick={() => onToggleIsolate(organ.id)}
                  >
                    <Focus size={14} />
                    <span>{isIsolated ? '退出单独查看' : '单独查看'}</span>
                  </button>
                  <button
                    type="button"
                    className="action-pill"
                    onClick={() => onHideOrgan(organ.id)}
                  >
                    {isIsolated ? <Eye size={14} /> : <EyeOff size={14} />}
                    <span>隐藏此器官</span>
                  </button>
                </>
              )}
            </div>

            {/* 组织分层与微观结构预览 */}
            {selectedStructure.tissueLayers.length > 0 && (
              <div className="detail-block">
                <h3 className="block-title">
                  <Layers size={13} />
                  <span>微观组织分层结构</span>
                </h3>
                <div className="mini-layer-list">
                  {selectedStructure.tissueLayers.map((layer) => (
                    <div key={layer.name} className="mini-layer-item">
                      <span
                        className="tissue-swatch"
                        style={{ backgroundColor: layer.color }}
                      />
                      <div>
                        <div className="mini-layer-name">{layer.name}</div>
                        <div className="mini-layer-desc">{layer.description}</div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* 仅核心知识库条目包含完整解剖档案/功能/护养/冷知识 */}
            {organ && (
              <>
                <div className="detail-block">
                  <h3 className="block-title">
                    <MapPin size={13} />
                    <span>解剖位置与参数</span>
                  </h3>
                  <p className="block-text">{organ.location}</p>
                  <div className="metrics-grid">
                    <div className="metric-item">
                      <span className="metric-label">形态尺寸</span>
                      <span className="metric-value">{organ.metrics.size}</span>
                    </div>
                    <div className="metric-item">
                      <span className="metric-label">参考参数</span>
                      <span className="metric-value">{organ.metrics.weight}</span>
                    </div>
                  </div>
                </div>

                <div className="detail-block">
                  <h3 className="block-title">核心生理功能</h3>
                  <ul className="bullet-list">
                    {organ.functions.map((fn, idx) => (
                      <li key={idx}>{fn}</li>
                    ))}
                  </ul>
                </div>

                {organ.relatedOrgans.length > 0 && (
                  <div className="detail-block">
                    <h3 className="block-title">毗邻与协同结构</h3>
                    <div className="related-chip-row">
                      {organ.relatedOrgans.map((relId) => {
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

                <div className="detail-block">
                  <h3 className="block-title">
                    <HeartPulse size={13} />
                    <span>健康护养贴士</span>
                  </h3>
                  <p className="block-text">{organ.healthTips}</p>
                </div>

                <div className="funfact-box">
                  <div className="funfact-header">
                    <Lightbulb size={14} />
                    <span>趣味冷知识</span>
                  </div>
                  <p>{organ.funFact}</p>
                </div>
              </>
            )}

            <p className="disclaimer-note">
              3D 解剖数据源自 BodyParts3D / Z-Anatomy (CC BY-SA 4.0)，内容仅供医学科普与学习参考，不作为临床诊断依据。
            </p>
          </div>
        ) : null}
      </div>
    </section>
  );
}
