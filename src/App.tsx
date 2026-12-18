import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { Cpu, HelpCircle, Menu, Sparkles } from 'lucide-react';
import { AnatomyViewport, type AnatomyViewportHandle } from './components/AnatomyViewport';
import { AISettingsModal } from './components/AISettingsModal';
import { DetailPanel } from './components/DetailPanel';
import { HelpModal } from './components/HelpModal';
import { SearchBar } from './components/SearchBar';
import { SpecimenModal } from './components/SpecimenModal';
import { SystemSidebar } from './components/SystemSidebar';
import { ViewControls } from './components/ViewControls';
import { ORGANS, ORGAN_MAP } from './data/organs';
import { createAIProvider, loadAIConfig, saveAIConfig } from './services/aiProvider';
import type { SceneVisualState, SelectPayload } from './three/AnatomyScene';
import type {
  AIConfig,
  BodySystemId,
  SelectedStructure,
  SymptomAnalysisResult,
  ViewPresetId,
} from './types/anatomy';
import { buildSelectedStructure } from './utils/anatomyTranslator';

const DEFAULT_VISIBLE_SYSTEMS = new Set<BodySystemId>([
  'circulatory',
  'respiratory',
  'digestive',
  'urinary',
  'skeletal',
]);

export default function App() {
  const viewportRef = useRef<AnatomyViewportHandle | null>(null);

  const [selectedStructure, setSelectedStructure] = useState<SelectedStructure | null>(null);
  const [highlightedOrganIds, setHighlightedOrganIds] = useState<string[]>([]);
  const [isolatedOrganId, setIsolatedOrganId] = useState<string | null>(null);
  const [hiddenOrganIds, setHiddenOrganIds] = useState<Set<string>>(() => new Set());
  const [visibleSystems, setVisibleSystems] = useState<Set<BodySystemId>>(
    () => new Set(DEFAULT_VISIBLE_SYSTEMS)
  );
  const [skeletonOpacity, setSkeletonOpacity] = useState(0.22);
  const [showLabels, setShowLabels] = useState(false);

  // 高精器官/血管壁特写实验室状态
  const [specimenOpen, setSpecimenOpen] = useState(false);
  const [clonedRealGroup, setClonedRealGroup] = useState<THREE.Group | null>(null);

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

  useEffect(() => {
    const timer = window.setTimeout(() => setShowQuickHint(false), 8500);
    return () => window.clearTimeout(timer);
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

  const openSpecimenForStructure = useCallback((structure: SelectedStructure) => {
    const cloned =
      viewportRef.current?.cloneStructureForCloseup(
        structure.rawMeshName,
        structure.organ?.id ?? null
      ) ?? null;
    setClonedRealGroup(cloned);
    setSpecimenOpen(true);
  }, []);

  const handleSelectOrganById = useCallback(
    (organId: string, shouldFly = true) => {
      const organ = ORGAN_MAP[organId];
      if (!organ) return;

      ensureOrganVisible(organId);
      const structure: SelectedStructure = {
        organ,
        rawMeshName: organ.englishName,
        displayName: organ.name,
        glbLayer: organ.glbLayer,
        specimenType: organ.specimenType,
        description: organ.summary,
        tissueLayers: organ.tissueLayers,
      };
      setSelectedStructure(structure);
      setDetailTab('organ');
      setShowQuickHint(false);

      if (shouldFly) {
        // 略微延迟以便按需加载或可见性更新生效后飞入准确包围盒
        window.setTimeout(() => {
          viewportRef.current?.flyToOrgan(organId);
        }, 60);
      }

      try {
        const url = new URL(window.location.href);
        url.searchParams.set('organ', organId);
        window.history.replaceState({}, '', url.toString());
      } catch {
        // ignore
      }
    },
    [ensureOrganVisible]
  );

  // 支持 URL 参数直达指定器官（如 /?organ=aorta 或 /?organ=heart）
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const organParam = params.get('organ');
    if (organParam && ORGAN_MAP[organParam]) {
      handleSelectOrganById(organParam, true);
    }
  }, [handleSelectOrganById]);

  const handleCanvasSelect = useCallback(
    (payload: SelectPayload | null) => {
      if (!payload) {
        setSelectedStructure(null);
        setIsolatedOrganId(null);
        return;
      }

      const structure = buildSelectedStructure(payload.rawMeshName, payload.glbLayer);
      if (structure.organ) {
        ensureOrganVisible(structure.organ.id);
      }
      setSelectedStructure(structure);
      setDetailTab('organ');
      setShowQuickHint(false);

      // 选中任意组织或血管时，平滑放大聚焦到该真实结构
      if (structure.organ) {
        viewportRef.current?.flyToOrgan(structure.organ.id);
      } else {
        viewportRef.current?.flyToRawMesh(payload.rawMeshName);
      }
    },
    [ensureOrganVisible]
  );

  const handleCanvasDoubleClick = useCallback(
    (payload: SelectPayload) => {
      const structure = buildSelectedStructure(payload.rawMeshName, payload.glbLayer);
      setSelectedStructure(structure);
      setDetailTab('organ');
      openSpecimenForStructure(structure);
    },
    [openSpecimenForStructure]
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
        setSelectedStructure(null);

        if (recommendedIds.length > 0) {
          window.setTimeout(() => {
            viewportRef.current?.flyToOrgan(recommendedIds[0]);
          }, 80);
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
    setSelectedStructure(null);
    setIsolatedOrganId(null);
    setHighlightedOrganIds(ids);
    viewportRef.current?.flyToPreset('default');
  }, [aiResult, ensureOrganVisible]);

  const handleCloseDetail = useCallback(() => {
    setSelectedStructure(null);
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
    setSelectedStructure((prev) => (prev?.organ?.id === organId ? null : prev));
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
    setVisibleSystems(new Set(DEFAULT_VISIBLE_SYSTEMS));
    setHiddenOrganIds(new Set());
    setIsolatedOrganId(null);
    setHighlightedOrganIds([]);
    setSkeletonOpacity(0.22);
  }, []);

  const handleSelectPreset = useCallback((preset: ViewPresetId) => {
    viewportRef.current?.flyToPreset(preset);
  }, []);

  const handleSaveAIConfig = useCallback((next: AIConfig) => {
    setAIConfig(next);
    saveAIConfig(next);
  }, []);

  const selectedOrganId = selectedStructure?.organ?.id ?? null;
  const selectedRawMeshName = selectedStructure && !selectedStructure.organ
    ? selectedStructure.rawMeshName
    : null;

  const visualState: SceneVisualState = useMemo(
    () => ({
      selectedOrganId,
      selectedRawMeshName,
      highlightedOrganIds,
      isolatedOrganId,
      hiddenOrganIds,
      visibleSystems,
      skeletonOpacity,
      showLabels,
    }),
    [
      selectedOrganId,
      selectedRawMeshName,
      highlightedOrganIds,
      isolatedOrganId,
      hiddenOrganIds,
      visibleSystems,
      skeletonOpacity,
      showLabels,
    ]
  );

  const hasDetailOpen = Boolean(selectedStructure || aiResult || aiError || isAnalyzing);

  return (
    <div className={`app-shell ${hasDetailOpen ? 'has-detail-open' : ''}`}>
      {/* 全屏底层真实 BodyParts3D 人体器官与血管 3D 画布 */}
      <AnatomyViewport
        ref={viewportRef}
        visualState={visualState}
        paused={specimenOpen}
        onSelectStructure={handleCanvasSelect}
        onDoubleClickStructure={handleCanvasDoubleClick}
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
            <span className="brand-sub">Real Anatomy · Vessels & Micro-View</span>
          </div>
        </div>

        <SearchBar
          onSelectOrgan={(id) => handleSelectOrganById(id, true)}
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

      {/* 左侧（移动端抽屉）6 大真实生理系统与图层管理 */}
      <SystemSidebar
        open={mobileSidebarOpen}
        onCloseMobile={() => setMobileSidebarOpen(false)}
        selectedOrganId={selectedOrganId}
        highlightedOrganIds={highlightedOrganIds}
        isolatedOrganId={isolatedOrganId}
        hiddenOrganIds={hiddenOrganIds}
        visibleSystems={visibleSystems}
        skeletonOpacity={skeletonOpacity}
        onSelectOrgan={(id) => handleSelectOrganById(id, true)}
        onToggleSystem={handleToggleSystem}
        onToggleOrganHidden={handleToggleOrganHidden}
        onChangeSkeletonOpacity={setSkeletonOpacity}
        onRestoreAll={handleRestoreAll}
      />

      {/* 右侧（移动端底部抽屉）真实组织/器官详情 & AI 症状分析结果 */}
      <DetailPanel
        selectedStructure={selectedStructure}
        aiResult={aiResult}
        aiError={aiError}
        isAnalyzing={isAnalyzing}
        activeTab={detailTab}
        isolatedOrganId={isolatedOrganId}
        onSwitchTab={setDetailTab}
        onClose={handleCloseDetail}
        onFocusStructure={() => {
          if (!selectedStructure) return;
          if (selectedStructure.organ) {
            viewportRef.current?.flyToOrgan(selectedStructure.organ.id);
          } else {
            viewportRef.current?.flyToRawMesh(selectedStructure.rawMeshName);
          }
        }}
        onSelectOrgan={(id) => handleSelectOrganById(id, true)}
        onToggleIsolate={handleToggleIsolate}
        onHideOrgan={handleToggleOrganHidden}
        onHighlightAllAIOrgans={handleHighlightAllAIOrgans}
        onOpenSpecimen={() => {
          if (selectedStructure) {
            openSpecimenForStructure(selectedStructure);
          }
        }}
        onOpenAISettings={() => setAISettingsOpen(true)}
      />

      {/* 首次进入轻量操作提示条 */}
      {showQuickHint && !selectedStructure && !aiResult && (
        <div className="quick-hint-toast" onClick={() => setShowQuickHint(false)}>
          <Sparkles size={14} className="accent-icon" />
          <span>点击任意器官/血管自动放大聚焦 · 双击或点右侧按钮进入精细剖面与血管壁特写</span>
        </div>
      )}

      {/* 底部居中视角控制条 */}
      <ViewControls
        showLabels={showLabels}
        onSelectPreset={handleSelectPreset}
        onToggleLabels={() => setShowLabels((v) => !v)}
      />

      {/* 高精器官剖面 / 血管壁特写实验室 */}
      <SpecimenModal
        open={specimenOpen}
        structure={selectedStructure}
        clonedRealGroup={clonedRealGroup}
        onClose={() => setSpecimenOpen(false)}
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
