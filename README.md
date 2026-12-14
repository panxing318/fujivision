<div align="center">

<img src="docs/assets/fujivision-hero.png" alt="FujiVision — See the light. Save the look." width="100%">

### Turn a scene into a camera-ready look.

**An independent, local-first film-recipe workbench for Fujifilm cameras.**  
Built around a verified X-T50 profile and an extensible camera-profile architecture.  
From reference photo to validated recipe, custom slot, and a safe way back.

[中文文档](README.zh-CN.md) · [Compatibility](docs/compatibility.md) · [Architecture](docs/architecture.md) · [Roadmap](docs/roadmap.md) · [Contributing](CONTRIBUTING.md)

</div>

<p align="center">
  <a href="https://github.com/panxing318/fujivision/actions/workflows/ci.yml"><img alt="CI" src="https://github.com/panxing318/fujivision/actions/workflows/ci.yml/badge.svg"></a>
  <img alt="Project status" src="https://img.shields.io/badge/status-early%20development-C49A6C">
  <img alt="Camera profiles" src="https://img.shields.io/badge/profiles-X--T50%20verified%20%2B%20Fuji%20drafts-3E6B68">
  <img alt="Platform" src="https://img.shields.io/badge/android-8.0%2B-3E6B68">
  <img alt="Node" src="https://img.shields.io/badge/node-18%2B-3E6B68">
</p>

## Why FujiVision?

Most film-recipe tools stop at a list of settings. FujiVision is designed around the entire creative loop:

> **See a scene → shape its look → validate every parameter → write it to the camera → keep a safe way back.**

It is not another recipe gallery. It is a small, focused bridge between photographic intent and the physical camera.

| | Capability | Why it matters |
|---|---|---|
| **01 / Sense** | Capture or import a reference photo; analyze it on-device or with a vision model you configure. | Start from the light in front of you, not a generic preset. |
| **02 / Shape** | Generate a named recipe with scene tags, rationale, film simulation, color, tone, and shooting guidance. | Make the look understandable and repeatable. |
| **03 / Commit** | Write through verified camera profiles; X-T50 supports custom slots C1–C7 and current shooting settings over USB/PTP. | Move from inspiration to a verified camera profile without manual transcription. |
| **04 / Protect** | Validate supported values, back up affected settings, verify writes, and restore when needed. | Experiment without losing the setup you started with. |

## The workflow

```mermaid
flowchart LR
    A[Reference photo] --> B{Analysis mode}
    B -->|Local, offline| C[Light and color analysis]
    B -->|Vision AI| D[Your compatible model service]
    C --> E[X-T50 recipe validator]
    D --> E
    E --> F[Local recipe library]
    E --> G[Android USB / PTP bridge]
    G --> H[Custom slots C1-C7]
    G --> I[Current shooting settings]
    G -.-> J[Backup · Verify · Restore]
```

## What is real today

- **Android application and camera profiles** with native USB/PTP detection and an explicit separation between detection, drafting, and verified writes.
- **Browser preview** sharing the same web UI and recipe logic with Android.
- **Two analysis paths:** private on-device analysis, or an image-capable Chat Completions-compatible HTTPS service.
- **Profile-aware validation:** verified X-T50 constraints, plus clearly labeled X-T50-baseline drafts for other models without implying compatibility.
- **Local recipe library** plus copyable parameter summaries and profile-specific instructions.
- **X-T50 slot and current-shot writes**, with independent backup, read-back, and recovery paths; unverified models are blocked by the native write gate.
- **Session-only API key handling:** the key is not persisted by the web configuration flow.
- **Profile and recipe tests plus CI** covering model resolution, draft isolation, prompt boundaries, and shared validation logic.

See [the architecture notes](docs/architecture.md) for module boundaries and safety behavior.

## Quick start

### Try the browser preview

Requires Node.js 18 or later. No dependency installation is needed.

```bash
git clone https://github.com/panxing318/fujivision.git
cd fujivision
npm start
```

Open **http://127.0.0.1:4173/**.

The preview includes a built-in reference image. Local analysis works offline. Browser-based AI requests require the configured service to allow this page's origin for CORS; Android uses native HTTPS requests instead.

### Run the checks

```bash
npm test
npm run check
```

### Build the Android app

1. Open `android/` in Android Studio.
2. Use JDK 17, Android SDK 35, and AGP 8.7.3.
3. Build and install on Android 8.0 or later.
4. Connect a Fujifilm camera with a data-capable USB-C OTG cable. X-T50 is the current verified write profile; other detected models remain draft/read-only.

For X-T50 USB mode and the complete shooting checklist, read the [Chinese usage guide](README.zh-CN.md#手机端完整使用流程). Camera-facing changes should always be verified on real hardware.

## Project status

FujiVision is in **early, independent development**. The repository currently emphasizes a working vertical slice rather than breadth.

**Implemented:** the scene-to-recipe flow, camera profiles, generic PTP detection, X-T50 USB/PTP writes, validation, backup/restore paths, native write gating for unverified models, and browser preview.

**Not yet provided:** verified write support for other models, prebuilt GitHub releases, cloud sync, or a public recipe marketplace. A generic draft is not a compatibility certification. See the [compatibility matrix](docs/compatibility.md) and [roadmap](docs/roadmap.md).

## Documentation

- [中文完整说明](README.zh-CN.md) — setup, X-T50 operation, recovery, privacy, and references
- [Compatibility matrix](docs/compatibility.md) — verified, draft, and unclaimed models plus verification requirements
- [Architecture](docs/architecture.md) — shared web core, Android bridge, profile write gate, and data flow
- [Product principles](docs/product-principles.md) — the creative and engineering direction
- [Roadmap](docs/roadmap.md) — now, next, and later
- [Contributing](CONTRIBUTING.md) — development workflow and camera-testing expectations
- [Security](SECURITY.md) — reporting and credential-handling guidance

## Privacy and safety

Local analysis and the recipe library do not require a network connection. When vision AI is explicitly enabled and generation is requested, a compressed reference image and recipe prompt are sent to the service you configure. API keys are kept for the current session and are not written to persistent local storage by the web configuration flow.

FujiVision writes recipe parameters—not full camera firmware or whole-device backups. Use the FUJIFILM Tether App for complete camera settings backup. Always confirm the resulting settings on the camera before a shoot.

## References

- [Fujifilm X-T50 image-quality settings](https://app.fujifilm-dsc.com/en/manual/x-t50/menu_shooting/image_quality_setting/)
- [Fujifilm X-T50 parts and film-simulation dial](https://app.fujifilm-dsc.com/en/manual/x-t50/about_this_camera/parts/)
- [Fujifilm PTP reference by Zachary Grimshaw](https://github.com/zgrimz/fujifilm-ptp-reference) — protocol facts informing slots, fields, encoding, and read-back behavior
- [DeepSeek vision API documentation](https://api-docs.deepseek.com/guides/vision/)

## Trademark and license

FujiVision is an independent project and is **not affiliated with, endorsed by, or sponsored by FUJIFILM**. FUJIFILM and X-T50 belong to their respective owners.

No open-source license has been selected yet. Until a LICENSE file is added, the code is source-available with all rights reserved.
