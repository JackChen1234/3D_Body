import {
  Award,
  CheckCircle2,
  ChevronRight,
  GraduationCap,
  HelpCircle,
  RotateCcw,
  X,
  XCircle,
} from 'lucide-react';
import { ORGAN_MAP } from '../data/organs';
import type { QuizQuestion } from '../data/quiz';

interface QuizPanelProps {
  questions: QuizQuestion[];
  currentIndex: number;
  score: number;
  answeredOrganId: string | null;
  showHint: boolean;
  finished: boolean;
  bestAccuracy?: number;
  totalRuns?: number;
  onToggleHint: () => void;
  onAnswer: (organId: string) => void;
  onNext: () => void;
  onRestart: () => void;
  onClose: () => void;
}

export function QuizPanel({
  questions,
  currentIndex,
  score,
  answeredOrganId,
  showHint,
  finished,
  bestAccuracy = 0,
  totalRuns = 0,
  onToggleHint,
  onAnswer,
  onNext,
  onRestart,
  onClose,
}: QuizPanelProps) {
  const question = questions[currentIndex];
  if (!question && !finished) return null;

  const isAnswered = answeredOrganId !== null;
  const isCorrect = question ? answeredOrganId === question.targetOrganId : false;
  const accuracy = questions.length > 0 ? Math.round((score / questions.length) * 100) : 0;

  return (
    <section id="quiz-panel" className="detail-panel quiz-panel" aria-label="3D 解剖随堂测验">
      <div className="detail-topbar">
        <div className="detail-tab-group">
          <span className="detail-mode-label">
            <GraduationCap size={15} className="accent-icon" />
            3D 解剖随堂测验
          </span>
          {!finished && (
            <span className="quiz-progress-badge">
              {currentIndex + 1} / {questions.length}
            </span>
          )}
        </div>
        <button
          id="close-quiz-btn"
          type="button"
          className="icon-btn"
          onClick={onClose}
          aria-label="退出测验模式"
        >
          <X size={16} />
        </button>
      </div>

      <div className="detail-scroll">
        {finished ? (
          <div className="quiz-summary">
            <div className="quiz-trophy">
              <Award size={36} className="accent-icon" />
            </div>
            <h3>测验完成！</h3>
            <div className="quiz-final-score">
              {score} <span>/ {questions.length}</span>
            </div>
            <p className="quiz-grade-text">
              正确率 {accuracy}% ·{' '}
              {accuracy >= 85
                ? '解剖达人！你对人体三维构造非常熟悉。'
                : accuracy >= 60
                ? '掌握不错！可以开启爆炸视图继续熟悉深层器官。'
                : '刚刚起步！结合 3D 模型多点选几次很快就能记住。'}
            </p>
            {totalRuns > 0 && (
              <p className="quiz-grade-text" style={{ fontSize: 12, opacity: 0.78 }}>
                累计完成 {totalRuns} 轮测验 · 历史最高正确率 {Math.max(bestAccuracy, accuracy)}%
              </p>
            )}
            <div className="quiz-summary-actions">
              <button
                id="restart-quiz-btn"
                type="button"
                className="btn-primary"
                onClick={onRestart}
              >
                <RotateCcw size={14} /> 再测一轮
              </button>
              <button type="button" className="btn-secondary" onClick={onClose}>
                返回自由探索
              </button>
            </div>
          </div>
        ) : (
          <div className="quiz-body">
            <div className="quiz-score-bar">
              <span>当前得分：{score}</span>
              <button
                type="button"
                className="inline-link-btn"
                onClick={onToggleHint}
              >
                <HelpCircle size={12} style={{ verticalAlign: -2, marginRight: 3 }} />
                {showHint ? '隐藏提示' : '位置提示'}
              </button>
            </div>

            <h2 className="quiz-question-text">{question.prompt}</h2>
            <p className="quiz-instruction">
              直接点击 3D 人体模型中的对应器官，或从下方选项作答：
            </p>

            {showHint && <div className="quiz-hint-box">💡 提示：{question.hint}</div>}

            <div className="quiz-options">
              {question.options.map((optId) => {
                const organ = ORGAN_MAP[optId];
                if (!organ) return null;
                let stateClass = '';
                if (isAnswered) {
                  if (optId === question.targetOrganId) stateClass = 'is-correct';
                  else if (optId === answeredOrganId) stateClass = 'is-wrong';
                }

                return (
                  <button
                    key={optId}
                    type="button"
                    className={`quiz-option-btn ${stateClass}`}
                    disabled={isAnswered}
                    onClick={() => onAnswer(optId)}
                  >
                    <span className="organ-mini-dot" style={{ backgroundColor: organ.color }} />
                    <span>{organ.name}</span>
                    {isAnswered && optId === question.targetOrganId && (
                      <CheckCircle2 size={15} className="quiz-status-icon ok" />
                    )}
                    {isAnswered &&
                      optId === answeredOrganId &&
                      optId !== question.targetOrganId && (
                        <XCircle size={15} className="quiz-status-icon err" />
                      )}
                  </button>
                );
              })}
            </div>

            {isAnswered && (
              <div className={`quiz-feedback-box ${isCorrect ? 'is-ok' : 'is-err'}`}>
                <div className="quiz-feedback-title">
                  {isCorrect
                    ? '回答正确！已在 3D 模型中为你聚焦定位'
                    : `正确答案：${ORGAN_MAP[question.targetOrganId]?.name ?? ''}`}
                </div>
                <p>{question.explanation}</p>
                <button
                  id="quiz-next-btn"
                  type="button"
                  className="btn-primary quiz-next-btn"
                  onClick={onNext}
                >
                  <span>{currentIndex + 1 < questions.length ? '下一题' : '查看成绩'}</span>
                  <ChevronRight size={15} />
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
