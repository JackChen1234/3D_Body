import { useEffect, useMemo, useRef, useState } from 'react';
import { Search, Sparkles, X, ArrowRight, Compass } from 'lucide-react';
import {
  EXAMPLE_SYMPTOM_QUERIES,
  HOT_ORGAN_IDS,
  ORGANS,
  ORGAN_MAP,
} from '../data/organs';
import type { OrganData, SearchableMeshItem } from '../types/anatomy';
import { getPinyinInitials } from '../utils/pinyinHelper';

const ORGAN_PINYIN_MAP: Record<string, string> = Object.fromEntries(
  ORGANS.map((o) => [o.id, getPinyinInitials(o.name)])
);

const SYSTEM_LABELS: Record<string, string> = {
  circulatory: '循环系统',
  respiratory: '呼吸系统',
  digestive: '消化系统',
  urinary: '泌尿系统',
  reproductive: '生殖系统',
  nervous: '神经系统',
  skeletal: '骨骼系统',
};

interface SearchBarProps {
  catalogItems: SearchableMeshItem[];
  onSelectOrgan: (organId: string) => void;
  onSelectMesh: (item: SearchableMeshItem) => void;
  onAnalyzeSymptom: (query: string) => void;
  isAnalyzing: boolean;
  aiModeLabel: string;
}

export function SearchBar({
  catalogItems,
  onSelectOrgan,
  onSelectMesh,
  onAnalyzeSymptom,
  isAnalyzing,
  aiModeLabel,
}: SearchBarProps) {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const trimmed = query.trim();

  const matchedOrgans = useMemo<OrganData[]>(() => {
    if (!trimmed) return [];
    const lower = trimmed.toLowerCase();
    return ORGANS.filter((organ) => {
      return (
        organ.name.toLowerCase().includes(lower) ||
        (ORGAN_PINYIN_MAP[organ.id] ?? '').includes(lower) ||
        organ.englishName.toLowerCase().includes(lower) ||
        organ.latinName.toLowerCase().includes(lower) ||
        organ.systemName.toLowerCase().includes(lower) ||
        organ.aliases.some((a) => a.toLowerCase().includes(lower)) ||
        organ.keywords.some((k) => k.toLowerCase().includes(lower))
      );
    }).slice(0, 6);
  }, [trimmed]);

  const matchedMeshes = useMemo<SearchableMeshItem[]>(() => {
    if (!trimmed || catalogItems.length === 0) return [];
    const lower = trimmed.toLowerCase();
    const matchedOrganIds = new Set(matchedOrgans.map((o) => o.id));
    return catalogItems
      .filter((item) => {
        if (item.organId && matchedOrganIds.has(item.organId)) return false;
        return (
          item.zhName.toLowerCase().includes(lower) ||
          item.rawMeshName.toLowerCase().includes(lower) ||
          item.pinyin.includes(lower)
        );
      })
      .slice(0, 8);
  }, [trimmed, catalogItems, matchedOrgans]);

  // 当输入像一句症状/问题（长度>=4 或包含问句/痛感词，或无直接结构命中）时，优先突出 AI 分析入口
  const looksLikeQuestion = useMemo(() => {
    if (!trimmed) return false;
    return (
      /[痛疼胀酸闷晕咳吐问怎哪为什么吗？?]/.test(trimmed) ||
      (matchedOrgans.length === 0 && matchedMeshes.length === 0)
    );
  }, [trimmed, matchedOrgans.length, matchedMeshes.length]);

  useEffect(() => {
    setActiveIndex(0);
  }, [trimmed]);

  useEffect(() => {
    const handleGlobalKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable);

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        inputRef.current?.focus();
        setOpen(true);
      } else if (e.key === '/' && !isTyping) {
        e.preventDefault();
        inputRef.current?.focus();
        setOpen(true);
      } else if (e.key === 'Escape' && open) {
        setOpen(false);
        inputRef.current?.blur();
      }
    };

    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };

    window.addEventListener('keydown', handleGlobalKey);
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      window.removeEventListener('keydown', handleGlobalKey);
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [open]);

  const triggerOrgan = (organId: string) => {
    onSelectOrgan(organId);
    setOpen(false);
  };

  const triggerMesh = (item: SearchableMeshItem) => {
    onSelectMesh(item);
    setOpen(false);
  };

  const triggerAI = (text: string) => {
    const q = text.trim();
    if (!q) return;
    setQuery(q);
    setOpen(false);
    onAnalyzeSymptom(q);
  };

  const totalResults = matchedOrgans.length + matchedMeshes.length;

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      if (!trimmed) return;
      if (looksLikeQuestion) {
        triggerAI(trimmed);
      } else if (activeIndex < matchedOrgans.length && matchedOrgans[activeIndex]) {
        triggerOrgan(matchedOrgans[activeIndex].id);
      } else if (matchedMeshes[activeIndex - matchedOrgans.length]) {
        triggerMesh(matchedMeshes[activeIndex - matchedOrgans.length]);
      } else {
        triggerAI(trimmed);
      }
    } else if (e.key === 'ArrowDown' && totalResults > 0) {
      e.preventDefault();
      setActiveIndex((prev) => (prev + 1) % totalResults);
    } else if (e.key === 'ArrowUp' && totalResults > 0) {
      e.preventDefault();
      setActiveIndex((prev) => (prev - 1 + totalResults) % totalResults);
    }
  };

  return (
    <div ref={containerRef} className="search-wrapper">
      <div className={`search-bar ${open ? 'is-focused' : ''}`}>
        <Search className="search-icon" size={17} />
        <input
          id="organ-search-input"
          ref={inputRef}
          type="text"
          className="search-input"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={handleKeyDown}
          placeholder="搜器官（如心脏、肝）或问症状（如右上腹痛）..."
          aria-label="搜索器官或输入身体不适症状进行 AI 分析"
        />
        {query && (
          <button
            type="button"
            className="search-clear-btn"
            onClick={() => {
              setQuery('');
              inputRef.current?.focus();
            }}
            aria-label="清空搜索"
          >
            <X size={15} />
          </button>
        )}
        <button
          id="trigger-ai-analysis-btn"
          type="button"
          className="search-ai-btn"
          disabled={!trimmed || isAnalyzing}
          onClick={() => triggerAI(trimmed)}
          title={`使用 ${aiModeLabel} 分析症状并定位器官`}
        >
          <Sparkles size={14} />
          <span>{isAnalyzing ? '分析中...' : 'AI 问诊'}</span>
        </button>
      </div>

      {open && (
        <div className="search-dropdown" role="listbox">
          {/* 无输入时展示热门器官与示例症状 */}
          {!trimmed ? (
            <div className="search-empty-guide">
              <div className="search-section-title">
                <Compass size={13} />
                <span>快速定位热门器官</span>
              </div>
              <div className="search-chip-row">
                {HOT_ORGAN_IDS.map((id) => {
                  const organ = ORGAN_MAP[id];
                  if (!organ) return null;
                  return (
                    <button
                      key={id}
                      type="button"
                      className="search-chip"
                      onClick={() => triggerOrgan(id)}
                    >
                      <span className="chip-dot" style={{ backgroundColor: organ.color }} />
                      {organ.name}
                    </button>
                  );
                })}
              </div>

              <div className="search-section-title" style={{ marginTop: 14 }}>
                <Sparkles size={13} />
                <span>试试问症状，自动分析并定位器官</span>
              </div>
              <div className="symptom-example-list">
                {EXAMPLE_SYMPTOM_QUERIES.map((example) => (
                  <button
                    key={example}
                    type="button"
                    className="symptom-example-item"
                    onClick={() => triggerAI(example)}
                  >
                    <span>{example}</span>
                    <ArrowRight size={13} className="symptom-arrow" />
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <>
              {/* AI 分析直达入口 */}
              <button
                type="button"
                className={`search-ai-action ${looksLikeQuestion ? 'is-primary' : ''}`}
                onClick={() => triggerAI(trimmed)}
              >
                <div className="search-ai-action-icon">
                  <Sparkles size={15} />
                </div>
                <div className="search-ai-action-text">
                  <div className="search-ai-action-title">
                    用 AI 分析 “{trimmed}”
                  </div>
                  <div className="search-ai-action-sub">
                    总结可能原因，并标注可点击定位的 3D 相关器官 · {aiModeLabel}
                  </div>
                </div>
                <ArrowRight size={15} />
              </button>

              {/* 匹配器官列表 */}
              {matchedOrgans.length > 0 && (
                <div className="search-organ-results">
                  <div className="search-section-title">核心器官直达</div>
                  {matchedOrgans.map((organ, index) => (
                    <button
                      key={organ.id}
                      type="button"
                      className={`search-result-item ${
                        !looksLikeQuestion && index === activeIndex ? 'is-active' : ''
                      }`}
                      onClick={() => triggerOrgan(organ.id)}
                    >
                      <span className="result-dot" style={{ backgroundColor: organ.color }} />
                      <div className="result-main">
                        <div className="result-name">
                          {organ.name}
                          <span className="result-en">{organ.englishName}</span>
                        </div>
                        <div className="result-sub">{organ.summary}</div>
                      </div>
                      <span className="result-system-tag">{organ.systemName}</span>
                    </button>
                  ))}
                </div>
              )}

              {/* 全量 1655+ 真实 3D 解剖结构匹配列表 */}
              {matchedMeshes.length > 0 && (
                <div className="search-organ-results">
                  <div className="search-section-title">
                    细分骨骼 / 血管 / 神经结构（{matchedMeshes.length}）
                  </div>
                  {matchedMeshes.map((item, idx) => {
                    const globalIdx = matchedOrgans.length + idx;
                    const dotColor =
                      item.glbLayer === 'vascular'
                        ? /(vein|vena cava|sinus)/i.test(item.rawMeshName)
                          ? '#3b73b5'
                          : '#dc5b5b'
                        : item.glbLayer === 'nervous'
                        ? '#e0be6e'
                        : item.glbLayer === 'skeleton'
                        ? '#9fb7cc'
                        : '#2dd4bf';
                    return (
                      <button
                        key={`${item.glbLayer}::${item.rawMeshName}`}
                        type="button"
                        className={`search-result-item ${
                          !looksLikeQuestion && globalIdx === activeIndex ? 'is-active' : ''
                        }`}
                        onClick={() => triggerMesh(item)}
                      >
                        <span className="result-dot" style={{ backgroundColor: dotColor }} />
                        <div className="result-main">
                          <div className="result-name">
                            {item.zhName}
                            <span className="result-en">{item.rawMeshName}</span>
                          </div>
                        </div>
                        <span className="result-system-tag">
                          {SYSTEM_LABELS[item.systemId] ?? '解剖结构'}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}
