import type {
  DetailSpecimenType,
  GLBLayerId,
  OrganData,
  SelectedStructure,
  TissueLayerInfo,
} from '../types/anatomy';
import { ORGANS } from '../data/organs';

export const ARTERY_WALL_LAYERS: TissueLayerInfo[] = [
  {
    name: '外膜（Tunica externa）',
    englishName: 'Tunica Adventitia',
    color: '#d99a7e',
    description: '由致密胶原纤维与弹性纤维构成，包裹并保护血管，内含营养大血管壁的滋养血管。',
  },
  {
    name: '平滑肌中膜（Tunica media）',
    englishName: 'Tunica Media',
    color: '#c94c52',
    description: '动脉最厚的一层，富含环形平滑肌与弹性膜，能承受心脏泵血高压并调节血管舒缩与血压。',
  },
  {
    name: '内弹力膜与内膜（Tunica intima）',
    englishName: 'Tunica Intima & Endothelium',
    color: '#f0b8a8',
    description: '光滑的单层血管内皮细胞覆盖在基底膜上，减少血流摩擦并防止血小板异常凝结。',
  },
  {
    name: '动脉管腔与红细胞血流',
    englishName: 'Arterial Lumen & Erythrocytes',
    color: '#e53935',
    description: '富含氧合血红蛋白的双凹圆盘状红细胞在高压血流中高速奔流，向全身输送氧气。',
  },
];

export const VEIN_WALL_LAYERS: TissueLayerInfo[] = [
  {
    name: '外膜（Tunica externa）',
    englishName: 'Tunica Adventitia',
    color: '#6b8eb8',
    description: '静脉外膜相对较厚且富含胶原纤维，与周围结缔组织相连防止血管过度扩张。',
  },
  {
    name: '薄层平滑肌中膜（Tunica media）',
    englishName: 'Tunica Media',
    color: '#4c73a6',
    description: '静脉压力较低，平滑肌层明显薄于同级动脉，使静脉管腔更宽大且具有储血缓冲能力。',
  },
  {
    name: '内膜与静脉瓣（Venous Valve）',
    englishName: 'Tunica Intima & Valve',
    color: '#9bbce0',
    description: '内膜向管腔折返形成单向“静脉瓣膜”，像止回阀一样防止低血压静脉血在重力下倒流。',
  },
  {
    name: '静脉血流与血细胞',
    englishName: 'Venous Blood Flow',
    color: '#3b6ea5',
    description: '携带代谢后二氧化碳的脱氧静脉血沿静脉向心回流，进入右心与肺部重新氧合。',
  },
];

/** 第一级：多词医学专有名词精确映射（优先替换） */
const PHRASE_DICT: Array<[RegExp, string]> = [
  [/\bascending aorta\b/gi, '升主动脉'],
  [/\baortic arch\b/gi, '主动脉弓'],
  [/\bthoracic aorta\b/gi, '胸主动脉'],
  [/\babdominal aorta\b/gi, '腹主动脉'],
  [/\bsuperior vena cava\b/gi, '上腔静脉'],
  [/\binferior vena cava\b/gi, '下腔静脉'],
  [/\bhepatic portal vein\b/gi, '肝门静脉'],
  [/\bcoronary artery\b/gi, '冠状动脉'],
  [/\bcoronary sinus\b/gi, '冠状窦'],
  [/\bcommon carotid artery\b/gi, '颈总动脉'],
  [/\binternal carotid artery\b/gi, '颈内动脉'],
  [/\bexternal carotid artery\b/gi, '颈外动脉'],
  [/\binternal jugular vein\b/gi, '颈内静脉'],
  [/\bexternal jugular vein\b/gi, '颈外静脉'],
  [/\banterior jugular vein\b/gi, '颈前静脉'],
  [/\bsubclavian artery\b/gi, '锁骨下动脉'],
  [/\bsubclavian vein\b/gi, '锁骨下静脉'],
  [/\bbrachiocephalic trunk\b/gi, '头臂干'],
  [/\bbrachiocephalic vein\b/gi, '头臂静脉'],
  [/\bpulmonary trunk\b/gi, '肺动脉干'],
  [/\bpulmonary artery\b/gi, '肺动脉'],
  [/\bpulmonary vein\b/gi, '肺静脉'],
  [/\brenal artery\b/gi, '肾动脉'],
  [/\brenal vein\b/gi, '肾静脉'],
  [/\brenal pelvis\b/gi, '肾盂'],
  [/\bfemoral artery\b/gi, '股动脉'],
  [/\bfemoral vein\b/gi, '股静脉'],
  [/\bfemoral nerve\b/gi, '股神经'],
  [/\bpopliteal artery\b/gi, '腘动脉'],
  [/\bpopliteal vein\b/gi, '腘静脉'],
  [/\bbrachial artery\b/gi, '肱动脉'],
  [/\bbrachial vein\b/gi, '肱静脉'],
  [/\bbrachial plexus\b/gi, '臂丛神经'],
  [/\baxillary artery\b/gi, '腋动脉'],
  [/\baxillary vein\b/gi, '腋静脉'],
  [/\bradial artery\b/gi, '桡动脉'],
  [/\bulnar artery\b/gi, '尺动脉'],
  [/\bcommon iliac artery\b/gi, '髂总动脉'],
  [/\binternal iliac artery\b/gi, '髂内动脉'],
  [/\bexternal iliac artery\b/gi, '髂外动脉'],
  [/\bcommon iliac vein\b/gi, '髂总静脉'],
  [/\bsaphenous vein\b/gi, '隐静脉'],
  [/\bbasilic vein\b/gi, '贵要静脉'],
  [/\bcephalic vein\b/gi, '头静脉'],
  [/\bazygos vein\b/gi, '奇静脉'],
  [/\bhepatic artery\b/gi, '肝动脉'],
  [/\bhepatic veins?\b/gi, '肝静脉'],
  [/\bsplenic artery\b/gi, '脾动脉'],
  [/\bsplenic vein\b/gi, '脾静脉'],
  [/\bgastric artery\b/gi, '胃动脉'],
  [/\bceliac trunk\b/gi, '腹腔干'],
  [/\bmesenteric artery\b/gi, '肠系膜动脉'],
  [/\bmesenteric vein\b/gi, '肠系膜静脉'],
  [/\binterventricular artery\b/gi, '室间动脉'],
  [/\bcircumflex artery\b/gi, '旋支动脉'],
  [/\bcardiac vein\b/gi, '心静脉'],
  [/\bleft atrium\b/gi, '左心房'],
  [/\bright atrium\b/gi, '右心房'],
  [/\bleft ventricle\b/gi, '左心室'],
  [/\bright ventricle\b/gi, '右心室'],
  [/\bpapillary muscle\b/gi, '乳头肌'],
  [/\bthyroid gland\b/gi, '甲状腺'],
  [/\bparathyroid gland\b/gi, '甲状旁腺'],
  [/\bsuprarenal gland\b/gi, '肾上腺'],
  [/\bpineal gland\b/gi, '松果体'],
  [/\bparotid gland\b/gi, '腮腺'],
  [/\bparotid duct\b/gi, '腮腺管'],
  [/\bsubmandibular gland\b/gi, '下颌下腺'],
  [/\bsubmandibular duct\b/gi, '下颌下腺管'],
  [/\bsublingual gland\b/gi, '舌下腺'],
  [/\bvermiform appendix\b/gi, '阑尾'],
  [/\bascending colon\b/gi, '升结肠'],
  [/\btransverse colon\b/gi, '横结肠'],
  [/\bdescending colon\b/gi, '降结肠'],
  [/\bsigmoid colon\b/gi, '乙状结肠'],
  [/\bpancreatic duct\b/gi, '胰管'],
  [/\bbile duct\b/gi, '胆管'],
  [/\burinary bladder\b/gi, '膀胱'],
  [/\bseminal gland\b/gi, '精囊腺'],
  [/\bductus deferens\b/gi, '输精管'],
  [/\bejaculatory duct\b/gi, '射精管'],
  [/\bfallopian tube\b/gi, '输卵管'],
  [/\bmain bronchus\b/gi, '主支气管'],
  [/\blobar bronchus\b/gi, '叶支气管'],
  [/\bsegmental bronchus\b/gi, '段支气管'],
  [/\boptic nerve\b/gi, '视神经'],
  [/\bolfactory nerve\b/gi, '嗅神经'],
  [/\boculomotor nerve\b/gi, '动眼神经'],
  [/\btrochlear nerve\b/gi, '滑车神经'],
  [/\btrigeminal nerve\b/gi, '三叉神经'],
  [/\babducens nerve\b/gi, '展神经'],
  [/\bfacial nerve\b/gi, '面神经'],
  [/\bvestibulocochlear nerve\b/gi, '前庭蜗神经'],
  [/\bglossopharyngeal nerve\b/gi, '舌咽神经'],
  [/\bvagus nerve\b/gi, '迷走神经'],
  [/\baccessory nerve\b/gi, '副神经'],
  [/\bhypoglossal nerve\b/gi, '舌下神经'],
  [/\bsciatic nerve\b/gi, '坐骨神经'],
  [/\bphrenic nerve\b/gi, '膈神经'],
  [/\bmedian nerve\b/gi, '正中神经'],
  [/\bulnar nerve\b/gi, '尺神经'],
  [/\bradial nerve\b/gi, '桡神经'],
  [/\bspinal cord\b/gi, '脊髓'],
  [/\bspinal nerve\b/gi, '脊神经'],
  [/\bspinal ganglion\b/gi, '脊神经节'],
  [/\bmedulla oblongata\b/gi, '延髓'],
  [/\bcorpus callosum\b/gi, '胼胝体'],
  [/\bcostal cartilage\b/gi, '肋软骨'],
  [/\bmetatarsal bone\b/gi, '跖骨'],
  [/\bmetacarpal bone\b/gi, '掌骨'],
  [/\bsesamoid bones?\b/gi, '籽骨'],
  [/\bcervical vertebra\b/gi, '颈椎'],
  [/\bthoracic vertebra\b/gi, '胸椎'],
  [/\blumbar vertebra\b/gi, '腰椎'],
  [/\bsoft palate\b/gi, '软腭'],
  [/\bnasal cavity\b/gi, '鼻腔'],
  [/\bwhite matter\b/gi, '白质'],
  [/\bgray matter\b/gi, '灰质'],
];

/** 第二级：高频解剖词根、方位词与序数词映射（覆盖 1655 个真实节点） */
const WORD_DICT: Record<string, string> = {
  // 序数词
  first: '第一',
  second: '第二',
  third: '第三',
  fourth: '第四',
  fifth: '第五',
  sixth: '第六',
  seventh: '第七',
  eighth: '第八',
  ninth: '第九',
  tenth: '第十',
  eleventh: '第十一',
  twelfth: '第十二',
  // 方位与层次修饰词
  left: '左',
  right: '右',
  anterior: '前',
  posterior: '后',
  superior: '上',
  inferior: '下',
  upper: '上',
  lower: '下',
  medial: '内侧',
  lateral: '外侧',
  middle: '中',
  central: '中央',
  deep: '深',
  superficial: '浅',
  internal: '内',
  external: '外',
  proximal: '近节',
  distal: '远节',
  common: '总',
  proper: '固有',
  accessory: '副',
  ascending: '升',
  descending: '降',
  transverse: '横',
  dorsal: '背侧',
  ventral: '腹侧',
  palmar: '掌侧',
  plantar: '足底',
  apical: '尖',
  basal: '底',
  lingular: '舌',
  apicoposterior: '尖后',
  anteromedial: '前内侧',
  inferolateral: '下外侧',
  superolateral: '上外侧',
  // 血管与循环
  artery: '动脉',
  arteries: '动脉',
  vein: '静脉',
  veins: '静脉',
  venous: '静脉',
  arterial: '动脉',
  vascular: '血管',
  aorta: '主动脉',
  coronary: '冠状',
  pulmonary: '肺',
  carotid: '颈',
  jugular: '颈静脉',
  subclavian: '锁骨下',
  axillary: '腋',
  brachial: '肱',
  antebrachial: '前臂',
  radial: '桡',
  ulnar: '尺',
  femoral: '股',
  tibial: '胫',
  fibular: '腓',
  peroneal: '腓',
  popliteal: '腘',
  genicular: '膝',
  iliac: '髂',
  iliolumbar: '髂腰',
  gluteal: '臀',
  obturator: '闭孔',
  pudendal: '阴部',
  epigastric: '腹壁',
  intercostal: '肋间',
  subcostal: '肋下',
  thoracic: '胸',
  lumbar: '腰',
  cervical: '颈',
  phrenic: '膈',
  hepatic: '肝',
  splenic: '脾',
  gastric: '胃',
  gastroduodenal: '胃十二指肠',
  pancreaticoduodenal: '胰十二指肠',
  mesenteric: '肠系膜',
  colic: '结肠',
  ileocolic: '回结肠',
  ileal: '回肠',
  appendicular: '阑尾',
  renal: '肾',
  intrarenal: '肾内',
  suprarenal: '肾上腺',
  cerebral: '大脑',
  cerebellar: '小脑',
  meningeal: '脑膜',
  ophthalmic: '眼',
  maxillary: '上颌',
  mandibular: '下颌',
  facial: '面',
  lingual: '舌',
  buccal: '颊',
  mental: '颏',
  angular: '内眦',
  labial: '唇',
  nasal: '鼻',
  ethmoidal: '筛',
  lacrimal: '泪腺',
  orbital: '眶',
  temporal: '颞',
  occipital: '枕',
  parietal: '顶',
  frontal: '额',
  precentral: '中央前',
  postcentral: '中央后',
  cingulate: '扣带',
  humeral: '肱骨',
  subscapular: '肩胛下',
  circumflex: '旋',
  collateral: '副',
  perforating: '穿',
  interosseous: '骨间',
  digital: '指/趾',
  saphenous: '隐',
  marginal: '边缘',
  septal: '隔',
  sinus: '窦',
  trunk: '干',
  arch: '弓',
  bifurcation: '分叉',
  heart: '心脏',
  atrium: '心房',
  ventricle: '心室',
  valve: '瓣膜',
  leaflet: '瓣叶',
  // 内脏器官与腺体
  lung: '肺',
  trachea: '气管',
  bronchus: '支气管',
  epiglottis: '会厌',
  larynx: '喉',
  pharynx: '咽',
  nasopharynx: '鼻咽',
  oropharynx: '口咽',
  laryngopharynx: '喉咽',
  oesophagus: '食管',
  esophagus: '食管',
  stomach: '胃',
  mucosa: '黏膜',
  liver: '肝脏',
  gallbladder: '胆囊',
  pancreas: '胰腺',
  spleen: '脾脏',
  duodenum: '十二指肠',
  jejunum: '空肠',
  ileum: '回肠',
  colon: '结肠',
  cecum: '盲肠',
  rectum: '直肠',
  appendix: '阑尾',
  taenia: '结肠带',
  kidney: '肾脏',
  ureter: '输尿管',
  bladder: '膀胱',
  urethra: '尿道',
  prostate: '前列腺',
  testis: '睾丸',
  epididymis: '附睾',
  uterus: '子宫',
  ovary: '卵巢',
  ovaries: '卵巢',
  penis: '阴茎',
  glans: '龟头',
  corpus: '海绵体',
  thyroid: '甲状腺',
  adenohypophysis: '腺垂体',
  neurohypophysis: '神经垂体',
  tongue: '舌',
  gingiva: '牙龈',
  uvula: '悬雍垂',
  palate: '腭',
  eyeball: '眼球',
  gland: '腺',
  duct: '管',
  // 神经系统
  nerve: '神经',
  nerves: '神经',
  brain: '大脑',
  cerebellum: '小脑',
  midbrain: '中脑',
  pons: '脑桥',
  thalamus: '丘脑',
  hypothalamus: '下丘脑',
  hippocampus: '海马体',
  hippocampal: '海马',
  gyrus: '脑回',
  gyri: '脑回',
  sulcus: '脑沟',
  sulci: '脑沟',
  nucleus: '核团',
  tract: '传导束',
  plexus: '丛',
  ganglion: '神经节',
  root: '根',
  cutaneous: '皮',
  muscular: '肌',
  muscle: '肌',
  alveolar: '牙槽',
  mylohyoid: '下颌舌骨',
  chorda: '鼓索',
  tympani: '鼓室',
  vestibular: '前庭',
  cochlear: '耳蜗',
  peduncle: '脚',
  tonsil: '扁桃体',
  lingula: '舌叶',
  pyramid: '锥体',
  aqueduct: '导水管',
  chiasm: '交叉',
  commissure: '连合',
  horn: '角',
  canal: '管',
  // 骨骼系统
  bone: '骨',
  bones: '骨',
  cartilage: '软骨',
  skull: '颅骨',
  cranium: '颅骨',
  mandible: '下颌骨',
  maxilla: '上颌骨',
  zygomatic: '颧骨',
  sphenoid: '蝶骨',
  ethmoid: '筛骨',
  hyoid: '舌骨',
  incus: '砧骨',
  malleus: '锤骨',
  stapes: '镫骨',
  rib: '肋骨',
  ribs: '肋骨',
  sternum: '胸骨',
  manubrium: '胸骨柄',
  xiphoid: '剑突',
  clavicle: '锁骨',
  scapula: '肩胛骨',
  vertebra: '椎骨',
  sacrum: '骶骨',
  coccyx: '尾骨',
  pelvis: '骨盆',
  ilium: '髂骨',
  ischium: '坐骨',
  pubis: '耻骨',
  humerus: '肱骨',
  radius: '桡骨',
  ulna: '尺骨',
  carpal: '腕骨',
  metacarpal: '掌骨',
  femur: '股骨',
  patella: '髌骨',
  tibia: '胫骨',
  fibula: '腓骨',
  tarsal: '跗骨',
  talus: '距骨',
  calcaneus: '跟骨',
  metatarsal: '跖骨',
  phalanx: '指/趾骨',
  finger: '指/趾',
  hand: '手',
  foot: '足',
  tooth: '牙',
  incisor: '切牙',
  canine: '尖牙',
  premolar: '前磨牙',
  molar: '磨牙',
  // 通用解剖后缀
  branch: '分支',
  branches: '分支',
  division: '支',
  lobe: '叶',
  lobar: '叶',
  lobule: '小叶',
  segment: '段',
  segmental: '段',
  part: '部',
  body: '体',
  head: '头',
  neck: '颈',
  tail: '尾',
  surface: '面',
  border: '缘',
  process: '突',
  notch: '切迹',
  fossa: '窝',
  groove: '沟',
  foramen: '孔',
  spine: '棘',
  crest: '嵴',
  tubercle: '结节',
  tuberosity: '粗隆',
  condyle: '髁',
  epicondyle: '上髁',
  trochanter: '转子',
  malleolus: '踝',
  costal: '肋',
  spinal: '脊',
  corticospinal: '皮质脊髓',
  spinothalamic: '脊髓丘脑',
  spinocerebellar: '脊髓小脑',
  vestibulospinal: '前庭脊髓',
  reticulospinal: '网状脊髓',
  tectospinal: '顶盖脊髓',
  rubrospinal: '红核脊髓',
  reticular: '网状',
  medullaris: '髓纹',
  stria: '纹',
  occipitotemporal: '枕颞',
  parahippocampal: '海马旁',
  intermediate: '中间',
  free: '自由',
  omental: '网膜',
  mesocolic: '结肠系膜',
};

function translateSegment(text: string): string {
  let out = text;

  // 1. 先替换多词医学专有名词
  for (const [pattern, zh] of PHRASE_DICT) {
    out = out.replace(pattern, zh);
  }

  // 2. 逐词替换剩余英文解剖词根
  out = out.replace(/[a-zA-Z]+/g, (word) => {
    const lower = word.toLowerCase();
    if (lower === 'of' || lower === 'the' || lower === 'to' || lower === 'in') return '';
    if (lower === 'and') return '与';
    if (WORD_DICT[lower]) return WORD_DICT[lower];
    // 尝试去掉复数 s 再查表
    if (lower.endsWith('s') && WORD_DICT[lower.slice(0, -1)]) {
      return WORD_DICT[lower.slice(0, -1)];
    }
    // 保留罗马数字或肺段编号（如 I, II, BVI 等）
    if (/^(B?[IVX]+|\d+)$/.test(word)) return word;
    return word;
  });

  // 3. 清理多余括号、斜杠与空格
  return out
    .replace(/\/\/.*$/g, '')
    .replace(/[()'*"`]/g, '')
    .replace(/\s+/g, '')
    .trim();
}

/** 将 BodyParts3D / Z-Anatomy 真实英文节点名转为流畅中文解剖名 */
export function translateAnatomicalName(rawName: string): string {
  let sidePrefix = '';
  let cleaned = rawName.trim().replace(/_/g, ' ');

  if (/\.l$/i.test(cleaned)) {
    sidePrefix = '左侧';
    cleaned = cleaned.replace(/\.l$/i, '');
  } else if (/\.r$/i.test(cleaned)) {
    sidePrefix = '右侧';
    cleaned = cleaned.replace(/\.r$/i, '');
  } else if (/\.j$/i.test(cleaned)) {
    cleaned = cleaned.replace(/\.j$/i, '');
  }

  // 处理英语 "A of B" 结构，按中文语序反转为 "B + A"（如 "Superior lobe of right lung" -> "右肺上叶"）
  const ofMatch = cleaned.match(/^(.+?)\s+of\s+(.+)$/i);
  let translated: string;
  if (ofMatch) {
    const partA = translateSegment(ofMatch[1]);
    const partB = translateSegment(ofMatch[2]);
    translated = `${partB}${partA}`;
  } else {
    translated = translateSegment(cleaned);
  }

  // 避免重复出现 "左侧左..." 或 "右侧右..."
  if (sidePrefix && translated.startsWith(sidePrefix[0])) {
    sidePrefix = '';
  }

  const finalZh = `${sidePrefix}${translated}`.trim();
  if (/[\u4e00-\u9fa5]/.test(finalZh)) {
    return finalZh;
  }
  return `${sidePrefix}${cleaned}`;
}

/** 尝试将真实 GLB 的 Mesh 名称匹配到核心科普知识库 OrganData */
export function matchOrganByMeshName(meshName: string): OrganData | null {
  for (const organ of ORGANS) {
    for (const pattern of organ.meshPatterns) {
      if (new RegExp(pattern, 'i').test(meshName)) {
        return organ;
      }
    }
  }
  return null;
}

/** 判断任意真实 Mesh 点击后最适合展示的精细微观/剖面特写类型 */
export function inferSpecimenType(
  rawMeshName: string,
  glbLayer: GLBLayerId,
  matchedOrgan: OrganData | null
): DetailSpecimenType {
  if (matchedOrgan) return matchedOrgan.specimenType;

  const lower = rawMeshName.toLowerCase();
  if (/(artery|arteries|aorta|pulmonary trunk)/.test(lower)) return 'artery';
  if (/(vein|veins|vena cava|sinus)/.test(lower)) return 'vein';
  if (/(atrium|ventricle|heart|papillary muscle)/.test(lower)) return 'heart';
  if (/(lung|bronchus|trachea)/.test(lower)) return 'lung';
  if (/(liver|hepatic)/.test(lower)) return 'liver';
  if (/(kidney|renal)/.test(lower)) return 'kidney';
  if (/(stomach)/.test(lower)) return 'stomach';
  if (/(colon|intestin|jejunum|duodenum|ileum|appendix)/.test(lower)) return 'intestine';
  if (/(uterus|ovary|fallopian)/.test(lower)) return 'uterus';
  if (/(prostate)/.test(lower)) return 'prostate';
  if (glbLayer === 'nervous' && /(cerebr|thalam|hippocamp|pons|medulla|cerebell)/.test(lower)) {
    return 'brain';
  }
  return 'mesh-closeup';
}

export function buildSelectedStructure(
  rawMeshName: string,
  glbLayer: GLBLayerId
): SelectedStructure {
  const matchedOrgan = matchOrganByMeshName(rawMeshName);
  const specimenType = inferSpecimenType(rawMeshName, glbLayer, matchedOrgan);

  if (matchedOrgan) {
    return {
      organ: matchedOrgan,
      rawMeshName,
      displayName: matchedOrgan.name,
      glbLayer,
      specimenType,
      description: matchedOrgan.summary,
      tissueLayers: matchedOrgan.tissueLayers,
    };
  }

  const zhName = translateAnatomicalName(rawMeshName);
  let description = `${zhName}是真实人体解剖结构（源自 BodyParts3D / Z-Anatomy 医学三维数据集），属于${
    glbLayer === 'vascular'
      ? '心血管与血管网络系统'
      : glbLayer === 'nervous'
      ? '中枢与周围神经系统'
      : glbLayer === 'skeleton'
      ? '人体骨骼支撑系统'
      : '内脏器官与腺体系统'
  }。点击下方“放大检视”可在独立 3D 实验室中查看详细微观结构或真实三维形态。`;

  let tissueLayers: TissueLayerInfo[] = [];
  if (specimenType === 'artery') {
    description = `${zhName}属于动脉血管分支，负责将高压富氧血液输送至对应脏器与组织。点击下方按钮可放大观察三层动脉血管壁剖面与动态红细胞血流。`;
    tissueLayers = ARTERY_WALL_LAYERS;
  } else if (specimenType === 'vein') {
    description = `${zhName}属于静脉血管分支，负责收集组织代谢后的静脉血并引导回流心脏。点击下方按钮可放大观察薄壁静脉结构、单向静脉瓣膜与血流方向。`;
    tissueLayers = VEIN_WALL_LAYERS;
  }

  return {
    organ: null,
    rawMeshName,
    displayName: zhName,
    glbLayer,
    specimenType,
    description,
    tissueLayers,
  };
}
