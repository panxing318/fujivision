<div align="center">

<img src="docs/assets/fujivision-hero.png" alt="光律 FujiVision — 看见光，留下色" width="100%">

### 把眼前的光，变成 X-T50 的色彩。

**独立、本地优先的富士相机直出配方工作台。**  
以已验证的 X-T50 档案为起点，通过可扩展机型架构连接更多富士相机。  
从参考照片到配方校验、机身写入，再到可随时恢复的完整创作闭环。

[English README](README.md) · [兼容性矩阵](docs/compatibility.md) · [架构说明](docs/architecture.md) · [路线图](docs/roadmap.md) · [参与贡献](CONTRIBUTING.md)

</div>

## 为什么是光律？

大多数胶片配方工具止步于一张参数清单。光律关注的是完整创作过程：

> **看见场景 → 理解光色 → 生成配方 → 校验参数 → 写入机身 → 保留安全回退。**

它不是另一个配方搬运库，而是一座连接摄影意图与实体相机的桥。

| 环节 | 已实现能力 | 对创作者的价值 |
|---|---|---|
| **01 / 感知** | 拍照或从相册选图，在本地分析光色，或接入自己配置的视觉模型。 | 从眼前的光线出发，而不是从千篇一律的预设出发。 |
| **02 / 塑造** | 生成带名称、场景标签、设计理由、胶片模拟与拍摄建议的完整配方。 | 让色彩风格可理解、可复用，而不是一堆难记的数字。 |
| **03 / 落地** | 通过已验证机型档案执行 USB/PTP 写入；X-T50 支持 C1–C7 自定义槽位与当前拍摄参数。 | 省去逐项手抄，让灵感真正进入已验证的机身档案。 |
| **04 / 保护** | 校验机身支持范围，备份受影响参数，回读核验，并提供恢复路径。 | 放心尝试新风格，同时保留原来的拍摄设置。 |

## 已实现的核心闭环

```mermaid
flowchart LR
    A[参考照片] --> B{分析方式}
    B -->|本地离线| C[光色分析]
    B -->|视觉 AI| D[自定义兼容模型服务]
    C --> E[X-T50 配方校验器]
    D --> E
    E --> F[本地配方库]
    E --> G[Android USB / PTP 桥接]
    G --> H[自定义槽位 C1-C7]
    G --> I[当前拍摄参数]
    G -.-> J[备份 · 核验 · 恢复]
```

### 当前真实能力

- **Android 原生应用与机型档案**：通过 USB/PTP 识别富士相机；将识别、草稿和已验证写入分开管理。
- **网页预览**：与 Android 共用界面和配方逻辑，方便试做配方与二次开发。
- **两种分析路径**：本地光色分析，或支持图片输入的 Chat Completions 兼容 HTTPS 服务。
- **档案感知校验**：X-T50 使用已验证参数范围；其他机型使用明确标注的 X-T50 基线草稿，不伪称已兼容。
- **本地配方库**：收藏配方、复制参数摘要，并查看对应档案的机身操作步骤。
- **独立写入与恢复**：X-T50 分别处理自定义槽位与当前拍摄参数，提供备份、回读与恢复路径；未验证机型由原生层禁止写入。
- **会话级密钥处理**：网页配置流程不会把 API 密钥写入持久化存储。
- **档案与校验测试**：覆盖机型解析、草稿隔离、提示词边界和配方校验，并提供 CI。

模块边界和安全行为见[架构说明](docs/architecture.md)。

## 快速开始

### 网页预览

需要 Node.js 18 或更新版本，无需安装第三方依赖。

```bash
git clone https://github.com/panxing318/fujivision.git
cd fujivision
npm start
```

打开 **http://127.0.0.1:4173/**。

页面内置参考照片，本地分析可离线使用。网页中的 AI 请求要求服务允许该页面来源跨域访问；Android 使用原生 HTTPS 请求。

### 自动化检查

```bash
npm test
npm run check
```

### Android 构建

1. 在 Android Studio 中打开 `android/`。
2. 使用 JDK 17、Android SDK 35、AGP 8.7.3。
3. 构建并安装到 Android 8.0 或更新设备。
4. 使用支持数据传输的 USB-C OTG 线连接富士相机。X-T50 是当前已验证写入档案；其他识别到的机型保持草稿/只读状态。

## 手机端完整使用流程

1. 打开「配置视觉 AI」。默认接口为 `https://api.deepseek.com/chat/completions`，模型为 `deepseek-flash`。输入密钥并保存后，拍一张参考图，点「生成场景配方」。也可填写其他支持图片输入的兼容 HTTPS 接口和模型，或选择离线光色分析。
2. 在 X-T50 的「网络／USB 设置 → 连接模式」中选择「USB RAW 转换／备份恢复」。连接手机和相机，点「连接 X-T50」，在 Android 提示中授权。
3. 选择 C1–C7 中准备用于此次拍摄的槽位，读取现有设置并确认写入。默认勾选「同时应用到当前拍摄」。App 独立备份并核验槽位和当前拍摄参数，两处结果分别显示。
4. 拔线前确认需要的写入结果。让 AUTO 拨杆退出 AUTO，左侧胶片模拟拨盘拨到 **C**。拔线后按 Q 核对胶片模拟、白平衡和动态范围，必要时在 Q 菜单左上角启用刚写入的槽位。根据 App 提示设置快门、光圈、曝光补偿、ISO、对焦和 JPEG 格式，再按本机测光试拍。

## 写入与恢复

- App 分别写入自定义槽位与当前拍摄参数。槽位名称沿用原值；槽位切换、JPEG/HEIF 格式和实体拨盘仍由机身操作。「恢复当前拍摄设置」可独立撤销最近一次当前拍摄应用。
- Android 遇到 PTP `0x201E` 时会尝试结束旧会话并重连，必要时重置 USB 传输。若重连仍失败，先拔线，退出手机上的照片导入界面，关闭相机并等屏幕熄灭，再开机接线。
- 若 DR200 或 DR400 写入被相机拒绝，检查目标槽位 ISO：X-T50 最低 ISO 分别为 250 和 500。HEIF 槽位也可能拒绝清晰度写入，可先在机身切换至 JPEG。
- 每次写入前，App 将要影响的原始参数保存在手机上，按相机标识和槽位绑定；写入失败会尝试回滚。连接中断时，可重连同一相机，选择原槽位调用「恢复此槽位的最近备份」。
- 这里备份的是**配方参数**，不是整机设置。整机备份请使用 FUJIFILM Tether App。

## 项目状态

光律处于**独立早期开发阶段**，当前优先打磨一个完整、可信的垂直闭环，而不是堆砌宽泛功能。

**已实现：** 场景到配方、配方库、机型档案、通用 PTP 识别路径、X-T50 USB/PTP 写入、参数校验、备份/恢复路径、未验证机型写入隔离和网页预览。

**尚未提供：** 其他机型的已验证写入、GitHub 预编译 Release、云同步或公共配方市场。通用草稿不等于机型兼容认证，具体状态见[兼容性矩阵](docs/compatibility.md)。

## 隐私与安全

本地分析和配方库无需联网。只有明确启用视觉 AI 并点击生成时，App 才向配置的服务发送压缩后的参考图与配方请求。API 密钥只保留在当前会话，网页配置流程不会将其写入本地持久化存储；槽位备份和配方库保存在本机。

源码中不提交硬编码密钥、令牌或内网地址。安全报告方式见 [SECURITY.md](SECURITY.md)。

## 文档导航

- [兼容性矩阵](docs/compatibility.md) — 已验证、草稿与未声明机型，以及新机型验证标准
- [架构说明](docs/architecture.md) — 共享 Web 核心、Android 桥接、机型写入隔离与数据流
- [产品原则](docs/product-principles.md) — 创意方向与工程边界
- [路线图](docs/roadmap.md) — 已实现、下一步与探索项
- [参与贡献](CONTRIBUTING.md) — 开发流程与真机验证要求
- [安全政策](SECURITY.md) — 漏洞报告和凭据处理

## 内置参考图

`web/assets/kyoto.jpg` 由内置 ImageGen 生成，提示词如下：

> Generate one photorealistic editorial street photograph for the built-in reference scene of a Fujifilm recipe mobile app. Landscape 3:2. Late afternoon in a quiet Kyoto side street, dark teal wood shopfronts and low tiled roofs, subtle vermilion paper lanterns and warm windows, a single person with a small umbrella seen from behind at medium distance, wet road with gold reflections following a recent shower, soft pale golden light at the end of the street. Cinematic Classic Chrome inspired muted analog colors, fine grain, rich dark shadows, realistic lens perspective, no neon cyberpunk. Strong perspective lines, composed for cropping to a broad horizontal rectangle. Photograph only, no overlay, no frame, no readable text or watermark.

## 技术依据

- [富士 X-T50 画质设置手册](https://app.fujifilm-dsc.com/en/manual/x-t50/menu_shooting/image_quality_setting/)
- [富士 X-T50 机身与胶片模拟拨盘](https://app.fujifilm-dsc.com/en/manual/x-t50/about_this_camera/parts/)
- [Zachary Grimshaw 的 Fujifilm PTP reference](https://github.com/zgrimz/fujifilm-ptp-reference) — 自定义槽位、可写字段、字节编码及回读规则
- [DeepSeek 视觉 API 文档](https://api-docs.deepseek.com/guides/vision/)

## 商标与许可证

光律是独立项目，**与 FUJIFILM 无隶属关系，也未获得其背书或赞助**。FUJIFILM 与 X-T50 等名称归各自权利人所有。

当前尚未选择开源许可证。在补充 LICENSE 文件之前，代码以“可查看源码、保留所有权利”的方式发布。
