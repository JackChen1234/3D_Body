export type GenderMode = 'male' | 'female';

export type BodySystemId =
  | 'circulatory'
  | 'respiratory'
  | 'digestive'
  | 'urinary'
  | 'reproductive'
  | 'nervous'
  | 'skeletal';

export type GLBLayerId = 'organs' | 'vascular' | 'nervous' | 'skeleton';

export type DetailSpecimenType =
  | 'artery'
  | 'vein'
  | 'heart'
  | 'liver'
  | 'lung'
  | 'kidney'
  | 'stomach'
  | 'brain'
  | 'intestine'
  | 'uterus'
  | 'prostate'
  | 'mesh-closeup';

export interface TissueLayerInfo {
  name: string;
  englishName: string;
  color: string;
  description: string;
}

export interface BodySystemMeta {
  id: BodySystemId;
  name: string;
  englishName: string;
  color: string;
  glbLayer: GLBLayerId;
  description: string;
}

export interface CameraPreset {
  position: [number, number, number];
  target: [number, number, number];
}

export interface OrganData {
  id: string;
  /** 匹配真实 BodyParts3D / Z-Anatomy GLB 中一个或多个 Mesh 名称的正则字符串列表 */
  meshPatterns: string[];
  glbLayer: GLBLayerId;
  /** 仅限特定性别模型显示的器官（不填则为男女共有） */
  genderOnly?: GenderMode;
  name: string;
  englishName: string;
  latinName: string;
  aliases: string[];
  keywords: string[];
  systemId: BodySystemId;
  systemName: string;
  color: string;
  location: string;
  metrics: {
    size: string;
    weight: string;
  };
  summary: string;
  functions: string[];
  relatedOrgans: string[];
  healthTips: string;
  funFact: string;
  /** 精细特写 3D 模型类型（血管壁/四腔心/肾剖面/肺泡/胃壁/肝小叶/子宫/前列腺等） */
  specimenType: DetailSpecimenType;
  /** 精细特写视图中的组织分层/结构说明 */
  tissueLayers: TissueLayerInfo[];
  anchor: [number, number, number];
  cameraPreset: CameraPreset;
}

/** 点击真实 GLB 中任意 1600+ 精细组织/血管/骨骼节点时返回的选中上下文 */
export interface SelectedStructure {
  /** 如果命中预置核心器官库，则为对应 OrganData；否则为 null */
  organ: OrganData | null;
  /** 真实 3D 模型原始英文/拉丁节点名 */
  rawMeshName: string;
  /** 自动翻译或匹配的中文显示名 */
  displayName: string;
  /** 所属 GLB 图层 */
  glbLayer: GLBLayerId;
  /** 自动推断的特写微观模型类型（如点击任意动脉自动展示动脉三层血管壁） */
  specimenType: DetailSpecimenType;
  /** 组织结构简述 */
  description: string;
  /** 组织分层（若有） */
  tissueLayers: TissueLayerInfo[];
}

/** 用于全量 1655+ 真实 3D 解剖结构搜索的轻量索引条目 */
export interface SearchableMeshItem {
  rawMeshName: string;
  zhName: string;
  pinyin: string;
  glbLayer: GLBLayerId;
  systemId: BodySystemId;
  organId: string | null;
  genderOnly?: GenderMode;
}

export type ViewPresetId =
  | 'default'
  | 'front'
  | 'back'
  | 'left'
  | 'right'
  | 'head'
  | 'chest'
  | 'abdomen'
  | 'pelvis'
  | 'legs';

export type ControlMode = 'rotate' | 'pan';

export type ClippingAxisId = 'axial' | 'sagittal' | 'coronal';

export interface ClippingAxisState {
  enabled: boolean;
  /** 归一化位置 [0, 1] */
  value: number;
  /** 是否翻转剖切保留侧 */
  inverted: boolean;
}

export interface ClippingState {
  axial: ClippingAxisState;
  sagittal: ClippingAxisState;
  coronal: ClippingAxisState;
}

export interface RelatedOrganRecommendation {
  organId: string;
  relevance: 'high' | 'medium';
  reason: string;
}

export interface SymptomAnalysisResult {
  query: string;
  providerName: string;
  summary: string;
  relatedOrgans: RelatedOrganRecommendation[];
  possibleCauses: string[];
  careTips: string;
  redFlags: string;
  disclaimer: string;
  timestamp: number;
}

export interface AIConfig {
  mode: 'builtin' | 'openai-compatible';
  baseUrl: string;
  apiKey: string;
  model: string;
}

export interface AIAnalysisProvider {
  readonly name: string;
  analyze(
    query: string,
    organs: OrganData[],
    signal?: AbortSignal
  ): Promise<SymptomAnalysisResult>;
}
