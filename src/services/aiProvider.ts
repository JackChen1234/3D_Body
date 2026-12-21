import type {
  AIAnalysisProvider,
  AIConfig,
  OrganData,
  RelatedOrganRecommendation,
  SymptomAnalysisResult,
} from '../types/anatomy';

const STORAGE_KEY = '3d_body_ai_config_v1';
const STANDARD_DISCLAIMER =
  '本分析由 AI / 科普规则引擎生成，仅供健康科普与器官位置参考，不能替代执业医师面诊与临床诊断。';

export const DEFAULT_AI_CONFIG: AIConfig = {
  mode: import.meta.env.VITE_AI_PROXY_URL ? 'openai-compatible' : 'builtin',
  baseUrl: import.meta.env.VITE_AI_PROXY_URL || 'https://api.openai.com/v1',
  apiKey: '',
  model: 'gpt-4o-mini',
};

export function loadAIConfig(): AIConfig {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_AI_CONFIG;
    const parsed = JSON.parse(raw) as Partial<AIConfig>;
    return {
      mode: parsed.mode === 'openai-compatible' ? 'openai-compatible' : 'builtin',
      baseUrl: parsed.baseUrl || DEFAULT_AI_CONFIG.baseUrl,
      apiKey: parsed.apiKey || '',
      model: parsed.model || DEFAULT_AI_CONFIG.model,
    };
  } catch {
    return DEFAULT_AI_CONFIG;
  }
}

export function saveAIConfig(config: AIConfig): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(config));
  } catch {
    // 忽略隐私模式下 localStorage 写入失败
  }
}

interface SymptomRule {
  patterns: RegExp[];
  summary: string;
  relatedOrgans: RelatedOrganRecommendation[];
  possibleCauses: string[];
  careTips: string;
  redFlags: string;
}

const SYMPTOM_RULES: SymptomRule[] = [
  {
    patterns: [/右上腹/, /肝区/, /油腻.*痛/, /胆囊/, /黄疸/, /右肋下/],
    summary:
      '右上腹及右肋弓下方主要分布着肝脏与胆囊。该区域的隐痛、闷胀或进食油腻后加重，通常与胆汁排泄负荷、胆道系统或肝包膜受牵拉有关，同时也需兼顾邻近胃十二指肠的牵涉痛。',
    relatedOrgans: [
      {
        organId: 'gallbladder',
        relevance: 'high',
        reason: '进食油腻食物后胆囊收缩排胆汁，若存在胆结石或胆囊炎易诱发右上腹阵痛或隐痛。',
      },
      {
        organId: 'liver',
        relevance: 'high',
        reason: '肝脏位于右上腹核心区域，脂肪肝、肝功能负荷过重或炎症可引起肝区闷胀不适。',
      },
      {
        organId: 'stomach',
        relevance: 'medium',
        reason: '胃窦及十二指肠紧邻右上腹，消化不良或胃十二指肠炎症有时也会表现为类似位置疼痛。',
      },
    ],
    possibleCauses: [
      '胆囊结石或慢性胆囊炎（油腻饮食、饱餐后高发）',
      '脂肪肝、熬夜饮酒导致的肝脏代谢负荷增加',
      '胃炎、十二指肠溃疡引起的上腹牵涉不适',
    ],
    careTips: '近期建议清淡低脂饮食、规律吃早餐、避免饮酒与暴饮暴食，观察疼痛是否与进食油腻明显相关。',
    redFlags: '若出现剧烈绞痛、发热寒战、皮肤或眼白发黄（黄疸）、持续呕吐，请立即前往急诊或消化内科就诊。',
  },
  {
    patterns: [/胸闷/, /胸痛/, /心慌/, /心悸/, /气短/, /心口/, /喘不上气/, /左胸/],
    summary:
      '胸部发闷、疼痛、心悸或气短常与胸腔内的循环系统（心脏）及呼吸系统（双肺与气道）密切相关，部分情况下也可能由食管反流或情绪紧张引发。',
    relatedOrgans: [
      {
        organId: 'heart',
        relevance: 'high',
        reason: '心脏位于胸腔偏左侧，心律不齐、心肌供血不足或过度劳累均可能导致心慌、胸闷或压榨感。',
      },
      {
        organId: 'left-lung',
        relevance: 'high',
        reason: '左肺包绕心脏外侧，气道痉挛、肺部炎症或胸膜刺激可引发呼吸不畅与胸痛。',
      },
      {
        organId: 'right-lung',
        relevance: 'medium',
        reason: '双肺共同承担换气功能，呼吸系统负荷或感染常伴随气短与胸闷。',
      },
      {
        organId: 'esophagus',
        relevance: 'medium',
        reason: '胃食管反流引起的胸骨后烧灼感，有时容易与心前区不适混淆。',
      },
    ],
    possibleCauses: [
      '熬夜、压力大、过量咖啡因引起的窦性心动过速或功能性心悸',
      '心肌缺血、心律失常等心血管问题',
      '哮喘、支气管/肺部感染或胸膜炎引起的呼吸受限',
      '胃食管反流病导致的胸骨后隐痛',
    ],
    careTips: '立即停止剧烈活动并静坐深呼吸休息，避免浓茶、咖啡与熬夜；可记录发作时的心率与持续时间。',
    redFlags:
      '若出现压榨性胸痛持续超过 15 分钟、疼痛向左肩/后背/下颌放射、大汗淋漓、晕厥或明显呼吸困难，请立即拨打急救电话或就近急诊！',
  },
  {
    patterns: [/胃痛/, /胃胀/, /反酸/, /烧心/, /恶心/, /呕吐/, /左上腹/, /上腹痛/, /消化不良/, /打嗝/],
    summary:
      '上腹正中及偏左侧的胀痛、反酸、烧心或恶心，核心指向胃与食管下段，若疼痛偏深并向背部放射，也需警惕位于胃后方的胰腺。',
    relatedOrgans: [
      {
        organId: 'stomach',
        relevance: 'high',
        reason: '胃酸分泌异常、胃黏膜受刺激或胃动力不足是饭后胃胀、反酸和上腹痛最直接的原因。',
      },
      {
        organId: 'esophagus',
        relevance: 'high',
        reason: '胃内容物反流至食管下段会刺激食管黏膜，产生明显的“烧心”与咽部异物感。',
      },
      {
        organId: 'pancreas',
        relevance: 'medium',
        reason: '胰腺横卧于胃后方，暴饮暴食或饮酒后若出现持续剧烈上腹痛伴背痛需排查胰腺炎。',
      },
    ],
    possibleCauses: [
      '急慢性胃炎、幽门螺杆菌感染或消化性溃疡',
      '胃食管反流病（饱餐后平躺或食管下括约肌松弛诱发）',
      '进食过快、辛辣刺激或精神焦虑导致的功能性消化不良',
    ],
    careTips: '少食多餐、细嚼慢咽，避免空腹喝浓咖啡、辛辣生冷食物及睡前 2 小时内进食。',
    redFlags: '若伴随呕血、黑便（柏油样便）、持续剧烈上腹痛向腰背放射或短期不明原因体重骤降，请尽快就医。',
  },
  {
    patterns: [/痛经/, /月经/, /经期/, /子宫/, /卵巢/, /盆腔痛/, /小腹坠痛/],
    summary:
      '女性下腹正中或双侧隐痛、坠胀及经期痉挛性疼痛，主要涉及盆腔内的子宫与双侧卵巢/输卵管（请切换到“女性模型”查看对应三维解剖位置）。',
    relatedOrgans: [
      {
        organId: 'uterus',
        relevance: 'high',
        reason: '子宫平滑肌在经期受前列腺素刺激产生强烈收缩，是原发性痛经与下腹坠胀的主要来源。',
      },
      {
        organId: 'ovaries',
        relevance: 'high',
        reason: '排卵期单侧下腹微痛、黄体或卵巢囊肿变化常引起一侧下腹牵拉或隐痛。',
      },
      {
        organId: 'bladder',
        relevance: 'medium',
        reason: '膀胱紧贴子宫前方，盆腔充血或炎症时常伴随轻度尿频。',
      },
    ],
    possibleCauses: [
      '原发性痛经（经期前列腺素分泌升高导致子宫肌层痉挛）',
      '子宫内膜异位症、子宫肌瘤或盆腔炎性疾病',
      '排卵期生理性微痛或卵巢功能性囊肿',
    ],
    careTips: '经期注意下腹保暖、避免生冷刺激饮食与剧烈熬夜；若每月痛经进行性加重建议做妇科超声检查。',
    redFlags: '若突发一侧下腹剧烈撕裂样疼痛、伴头晕出冷汗、发热或异常大量出血，请立即前往妇科急诊！',
  },
  {
    patterns: [/前列腺/, /夜尿/, /排尿费力/, /尿等待/, /会阴/],
    summary:
      '男性尿频、夜尿增多、排尿等待或会阴部坠胀，重点指向包绕尿道起始部的前列腺与上方膀胱（请切换到“男性模型”查看对应三维解剖位置）。',
    relatedOrgans: [
      {
        organId: 'prostate',
        relevance: 'high',
        reason: '前列腺紧贴膀胱颈并环绕后尿道，发生炎症或良性增生时极易压迫尿道引发排尿困难与夜尿。',
      },
      {
        organId: 'bladder',
        relevance: 'high',
        reason: '长期排尿阻力增加会使膀胱逼尿肌代偿肥厚、残余尿增多，加重尿频尿急。',
      },
    ],
    possibleCauses: [
      '久坐、饮水少、辛辣酒精刺激诱发的慢性前列腺炎',
      '中老年男性高发的良性前列腺增生（BPH）',
      '合并下尿路感染或膀胱过度活动症',
    ],
    careTips: '减少久坐与长时间骑行、避免憋尿和过量饮酒辛辣、保持规律温水坐浴与适度锻炼。',
    redFlags: '若出现急性尿潴留（完全排不出尿）、肉眼血尿、持续高热寒战，请立即前往泌尿外科急诊。',
  },
  {
    patterns: [/腰痛/, /腰酸/, /腰部/, /排尿/, /尿频/, /尿急/, /尿痛/, /小腹/, /血尿/, /肾/],
    summary:
      '腰部两侧深处酸痛或伴随尿频、尿急、尿痛及小腹坠胀，重点关注泌尿系统的肾脏与膀胱，同时日常久坐肌肉劳损也需鉴别。',
    relatedOrgans: [
      {
        organId: 'kidneys',
        relevance: 'high',
        reason: '双肾位于腰部脊柱两侧深处，肾结石、肾盂肾炎或尿路梗阻常表现为一侧或双侧腰部酸胀、叩击痛。',
      },
      {
        organId: 'bladder',
        relevance: 'high',
        reason: '膀胱位于小腹最下方，膀胱炎或尿路感染常引起尿频、尿急、排尿灼痛与下腹坠胀感。',
      },
    ],
    possibleCauses: [
      '泌尿系结石（肾结石/输尿管结石，常伴阵发性剧烈腰腹痛）',
      '下尿路感染或膀胱炎（饮水少、久坐憋尿高发）',
      '久坐姿势不良引起的腰肌劳损或腰椎问题（通常无排尿异常）',
    ],
    careTips: '适当增加温开水摄入以促进尿液冲刷、切勿憋尿、注意局部保暖与规律活动腰背。',
    redFlags: '若出现肉眼血尿、突发剧烈肾绞痛、高热寒战或明显排尿困难/无尿，请立即前往泌尿外科或急诊。',
  },
  {
    patterns: [/肚子痛/, /腹痛/, /肚脐/, /腹泻/, /拉肚子/, /便秘/, /下腹/, /胀气/, /肠/],
    summary:
      '肚脐周围或中下腹部的绞痛、胀气、腹泻或便秘，主要涉及腹腔内盘曲的小肠与环绕其外周的大肠。',
    relatedOrgans: [
      {
        organId: 'small-intestine',
        relevance: 'high',
        reason: '小肠位于肚脐周围，食物不洁、受凉或消化吸收不良常引发脐周阵发性绞痛与腹泻。',
      },
      {
        organId: 'large-intestine',
        relevance: 'high',
        reason: '大肠呈框状分布于腹腔四周，便秘、肠易激、结肠胀气或右下腹阑尾区域不适均与之相关。',
      },
      {
        organId: 'stomach',
        relevance: 'medium',
        reason: '急性胃肠炎常同时累及胃与肠道，伴随恶心或上腹不适。',
      },
    ],
    possibleCauses: [
      '饮食不洁或腹部受凉引起的急性胃肠炎',
      '膳食纤维与饮水不足、久坐引起的功能性便秘或肠胀气',
      '肠易激综合征（与情绪压力、特定食物敏感相关）',
    ],
    careTips: '腹泻期间注意少量多次补充电解质水、清淡易消化饮食；便秘人群可增加蔬果粗粮与适度步行。',
    redFlags:
      '若疼痛逐渐转移并固定于右下腹（警惕急性阑尾炎）、腹部僵硬按压剧痛、高热或便血，请立即就医。',
  },
  {
    patterns: [/头痛/, /头晕/, /偏头痛/, /失眠/, /眩晕/, /后脑/, /平衡/, /脑/],
    summary:
      '头痛、头晕、眩晕或平衡感下降主要与颅内的神经中枢（大脑与小脑）及其供血状态密切相关，也常受睡眠、颈椎与血压波动影响。',
    relatedOrgans: [
      {
        organId: 'brain',
        relevance: 'high',
        reason: '大脑负责感觉与高级神经活动，睡眠不足、血管舒缩异常（偏头痛）或血压波动常引发头痛头晕。',
      },
      {
        organId: 'cerebellum',
        relevance: 'high',
        reason: '小脑主管身体平衡与协调，若伴随明显天旋地转、站立或行走不稳需重点评估小脑及前庭系统。',
      },
      {
        organId: 'heart',
        relevance: 'medium',
        reason: '心输出量波动或血压异常会直接影响脑部供血，诱发一过性头晕黑朦。',
      },
    ],
    possibleCauses: [
      '睡眠不足、长期精神紧张诱发的紧张性头痛或偏头痛',
      '血压偏高/偏低或体位性低血压导致的脑供血波动',
      '内耳前庭问题或颈椎劳损引起的眩晕',
    ],
    careTips: '在安静暗光环境闭目休息、规律作息、避免长时间低头看屏幕，有条件时可测量一次血压。',
    redFlags:
      '若出现“一生中最剧烈”的突发雷击样头痛、单侧肢体麻木无力、口角歪斜、言语不清或视物重影，请立即拨打急救电话！',
  },
  {
    patterns: [/咳嗽/, /咳痰/, /咽喉/, /哮喘/, /气管/, /嗓子/, /呼吸/],
    summary:
      '咳嗽、咳痰、气道发痒或喘息主要指向呼吸道的通气管道（气管与支气管）及气体交换器官（左、右肺）。',
    relatedOrgans: [
      {
        organId: 'trachea',
        relevance: 'high',
        reason: '气管与支气管黏膜受到冷空气、粉尘或病原体刺激时，会触发咳嗽反射以清除异物和痰液。',
      },
      {
        organId: 'left-lung',
        relevance: 'high',
        reason: '下呼吸道感染若波及肺实质（如肺炎），常伴随持续咳嗽、黄痰、胸闷或发热。',
      },
      {
        organId: 'right-lung',
        relevance: 'high',
        reason: '右主支气管较粗直，异物或分泌物相对容易进入右肺引发局部炎症反应。',
      },
    ],
    possibleCauses: [
      '上呼吸道感染后气道高反应性或急性支气管炎',
      '过敏性咳嗽、哮喘或冷空气/粉尘刺激',
      '肺部感染或胃食管反流引起的慢性刺激性干咳',
    ],
    careTips: '多喝温水湿润气道、保持室内适宜湿度、远离烟雾与刺激性气味；外出雾霾或寒冷天可佩戴口罩。',
    redFlags: '若持续高热不退、咳铁锈色痰或咯血、呼吸急促口唇发绀，请及时前往呼吸内科或急诊就诊。',
  },
  {
    patterns: [/脖子/, /甲状腺/, /甲亢/, /甲减/, /怕热/, /多汗/, /手抖/, /咽部肿/, /喉结/],
    summary:
      '颈前部肿大、怕热多汗、心慌手抖或无明显原因的体重骤变，常提示内分泌代谢中枢——甲状腺功能异常。',
    relatedOrgans: [
      {
        organId: 'thyroid',
        relevance: 'high',
        reason: '甲状腺激素水平过高（甲亢）或过低（甲减）会直接扰乱全身代谢、情绪与心率。',
      },
      {
        organId: 'trachea',
        relevance: 'medium',
        reason: '甲状腺紧贴气管两侧，明显肿大时可能带来咽部压迫感或吞咽异物感。',
      },
      {
        organId: 'heart',
        relevance: 'medium',
        reason: '甲状腺激素升高常诱发心动过速与心悸不适。',
      },
    ],
    possibleCauses: [
      '甲状腺结节、甲状腺炎或自身免疫性甲状腺疾病',
      '碘摄入过多/不足导致的甲状腺功能波动',
      '长期精神压力大、熬夜诱发的内分泌紊乱',
    ],
    careTips: '避免长期过量摄入高碘食物（如大量海带紫菜），保持作息规律；可体检抽血查甲功五项及甲状腺超声。',
    redFlags: '若颈部包块短期内迅速增大、声音持续嘶哑或出现吞咽/呼吸困难，请尽快前往内分泌科或头颈外科就诊。',
  },
  {
    patterns: [/眼干/, /眼痛/, /视力/, /模糊/, /耳鸣/, /听力/, /鼻子/, /鼻塞/, /嗅觉/],
    summary:
      '眼部干涩模糊、耳鸣听力波动或鼻塞嗅觉减退，主要对应头面部的感官器官（眼睛、耳朵、鼻子）及其邻近神经通路。',
    relatedOrgans: [
      {
        organId: 'eyes',
        relevance: 'high',
        reason: '长时间近距离用眼易导致睫状肌痉挛与泪膜不稳定，引发眼干、酸胀及视力模糊。',
      },
      {
        organId: 'ears',
        relevance: 'high',
        reason: '内耳微循环波动、噪音刺激或中耳炎常表现为耳鸣、耳闷或听力下降。',
      },
      {
        organId: 'nose',
        relevance: 'medium',
        reason: '过敏性鼻炎、鼻窦炎或病毒感染会导致鼻黏膜充血肿胀，引发鼻塞与嗅觉下降。',
      },
    ],
    possibleCauses: [
      '长时间盯屏幕导致的视疲劳与干眼症',
      '熬夜、精神紧张或噪音暴露引起的神经性耳鸣',
      '过敏性鼻炎、急慢性鼻窦炎导致的鼻塞不适',
    ],
    careTips: '遵循“20-20-20”用眼休息法，远离长时间高音量耳机，室内保持适宜湿度并规律作息。',
    redFlags: '若突发单眼视力骤降、剧烈眼胀头痛、突发性耳聋伴剧烈眩晕，请立即前往眼科/耳鼻喉科急诊。',
  },
  {
    patterns: [/背痛/, /后背/, /脊柱/, /颈椎/, /手麻/, /脚麻/, /坐骨神经/, /肢体麻木/],
    summary:
      '颈肩腰背酸痛或伴随手脚放射性麻木、刺痛，重点关注中枢传导通路（脊髓与周围神经）以及脊柱骨骼的负荷与压迫情况。',
    relatedOrgans: [
      {
        organId: 'spinal-cord',
        relevance: 'high',
        reason: '脊髓与神经根穿过椎管发往四肢，椎间盘突出或姿势劳损压迫神经时易引起肢体放射痛或麻木。',
      },
      {
        organId: 'brain',
        relevance: 'medium',
        reason: '若麻木仅限于身体一侧并伴随言语不清或嘴角歪斜，需高度警惕脑血管供血异常。',
      },
    ],
    possibleCauses: [
      '久坐低头导致的颈肩肌筋膜劳损或颈椎病',
      '腰椎间盘突出压迫神经根（如坐骨神经痛）',
      '末梢血液循环不良或周围神经卡压（如腕管综合征）',
    ],
    careTips: '避免长时间保持同一低头/驼背姿势，每工作 45 分钟起身伸展颈肩腰背，睡眠时注意枕头高度适中。',
    redFlags: '若出现进行性肢体无力、大小便失禁/困难、或突发单侧脸部/手脚麻木无力，请立即急诊就医！',
  },
  {
    patterns: [/冠心病/, /心肌/, /心绞痛/, /供血不足/, /冠状动脉/, /胸骨后/],
    summary:
      '劳累、情绪激动后出现的胸骨后闷痛或压榨感，常指向给心肌本身供血的冠状动脉与心脏泵血负荷。',
    relatedOrgans: [
      {
        organId: 'coronary-arteries',
        relevance: 'high',
        reason: '冠状动脉粥样硬化狭窄会导致心肌在负荷增加时出现一过性缺血缺氧，诱发心绞痛。',
      },
      {
        organId: 'heart',
        relevance: 'high',
        reason: '心肌缺血直接影响心脏泵血节律与效率，需要及时评估心电图与心肌指标。',
      },
      {
        organId: 'aorta',
        relevance: 'medium',
        reason: '高血压或血管弹性下降会增加主动脉与冠状动脉根部的血流压力负荷。',
      },
    ],
    possibleCauses: [
      '冠状动脉供血不足（心绞痛，多在劳累或寒冷刺激后诱发）',
      '长期高血压、高血脂、吸烟导致的动脉壁硬化风险',
      '过度疲劳或焦虑引起的植物神经功能紊乱',
    ],
    careTips: '严格控制血压血脂血糖、戒烟限酒、清淡低盐饮食；出现不适时应立即停止活动坐下休息。',
    redFlags: '若胸痛持续不缓解超过 15 分钟、伴大汗、恶心、濒死感或向左肩左臂放射，请立即拨打急救电话！',
  },
];

/**
 * 内置本地症状演示引擎（Mock Provider）
 * 零 API Key 依赖，开箱即用跑通“自然语言提问 -> 分析总结 -> 点击标签定位 3D 器官”闭环
 */
export class BuiltinSymptomProvider implements AIAnalysisProvider {
  readonly name = '内置科普分析引擎（演示模式）';

  async analyze(
    query: string,
    organs: OrganData[],
    signal?: AbortSignal
  ): Promise<SymptomAnalysisResult> {
    // 模拟轻量思考延迟，提供自然交互反馈；支持外部中止
    await new Promise<void>((resolve, reject) => {
      if (signal?.aborted) {
        reject(new DOMException('请求已取消', 'AbortError'));
        return;
      }
      const timer = window.setTimeout(resolve, 420);
      signal?.addEventListener(
        'abort',
        () => {
          window.clearTimeout(timer);
          reject(new DOMException('请求已取消', 'AbortError'));
        },
        { once: true }
      );
    });

    const trimmed = query.trim();

    // 1. 优先匹配典型症状规则
    for (const rule of SYMPTOM_RULES) {
      if (rule.patterns.some((pattern) => pattern.test(trimmed))) {
        return {
          query: trimmed,
          providerName: this.name,
          summary: rule.summary,
          relatedOrgans: rule.relatedOrgans,
          possibleCauses: rule.possibleCauses,
          careTips: rule.careTips,
          redFlags: rule.redFlags,
          disclaimer: STANDARD_DISCLAIMER,
          timestamp: Date.now(),
        };
      }
    }

    // 2. 其次按器官名称/别名/关键词做语义回退匹配
    const lower = trimmed.toLowerCase();
    const matchedOrgans = organs
      .filter(
        (organ) =>
          organ.name.includes(trimmed) ||
          trimmed.includes(organ.name) ||
          organ.englishName.toLowerCase().includes(lower) ||
          organ.aliases.some((alias) => lower.includes(alias.toLowerCase())) ||
          organ.keywords.some((kw) => trimmed.includes(kw))
      )
      .slice(0, 3);

    if (matchedOrgans.length > 0) {
      return {
        query: trimmed,
        providerName: this.name,
        summary: `根据您提到的“${trimmed}”，初步定位到以下密切相关的人体器官。点击下方器官卡片即可在 3D 模型中自动聚焦定位，并查看详细解剖位置与科普知识。`,
        relatedOrgans: matchedOrgans.map((organ, index) => ({
          organId: organ.id,
          relevance: index === 0 ? 'high' : 'medium',
          reason: `${organ.name}（${organ.systemName}）：${organ.summary}`,
        })),
        possibleCauses: [
          '可能与该器官日常代谢负荷、饮食作息习惯或局部功能波动有关',
          '如需更细致的个体化问诊分析，可在右上角“AI 模型设置”中接入外部大模型（如 DeepSeek / OpenAI / 通义千问）',
        ],
        careTips: matchedOrgans[0].healthTips,
        redFlags: '若症状持续加重、影响正常生活或伴随剧烈疼痛、发热、呼吸困难等表现，请及时就医检查。',
        disclaimer: STANDARD_DISCLAIMER,
        timestamp: Date.now(),
      };
    }

    // 3. 通用兜底提示
    return {
      query: trimmed,
      providerName: this.name,
      summary: `当前处于内置演示引擎模式，暂未精确识别“${trimmed}”对应的特定症状规则。建议尝试描述具体不适部位（如“右上腹痛”“胸闷心悸”“饭后胃胀”“腰酸排尿痛”），或在右上角接入外部大模型以获得开放式自由问答分析。`,
      relatedOrgans: [
        {
          organId: 'stomach',
          relevance: 'medium',
          reason: '上腹部不适、胀痛或反酸时常见参考器官。',
        },
        {
          organId: 'heart',
          relevance: 'medium',
          reason: '胸闷、心悸或左胸不适时常见参考器官。',
        },
        {
          organId: 'liver',
          relevance: 'medium',
          reason: '右上腹闷胀或代谢相关问题时常见参考器官。',
        },
      ],
      possibleCauses: [
        '描述包含具体部位与诱因（如“吃完饭后”“熬夜后”）可显著提高分析准确度',
        '配置外部大模型后可支持任意开放式健康问题分析与精准器官映射',
      ],
      careTips: '保持规律作息与均衡饮食；您也可以直接点击左侧生理系统目录或 3D 模型探索各个器官。',
      redFlags: '若存在任何急性剧烈疼痛或危急不适，请勿依赖网络查询，立即前往医院就诊。',
      disclaimer: STANDARD_DISCLAIMER,
      timestamp: Date.now(),
    };
  }
}

/**
 * 外部大模型标准适配器（OpenAI Chat Completions 兼容协议）
 * 兼容 OpenAI / DeepSeek / 通义千问 / 智谱 GLM / Gemini OpenAI 端点 / Ollama / 自定义代理
 */
export class OpenAICompatibleProvider implements AIAnalysisProvider {
  readonly name: string;
  private readonly config: AIConfig;

  constructor(config: AIConfig) {
    this.config = config;
    this.name = `外部大模型 (${config.model})`;
  }

  async analyze(
    query: string,
    organs: OrganData[],
    signal?: AbortSignal
  ): Promise<SymptomAnalysisResult> {
    const baseUrl = this.config.baseUrl.replace(/\/+$/, '');
    const endpoint = baseUrl.endsWith('/chat/completions')
      ? baseUrl
      : `${baseUrl}/chat/completions`;

    const organCatalog = organs
      .map((o) => `- ${o.id}: ${o.name} (${o.englishName}, ${o.systemName})`)
      .join('\n');

    const systemPrompt = `你是一位严谨、通俗易懂的医学科普助手，服务于一个 3D 人体器官互动学习网站。
用户会输入身体某个部位疼痛、不适症状或健康问题。请你分析可能涉及的生理原因，并严格从下面给出的 3D 器官清单中挑选最相关的 1~4 个器官 ID，方便前端在 3D 模型上高亮并飞行定位。

【可用 3D 器官 ID 清单（organId 必须严格从此列表选取）】
${organCatalog}

请严格只输出合法的 JSON 对象（不要包含 Markdown 代码块标记或多余解释），字段格式如下：
{
  "summary": "2~3 句通俗易懂的综合分析总结",
  "relatedOrgans": [
    { "organId": "必须在上方清单中", "relevance": "high 或 medium", "reason": "1 句话解释为什么与该器官相关" }
  ],
  "possibleCauses": ["可能原因1", "可能原因2", "可能原因3"],
  "careTips": "日常护理与观察建议",
  "redFlags": "出现哪些危急信号需要立即就医"
}`;

    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };
    if (this.config.apiKey.trim()) {
      headers.Authorization = `Bearer ${this.config.apiKey.trim()}`;
    }

    const controller = new AbortController();
    let timedOut = false;
    const timeoutId = window.setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, 25000);
    const onExternalAbort = () => controller.abort();
    if (signal) {
      if (signal.aborted) {
        window.clearTimeout(timeoutId);
        throw new DOMException('请求已取消', 'AbortError');
      }
      signal.addEventListener('abort', onExternalAbort, { once: true });
    }

    let response: Response;
    try {
      response = await fetch(endpoint, {
        method: 'POST',
        headers,
        signal: controller.signal,
        body: JSON.stringify({
          model: this.config.model,
          temperature: 0.3,
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: query },
          ],
        }),
      });
    } catch (err) {
      if (timedOut) {
        throw new Error('外部大模型响应超时（25 秒），请检查网络或接口地址后重试。');
      }
      throw err;
    } finally {
      window.clearTimeout(timeoutId);
      signal?.removeEventListener('abort', onExternalAbort);
    }

    if (!response.ok) {
      const errorText = await response.text().catch(() => '');
      throw new Error(`模型接口请求失败 (${response.status}): ${errorText.slice(0, 140) || response.statusText}`);
    }

    const payload = (await response.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const rawContent = payload.choices?.[0]?.message?.content?.trim();
    if (!rawContent) {
      throw new Error('模型返回内容为空，请检查接口配置或模型名称。');
    }

    // 兼容部分模型偶尔包裹 ```json ... ``` 的情况
    const cleanedJson = rawContent
      .replace(/^```(?:json)?\s*/i, '')
      .replace(/\s*```$/i, '')
      .trim();

    const parsed = JSON.parse(cleanedJson) as Partial<SymptomAnalysisResult>;
    const validIds = new Set(organs.map((o) => o.id));
    const filteredOrgans = (parsed.relatedOrgans || []).filter(
      (item): item is RelatedOrganRecommendation =>
        Boolean(item && typeof item.organId === 'string' && validIds.has(item.organId))
    );

    return {
      query,
      providerName: this.name,
      summary: parsed.summary || '已完成分析，请查看下方相关器官与建议。',
      relatedOrgans: filteredOrgans,
      possibleCauses: Array.isArray(parsed.possibleCauses) ? parsed.possibleCauses : [],
      careTips: parsed.careTips || '注意休息并持续观察症状变化。',
      redFlags: parsed.redFlags || '若症状剧烈或持续恶化，请及时前往医院就诊。',
      disclaimer: STANDARD_DISCLAIMER,
      timestamp: Date.now(),
    };
  }
}

export function createAIProvider(config: AIConfig): AIAnalysisProvider {
  if (config.mode === 'openai-compatible' && config.baseUrl.trim()) {
    return new OpenAICompatibleProvider(config);
  }
  return new BuiltinSymptomProvider();
}
