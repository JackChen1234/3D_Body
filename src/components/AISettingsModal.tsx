import { useEffect, useState } from 'react';
import { Cpu, ShieldCheck, Sparkles, X } from 'lucide-react';
import type { AIConfig } from '../types/anatomy';

interface AISettingsModalProps {
  open: boolean;
  config: AIConfig;
  onSave: (next: AIConfig) => void;
  onClose: () => void;
}

const PROVIDER_PRESETS = [
  {
    label: 'DeepSeek',
    baseUrl: 'https://api.deepseek.com/v1',
    model: 'deepseek-chat',
  },
  {
    label: 'OpenAI',
    baseUrl: 'https://api.openai.com/v1',
    model: 'gpt-4o-mini',
  },
  {
    label: '通义千问',
    baseUrl: 'https://dashscope.aliyuncs.com/compatible-mode/v1',
    model: 'qwen-plus',
  },
  {
    label: '本地 Ollama',
    baseUrl: 'http://localhost:11434/v1',
    model: 'qwen2.5:7b',
  },
];

export function AISettingsModal({ open, config, onSave, onClose }: AISettingsModalProps) {
  const [draft, setDraft] = useState<AIConfig>(config);

  useEffect(() => {
    if (open) {
      setDraft(config);
    }
  }, [open, config]);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave(draft);
    onClose();
  };

  return (
    <div className="modal-overlay" onClick={onClose} role="dialog" aria-modal="true" aria-label="AI 外部大模型接入设置">
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div className="modal-title-group">
            <Cpu size={18} className="accent-icon" />
            <h2>AI 症状分析模型设置</h2>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="关闭设置">
            <X size={16} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="modal-body">
          <div className="mode-selector">
            <button
              type="button"
              className={`mode-card ${draft.mode === 'builtin' ? 'is-active' : ''}`}
              onClick={() => setDraft({ ...draft, mode: 'builtin' })}
            >
              <Sparkles size={16} />
              <div>
                <div className="mode-card-title">内置科普规则引擎</div>
                <div className="mode-card-desc">零成本开箱即用，支持常见部位疼痛与症状演示</div>
              </div>
            </button>

            <button
              type="button"
              className={`mode-card ${draft.mode === 'openai-compatible' ? 'is-active' : ''}`}
              onClick={() => setDraft({ ...draft, mode: 'openai-compatible' })}
            >
              <Cpu size={16} />
              <div>
                <div className="mode-card-title">接入外部大模型（OpenAI 兼容）</div>
                <div className="mode-card-desc">支持 DeepSeek / OpenAI / 通义千问 / Ollama 等</div>
              </div>
            </button>
          </div>

          {draft.mode === 'openai-compatible' && (
            <div className="llm-config-fields">
              <div className="preset-row">
                <span className="preset-label">快速填入：</span>
                {PROVIDER_PRESETS.map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    className="preset-chip"
                    onClick={() =>
                      setDraft({
                        ...draft,
                        baseUrl: preset.baseUrl,
                        model: preset.model,
                      })
                    }
                  >
                    {preset.label}
                  </button>
                ))}
              </div>

              <label className="field-label">
                <span>接口地址（Base URL / 代理地址）</span>
                <input
                  type="url"
                  className="field-input"
                  value={draft.baseUrl}
                  onChange={(e) => setDraft({ ...draft, baseUrl: e.target.value })}
                  placeholder="https://api.deepseek.com/v1"
                  required
                />
              </label>

              <label className="field-label">
                <span>API Key（使用免鉴权代理或本地 Ollama 时可留空）</span>
                <input
                  type="password"
                  className="field-input"
                  value={draft.apiKey}
                  onChange={(e) => setDraft({ ...draft, apiKey: e.target.value })}
                  placeholder="sk-..."
                  autoComplete="off"
                />
              </label>

              <label className="field-label">
                <span>模型名称（Model）</span>
                <input
                  type="text"
                  className="field-input"
                  value={draft.model}
                  onChange={(e) => setDraft({ ...draft, model: e.target.value })}
                  placeholder="deepseek-chat / gpt-4o-mini"
                  required
                />
              </label>

              <div className="security-tip">
                <ShieldCheck size={15} />
                <span>
                  配置仅保存在当前浏览器本地 <code>localStorage</code>，不会上传至第三方服务器。公网部署时推荐配置环境变量 <code>VITE_AI_PROXY_URL</code> 走轻量代理。
                </span>
              </div>
            </div>
          )}

          <div className="modal-footer">
            <button type="button" className="btn-secondary" onClick={onClose}>
              取消
            </button>
            <button id="save-ai-settings-btn" type="submit" className="btn-primary">
              保存并应用
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
