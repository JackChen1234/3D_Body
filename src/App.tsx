import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { Cpu, HelpCircle, Menu, Moon, Sparkles, Sun } from 'lucide-react';
import { AnatomyViewport, type AnatomyViewportHandle } from './components/AnatomyViewport';
import { AISettingsModal } from './components/AISettingsModal';
import { ClippingPanel } from './components/ClippingPanel';
import { DetailPanel } from './components/DetailPanel';
import { HelpModal } from './components/HelpModal';
import { QuizPanel } from './components/QuizPanel';
import { SearchBar } from './components/SearchBar';
import { SpecimenModal } from './components/SpecimenModal';
import { SystemSidebar } from './components/SystemSidebar';
import { ViewControls } from './components/ViewControls';
import { ORGANS, ORGAN_MAP } from './data/organs';
import { getQuizForGender, loadQuizStats, saveQuizStats, type QuizStats } from './data/quiz';
import { createAIProvider, loadAIConfig, saveAIConfig } from './services/aiProvider';
import type { SceneVisualState, SelectPayload } from './three/AnatomyScene';
import type {
  AIConfig,
  BodySystemId,
  ClippingAxisId,
  ClippingState,
  ControlMode,
  GenderMode,
  SearchableMeshItem,
  SelectedStructure,
  SymptomAnalysisResult,
  ViewPresetId,
} from './types/anatomy';
import { buildSelectedStructure } from './utils/anatomyTranslator';
import { disposeObject3D } from './utils/threeDispose';

const DEFAULT_VISIBLE_SYSTEMS = new Set<BodySystemId>([
  'circulatory',
  'respiratory',
  'digestive',
  'urinary',
  'reproductive',
  'nervous',
  'skeletal',
]);

const DEFAULT_CLIPPING: ClippingState = {
  axial: { enabled: false, value: 0.66, inverted: false },
  sagittal: { enabled: false, value: 0.5, inverted: false },
  coronal: { enabled: false, value: 0.55, inverted: false },
};

const VALID_REGIONS = new Set<ViewPresetId>([
  'default',
  'head',
  'chest',
  'abdomen',
  'pelvis',
  'legs',
]);

function readInitialUrlParams() {
  try {
    const params = new URLSearchParams(window.location.search);
    const genderParam = params.get('gender');
    const regionParam = params.get('region') as ViewPresetId | null;
    const explodedParam = params.get('exploded');
    return {
      gender: (genderParam === 'female' ? 'female' : 'male') as GenderMode,
      region: (regionParam && VALID_REGIONS.has(regionParam) ? regionParam : 'default') as ViewPresetId,
      exploded: explodedParam === '1' || explodedParam === 'true',
      organ: params.get('organ'),
    };
  } catch {
    return {
      gender: 'male' as GenderMode,
      region: 'default' as ViewPresetId,
      exploded: false,
      organ: null,
    };
  }
}

export default function App() {
  const viewportRef = useRef<AnatomyViewportHandle | null>(null);
  const initialUrl = useMemo(() => readInitialUrlParams(), []);

  const [gender, setGender] = useState<GenderMode>(initialUrl.gender);
  const [controlMode, setControlMode] = useState<ControlMode>('rotate');
  const [activeRegion, setActiveRegion] = useState<ViewPresetId>(initialUrl.region);
  const [exploded, setExploded] = useState(initialUrl.exploded);
  const [catalogItems, setCatalogItems] = useState<SearchableMeshItem[]>([]);
  const [selectedStructure, setSelectedStructure] = useState<SelectedStructure | null>(null);
  const [highlightedOrganIds, setHighlightedOrganIds] = useState<string[]>([]);
  const [isolatedOrganId, setIsolatedOrganId] = useState<string | null>(null);
  const [hiddenOrganIds, setHiddenOrganIds] = useState<Set<string>>(() => new Set());
  const [visibleSystems, setVisibleSystems] = useState<Set<BodySystemId>>(
    () => new Set(DEFAULT_VISIBLE_SYSTEMS)
  );
  const [skeletonOpacity, setSkeletonOpacity] = useState(0.22);
  const [skinOpacity, setSkinOpacity] = useState(0.14);
  const [clipping, setClipping] = useState<ClippingState>(() => ({
    axial: { ...DEFAULT_CLIPPING.axial },
    sagittal: { ...DEFAULT_CLIPPING.sagittal },
    coronal: { ...DEFAULT_CLIPPING.coronal },
  }));
  const [clippingOpen, setClippingOpen] = useState(false);
  const [showLabels, setShowLabels] = useState(false);
  const [animatePhysiology, setAnimatePhysiology] = useState(true);

  // 高精器官/血管壁特写实验室状态
  const [specimenOpen, setSpecimenOpen] = useState(false);
  const [clonedRealGroup, setClonedRealGroup] = useState<THREE.Group | null>(null);

  // V2.0 互动随堂测验状态
  const [quizActive, setQuizActive] = useState(false);
  const [quizIndex, setQuizIndex] = useState(0);
  const [quizScore, setQuizScore] = useState(0);
  const [quizAnsweredOrganId, setQuizAnsweredOrganId] = useState<string | null>(null);
  const [quizShowHint, setQuizShowHint] = useState(false);
  const [quizFinished, setQuizFinished] = useState(false);
  const [quizStats, setQuizStats] = useState<QuizStats>(() => loadQuizStats());

  // 双端侧边栏与弹窗状态
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [aiSettingsOpen, setAISettingsOpen] = useState(false);
  const [showQuickHint, setShowQuickHint] = useState(true);
  const [theme, setTheme] = useState<'dark' | 'light'>(() => {
    try {
      return localStorage.getItem('3d_body_theme') === 'light' ? 'light' : 'dark';
    } catch {
      return 'dark';
    }
  });

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try {
      localStorage.setItem('3d_body_theme', theme);
    } catch {
      // ignore
    }
  }, [theme]);

  // AI 症状分析状态
  const [aiConfig, setAIConfig] = useState<AIConfig>(() => loadAIConfig());
  const [aiResult, setAIResult] = useState<SymptomAnalysisResult | null>(null);
  const [aiError, setAIError] = useState<string | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [detailTab, setDetailTab] = useState<'organ' | 'ai'>('organ');

  const aiProvider = useMemo(() => createAIProvider(aiConfig), [aiConfig]);
  const quizQuestions = useMemo(() => getQuizForGender(gender), [gender]);
  const aiAbortRef = useRef<AbortController | null>(null);
  const clonedGroupRef = useRef<THREE.Group | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => setShowQuickHint(false), 8500);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    return () => {
      aiAbortRef.current?.abort();
      disposeObject3D(clonedGroupRef.current);
      clonedGroupRef.current = null;
    };
  }, []);

  const ensureOrganVisible = useCallback((organId: string) => {
    const organ = ORGAN_MAP[organId];
    if (!organ) return;

    // 若选中或搜索到特定性别器官（如子宫或前列腺），自动切换对应性别模型
    if (organ.genderOnly) {
      setGender(organ.genderOnly);
    }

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

  const closeSpecimenModal = useCallback(() => {
    setSpecimenOpen(false);
    if (clonedGroupRef.current) {
      disposeObject3D(clonedGroupRef.current);
      clonedGroupRef.current = null;
    }
    setClonedRealGroup(null);
  }, []);

  const openSpecimenForStructure = useCallback((structure: SelectedStructure) => {
    if (clonedGroupRef.current) {
      disposeObject3D(clonedGroupRef.current);
      clonedGroupRef.current = null;
    }
    const cloned =
      viewportRef.current?.cloneStructureForCloseup(
        structure.rawMeshName,
        structure.organ?.id ?? null
      ) ?? null;
    clonedGroupRef.current = cloned;
    setClonedRealGroup(cloned);
    setSpecimenOpen(true);
  }, []);

  const handleChangeGender = useCallback((nextGender: GenderMode) => {
    setGender(nextGender);
    // 若当前选中的器官属于另一性别，清空选中避免冲突
    setSelectedStructure((prev) => {
      if (prev?.organ?.genderOnly && prev.organ.genderOnly !== nextGender) {
        return null;
      }
      return prev;
    });
    // 如果在测验中切换性别，重置测验以匹配新性别题库
    setQuizIndex(0);
    setQuizScore(0);
    setQuizAnsweredOrganId(null);
    setQuizShowHint(false);
    setQuizFinished(false);
  }, []);

  const handleSelectOrganById = useCallback(
    (organId: string, shouldFly = true) => {
      const organ = ORGAN_MAP[organId];
      if (!organ) return;

      setQuizActive(false);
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
        window.setTimeout(() => {
          viewportRef.current?.flyToOrgan(organId);
        }, 80);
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

  // 同步男/女、部位视角与爆炸状态到 URL，方便分享直达链接
  useEffect(() => {
    try {
      const url = new URL(window.location.href);
      if (gender === 'female') url.searchParams.set('gender', 'female');
      else url.searchParams.delete('gender');

      if (activeRegion && activeRegion !== 'default') url.searchParams.set('region', activeRegion);
      else url.searchParams.delete('region');

      if (exploded) url.searchParams.set('exploded', '1');
      else url.searchParams.delete('exploded');

      window.history.replaceState({}, '', url.toString());
    } catch {
      // ignore
    }
  }, [gender, activeRegion, exploded]);

  // 支持 URL 参数直达指定器官或区域（如 /?organ=uterus 或 /?gender=female&region=pelvis）
  useEffect(() => {
    if (initialUrl.organ && ORGAN_MAP[initialUrl.organ]) {
      handleSelectOrganById(initialUrl.organ, true);
    } else if (initialUrl.region !== 'default') {
      window.setTimeout(() => {
        viewportRef.current?.flyToPreset(initialUrl.region);
      }, 150);
    }
  }, [initialUrl.organ, initialUrl.region, handleSelectOrganById]);

  const handleSelectMeshItem = useCallback(
    (item: SearchableMeshItem) => {
      if (item.organId && ORGAN_MAP[item.organId]) {
        handleSelectOrganById(item.organId, true);
        return;
      }

      setQuizActive(false);
      setShowQuickHint(false);
      if (item.genderOnly) {
        setGender(item.genderOnly);
      }
      setIsolatedOrganId(null);
      setVisibleSystems((prev) => {
        if (prev.has(item.systemId)) return prev;
        const next = new Set(prev);
        next.add(item.systemId);
        return next;
      });
      if (item.glbLayer === 'skeleton' && skeletonOpacity < 0.36) {
        setSkeletonOpacity(0.55);
      }

      const structure = buildSelectedStructure(item.rawMeshName, item.glbLayer);
      setSelectedStructure(structure);
      setDetailTab('organ');

      window.setTimeout(() => {
        viewportRef.current?.flyToRawMesh(item.rawMeshName);
      }, 80);

      try {
        const url = new URL(window.location.href);
        url.searchParams.delete('organ');
        window.history.replaceState({}, '', url.toString());
      } catch {
        // ignore
      }
    },
    [handleSelectOrganById, skeletonOpacity]
  );

  const handleAnswerQuiz = useCallback(
    (organId: string) => {
      if (quizFinished || quizAnsweredOrganId !== null) return;
      const currentQ = quizQuestions[quizIndex];
      if (!currentQ) return;

      setQuizAnsweredOrganId(organId);
      if (organId === currentQ.targetOrganId) {
        setQuizScore((s) => s + 1);
      }
      ensureOrganVisible(currentQ.targetOrganId);
      setHighlightedOrganIds([currentQ.targetOrganId]);
      window.setTimeout(() => {
        viewportRef.current?.flyToOrgan(currentQ.targetOrganId);
      }, 60);
    },
    [quizFinished, quizAnsweredOrganId, quizQuestions, quizIndex, ensureOrganVisible]
  );

  const handleToggleQuiz = useCallback(() => {
    setQuizActive((prev) => {
      const next = !prev;
      if (next) {
        setSelectedStructure(null);
        setAIResult(null);
        setHighlightedOrganIds([]);
        setIsolatedOrganId(null);
        setQuizIndex(0);
        setQuizScore(0);
        setQuizAnsweredOrganId(null);
        setQuizShowHint(false);
        setQuizFinished(false);
        viewportRef.current?.flyToPreset('default');
      } else {
        setHighlightedOrganIds([]);
      }
      return next;
    });
  }, []);

  const handleNextQuiz = useCallback(() => {
    setHighlightedOrganIds([]);
    setQuizAnsweredOrganId(null);
    setQuizShowHint(false);
    if (quizIndex + 1 >= quizQuestions.length) {
      setQuizFinished(true);
      const accuracy =
        quizQuestions.length > 0 ? Math.round((quizScore / quizQuestions.length) * 100) : 0;
      setQuizStats((prev) => {
        const next: QuizStats = {
          totalRuns: prev.totalRuns + 1,
          bestAccuracy: Math.max(prev.bestAccuracy, accuracy),
          wrongOrganIds: prev.wrongOrganIds,
        };
        saveQuizStats(next);
        return next;
      });
      viewportRef.current?.flyToPreset('default');
    } else {
      setQuizIndex((i) => i + 1);
      viewportRef.current?.flyToPreset('default');
    }
  }, [quizIndex, quizQuestions.length, quizScore]);

  const handleRestartQuiz = useCallback(() => {
    setQuizIndex(0);
    setQuizScore(0);
    setQuizAnsweredOrganId(null);
    setQuizShowHint(false);
    setQuizFinished(false);
    setHighlightedOrganIds([]);
    viewportRef.current?.flyToPreset('default');
  }, []);

  const handleCanvasSelect = useCallback(
    (payload: SelectPayload | null) => {
      // 若处于随堂测验模式，直接点击 3D 器官即作为提交答案
      if (quizActive && !quizFinished) {
        if (payload?.organId && quizAnsweredOrganId === null) {
          handleAnswerQuiz(payload.organId);
        }
        return;
      }

      if (!payload) {
        setSelectedStructure(null);
        setIsolatedOrganId(null);
        try {
          const url = new URL(window.location.href);
          url.searchParams.delete('organ');
          window.history.replaceState({}, '', url.toString());
        } catch {
          // ignore
        }
        return;
      }

      const structure = buildSelectedStructure(payload.rawMeshName, payload.glbLayer);
      if (structure.organ) {
        ensureOrganVisible(structure.organ.id);
      }
      setSelectedStructure(structure);
      setDetailTab('organ');
      setShowQuickHint(false);

      if (structure.organ) {
        viewportRef.current?.flyToOrgan(structure.organ.id);
        try {
          const url = new URL(window.location.href);
          url.searchParams.set('organ', structure.organ.id);
          window.history.replaceState({}, '', url.toString());
        } catch {
          // ignore
        }
      } else {
        viewportRef.current?.flyToRawMesh(payload.rawMeshName);
        try {
          const url = new URL(window.location.href);
          url.searchParams.delete('organ');
          window.history.replaceState({}, '', url.toString());
        } catch {
          // ignore
        }
      }
    },
    [quizActive, quizFinished, quizAnsweredOrganId, handleAnswerQuiz, ensureOrganVisible]
  );

  const handleCanvasDoubleClick = useCallback(
    (payload: SelectPayload) => {
      if (quizActive) return;
      const structure = buildSelectedStructure(payload.rawMeshName, payload.glbLayer);
      setSelectedStructure(structure);
      setDetailTab('organ');
      openSpecimenForStructure(structure);
    },
    [quizActive, openSpecimenForStructure]
  );

  const handleAnalyzeSymptom = useCallback(
    async (query: string) => {
      aiAbortRef.current?.abort();
      const controller = new AbortController();
      aiAbortRef.current = controller;

      setQuizActive(false);
      setShowQuickHint(false);
      setIsAnalyzing(true);
      setAIError(null);
      setDetailTab('ai');
      setIsolatedOrganId(null);

      try {
        const result = await aiProvider.analyze(query, ORGANS, controller.signal);
        if (controller.signal.aborted) return;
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
        if (err instanceof DOMException && err.name === 'AbortError') {
          return;
        }
        const message = err instanceof Error ? err.message : '分析请求失败，请稍后重试。';
        setAIError(message);
      } finally {
        if (aiAbortRef.current === controller) {
          aiAbortRef.current = null;
          setIsAnalyzing(false);
        }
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
    aiAbortRef.current?.abort();
    aiAbortRef.current = null;
    setIsAnalyzing(false);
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
    setExploded(false);
    setSkeletonOpacity(0.22);
    setSkinOpacity(0.14);
    setClipping({
      axial: { ...DEFAULT_CLIPPING.axial },
      sagittal: { ...DEFAULT_CLIPPING.sagittal },
      coronal: { ...DEFAULT_CLIPPING.coronal },
    });
  }, []);

  const handleToggleClippingAxis = useCallback((axis: ClippingAxisId) => {
    setClipping((prev) => ({
      ...prev,
      [axis]: { ...prev[axis], enabled: !prev[axis].enabled },
    }));
  }, []);

  const handleChangeClippingValue = useCallback((axis: ClippingAxisId, value: number) => {
    setClipping((prev) => ({
      ...prev,
      [axis]: { ...prev[axis], enabled: true, value },
    }));
  }, []);

  const handleToggleClippingInvert = useCallback((axis: ClippingAxisId) => {
    setClipping((prev) => ({
      ...prev,
      [axis]: { ...prev[axis], inverted: !prev[axis].inverted },
    }));
  }, []);

  const handleResetClipping = useCallback(() => {
    setClipping({
      axial: { ...DEFAULT_CLIPPING.axial },
      sagittal: { ...DEFAULT_CLIPPING.sagittal },
      coronal: { ...DEFAULT_CLIPPING.coronal },
    });
  }, []);

  const handleSelectPreset = useCallback((preset: ViewPresetId) => {
    if (
      preset === 'default' ||
      preset === 'head' ||
      preset === 'chest' ||
      preset === 'abdomen' ||
      preset === 'pelvis' ||
      preset === 'legs'
    ) {
      setActiveRegion(preset);
    }
    viewportRef.current?.flyToPreset(preset);
  }, []);

  const handleSaveAIConfig = useCallback((next: AIConfig) => {
    setAIConfig(next);
    saveAIConfig(next);
  }, []);

  const selectedOrganId = selectedStructure?.organ?.id ?? null;
  const selectedRawMeshName =
    selectedStructure && !selectedStructure.organ ? selectedStructure.rawMeshName : null;

  const clippingActiveCount = useMemo(
    () =>
      (['axial', 'sagittal', 'coronal'] as ClippingAxisId[]).filter((k) => clipping[k].enabled)
        .length,
    [clipping]
  );

  const visualState: SceneVisualState = useMemo(
    () => ({
      gender,
      controlMode,
      exploded,
      selectedOrganId,
      selectedRawMeshName,
      highlightedOrganIds,
      isolatedOrganId,
      hiddenOrganIds,
      visibleSystems,
      skeletonOpacity,
      skinOpacity,
      clipping,
      showLabels,
      animatePhysiology,
    }),
    [
      gender,
      controlMode,
      exploded,
      selectedOrganId,
      selectedRawMeshName,
      highlightedOrganIds,
      isolatedOrganId,
      hiddenOrganIds,
      visibleSystems,
      skeletonOpacity,
      skinOpacity,
      clipping,
      showLabels,
      animatePhysiology,
    ]
  );

  const hasDetailOpen = Boolean(
    quizActive || selectedStructure || aiResult || aiError || isAnalyzing
  );

  return (
    <div className={`app-shell ${hasDetailOpen ? 'has-detail-open' : ''}`}>
      {/* 全屏底层真实 BodyParts3D 人体器官与血管 3D 画布 */}
      <AnatomyViewport
        ref={viewportRef}
        visualState={visualState}
        paused={specimenOpen}
        onSelectStructure={handleCanvasSelect}
        onDoubleClickStructure={handleCanvasDoubleClick}
        onCatalogUpdate={setCatalogItems}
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
            <span className="brand-sub">
              {gender === 'male' ? '男性解剖模型' : '女性解剖模型'} · V2.1
            </span>
          </div>
        </div>

        <SearchBar
          catalogItems={catalogItems}
          onSelectOrgan={(id) => handleSelectOrganById(id, true)}
          onSelectMesh={handleSelectMeshItem}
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
            id="toggle-theme-btn"
            type="button"
            className="icon-btn"
            onClick={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
            title={theme === 'dark' ? '切换到浅色主题（适合明亮教室/投影）' : '切换到深色主题'}
            aria-label={theme === 'dark' ? '切换到浅色主题' : '切换到深色主题'}
          >
            {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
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

      {/* 左侧（移动端抽屉 / 桌面端可折叠）男/女模型切换与 7 大生理系统图层管理 */}
      <SystemSidebar
        open={mobileSidebarOpen}
        collapsed={sidebarCollapsed}
        onCloseMobile={() => setMobileSidebarOpen(false)}
        onToggleCollapse={() => setSidebarCollapsed((v) => !v)}
        gender={gender}
        onChangeGender={handleChangeGender}
        selectedOrganId={selectedOrganId}
        highlightedOrganIds={highlightedOrganIds}
        isolatedOrganId={isolatedOrganId}
        hiddenOrganIds={hiddenOrganIds}
        visibleSystems={visibleSystems}
        skeletonOpacity={skeletonOpacity}
        skinOpacity={skinOpacity}
        onSelectOrgan={(id) => handleSelectOrganById(id, true)}
        onToggleSystem={handleToggleSystem}
        onToggleOrganHidden={handleToggleOrganHidden}
        onChangeSkeletonOpacity={setSkeletonOpacity}
        onChangeSkinOpacity={setSkinOpacity}
        onRestoreAll={handleRestoreAll}
      />

      {/* 右侧面板：随堂测验模式 或 真实组织/器官详情 & AI 症状分析结果 */}
      {quizActive ? (
        <QuizPanel
          questions={quizQuestions}
          currentIndex={quizIndex}
          score={quizScore}
          answeredOrganId={quizAnsweredOrganId}
          showHint={quizShowHint}
          finished={quizFinished}
          bestAccuracy={quizStats.bestAccuracy}
          totalRuns={quizStats.totalRuns}
          onToggleHint={() => setQuizShowHint((v) => !v)}
          onAnswer={handleAnswerQuiz}
          onNext={handleNextQuiz}
          onRestart={handleRestartQuiz}
          onClose={handleToggleQuiz}
        />
      ) : (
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
      )}

      {/* 首次进入轻量操作提示条 */}
      {showQuickHint && !hasDetailOpen && !clippingOpen && (
        <div className="quick-hint-toast" onClick={() => setShowQuickHint(false)}>
          <Sparkles size={14} className="accent-icon" />
          <span>右键拖动或点“移动”可上下平移看头脚 · 底部可一键直达头部/胸腹/足部与 CT 剖切</span>
        </div>
      )}

      {/* 实时 CT 三向剖切面悬浮控制面板 */}
      <ClippingPanel
        open={clippingOpen}
        clipping={clipping}
        onToggleAxis={handleToggleClippingAxis}
        onChangeValue={handleChangeClippingValue}
        onToggleInvert={handleToggleClippingInvert}
        onReset={handleResetClipping}
        onClose={() => setClippingOpen(false)}
      />

      {/* 底部居中视角与模式控制条 */}
      <ViewControls
        controlMode={controlMode}
        activeRegion={activeRegion}
        showLabels={showLabels}
        exploded={exploded}
        animatePhysiology={animatePhysiology}
        quizActive={quizActive}
        clippingOpen={clippingOpen}
        clippingActiveCount={clippingActiveCount}
        onSelectPreset={handleSelectPreset}
        onToggleControlMode={() => setControlMode((m) => (m === 'rotate' ? 'pan' : 'rotate'))}
        onToggleLabels={() => setShowLabels((v) => !v)}
        onToggleExplode={() => setExploded((v) => !v)}
        onTogglePhysiology={() => setAnimatePhysiology((v) => !v)}
        onToggleClipping={() => setClippingOpen((v) => !v)}
        onToggleQuiz={handleToggleQuiz}
      />

      {/* 高精器官剖面 / 血管壁特写实验室 */}
      <SpecimenModal
        open={specimenOpen}
        structure={selectedStructure}
        clonedRealGroup={clonedRealGroup}
        onClose={closeSpecimenModal}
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
