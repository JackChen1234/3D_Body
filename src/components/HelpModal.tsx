import { HelpCircle, Mouse, Search, Sparkles, X } from 'lucide-react';

interface HelpModalProps {
  open: boolean;
  onClose: () => void;
}

export function HelpModal({ open, onClose }: HelpModalProps) {
  if (!open) return null;

  return (
    <div className="modal-overlay" onClick={onClose} role="dialog" aria-modal="true" aria-label="使用说明">
      <div className="modal-card modal-card-sm" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div className="modal-title-group">
            <HelpCircle size={18} className="accent-icon" />
            <h2>交互操作指引</h2>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="关闭说明">
            <X size={16} />
          </button>
        </div>

        <div className="modal-body help-body">
          <div className="help-item">
            <Mouse size={16} className="accent-icon" />
            <div>
              <h3>3D 模型旋转、移动与部位直达</h3>
              <p>
                <strong>桌面端：</strong>左键旋转、滚轮缩放、<strong>右键拖拽或 Shift+左键</strong>上下左右平移；也可点击底部「<strong>移动</strong>」切换左键直接拖拽，或用键盘 <code>W/A/S/D</code> / 方向键微调。<br />
                <strong>手机端：</strong>单指旋转、双指捏合缩放、双指拖拽平移，或点「移动」单指平移。<br />
                <strong>部位直达：</strong>点击底部「全身 / 头部 / 胸腔 / 腹腔 / 盆腔 / 下肢·足部」即可一键聚焦对应区域。
              </p>
            </div>
          </div>

          <div className="help-item">
            <Search size={16} className="accent-icon" />
            <div>
              <h3>快速搜索与智能防遮挡</h3>
              <p>
                按 <code>/</code> 或 <code>Ctrl+K</code> 聚焦顶部搜索框，输入中英文名或功能词（如“解毒”“泵血”）即可平滑飞行定位，其他器官自动半透明化避免遮挡。
              </p>
            </div>
          </div>

          <div className="help-item">
            <Sparkles size={16} className="accent-icon" />
            <div>
              <h3>AI 症状分析与器官定位</h3>
              <p>
                直接输入“哪里痛”或健康问题（如“右上腹隐隐作痛”），系统将分析总结可能原因并列出相关器官，点击器官卡片即可在 3D 模型中一键定位。
              </p>
            </div>
          </div>

          <p className="disclaimer-note">
            免责声明：本平台展示的 3D 解剖示意模型、器官科普文案及 AI 症状分析仅供健康教育与知识学习参考，不构成任何医疗诊断或临床治疗建议。
          </p>
        </div>
      </div>
    </div>
  );
}
