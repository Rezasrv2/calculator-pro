# Changelog — ماشین حساب پیشرفته | Advanced Calculator Pro

## [2.1.0] — Complete Production Edition

### Visual Design & Asset Overhaul
- Redesigned primary calculator display stage with high-resolution cosmos backdrop, 3D sculpted `.keycap-num`, `.keycap-fn`, `.keycap-op` tactile keys, and crisp contrast in both dark and light modes.
- Added custom multi-layer gradient SVG icon library (`src/components/AppIcons.tsx`) covering every navigation section and all 25 specialized mathematical/engineering calculators.
- Removed all sample/demo placeholder expressions and pre-populated dummy formulas from the calculator workspace, solver, graphing plotter, and saved formulas storage.

### Conversational Math AI Studio (`/api/ai/math-solve` + `MathAiView`)
- Upgraded Gemini backend to `@google/genai` multi-turn `ai.chats.create` (`gemini-4-hydrogen`) with JSON structured schema (`problemType`, `extractedFormula`, `latexFormula`, `summary`, `steps`, `alternativeMethod`, `mistakeCheck`, `finalAnswer`).
- Rebuilt `MathAiView` as an interactive multi-turn chat tutor with formula KaTeX preview, OCR image upload, Copy Answer, Save Problem to user formulas, direct handoff to Calculator/Solver, and honest deterministic verification badge.

### Owner Panel, Source ZIP Packager & Release Governance
- Added real server-side PKZIP source archive generator (`server/zipBuilder.ts`) automatically producing a sanitized project source ZIP on startup and on demand (`POST /api/owner/zip/build-project`), strictly excluding `.env`, runtime storage, and secrets.
- Protected source ZIP downloads strictly behind Owner Bearer authentication (`GET /api/owner/releases/:id/download`), alongside SHA-256 verification and file-size reporting.
- Added Remote Config rollback (`POST /api/owner/remote-config/rollback`), real notification open tracking (`POST /api/notifications/opened`), and real disk storage usage telemetry.

### PWA & Offline Readiness
- Added offline caching Service Worker (`public/sw.js`), standalone/fullscreen `manifest.json` (`192x192` + `512x512`), in-app `PWAInstallButton`, and `OfflineIndicator`.
