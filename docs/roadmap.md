# Roadmap

This roadmap separates the working baseline from possible future work. Items under **Next** and **Later** are not available today and do not have guaranteed delivery dates.

## Now — implemented baseline

- [x] Camera-profile architecture separating detection, drafting, and verified writes
- [x] Reference-photo capture and album import
- [x] Offline light/color analysis
- [x] Optional user-configured vision-model generation
- [x] X-T50 recipe validation
- [x] Local recipe library and copyable shooting parameters
- [x] Custom-slot C1–C7 and current-shot write paths
- [x] Affected-setting backup, read-back, and recovery paths
- [x] Android shell and dependency-free browser preview
- [x] Recipe validation tests and JavaScript CI checks
- [x] Bilingual project documentation and contributor guidance

## Next — high-value candidates

- [ ] **Portable recipe document:** versioned JSON export/import with validation and migration notes
- [ ] **Shareable recipe card:** a visual summary containing the look, parameters, and shooting notes
- [ ] **Real product gallery:** reproducible screenshots and a short camera-connection walkthrough
- [ ] **Release discipline:** versioned changelog, signed build guidance, and traceable prebuilt releases
- [ ] **Protocol test fixtures:** sanitized PTP transcripts and regression cases for encoding/read-back logic
- [ ] **Accessibility pass:** keyboard flow, focus states, contrast review, and screen-reader labels
- [ ] **Expanded validation tests:** boundary tables for every supported setting and malformed model output

## Later — exploration only

- [ ] Opt-in recipe exchange without mandatory accounts
- [ ] Desktop companion for recipe inspection and backup management
- [ ] Additional verified write profiles for other camera models, only with documented protocol differences and real-hardware recovery testing
- [ ] Optional reproducible “look notes” linking a recipe to development conditions and example images

## Non-goals for the current stage

- A required cloud account or centralized user tracking
- Unverified “support” for many camera models
- Treating AI output as authoritative without validation
- Replacing the camera manufacturer's complete backup tools
- Growth metrics or feature claims that cannot be reproduced from the repository

## How to influence the roadmap

Open a feature request with the photographic problem first: what you are trying to shoot, where the current loop breaks, and what a safe result would look like. Protocol proposals should include evidence and a rollback strategy.
