# Holiday Bootcamp & Training Log (Dec 2026 – Jan 2027)

> **Start Date:** Monday, 7 December 2026
> **Daily Commitment:** 8 hours/day (Mon–Sat), light review & weekly audit on Sunday
> **Current Repertoire Build:** White = `1.c4` English Opening · Black vs `1.d4` = King's Indian Defense (+ solid `1.e4` weapon)
> **Rural Classical Solution:** Chess.com `30+0` vs humans + strict classical-clock sparring vs bots/Stockfish setups (no takebacks, physical scoresheet or written candidate log)

---

## 1. The 8-Hour Daily Architecture (Monday – Saturday)

> [!IMPORTANT]
> **Why this split works:** 8 hours of pure calculation fries anyone's nervous system by Day 4. Super-GMs split deep calculation (morning peak), practical play + post-mortem (midday), technical/structural study (afternoon), and lab/SRS work (evening).

| Block | Duration | Focus | Exact Resources (from your library + Lab) |
|---|---|---|---|
| **Block 1 (Peak Brain)** | **2.0 h** | **Deep Calculation + Woodpecker** | **90 min:** *Calculation* (Aagaard) / *Think Like a Grandmaster* (Kotov) — 4–6 hard positions, **hands off mouse**, write full variations + evaluation in notebook before checking.<br>**30 min:** Woodpecker tactical set (high-speed pattern recognition). |
| **Block 2 ( Endgames & Structure )** | **1.5 h** | **Endgame Mastery + Positional Core** | **45 min:** *Silman's Complete Endgame Course* (drill every position up to Class A / Expert until 100% automatic; play key endings out vs engine).<br>**45 min:** *How to Reassess Your Chess* / *My System* / *Chess Structures* (focus on English Botvinnik/Symmetrical & KID Mar del Plata / Fianchetto structures). |
| **Break** | *1.0 h* | *Cardio / strength / walk / meal / away from screens* | Non-negotiable cognitive reset before playing. |
| **Block 3 (The Arena)** | **2.5 h** | **Serious Classical Simulation + Protocol Analysis** | **Game (60–90 min):** One **30+0** rated game on Chess.com (`2betoh`) OR a 45+15 / 60+0 disciplined classical sparring game vs calibrated bot/Maia (sit up, record candidate moves & clock times, zero blitz habits).<br>**Post-Mortem (60–75 min):** Follow the **5-Step Protocol** inside MoveCraft `Games` (`index.html#games`) **with Engine OFF** first -> annotate critical moments -> switch Stockfish NNUE ON -> extract at least 1 Vault Position + 1 Repair Card. |
| **Block 4 (Repertoire + Lab / R1)** | **2.0 h** | **SRS + English/KID Tree + Research R1** | **20 min:** Daily SRS (`index.html#train` + Lotus Chess).<br>**40 min:** Prune pre-study lines and build/refine 1 concrete branch of **English (`1.c4`)** or **King's Indian** in MoveCraft `Build` (`index.html#build`) — plans + model game, not bare moves.<br>**60 min:** **CS/Math Lab (`lab/`):** Python, `python-chess`, DuckDB, and Experiment **R1 (Practical Opening Value)** (`lab/r1_pov_prototype.py`). |

### Sunday (~3 hours total)
1. **20 min:** Daily SRS streak kept alive.
2. **90 min:** Weekly review with Opus/Gemini — run `lab/fetch_and_diagnose.py`, compare this week's blunder rate & clock discipline against `docs/BASELINE_DIAGNOSIS.md`.
3. **60 min:** Replay 2 classic model games in the **English** (Botvinnik, Karpov, Carlsen) and **King's Indian** (Kasparov, Fischer, Radjabov, Bronstein).

---

## 2. Non-Negotiable Classical Discipline Rules (30+0 & Bot Games)

1. **Minimum think rule on critical turns:** Never play a move in < 15 seconds once out of book unless it is a forced recapture.
2. **Blunder-check gate:** Before clicking the piece, spend 10 seconds asking: *"What is my opponent's most forcing reply (checks, captures, threats)?"*
3. **Engine stays OFF in `games.html` until your own notes are saved.** (The app now defaults to **Engine off** on `Games` and `Positions` specifically to protect this habit!)
4. **Stop-loss rule:** Maximum 2 serious games in a day. Zero tilt-queuing rapid/blitz after a loss.

---

## 3. Weekly Log Template (Copy each Monday)

### Week 1: 7 Dec – 13 Dec 2026
- **30+0 / Serious Games Played:** `0 / 6`
- **Self-Analysed Before Engine:** `0 / 6`
- **Blunders per Game (SF19 verified):** `—`
- **Impulsive Mistakes (<5s spent):** `—`
- **Calculation Positions Written Out:** `0 / 25`
- **Silman Endgame Chapters Mastered:** `—`
- **English / KID Nodes Added with Plans:** `—`
- **R1 Lab Milestone:** `—`
- **Honest Friday/Sunday Reflection:**
  - *What recurring thinking bug showed up this week?*
  - *What single adjustment am I testing next week?*
