# 3D 人体器官图谱（3D Body Anatomical Atlas）

一款纯前端单页（SPA）**真实人体 3D 器官、血管与微观组织剖面互动科普平台**，PC 桌面端体验优先并响应式适配手机端浏览器。

## 核心功能

- **真实人体 3D 解剖模型（BodyParts3D / Z-Anatomy）**：
  - 内置 4 大真实医学三维数据集图层（`organs.glb` 120 个真实内脏组织、`vascular.glb` 676 条真实动静脉血管与心腔、`skeleton.glb` 277 块真实骨骼参照、`nervous.glb` 582 个真实中枢与周围神经结构），按系统懒加载。
  - 支持对 **1,655 个真实解剖结构**悬停显示中英文名称、点击自动按包围盒放大聚焦、防遮挡半透明透视与按 6 大生理系统一键显隐。
- **高精器官剖面与血管壁微观特写实验室（Specimen Lab）**：
  - 点击任意器官/血管（或在 3D 画布中双击）即可放大进入独立 3D 特写实验室，支持在 **「微观剖面 / 血管壁」** 与 **「真实 3D 原模型」** 间自由切换：
    - **动脉/静脉血管壁**：三层管壁剖面（外膜、平滑肌中膜、内弹力膜与内膜）+ 表面滋养血管 + 双凹圆盘红细胞/白细胞动态脉冲血流（静脉含动态开合双叶单向静脉瓣膜）。
    - **核心器官剖面**：心脏四腔室与冠状动脉剖面、肾脏冠状剖面（皮质/髓质锥体/肾盂/肾动静脉）、支气管树与葡萄串状肺泡毛细血管网、六边形肝小叶与门管三联管、胃壁四层与黏膜皱襞、小肠绒毛微血管与脑皮层灰白质剖面。
    - **真实原模型 360° 放大**：克隆当前点击的真实 BodyParts3D 三维网格独立展示，支持实体与网格拓扑视图切换。
- **快速搜索与 AI 症状分析定位（预留外部大模型）**：
  - 顶部融合搜索框支持中英文/别名/功能词即时检索（快捷键 `/` 或 `Ctrl+K`），并支持直接输入“哪里痛”或健康问题触发 AI 症状分析，总结原因并展示**可点击定位的 3D 关联器官卡片**。
  - 抽象 `AIAnalysisProvider` 适配层：默认内置科普规则引擎零成本开箱演示；右上角“AI 模型”支持一键配置标准 **OpenAI 兼容外部大模型**（DeepSeek、OpenAI、通义千问、Ollama 等），并预留 `VITE_AI_PROXY_URL` 无服务器代理安全部署方案。

## 本地运行

```bash
npm install
npm run dev
```

## 生产构建

```bash
npm run build
npm run preview
```

## 外部大模型代理配置（可选）

```bash
# .env.local
VITE_AI_PROXY_URL=https://your-proxy-worker.example.com/v1
```

## 数据版权与声明

- 3D 人体解剖模型数据源自 **BodyParts3D / Anatomography** 与 **Z-Anatomy**（通过 `DrMuratAltun/anatomi-simulatoru` 转换的 Web glTF/GLB 数据集），遵循 **CC BY-SA 4.0** 协议，详见 [public/models/LICENSE-DATA.md](./public/models/LICENSE-DATA.md)。
- 产品功能需求文档见 [docs/PRD.md](./docs/PRD.md)。
- **免责声明**：本平台的 3D 模型、科普文案及 AI 症状分析仅供健康科普与解剖学习参考，不构成任何医疗诊断或临床治疗建议。
