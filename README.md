# 光律 FujiVision

> 专为富士 X-T50 制作的个人直出配方工作台。Android 应用通过 USB‑C OTG 连接相机；网页预览可用来试做配方。
> A personal Fujifilm X-T50 film-recipe workbench. The Android app talks to the camera over USB-C OTG; the web preview lets you draft recipes in a browser.

## 功能特性 · Features

- **取景与配方生成**：拍一张参考图或从相册选图，按色彩倾向生成相机直出配方，展开「直出参数」即可查看或复制。
  Capture a reference photo or pick one from the album, then generate a camera-ready recipe for your chosen color mood; expand the parameter panel to view or copy it.
- **配方库**：收藏的直出配方保存在本机，离线可用。
  Saved recipes stay on the device and work offline.
- **USB 写入机身**：通过 USB/PTP 把配方写入 X-T50 的自定义槽位（C1–C7）或当前拍摄参数，写入前自动备份，失败可回滚。
  Write a recipe to an X-T50 custom slot (C1–C7) or the current shooting settings over USB/PTP. Settings are backed up before writing and can be rolled back on failure.
- **两种分析方式**：本地光色分析（不上传参考图），或接入兼容 Chat Completions 的视觉模型服务生成配方。
  Two analysis modes: on-device light/color analysis (no image upload), or a vision model service that speaks the Chat Completions API.
- **配方校验**：内置 X-T50 支持的胶片模拟、白平衡、动态范围、颗粒、色彩铬染等枚举与取值范围校验，拒绝机身不支持的参数。
  Built-in validation against X-T50 film simulations, white balance, dynamic range, grain, Chrome Color Effect and more, so unsupported settings are rejected.

## 截图 · Screenshots

> 截图待补充。当前界面为深色风格，底部导航在「取景 / 配方库 / 相机」之间切换。
> Screenshots to be added. The UI uses a dark theme; the bottom navigation switches between Studio / Library / Camera.

## 目录结构 · Repository Layout

```
光律FujiVision/
├── android/                  # Android 原生工程（Java，USB/PTP）
│   ├── app/src/main/java/app/fujivision/
│   │   ├── MainActivity.java   # 界面与原生请求桥接
│   │   ├── PtpCamera.java      # X-T50 USB/PTP 会话与读写
│   │   ├── CameraBanks.java    # 槽位/当前拍摄参数的备份与校验
│   │   └── PhotoProvider.java  # 拍照图片授权提供
│   ├── app/build.gradle
│   └── settings.gradle
├── web/                      # 网页预览界面与配方校验逻辑（Android 共用）
│   ├── index.html
│   ├── app.js
│   ├── recipe.js
│   ├── styles.css
│   └── assets/kyoto.jpg
├── preview.mjs               # 本地静态预览服务（Node，端口 4173）
├── package.json
└── README.md
```

## 环境要求 · Requirements

- **网页预览**：Node.js 18+（ESM 支持）。
  Web preview: Node.js 18 or later (ESM support).
- **Android 构建**：Android Studio，JDK 17，Android SDK 35，Gradle / AGP 8.7.3；最低安装版本 Android 8.0（minSdk 26），目标 SDK 34。
  Android build: Android Studio, JDK 17, Android SDK 35, Gradle / AGP 8.7.3; minSdk 26 (Android 8.0), targetSdk 34.
- **相机**：FUJIFILM X-T50，一根支持数据传输的 USB‑C OTG 线。
  Camera: FUJIFILM X-T50 and a data-capable USB-C OTG cable.

## 快速开始 · Quick Start

### 网页预览 · Web preview

```bash
npm start
# 打开 http://127.0.0.1:4173/
```

网页上的 AI 请求要求服务允许该页面来源跨域访问；Android 应用使用原生 HTTPS 请求。
The web AI requests require the service to allow this page's origin for CORS; the Android app uses native HTTPS requests.

### Android 构建 · Build the Android app

1. 在 Android Studio 中打开 `android` 文件夹。
   Open the `android` folder in Android Studio.
2. 使用 JDK 17、Gradle 8.9+ / AGP 8.7.3、Android SDK 35 同步并构建。
   Sync and build with JDK 17, Gradle 8.9+ / AGP 8.7.3, Android SDK 35.
3. 把 APK 安装到 Android 8.0 或更新的手机上。
   Install the APK on a phone running Android 8.0 or later.

## 使用指南 · Usage

### 在手机上 · On the phone

1. 打开「配置视觉 AI」：默认接口为 `https://api.deepseek.com/chat/completions`，模型为 `deepseek-flash`。输入密钥并保存后，拍一张参考图，点「生成场景配方」。也可填写其他支持图片输入的 Chat Completions 兼容 HTTPS 接口和模型，或使用离线光色分析。
   Open **vision AI settings**: the default endpoint is `https://api.deepseek.com/chat/completions` with model `deepseek-flash`. Save your key, shoot a reference photo, then tap **Generate scene recipe**. You may also enter any other image-capable Chat Completions-compatible HTTPS endpoint and model, or use offline light/color analysis.
2. 在 X-T50 的「网络／USB 设置 → 连接模式」选「USB RAW 转换／备份恢复」。使用支持数据传输的 USB‑C OTG 线连接手机和相机，点「连接 X-T50」，在 Android 提示中授权。
   On the X-T50, set **Connection Mode** to **USB RAW Transfer / Backup Restore**. Connect phone and camera with a data-capable USB-C OTG cable, tap **Connect X-T50**, and grant the Android permission prompt.
3. 选择 C1–C7 中准备用于此次拍摄的槽位，读取现有设置并确认写入。默认勾选「同时应用到当前拍摄」。App 独立备份并核验槽位和当前拍摄的参数，两处结果会分别显示。
   Pick the C1–C7 slot for this shoot, read the current settings, and confirm the write. **Also apply to current shooting** is on by default. The app backs up and verifies slot and current-shot settings separately; both results are shown independently.
4. 拔线前确认需要的写入结果。让 AUTO 拨杆退出 AUTO，左侧胶片模拟拨盘拨到 **C**。拔线后按 Q 核对胶片模拟、白平衡和动态范围，必要时在 Q 菜单左上角启用刚写入的槽位。根据 App 的提示设置快门、光圈、曝光补偿、ISO、对焦和 JPEG 格式，然后按本机测光试拍。
   Confirm the intended write results before unplugging. Move the AUTO lever out of AUTO and turn the film-sim dial to **C**. After unplugging, press Q to check film simulation, white balance and dynamic range, and enable the written slot from the top-left of the Q menu if needed. Set shutter, aperture, exposure compensation, ISO, focus and JPEG format as prompted, then take a test shot against the camera's own metering.

### 写入与恢复 · Writing & recovery

- App 使用 X-T50 的 USB/PTP 接口分别写入自定义槽位与当前拍摄参数。槽位名称沿用原值；槽位切换、JPEG/HEIF 格式和实体拨盘仍由机身操作。「恢复当前拍摄设置」可独立撤销最近一次当前拍摄应用。
  The app writes custom slots and current-shot settings separately over USB/PTP. Slot names are preserved; slot switching, JPEG/HEIF format and physical dials remain on the camera. **Restore current shooting settings** independently undoes the latest current-shot application.
- Android 遇到 PTP `0x201E` 时会尝试结束旧会话并重连，必要时重置 USB 传输。若重连仍失败，先拔线，退出手机上的照片导入界面，关闭相机并等屏幕熄灭，再开机接线。
  On PTP `0x201E`, Android ends the old session and reconnects; reset USB transfer if needed. If reconnecting still fails, unplug, leave the photo-import screen, power the camera off until the screen goes dark, then power on and reconnect.
- 若 DR200 或 DR400 写入被相机拒绝，检查目标槽位的 ISO：X-T50 最低 ISO 分别为 250 和 500。HEIF 槽位也可能拒绝清晰度写入，可先在机身切换至 JPEG。
  If DR200/DR400 writes are rejected, check the slot ISO: X-T50 minimum ISO is 250 and 500 respectively. HEIF slots may reject clarity writes; switch to JPEG on the body first.
- 每次写入前，App 将要影响的原始参数保存在手机上，按相机标识和槽位绑定；写入失败会尝试回滚。连接中断时，可重连同一相机，选原槽位调用「恢复此槽位的最近备份」。这是配方参数备份，整机设置备份使用 FUJIFILM Tether App。
  Before each write, affected original settings are saved on the phone, bound to camera ID and slot; a failed write attempts rollback. If the link drops, reconnect the same camera, select the original slot and use **Restore latest backup for this slot**. This backs up recipe parameters; use the FUJIFILM Tether App for whole-camera settings backup.

## 隐私与安全 · Privacy & Security

- 本地分析和配方库无需联网；启用视觉 AI 并点击生成时，App 才向配置的服务发送压缩后的参考图与配方请求。
  On-device analysis and the recipe library need no network; only when vision AI is enabled and you generate does the app send a compressed reference image and recipe request to the configured service.
- API 密钥只保留在当前会话，不写入本地持久化存储；槽位备份和配方库保存在本机。
  The API key lives only for the current session and is not persisted locally; slot backups and the recipe library stay on the device.
- 仓库内不包含任何硬编码密钥、令牌或内网地址。
  No hardcoded keys, tokens, or private network addresses are committed to the repository.

## 内置参考图 · Built-in reference image

`web/assets/kyoto.jpg` 由内置 ImageGen 生成，使用的提示词如下。
`web/assets/kyoto.jpg` was generated by the built-in ImageGen with the prompt below.

> Generate one photorealistic editorial street photograph for the built-in reference scene of a Fujifilm recipe mobile app. Landscape 3:2. Late afternoon in a quiet Kyoto side street, dark teal wood shopfronts and low tiled roofs, subtle vermilion paper lanterns and warm windows, a single person with a small umbrella seen from behind at medium distance, wet road with gold reflections following a recent shower, soft pale golden light at the end of the street. Cinematic Classic Chrome inspired muted analog colors, fine grain, rich dark shadows, realistic lens perspective, no neon cyberpunk. Strong perspective lines, composed for cropping to a broad horizontal rectangle. Photograph only, no overlay, no frame, no readable text or watermark.

## 技术依据 · References

- [富士 X‑T50 画质设置手册](https://app.fujifilm-dsc.com/en/manual/x-t50/menu_shooting/image_quality_setting/)
- [富士 X‑T50 机身与胶片模拟拨盘](https://app.fujifilm-dsc.com/en/manual/x-t50/about_this_camera/parts/)
- [Zachary Grimshaw 的 Fujifilm PTP reference](https://github.com/zgrimz/fujifilm-ptp-reference)，用于 X‑T50 的自定义槽位、可写字段、字节编码及回读规则；实现基于其记录的协议事实。
  Used for X-T50 custom slots, writable fields, byte encoding and read-back rules; the implementation relies on the protocol facts it records.
- [DeepSeek 视觉 API 文档](https://api-docs.deepseek.com/guides/vision/)

## 许可证 · License

> 本仓库暂未指定开源协议，默认保留所有权利（All Rights Reserved）。如计划以开源形式发布，请补充 LICENSE 文件并选择许可证。
> No open-source license has been selected yet; all rights are reserved. If you plan to publish this as open source, add a LICENSE file and choose a license.
