# Architecture

> FujiVision is intentionally a small vertical slice: one shared recipe core, one Android bridge, and one camera target. This document describes the code as it exists today.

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
        MAIN --> PHOTO
        MAIN --> BANKS --> PTP
    end

    APP -->|Web fetch| MODEL[User-configured vision service]
    APP -->|Native bridge| MAIN
    MAIN -->|Native HTTPS| MODEL
    PTP -->|USB / PTP| CAMERA[Fujifilm X-T50]
```

The Android build includes `web/` as application assets through `sourceSets.main.assets.srcDir('../../web')`. This keeps the browser preview and Android UI on the same recipe and rendering logic instead of maintaining two divergent front ends.

## Module responsibilities

| Module | Responsibility | Explicit non-responsibility |
|---|---|---|
| `web/app.js` | UI state, image input, local/AI analysis selection, configuration, recipe presentation, and native/web request selection | Camera protocol implementation |
| `web/recipe.js` | Film/setting metadata, recipe validation, deterministic local analysis, parameter rows, and shooting instructions | Network transport or USB access |
| `preview.mjs` | Dependency-free local static server on `127.0.0.1:4173` | Production hosting or authentication |
| `MainActivity.java` | Android UI hosting and native capability bridge | Recipe semantics |
| `PtpCamera.java` | X-T50 USB/PTP session and camera I/O | Whole-camera firmware or settings management |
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
    participant Camera as X-T50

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

## Validation as a trust boundary

Model output is treated as untrusted input. `validateRecipe()` checks required text fields, scene tags, supported enum values, numeric ranges and step sizes, plus color-temperature rules. Unsupported values are rejected instead of being silently sent to the camera.

The current validator is shared by local and AI-generated recipes. Unit tests cover the built-in recipe, unsupported values, range enforcement, and white-balance behavior.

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

- One camera target until protocol behavior is well covered.
- No required account or cloud dependency.
- No silent write of unsupported settings.
- No claim that recipe backup replaces a complete camera backup.
