# AGENTS.md — Shared Memory & Operating Rules (`chess-opening-tree` / MoveCraft)

Read this file at the start of every session (Opus, Gemini, or subagents). Because agents do not retain cross-session memory automatically, **this repository is our persistent brain.**

## 1. The Mission & Player Profile
- **Partner:** Bethuel, 22 years old, CS + Math + Applied Math major at Wits University.
- **Accounts:** Chess.com `2betoh` (main, Diamond, **2023 Rapid / 2069 peak**) · Lichess `buyd` · Lotus Chess Pro · FIDE ID pending (1/1 OTB event so far: 5/5 in Section C; entering Advanced/Open OTB sections ≥5 games/month from Feb/Mar 2027).
- **Active Repertoire:** Actively studying & rebuilding openings in the app around **English Opening (`1.c4`)** for White and **King's Indian Defense** for Black (replacing older pre-study lines from early 2026).
- **Current Sprint:** Dec 2026 – Jan 2027 Holiday Bootcamp (8h/day starting Monday 7 Dec 2026: deep calculation, endgames, `30+0` + disciplined classical bot sparring, English/KID tree building, and Research **R1: Practical Opening Value**).
- **Hardware Milestone:** Current laptop is Intel i7-1065G7 (4C/8T, 8 GB RAM, no dGPU). Planned GPU workstation upgrade in **March 2028** to launch **R2 (Personal Digital Twin)** alongside international tournament play.

## 2. Core Operating Rules
1. **Engine-verified or it didn't happen.** Never invent or guess tactical evaluations, PVs, or move legality in prose. Verify concrete chess claims with Stockfish (`lab/engines/sf19/...` or `js/engine.js`) and `python-chess`.
2. **Protect the self-analysis habit.** Keep MoveCraft's engine defaulting to **OFF** (`defaultEnginePrefs().enabled === false` in `js/engine.js`) so Bethuel writes his own candidate moves and evaluation before turning the engine on.
3. **Data safety is sacred.** `js/db.js` and `js/offline-sync.js` guard local-first collections synced with Supabase (`puhscovkftoffykeyzze`). Never weaken empty-payload guards or account-isolation logic.
4. **Update `docs/` when plans or findings change:**
   - [docs/MASTER_BLUEPRINT.md](docs/MASTER_BLUEPRINT.md) — master roadmap
   - [docs/BASELINE_DIAGNOSIS.md](docs/BASELINE_DIAGNOSIS.md) — engine-verified baseline & error fingerprint
   - [docs/TRAINING_LOG.md](docs/TRAINING_LOG.md) — 8h/day bootcamp schedule & weekly log
   - [docs/RESEARCH_R1_POV.md](docs/RESEARCH_R1_POV.md) — Experiment R1 pre-registration & math

## 3. Architecture & Tooling Map
- **MoveCraft PWA Frontend (zero build step, ES modules):**
  - Entry: `index.html` (`#build`, `#train`, `#games`, `#me`) + `studio.css`, `js/studio.js`, `js/studio-train.js`, `js/studio-games.js`, `js/studio-me.js`, `js/interactive-board.js`, `js/offline-sync.js` (legacy `editor.html`/`games.html`/etc. redirect cleanly to `index.html#...`).
  - In-browser Engine: `vendor/stockfish/stockfish-18-lite-single.{js,wasm}` (7.3 MB NNUE) wrapped by `js/engine.js` (`eco`, `balanced`, `pc_deep`, `pc_ultra` profiles, MultiPV 1–3, best-move arrow, cached evals).
  - Local Dev Server: `node scripts/serve.mjs 5173`.
- **Local Python & Native Engine Lab (`lab/`, gitignored heavy binaries/venvs):**
  - Python 3.14 venv: `lab\.venv\Scripts\python.exe` (`chess`, `duckdb`, `polars`, `pyarrow`, `pandas`, `numpy`, `matplotlib`, `zstandard`, `jupyterlab`).
  - Native Engine: `lab\engines\sf19\stockfish\stockfish-windows-x86-64-universal.exe` (Stockfish 19).
  - Scripts: `lab/fetch_and_diagnose.py` (pulls `2betoh` + `buyd` games & runs SF19 error-fingerprint analysis), `lab/r1_pov_prototype.py` (Practical Opening Value expectimax calculator).

## 4. Verification Commands
Run before committing frontend or engine changes:
```powershell
node --experimental-vm-modules scripts/test-multi-user.cjs
node --experimental-vm-modules scripts/test-notifications.cjs
node --experimental-vm-modules scripts/test-engine-offline-sync.cjs
```
