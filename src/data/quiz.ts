import type { GenderMode } from '../types/anatomy';

export interface QuizQuestion {
  id: string;
  prompt: string;
  hint: string;
  targetOrganId: string;
  options: string[];
  explanation: string;
  genderOnly?: GenderMode;
}

export interface QuizStats {
  totalRuns: number;
  bestAccuracy: number;
  wrongOrganIds: string[];
}

const QUIZ_STATS_KEY = '3d_body_quiz_stats_v1';

export function loadQuizStats(): QuizStats {
  try {
    const raw = localStorage.getItem(QUIZ_STATS_KEY);
    if (!raw) return { totalRuns: 0, bestAccuracy: 0, wrongOrganIds: [] };
    const parsed = JSON.parse(raw) as Partial<QuizStats>;
    return {
      totalRuns: typeof parsed.totalRuns === 'number' ? parsed.totalRuns : 0,
      bestAccuracy: typeof parsed.bestAccuracy === 'number' ? parsed.bestAccuracy : 0,
      wrongOrganIds: Array.isArray(parsed.wrongOrganIds) ? parsed.wrongOrganIds : [],
    };
  } catch {
    return { totalRuns: 0, bestAccuracy: 0, wrongOrganIds: [] };
  }
}

export function saveQuizStats(stats: QuizStats): void {
  try {
    localStorage.setItem(QUIZ_STATS_KEY, JSON.stringify(stats));
  } catch {
    // ignore storage errors
  }
}

const ALL_QUIZ_QUESTIONS: QuizQuestion[] = [
  {
    id: 'q-liver',
    prompt: '人体最大的实质性“化工厂”，承担酒精药物解毒、合成蛋白与分泌胆汁的是哪个器官？',
    hint: '位于右上腹腔、右侧肋弓深处。',
    targetOrganId: 'liver',
    options: ['liver', 'stomach', 'pancreas', 'gallbladder'],
    explanation: '肝脏位于右上腹，重约 1200–1500 克，由约百万个六边形肝小叶组成，承担解毒与代谢核心任务。',
  },
  {
    id: 'q-aorta',
    prompt: '哪条人体最粗大的弹性动脉直接起自左心室，承受心脏搏动的最高血压？',
    hint: '向上弯曲形成拱形后沿脊柱下行。',
    targetOrganId: 'aorta',
    options: ['aorta', 'vena-cava', 'coronary-arteries', 'carotid-vessels'],
    explanation: '主动脉管壁富含平滑肌与弹性纤维，负责承接左心室泵出的高压富氧血并分流至全身。',
  },
  {
    id: 'q-gallbladder',
    prompt: '进食油腻食物后出现右上腹阵痛，最常指向哪个负责浓缩并排出胆汁的梨形小器官？',
    hint: '紧贴于肝脏右叶下方。',
    targetOrganId: 'gallbladder',
    options: ['gallbladder', 'liver', 'pancreas', 'stomach'],
    explanation: '胆囊并不制造胆汁，而是将肝脏分泌的胆汁浓缩 5–10 倍储存，进食油脂后强力收缩排胆汁助消化。',
  },
  {
    id: 'q-heart',
    prompt: '位于胸腔两肺之间、约 2/3 居正中线左侧，每天跳动约 10 万次的动力器官是？',
    hint: '拥有左/右心房与左/右心室四个腔室。',
    targetOrganId: 'heart',
    options: ['heart', 'left-lung', 'aorta', 'esophagus'],
    explanation: '心脏是循环系统的核心动力泵，其中左心室心肌壁最厚，负责将动脉血泵向全身。',
  },
  {
    id: 'q-coronary',
    prompt: '专门负责给心脏本身心肌供血、堵塞时可能引发心绞痛或心肌梗死的是哪组血管？',
    hint: '如皇冠般环绕在心脏表面。',
    targetOrganId: 'coronary-arteries',
    options: ['coronary-arteries', 'aorta', 'carotid-vessels', 'vena-cava'],
    explanation: '冠状动脉起自升主动脉根部，分布于心肌表面，是心脏持续泵血的“生命线”。',
  },
  {
    id: 'q-vena-cava',
    prompt: '负责收集全身各器官代谢后的脱氧静脉血并回流至右心房的主要大静脉是？',
    hint: '分为上下两支汇入右心房，模型中通常呈蓝色。',
    targetOrganId: 'vena-cava',
    options: ['vena-cava', 'aorta', 'coronary-arteries', 'carotid-vessels'],
    explanation: '上、下腔静脉压力较低但管腔宽大，负责将上半身和下半身的静脉血送回右心房进入肺循环。',
  },
  {
    id: 'q-trachea',
    prompt: '由多个 C 形软骨环支撑以防止塌陷、将空气从咽喉输送至双肺的通道是？',
    hint: '位于颈部正中偏前、食管前方。',
    targetOrganId: 'trachea',
    options: ['trachea', 'esophagus', 'thyroid', 'right-lung'],
    explanation: '气管软骨环维持气道常开，内表面覆盖纤毛上皮，可向上摆动清除灰尘和痰液。',
  },
  {
    id: 'q-right-lung',
    prompt: '因为心脏偏居左侧，哪一侧的肺通常体积稍大、分为上/中/下三个肺叶？',
    hint: '位于胸腔右侧，膈肌上方。',
    targetOrganId: 'right-lung',
    options: ['right-lung', 'left-lung', 'trachea', 'liver'],
    explanation: '右肺分三叶、较短而宽；左肺仅分两叶并留有心切迹以容纳偏左的心脏。',
  },
  {
    id: 'q-stomach',
    prompt: '哪个 J 形囊状消化器官能分泌强酸性的胃液与胃蛋白酶，初步消化蛋白质？',
    hint: '位于左上腹、膈肌下方。',
    targetOrganId: 'stomach',
    options: ['stomach', 'liver', 'pancreas', 'small-intestine'],
    explanation: '胃壁具有厚实黏液保护层，避免 pH 约 1.5–2 的强胃酸侵蚀自身组织。',
  },
  {
    id: 'q-small-intestine',
    prompt: '人体最长的消化管道、内壁布满绒毛以最大化营养吸收面积的是？',
    hint: '盘曲于肚脐周围的腹腔中央。',
    targetOrganId: 'small-intestine',
    options: ['small-intestine', 'large-intestine', 'stomach', 'esophagus'],
    explanation: '成人小肠长约 5–7 米，绒毛与微绒毛将其有效吸收面积放大到约一个羽毛球场大小。',
  },
  {
    id: 'q-kidneys',
    prompt: '位于腰部脊柱两侧、每天滤过约 180 升原尿的“血液净化器”是？',
    hint: '呈一对蚕豆形，可切换背面视角观察。',
    targetOrganId: 'kidneys',
    options: ['kidneys', 'bladder', 'adrenals', 'liver'],
    explanation: '双肾内含约 200 万个肾单位，过滤代谢废物、调节水盐平衡，并将 99% 以上原尿重吸收。',
  },
  {
    id: 'q-pancreas',
    prompt: '哪个深藏在胃后方的腺体同时负责分泌“消化酶”与调控血糖的“胰岛素”？',
    hint: '可以开启“爆炸视图”更清晰地看到胃后方结构。',
    targetOrganId: 'pancreas',
    options: ['pancreas', 'stomach', 'gallbladder', 'thyroid'],
    explanation: '胰腺兼具外分泌（胰液消化酶）与内分泌（胰岛素/胰高血糖素）双重核心功能。',
  },
  {
    id: 'q-thyroid',
    prompt: '紧贴喉结下方呈蝴蝶形、分泌激素调控人体新陈代谢速率的内分泌腺体是？',
    hint: '位于颈部前下方、气管两侧。',
    targetOrganId: 'thyroid',
    options: ['thyroid', 'trachea', 'adrenals', 'pancreas'],
    explanation: '甲状腺分泌的甲状腺激素直接影响体温、心率和能量代谢，碘是其合成原料。',
  },
  {
    id: 'q-brain',
    prompt: '仅占体重约 2%，却消耗人体约 20% 氧气与能量的高级神经中枢是？',
    hint: '位于颅腔内，可点底部“头部”视角观察。',
    targetOrganId: 'brain',
    options: ['brain', 'cerebellum', 'spinal-cord', 'heart'],
    explanation: '大脑皮层布满回纹以增加神经元表面积，主导语言、记忆、思维与自主运动控制。',
  },
  {
    id: 'q-cerebellum',
    prompt: '位于颅后窝下方、主要负责维持身体平衡与精细动作协调的是？',
    hint: '切换背面并聚焦头部视角最容易看清。',
    targetOrganId: 'cerebellum',
    options: ['cerebellum', 'brain', 'spinal-cord', 'ears'],
    explanation: '小脑虽然体积远小于大脑，却拥有超过全脑一半数量的神经元，专门校准姿态与运动节奏。',
  },
  {
    id: 'q-prostate',
    prompt: '男性盆腔中紧贴膀胱下方、环绕尿道起始部的栗子形腺体是？',
    hint: '位于男性生殖系统盆腔深处。',
    targetOrganId: 'prostate',
    options: ['prostate', 'bladder', 'testes', 'kidneys'],
    explanation: '前列腺包绕后尿道，分泌前列腺液；中老年良性增生时容易压迫尿道导致夜尿或排尿费力。',
    genderOnly: 'male',
  },
  {
    id: 'q-uterus',
    prompt: '女性盆腔中央呈倒置梨形、内膜随激素周期性更替的肌性生殖器官是？',
    hint: '位于膀胱后上方，两侧连接输卵管。',
    targetOrganId: 'uterus',
    options: ['uterus', 'ovaries', 'bladder', 'large-intestine'],
    explanation: '子宫由内膜、厚实的三层交织平滑肌层与外膜构成，是月经形成与孕育胎儿的核心器官。',
    genderOnly: 'female',
  },
  {
    id: 'q-ovaries',
    prompt: '位于子宫两侧、负责产生卵子并分泌雌激素与孕激素的一对生殖腺是？',
    hint: '紧邻输卵管伞端，切换女性盆腔视角可见。',
    targetOrganId: 'ovaries',
    options: ['ovaries', 'uterus', 'kidneys', 'adrenals'],
    explanation: '双侧卵巢在育龄期通常交替排卵，其分泌的激素调控女性第二性征与月经周期。',
    genderOnly: 'female',
  },
];

export function getQuizForGender(gender: GenderMode): QuizQuestion[] {
  return ALL_QUIZ_QUESTIONS.filter((q) => !q.genderOnly || q.genderOnly === gender);
}
