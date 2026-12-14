# Architecture

> FujiVision combines one shared recipe core, one Android bridge, and extensible camera profiles. X-T50 is the current verified write target; other models remain explicitly separated as drafts until their protocol and recovery behavior are proven.

## System boundary

```mermaid
flowchart TB
    subgraph Shared[Shared web core — web/]
        UI[index.html + styles.css]
        APP[app.js]
        RECIPE[recipe.js]
        UI --> APP --> RECIPE
    end

    subgraph Android[Android shell — android/]
        MAIN[MainActivity.java]
        PHOTO[PhotoProvider.java]
        BANKS[CameraBanks.java]
        PTP[PtpCamera.java]
        PROFILE[CameraProfile.java]
        MAIN --> PROFILE
        MAIN --> PHOTO
        MAIN --> BANKS --> PTP
    end

    APP -->|Web fetch| MODEL[User-configured vision service]
    APP -->|Native bridge| MAIN
    MAIN -->|Native HTTPS| MODEL
    PTP -->|USB / PTP| CAMERA[Fujifilm camera]
```

The Android build includes `web/` as application assets through `sourceSets.main.assets.srcDir('../../web')`. This keeps the browser preview and Android UI on the same recipe and rendering logic instead of maintaining two divergent front ends.

## Module responsibilities

| Module | Responsibility | Explicit non-responsibility |
|---|---|---|
| `web/app.js` | UI state, image input, local/AI analysis selection, configuration, recipe presentation, and native/web request selection | Camera protocol implementation |
| `web/recipe.js` | Film/setting metadata, recipe validation, deterministic local analysis, parameter rows, and shooting instructions | Network transport or USB access |
| `preview.mjs` | Dependency-free local static server on `127.0.0.1:4173` | Production hosting or authentication |
| `MainActivity.java` | Android UI hosting and native capability bridge | Recipe semantics |
| `CameraProfile.java` | Model identity, support level, slot count, write permission, and user-facing compatibility state | Claiming compatibility from USB detection alone |
| `PtpCamera.java` | Standard PTP identification plus X-T50 USB/PTP session and camera I/O | Whole-camera firmware or settings management |
| `CameraBanks.java` | Slot/current-shot state handling, backup, verification, and restoration support | Cloud backup |
| `PhotoProvider.java` | Scoped sharing of captured photos with the app | Public media storage |

## Recipe generation flow

```mermaid
sequenceDiagram
    actor User
    participant Web as Web UI
    participant Core as recipe.js
    participant AI as Optional vision service
    participant Native as Android bridge
    participant Camera as Fujifilm camera

    User->>Web: Capture or choose reference photo
    alt Local analysis
        Web->>Core: Downsampled pixels + style
        Core-->>Web: Deterministic recipe
    else Vision AI
        Web->>AI: Compressed image + recipe request
        AI-->>Web: Candidate recipe JSON
        Web->>Core: Validate candidate
        Core-->>Web: Accepted X-T50-safe fields
    end
    Web-->>User: Parameters, rationale, and shooting steps
    User->>Native: Choose slot / current-shot write
    Native->>Camera: Read and back up affected settings
    Native->>Camera: Write and read back
    Native-->>User: Separate slot and current-shot results
```

## Camera profiles and the write gate

`CameraProfile.detect()` maps the standard PTP model string to a capability profile. Every profile carries its own ID, display name, support level, slot count, write permission, and user-facing compatibility message.

The current implementation deliberately separates **detection** from **write verification**:

- `x-t50` is the only profile with `canWrite = true` and access to the existing bank implementation.
- Other reported Fujifilm models receive a named `fuji-draft` profile with `canWrite = false`.
- `CameraBanks.status()` can report a draft device without touching recipe-bank properties.
- `inspect`, `write`, `restore`, and `restoreLive` call `requireBankAccess()` in the native layer. A modified UI therefore cannot enable an unverified write by itself.
- The web layer uses the same profile IDs in recipe documents, preventing a draft recipe from being treated as an X-T50-verified recipe.

See [compatibility.md](compatibility.md) for the support matrix and the evidence required to promote a model to verified.

## Validation as a trust boundary

Model output is treated as untrusted input. `validateRecipe()` checks required text fields, scene tags, profile-specific film and white-balance IDs, supported enum values, numeric ranges and step sizes, plus color-temperature rules. Unsupported values are rejected instead of being silently sent to the camera.

The current validator is shared by local and AI-generated recipes. Each validated recipe carries a `profileId`; `fuji-draft` remains explicitly separate from `x-t50`, and its shooting instructions prohibit USB writes. Unit tests cover the built-in recipe, unsupported values, range enforcement, white-balance behavior, model resolution, draft isolation, and AI-prompt compatibility boundaries.

## Data and credential boundaries

- Recipe-library data and slot backups remain on the device.
- The web configuration flow persists analysis mode, endpoint, and model name, but not the API key.
- The API key is retained only for the current application session.
- A network request is made only when the user selects vision AI and requests generation.
- The repository does not contain a backend service or user-account system.

## Testing strategy

**Automated today**

- Node.js built-in tests for shared recipe validation.
- JavaScript syntax checks for the browser core and preview server.
- GitHub Actions running both checks on pushes and pull requests.

**Requires hardware**

USB session recovery, slot writes, current-shot application, read-back, and rollback behavior cannot be established by JavaScript unit tests. Changes to these paths require an X-T50 and a data-capable USB-C OTG connection, or an explicit note that hardware verification was not performed.

## Deliberate constraints

- One verified write target at a time; detection of another model never implies write compatibility.
- No required account or cloud dependency.
- No silent write of unsupported settings.
- No claim that recipe backup replaces a complete camera backup.
