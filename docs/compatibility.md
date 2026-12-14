# Camera Compatibility

> 兼容性按能力分级，而不是按“能否被 USB 发现”分级。识别一台相机不代表已经验证其配方地址、写入行为或恢复路径。

## Support levels

| Level | Meaning | Allowed operations |
|---|---|---|
| **Verified** | The model has an explicit property map, recipe constraints, backup/read-back behavior, and a recovery path. | Recipe generation, slot/current-shot writes, backup, verification, and restore within documented limits |
| **Draft** | A generic Fujifilm PTP detection path and an X-T50-based recipe draft are available, but the exact model is not verified. | Model identification where the camera responds to standard PTP device information; manual recipe reference only |
| **Not claimed** | No evidence has been published for this exact model/firmware path. | No compatibility statement and no camera writes |

## Current matrix

| Camera | Profile ID | Recipe drafting | USB identification | Recipe-bank writes | Backup / restore |
|---|---|---|---|---|---|
| **FUJIFILM X-T50** | `x-t50` | X-T50-aware | Implemented | C1–C7 and current-shot path | Implemented |
| Other Fujifilm PTP models | `fuji-draft` | X-T50 baseline, explicitly marked unverified | Generic detection attempt | **Disabled** | **Disabled** |
| GFX, X-H, X-T, X-S, X100 and other families not listed above | `fuji-draft` when detected | Unverified baseline only | Model/firmware dependent | **Disabled** | **Disabled** |

A model name appearing in the generic draft path is **not** a claim of tested support. The Android native layer independently rejects `inspect`, `write`, `restore`, and `restoreLive` when `canWrite` is false; disabling the UI button is only the first barrier.

## Why writes stay locked

The current bank implementation uses X-T50-documented property addresses, live-property mappings, slot behavior, film IDs, and recovery rules. Reusing those writes on another model without evidence could produce incorrect settings or make recovery unreliable.

For that reason, the architecture separates:

- **Detection:** reading standard PTP device information and the reported model string.
- **Recipe drafting:** generating a clearly labeled X-T50-baseline document.
- **Verified writing:** using a model-specific property map and recovery path.

## Promoting a model to verified

A new model should only receive `canWrite = true` after all applicable checks are documented:

1. Record the exact PTP model string and firmware version.
2. Document the required USB connection mode.
3. Establish the custom-slot count and property-address map from reliable evidence.
4. Map current-shot properties separately; do not assume they match slot addresses.
5. Verify film simulation, white balance, dynamic range, tone, grain, and related enum/range constraints.
6. Test read, backup, write, read-back, disconnect, reconnect, restore, and failed-write rollback.
7. Add sanitized protocol fixtures and validation tests without serial numbers or private camera data.
8. Update the Java `CameraProfile`, web `cameraProfiles`, compatibility matrix, and user-facing instructions together.

## Contributing evidence

Use a feature request or pull request with sanitized protocol evidence. Do not attach full camera backups, API keys, personal photos, or serial numbers. A successful write without a tested recovery path is not sufficient for verified status.
