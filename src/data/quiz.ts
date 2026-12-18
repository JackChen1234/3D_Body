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
];

export function getQuizForGender(gender: GenderMode): QuizQuestion[] {
  return ALL_QUIZ_QUESTIONS.filter((q) => !q.genderOnly || q.genderOnly === gender);
}
