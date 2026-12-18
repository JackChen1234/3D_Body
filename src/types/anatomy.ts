export type BodySystemId =
  | 'nervous'
  | 'circulatory'
  | 'respiratory'
  | 'digestive'
  | 'urinary';

export interface BodySystemMeta {
  id: BodySystemId;
  name: string;
  englishName: string;
  color: string;
  description: string;
}

export interface CameraPreset {
  position: [number, number, number];
  target: [number, number, number];
}

export interface OrganData {
  id: string;
  meshName: string;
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
  /** 3D 空间中心点，用于 3D 标签与相机聚焦参考 */
  anchor: [number, number, number];
  cameraPreset: CameraPreset;
}

export type ViewPresetId = 'default' | 'front' | 'back' | 'left' | 'right';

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
  analyze(query: string, organs: OrganData[]): Promise<SymptomAnalysisResult>;
}
