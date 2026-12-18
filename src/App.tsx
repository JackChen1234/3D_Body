import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Cpu, HelpCircle, Menu, Sparkles } from 'lucide-react';
import { AnatomyViewport, type AnatomyViewportHandle } from './components/AnatomyViewport';
import { AISettingsModal } from './components/AISettingsModal';
import { DetailPanel } from './components/DetailPanel';
import { HelpModal } from './components/HelpModal';
import { SearchBar } from './components/SearchBar';
import { SystemSidebar } from './components/SystemSidebar';
import { ViewControls } from './components/ViewControls';
import { BODY_SYSTEMS, ORGANS, ORGAN_MAP } from './data/organs';
import { createAIProvider, loadAIConfig, saveAIConfig } from './services/aiProvider';
import type { SceneVisualState } from './three/AnatomyScene';
import type {
  AIConfig,
  BodySystemId,
  SymptomAnalysisResult,
  ViewPresetId,
} from './types/anatomy';

const ALL_SYSTEM_IDS = new Set<BodySystemId>(BODY_SYSTEMS.map((s) => s.id));

export default function App() {
  const viewportRef = useRef<AnatomyViewportHandle | null>(null);

  const [selectedOrganId, setSelectedOrganId] = useState<string | null>(null);
  const [highlightedOrganIds, setHighlightedOrganIds] = useState<string[]>([]);
  const [isolatedOrganId, setIsolatedOrganId] = useState<string | null>(null);
  const [hiddenOrganIds, setHiddenOrganIds] = useState<Set<string>>(() => new Set());
  const [visibleSystems, setVisibleSystems] = useState<Set<BodySystemId>>(
    () => new Set(ALL_SYSTEM_IDS)
  );
  const [shellOpacity, setShellOpacity] = useState(0.22);
  const [showLabels, setShowLabels] = useState(false);

  // 双端侧边栏与弹窗状态
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [aiSettingsOpen, setAISettingsOpen] = useState(false);
  const [showQuickHint, setShowQuickHint] = useState(true);

  // AI 症状分析状态
  const [aiConfig, setAIConfig] = useState<AIConfig>(() => loadAIConfig());
  const [aiResult, setAIResult] = useState<SymptomAnalysisResult | null>(null);
  const [aiError, setAIError] = useState<string | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [detailTab, setDetailTab] = useState<'organ' | 'ai'>('organ');

  const aiProvider = useMemo(() => createAIProvider(aiConfig), [aiConfig]);

  // 自动隐藏首次操作轻量提示
  useEffect(() => {
    const timer = window.setTimeout(() => setShowQuickHint(false), 7500);
    return () => window.clearTimeout(timer);
  }, []);

  // 支持 URL 参数直达指定器官（如 /?organ=heart）
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const organParam = params.get('organ');
    if (organParam && ORGAN_MAP[organParam]) {
      setSelectedOrganId(organParam);
      setDetailTab('organ');
      window.setTimeout(() => {
        viewportRef.current?.flyToOrgan(organParam);
      }, 300);
    }
  }, []);

  const ensureOrganVisible = useCallback((organId: string) => {
    const organ = ORGAN_MAP[organId];
    if (!organ) return;

    setIsolatedOrganId((prev) => (prev && prev !== organId ? null : prev));
    setHiddenOrganIds((prev) => {
      if (!prev.has(organId)) return prev;
      const next = new Set(prev);
      next.delete(organId);
      return next;
    });
    setVisibleSystems((prev) => {
      if (prev.has(organ.systemId)) return prev;
      const next = new Set(prev);
      next.add(organ.systemId);
      return next;
    });
  }, []);

  const handleSelectAndFocusOrgan = useCallback(
    (organId: string | null, shouldFly = true) => {
      if (!organId) {
        setSelectedOrganId(null);
        setIsolatedOrganId(null);
        return;
      }
      ensureOrganVisible(organId);
      setSelectedOrganId(organId);
      setDetailTab('organ');
      setShowQuickHint(false);
      if (shouldFly) {
        viewportRef.current?.flyToOrgan(organId);
      }

      // 同步更新 URL 查询参数，方便复制分享
      try {
        const url = new URL(window.location.href);
        url.searchParams.set('organ', organId);
        window.history.replaceState({}, '', url.toString());
      } catch {
        // 忽略受限环境 history 修改失败
      }
    },
    [ensureOrganVisible]
  );

  const handleCanvasSelect = useCallback(
    (organId: string | null) => {
      if (!organId) {
        // 点击画布空白处：取消单器官选中；若正在看 AI 报告则保留报告，否则关闭面板
        setSelectedOrganId(null);
        setIsolatedOrganId(null);
        return;
      }
      handleSelectAndFocusOrgan(organId, false);
    },
    [handleSelectAndFocusOrgan]
  );

  const handleAnalyzeSymptom = useCallback(
    async (query: string) => {
      setShowQuickHint(false);
      setIsAnalyzing(true);
      setAIError(null);
      setDetailTab('ai');
      setIsolatedOrganId(null);

      try {
        const result = await aiProvider.analyze(query, ORGANS);
        setAIResult(result);

        const recommendedIds = result.relatedOrgans.map((r) => r.organId);
        recommendedIds.forEach((id) => ensureOrganVisible(id));
        setHighlightedOrganIds(recommendedIds);
        setSelectedOrganId(null);

        // 若有高相关器官，自动平滑飞行至最核心的第一个关联器官视角
        if (recommendedIds.length > 0) {
          viewportRef.current?.flyToOrgan(recommendedIds[0]);
        }
      } catch (err) {
        const message = err instanceof Error ? err.message : '分析请求失败，请稍后重试。';
        setAIError(message);
      } finally {
        setIsAnalyzing(false);
      }
    },
    [aiProvider, ensureOrganVisible]
  );

  const handleHighlightAllAIOrgans = useCallback(() => {
    if (!aiResult) return;
    const ids = aiResult.relatedOrgans.map((r) => r.organId);
    ids.forEach((id) => ensureOrganVisible(id));
    setSelectedOrganId(null);
    setIsolatedOrganId(null);
    setHighlightedOrganIds(ids);
    viewportRef.current?.flyToPreset('default');
  }, [aiResult, ensureOrganVisible]);

  const handleCloseDetail = useCallback(() => {
    setSelectedOrganId(null);
    setIsolatedOrganId(null);
    setHighlightedOrganIds([]);
    setAIResult(null);
    setAIError(null);
    try {
      const url = new URL(window.location.href);
      url.searchParams.delete('organ');
      window.history.replaceState({}, '', url.toString());
    } catch {
      // ignore
    }
  }, []);

  const handleToggleSystem = useCallback((systemId: BodySystemId) => {
    setIsolatedOrganId(null);
    setVisibleSystems((prev) => {
      const next = new Set(prev);
      if (next.has(systemId)) {
        next.delete(systemId);
      } else {
        next.add(systemId);
      }
      return next;
    });
  }, []);

  const handleToggleOrganHidden = useCallback((organId: string) => {
    setIsolatedOrganId(null);
    setHiddenOrganIds((prev) => {
      const next = new Set(prev);
      if (next.has(organId)) {
        next.delete(organId);
      } else {
        next.add(organId);
      }
      return next;
    });
    setSelectedOrganId((prev) => (prev === organId ? null : prev));
  }, []);

  const handleToggleIsolate = useCallback((organId: string) => {
    setIsolatedOrganId((prev) => {
      const next = prev === organId ? null : organId;
      if (next) {
        viewportRef.current?.flyToOrgan(organId);
      }
      return next;
    });
  }, []);

  const handleRestoreAll = useCallback(() => {
    setVisibleSystems(new Set(ALL_SYSTEM_IDS));
    setHiddenOrganIds(new Set());
    setIsolatedOrganId(null);
    setHighlightedOrganIds([]);
    setShellOpacity(0.22);
  }, []);

  const handleSelectPreset = useCallback((preset: ViewPresetId) => {
    viewportRef.current?.flyToPreset(preset);
  }, []);

  const handleSaveAIConfig = useCallback((next: AIConfig) => {
    setAIConfig(next);
    saveAIConfig(next);
  }, []);

  const visualState: SceneVisualState = useMemo(
    () => ({
      selectedOrganId,
      highlightedOrganIds,
      isolatedOrganId,
      hiddenOrganIds,
      visibleSystems,
      shellOpacity,
      showLabels,
    }),
    [
      selectedOrganId,
      highlightedOrganIds,
      isolatedOrganId,
      hiddenOrganIds,
      visibleSystems,
      shellOpacity,
      showLabels,
    ]
  );

  const selectedOrgan = selectedOrganId ? ORGAN_MAP[selectedOrganId] ?? null : null;
  const hasDetailOpen = Boolean(selectedOrgan || aiResult || aiError || isAnalyzing);

  return (
    <div className={`app-shell ${hasDetailOpen ? 'has-detail-open' : ''}`}>
      {/* 全屏底层 3D 人体器官交互画布 */}
      <AnatomyViewport
        ref={viewportRef}
        visualState={visualState}
        onSelectOrgan={handleCanvasSelect}
      />

      {/* 顶部悬浮导航与融合搜索栏 */}
      <header className="top-bar">
        <div className="brand-cluster">
          <button
            id="mobile-menu-btn"
            type="button"
            className="icon-btn mobile-only"
            onClick={() => setMobileSidebarOpen(true)}
            aria-label="打开生理系统目录"
          >
            <Menu size={18} />
          </button>
          <div className="brand-title-wrap">
            <h1 className="brand-title">3D 人体器官图谱</h1>
            <span className="brand-sub">Anatomical Atlas · AI Ready</span>
          </div>
        </div>

        <SearchBar
          onSelectOrgan={(id) => handleSelectAndFocusOrgan(id, true)}
          onAnalyzeSymptom={handleAnalyzeSymptom}
          isAnalyzing={isAnalyzing}
          aiModeLabel={aiConfig.mode === 'openai-compatible' ? aiConfig.model : '内置演示引擎'}
        />

        <div className="top-actions">
          <button
            id="open-ai-settings-btn"
            type="button"
            className={`tool-pill-btn ${
              aiConfig.mode === 'openai-compatible' ? 'is-connected' : ''
            }`}
            onClick={() => setAISettingsOpen(true)}
            title="配置外部大模型（OpenAI / DeepSeek / 通义千问等）"
          >
            <Cpu size={15} />
            <span className="desktop-only-text">
              {aiConfig.mode === 'openai-compatible' ? aiConfig.model : 'AI 模型'}
            </span>
          </button>

          <button
            id="open-help-btn"
            type="button"
            className="icon-btn"
            onClick={() => setHelpOpen(true)}
            title="交互操作指引"
            aria-label="交互操作指引"
          >
            <HelpCircle size={17} />
          </button>
        </div>
      </header>

      {/* 左侧（移动端抽屉）生理系统与图层管理 */}
      <SystemSidebar
        open={mobileSidebarOpen}
        onCloseMobile={() => setMobileSidebarOpen(false)}
        selectedOrganId={selectedOrganId}
        highlightedOrganIds={highlightedOrganIds}
        isolatedOrganId={isolatedOrganId}
        hiddenOrganIds={hiddenOrganIds}
        visibleSystems={visibleSystems}
        shellOpacity={shellOpacity}
        onSelectOrgan={(id) => handleSelectAndFocusOrgan(id, true)}
        onToggleSystem={handleToggleSystem}
        onToggleOrganHidden={handleToggleOrganHidden}
        onChangeShellOpacity={setShellOpacity}
        onRestoreAll={handleRestoreAll}
      />

      {/* 右侧（移动端底部抽屉）器官科普详情 & AI 症状分析结果 */}
      <DetailPanel
        selectedOrgan={selectedOrgan}
        aiResult={aiResult}
        aiError={aiError}
        isAnalyzing={isAnalyzing}
        activeTab={detailTab}
        isolatedOrganId={isolatedOrganId}
        onSwitchTab={setDetailTab}
        onClose={handleCloseDetail}
        onFocusOrgan={(id) => viewportRef.current?.flyToOrgan(id)}
        onSelectOrgan={(id) => handleSelectAndFocusOrgan(id, true)}
        onToggleIsolate={handleToggleIsolate}
        onHideOrgan={handleToggleOrganHidden}
        onHighlightAllAIOrgans={handleHighlightAllAIOrgans}
        onOpenAISettings={() => setAISettingsOpen(true)}
      />

      {/* 首次进入轻量操作提示条 */}
      {showQuickHint && !selectedOrgan && !aiResult && (
        <div className="quick-hint-toast" onClick={() => setShowQuickHint(false)}>
          <Sparkles size={14} className="accent-icon" />
          <span>左键旋转 · 滚轮缩放 · 点击器官看科普 · 顶部可搜“哪里痛”由 AI 定位器官</span>
        </div>
      )}

      {/* 底部居中视角控制条 */}
      <ViewControls
        showLabels={showLabels}
        onSelectPreset={handleSelectPreset}
        onToggleLabels={() => setShowLabels((v) => !v)}
      />

      {/* 弹窗：外部大模型配置 & 操作指引 */}
      <AISettingsModal
        open={aiSettingsOpen}
        config={aiConfig}
        onSave={handleSaveAIConfig}
        onClose={() => setAISettingsOpen(false)}
      />
      <HelpModal open={helpOpen} onClose={() => setHelpOpen(false)} />
    </div>
  );
}
