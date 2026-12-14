# Contributing

Thank you for helping make the scene-to-camera workflow more useful and safer.

## High-value first contributions

- Recipe-validator boundary tests and malformed-input fixtures
- Documentation corrections and reproducible setup instructions
- Real UI screenshots and short usage walkthroughs
- Browser accessibility and keyboard-navigation improvements
- Sanitized PTP protocol fixtures without personal camera data

## Development setup

### Shared web core

Requirements: Node.js 18 or later.

```bash
npm start
# http://127.0.0.1:4173/
```

No dependency installation is required for the preview or tests.

```bash
npm test
npm run check
```

### Android

Open `android/` in Android Studio. Use JDK 17, Android SDK 35, and AGP 8.7.3. The application assets reference `web/` directly, so changes to shared web files also affect Android.

## Before opening a pull request

1. Keep the change focused and explain the photographic or engineering problem it solves.
2. Run `npm test` and `npm run check` when JavaScript files are affected.
3. Update documentation when behavior, setup, or project status changes.
4. Do not include API keys, tokens, private endpoints, personal photos, or camera-identifying backup data.
5. Clearly separate implemented behavior from proposals.

## Camera-facing changes

Changes to `CameraProfile.java`, `PtpCamera.java`, `CameraBanks.java`, or the Android native bridge require extra care.

- Never grant `canWrite` to a camera profile without the evidence and recovery checks in [the compatibility matrix](docs/compatibility.md).
- State exactly what was tested and on which camera/firmware combination, if known.
- Preserve a backup and recovery path for every write operation.
- Never bypass validation merely to make a model response acceptable.
- If no X-T50 was available, mark the hardware test as **not run**. Do not imply that an emulator or code inspection proves camera behavior.

## Commit and PR style

Use concise commit subjects that describe the result, for example:

- `Add validator boundary tests for color temperature`
- `Document X-T50 recovery flow`
- `Fix read-back handling for custom slots`

A pull request should include a short summary, the verification performed, remaining risks, and screenshots for visible UI changes.

## Community and security

Participation is governed by the [Code of Conduct](CODE_OF_CONDUCT.md). Report vulnerabilities privately through the process in [SECURITY.md](SECURITY.md), not in a public issue.
