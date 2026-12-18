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

const TERM_DICT: Array<[RegExp, string]> = [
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
  [/\bsubclavian artery\b/gi, '锁骨下动脉'],
  [/\bsubclavian vein\b/gi, '锁骨下静脉'],
  [/\bpulmonary trunk\b/gi, '肺动脉干'],
  [/\bpulmonary artery\b/gi, '肺动脉'],
  [/\bpulmonary vein\b/gi, '肺静脉'],
  [/\brenal artery\b/gi, '肾动脉'],
  [/\brenal vein\b/gi, '肾静脉'],
  [/\bfemoral artery\b/gi, '股动脉'],
  [/\bfemoral vein\b/gi, '股静脉'],
  [/\bhepatic artery\b/gi, '肝动脉'],
  [/\bhepatic veins?\b/gi, '肝静脉'],
  [/\bsplenic artery\b/gi, '脾动脉'],
  [/\bgastric artery\b/gi, '胃动脉'],
  [/\bmesenteric artery\b/gi, '肠系膜动脉'],
  [/\binterventricular artery\b/gi, '室间动脉'],
  [/\bcircumflex artery\b/gi, '旋支动脉'],
  [/\bleft atrium\b/gi, '左心房'],
  [/\bright atrium\b/gi, '右心房'],
  [/\bleft ventricle\b/gi, '左心室'],
  [/\bright ventricle\b/gi, '右心室'],
  [/\bthyroid gland\b/gi, '甲状腺'],
  [/\bsuprarenal gland\b/gi, '肾上腺'],
  [/\bparotid gland\b/gi, '腮腺'],
  [/\bvermiform appendix\b/gi, '阑尾'],
  [/\bascending colon\b/gi, '升结肠'],
  [/\btransverse colon\b/gi, '横结肠'],
  [/\bdescending colon\b/gi, '降结肠'],
  [/\bsigmoid colon\b/gi, '乙状结肠'],
  [/\bduodenum\b/gi, '十二指肠'],
  [/\bjejunum\b/gi, '空肠'],
  [/\bileum\b/gi, '回肠'],
  [/\boesophagus\b/gi, '食管'],
  [/\bgallbladder\b/gi, '胆囊'],
  [/\bpancreas\b/gi, '胰腺'],
  [/\bpancreatic duct\b/gi, '胰管'],
  [/\bbile duct\b/gi, '胆管'],
  [/\burinary bladder\b/gi, '膀胱'],
  [/\bureter\b/gi, '输尿管'],
  [/\burethra\b/gi, '尿道'],
  [/\bprostate\b/gi, '前列腺'],
  [/\bseminal gland\b/gi, '精囊腺'],
  [/\btestis\b/gi, '睾丸'],
  [/\bepididymis\b/gi, '附睾'],
  [/\bductus deferens\b/gi, '输精管'],
  [/\bejaculatory duct\b/gi, '射精管'],
  [/\buterus\b/gi, '子宫'],
  [/\bovary\b/gi, '卵巢'],
  [/\bfallopian tube\b/gi, '输卵管'],
  [/\brenal pelvis\b/gi, '肾盂'],
  [/\bkidney\b/gi, '肾脏'],
  [/\bliver\b/gi, '肝脏'],
  [/\bstomach\b/gi, '胃'],
  [/\btrachea\b/gi, '气管'],
  [/\bmain bronchus\b/gi, '主支气管'],
  [/\bbronchus\b/gi, '支气管'],
  [/\blung\b/gi, '肺'],
  [/\boptic nerve\b/gi, '视神经'],
  [/\bvagus nerve\b/gi, '迷走神经'],
  [/\bsciatic nerve\b/gi, '坐骨神经'],
  [/\btrigeminal nerve\b/gi, '三叉神经'],
  [/\bfacial nerve\b/gi, '面神经'],
  [/\bspinal cord\b/gi, '脊髓'],
  [/\bspinal nerve\b/gi, '脊神经'],
  [/\bmedulla oblongata\b/gi, '延髓'],
  [/\bmidbrain\b/gi, '中脑'],
  [/\bpons\b/gi, '脑桥'],
  [/\bcerebellum\b/gi, '小脑'],
  [/\bthalamus\b/gi, '丘脑'],
  [/\bhypothalamus\b/gi, '下丘脑'],
  [/\bhippocampus\b/gi, '海马体'],
  [/\brib\b/gi, '肋骨'],
  [/\bsternum\b/gi, '胸骨'],
  [/\bclavicle\b/gi, '锁骨'],
  [/\bscapula\b/gi, '肩胛骨'],
  [/\bhumerus\b/gi, '肱骨'],
  [/\bfemur\b/gi, '股骨'],
  [/\btibia\b/gi, '胫骨'],
  [/\bfibula\b/gi, '腓骨'],
  [/\bpelvis\b/gi, '骨盆'],
  [/\bsacrum\b/gi, '骶骨'],
  [/\bskull\b/gi, '颅骨'],
  [/\bmandible\b/gi, '下颌骨'],
  [/\bvertebra\b/gi, '椎骨'],
  [/\bartery\b/gi, '动脉'],
  [/\barteries\b/gi, '动脉分支'],
  [/\bvein\b/gi, '静脉'],
  [/\bveins\b/gi, '静脉分支'],
  [/\bnerve\b/gi, '神经'],
  [/\bsegment of\b/gi, '肝段·'],
  [/\bsuperior lobe of\b/gi, '上叶·'],
  [/\bmiddle lobe of\b/gi, '中叶·'],
  [/\binferior lobe of\b/gi, '下叶·'],
  [/\bleft\b/gi, '左侧'],
  [/\bright\b/gi, '右侧'],
];

/** 将 BodyParts3D / Z-Anatomy 真实英文节点名转为易读中文名 */
export function translateAnatomicalName(rawName: string): string {
  let sidePrefix = '';
  let cleaned = rawName.trim();
  if (/\.l$/i.test(cleaned)) {
    sidePrefix = '左侧 ';
    cleaned = cleaned.replace(/\.l$/i, '');
  } else if (/\.r$/i.test(cleaned)) {
    sidePrefix = '右侧 ';
    cleaned = cleaned.replace(/\.r$/i, '');
  }

  let translated = cleaned;
  for (const [pattern, zh] of TERM_DICT) {
    translated = translated.replace(pattern, zh);
  }

  // 如果包含中文，整理空格并返回
  if (/[\u4e00-\u9fa5]/.test(translated)) {
    return `${sidePrefix}${translated.replace(/\s+/g, ' ').trim()}`;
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
  let description = `真实人体解剖结构（源自 BodyParts3D / Z-Anatomy 医学三维数据集），属于${
    glbLayer === 'vascular'
      ? '心血管与血管网络系统'
      : glbLayer === 'nervous'
      ? '中枢与周围神经系统'
      : glbLayer === 'skeleton'
      ? '人体骨骼支撑系统'
      : '内脏器官与腺体系统'
  }。点击下方“进入精细解剖特写”可将其放大并查看详细微观结构或三维形态。`;

  let tissueLayers: TissueLayerInfo[] = [];
  if (specimenType === 'artery') {
    description = `${zhName}属于动脉血管分支，负责将高压富氧血液输送至对应脏器与组织。点击“进入精细解剖特写”可放大观察三层动脉血管壁剖面与动态红细胞血流。`;
    tissueLayers = ARTERY_WALL_LAYERS;
  } else if (specimenType === 'vein') {
    description = `${zhName}属于静脉血管分支，负责收集组织代谢后的静脉血并引导回流心脏。点击“进入精细解剖特写”可放大观察薄壁静脉结构、单向静脉瓣膜与血流方向。`;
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
