# The Master Blueprint: Project Supergrandmaster

> Written 2 December 2026 · **Updated 3 December 2026 with Bethuel's live profile, 6,490-game baseline & holiday plan.** We revise it every quarter using real data.
> **Player:** Bethuel (22 yo) · Chess.com `2betoh` (**2023 Rapid / 2069 peak**, Diamond) · Lichess `buyd` · Lotus Chess Pro · OTB `5/5` Sec C (FIDE ID pending, entering Open/Advanced Feb 2027) · CS + Math + Applied Math @ Wits · Lab: `chess-opening-tree`

---

## 0. The honest foundation (read this first, every quarter)

Partners tell each other the truth, so here it is.

- **1800 → 2700+ as a university student has, as far as I know, no clear precedent.** Late starters who reach IM or GM exist, but there aren't many. Super-GM is a much higher bar still.
- **This doesn't mean "don't try."** It means we split the goal into two kinds:
  - **The North Star (outcome, out of our control):** supergrandmaster.
  - **The Engine (process, fully in our control):** the training hours, the quality of each hour, the lab we build, and the research we publish.
- **Every milestone on the way is a real achievement:** 2000 → 2200 (master level) → IM → GM. Each one stands on its own.
- **The research track is your unfair advantage.** Very few strong players also have CS + Math + Applied Math training *and* a personal AI lab. Even if the rating curve flattens one day, you can still **add something original to chess understanding.** Almost no one in history has done both.
- **About "for life":** I don't remember anything between conversations. **This repo is our shared memory.** If something isn't written in `docs/`, the next session (Opus or Gemini) won't know it. So this blueprint, the training log, and the research log are the most important files in the project.

> [!IMPORTANT]
> **The #1 truth at 1800:** openings are *not* your bottleneck. Games at this level are decided by calculation errors, tactics you miss, weak endgame technique, and time trouble. We'll build the "team of nerds" opening machine because you'll need it at 2200+. Right now, the lab's most valuable job is **honestly diagnosing your errors and fixing them.**

---

## 1. The Five Pillars

```mermaid
flowchart TD
    NS["North Star: Supergrandmaster"]
    P1["Pillar 1: The Player - calculation, endgames, strategy, openings, practical play"]
    P2["Pillar 2: The Lab - the app, the engines, the data pipeline"]
    P3["Pillar 3: The Agents - Opus + Gemini with real chess tools"]
    P4["Pillar 4: The Research - new branches of chess understanding"]
    P5["Pillar 5: The Human - body, mind, degree, money"]
    NS --> P1
    P2 --> P1
    P3 --> P2
    P3 --> P4
    P4 --> P1
    P5 --> P1
    P5 --> P4
```

| Pillar | Weekly time | Why it matters |
|---|---|---|
| 1. Player | ~15 h | This is the only thing that moves your rating |
| 2. Lab | ~3–5 h (overlaps with CS skills) | Multiplies the value of each chess hour |
| 3. Agents | Built into the Lab | Makes Opus/Gemini *useful* instead of *confidently wrong* about chess |
| 4. Research | ~2–3 h (grows in later phases) | Your path to adding original ideas, and a career hedge |
| 5. Human | Daily | Sleep, fitness, and your degree are the floor everything else stands on |

---

## 2. The Phases (timeline + exit criteria)

These timelines assume things go well. Adult improvement is usually slower and comes in jumps. **Exit criteria matter more than dates.**

| Phase | Window (aspirational) | Rating target | Chess focus | Lab focus | Research focus |
|---|---|---|---|---|---|
| **0→1. Holiday Breakthrough Bootcamp** | **7 Dec 2026 – Jan 2027** (8h/day in rural holidays) | Establish classical baseline & kill bullet-reflex blunders | Heavy calculation + endgames + `30+0` on Chess.com + strict classical bot sparring + `1.c4` English & King's Indian | ✅ Stockfish 19 eval bar + Python lab + 6,490-game pipeline shipped | **Experiment R1: Practical Opening Value** (live!) |
| **1. Breakthrough (OTB Launch)** | **Feb 2027 – Dec 2027** | **2000+ FIDE / 2250+ Rapid** | **≥5 classical OTB games/month in Advanced/Open sections** (facing 2200+ players) + calculation + endgames | Chess MCP server, FSRS memory upgrade, nightly auto-analysis | Finish & publish R1; accumulate ML/DL foundations for R2 |
| **2. Master & International Launch** | **March 2028 – mid 2029** *(GPU workstation arrives Mar 2028)* | **2200+ FIDE** | **Start international tournament circuit** + deep structure mastery + opponent prep | Opening Lab ("nerd team"): opponent prep, novelty hunter | **Launch R2 immediately on new GPU: Personal Digital Twin** |
| **3. International Master** | mid 2029 – 2031 | **2400 + IM norms** | Elite prep, international norm events, GM coach | Full automated prep & weakness detection | R3/R4: tablebase→human rules, structure space |
| **4. Grandmaster** | 2031+ | **2500 + GM norms** | Professional-level everything | Custom engine/NNUE interpretability | R5: Concept discovery inside neural engines |
| **5. Beyond** | ? | 2600 → 2700 | We plan this when we get there, with real data | | |

### Exit criteria (you must meet these to move to the next phase)

- **Phase 0 → 1:** baseline diagnosis report done · ≥8 classical games logged and analysed using the protocol · Stockfish working in the app · daily SRS habit kept for 30 days
- **Phase 1 → 2:** FIDE ≥ 2000 · blunders per classical game ≤ 0.5 (averaged over 20 games) · Woodpecker cycle 1 done · basic theoretical endgames recalled at 100%
- **Phase 2 → 3:** FIDE ≥ 2200 · a repertoire you can explain *by structure*, not just by moves · first public research write-up
- **Phase 3 → 4:** IM title or 2400 · a coach relationship · prep automation running on its own

---

## 3. Pillar 1: The Player (the chess curriculum)

### 3.1 How training time is split at 1800

| Area | Share | Method |
|---|---|---|
| **Calculation & tactics** | 30% | Hard positions solved *without moving pieces*, writing every line down, then checking. Woodpecker cycles. |
| **Playing + analysing your own games** | 25% | Classical games only for rating work. Use the analysis protocol below. |
| **Endgames** | 20% | Theory first, then technique (play out positions vs engine) |
| **Strategy & model games** | 15% | Annotated classics, structures, books with exercises |
| **Openings** | 10% | Compact repertoire, learned by structure, kept fresh with daily SRS |

### 3.2 Reading list (in order, chosen for your level)

**Core curriculum (1800 → 2200):**
1. **Yusupov series** (Quality Chess, 9 books): take the diagnostic tests and start around *Build Up Your Chess 3* or *Boost Your Chess 1*. It's the closest thing to a structured GM curriculum.
2. **The Woodpecker Method** (Smith & Tikkanen): repeat cycles of tactics until the patterns become automatic.
3. **Silman's Complete Endgame Course**, then **100 Endgames You Must Know** (de la Villa).
4. **Chess Structures: A Grandmaster Guide** (Mauricio Flores Rios). This is the base for the "structure-first" repertoire, and it feeds Research R4.
5. **Move First, Think Later** (Willy Hendriks). A scientific, evidence-driven view of how chess thinking really works. It fits a math/CS mind.
6. **Zurich 1953** (Bronstein): one annotated game per week.

**Advanced (2100+):**
- **Grandmaster Preparation** series (Aagaard): Calculation, Positional Play, Strategic Play, Attack & Defence, Endgame Play
- **Dvoretsky's Endgame Manual**
- **School of Future Champions** (Dvoretsky & Yusupov)

### 3.3 Game analysis protocol (non-negotiable)

This is where most of the improvement happens. **The engine comes last.**

1. **Right after the game (same day):** write down your thoughts at the critical moments, *your* candidate moves, and how much time you spent. Do this before you forget.
2. **Self-analysis (no engine):** 30–60 min. Find where you think it went wrong, and why.
3. **Agent review:** load the game into the lab. The agent (with engine tools) compares your thinking to reality and **classifies each error**: missed tactic / calculation error / evaluation error / plan error / time trouble / opening knowledge / psychological.
4. **Engine check:** confirm the concrete truth.
5. **Close the loop:** every real mistake becomes a **repair item** or a **position in the vault** (the app already supports this) and goes into SRS.

### 3.4 Openings: the "structure-first" approach (English + King's Indian)

- **Active repertoire:**
  - **White:** **`1.c4` English Opening** (Botvinnik, Four Knights `3.Nf3`, and Symmetrical structures).
  - **Black vs `1.d4` / flank:** **King's Indian Defense** (`1...Nf6`, `2...g6`).
  - **Black vs `1.e4`:** Transitioning from blitz Alekhine lines into an OTB-ready weapon chosen with **R1 (`lab/r1_pov_prototype.py`)** before February's Advanced-section tournaments.
- For every line, learn the **3 typical plans, 2 model games, and 1 typical trap**. Memorising moves alone isn't enough.
- **R1 integration (starting immediately):** rank candidate branches by Practical Opening Value against human reply distributions rather than raw engine centipawns.

### 3.5 Playing schedule

- **Dec 2026 – Jan 2027 (Rural Holidays, 8h/day Bootcamp):** No local OTB classical events available, so we run **daily `30+0` rated games on Chess.com (`2betoh`)** + **strict classical-clock sparring vs calibrated bots/engine** (hands off mouse, candidate variations written on paper, mandatory 45-second blunder check when winning, **zero bullet**). Full 8-hour daily block schedule lives in [docs/TRAINING_LOG.md](TRAINING_LOG.md).
- **From February 2027 onward (Gauteng / Wits / CHESSA):** **≥5 classical OTB games a month in Advanced / Open sections** (deliberately facing `2200+` players so every weakness gets punished and repaired fast).
- **From 2028 onward:** begin **international tournaments** alongside the March 2028 GPU + R2 Digital Twin launch.

### 3.6 Weekly template (semester version)

| Day | Session (~2 h) |
|---|---|
| Mon | Calculation: 3–5 hard positions, every line written down, then compared |
| Tue | Endgame theory (45 min) + Woodpecker (45 min) |
| Wed | **Lab night**: build features / research (counts as CS growth) |
| Thu | Strategy book + 1 annotated model game |
| Fri | Openings: model games + structure notes |
| Sat | Classical game + immediate self-analysis |
| Sun | Deep game analysis · **weekly review with agent** · research block |
| **Daily** | 15 min SRS (opening lines + vault positions + repairs) |

> [!TIP]
> During exams, keep **only** the daily SRS plus one game a week. Protecting your degree is part of the plan, not a betrayal of it.

---

## 4. Pillar 2: The Lab (building the training ground)

### Current state

The app (`chess-opening-tree`) already has a solid "chess brain" core: opening tree, trainer, repair loop, game studio, position vault, Support Hub, offline-first sync with Supabase. **What's missing is an engine, automatic data pipelines, and agent tools.**

**Hardware reality & upgrade plan:** your current laptop has an i7-1065G7 (4 cores/8 threads), 8 GB RAM and no NVIDIA GPU.
- Stockfish 19 (both browser WASM and native Windows binary) runs great on it — it just analysed 25 of your Rapid games in ~2 minutes!
- For neural network experiments before 2028, we use Google Colab / Kaggle free GPUs while you master the math & PyTorch stack.
- **March 2028 Hardware Milestone:** dedicated **GPU machine purchase** funded through savings, immediately unlocking local training & inference for **Research R2 (Personal Digital Twin + Opponent Twins)** right as you start international tournament play.

### Build roadmap

| Level | What we build | Phase |
|---|---|---|
| **L0. Hygiene** | Clean stray `tmp_*.png`/`round2_*.png` files · `docs/` folder (blueprint, training log, research log, decision log) · `AGENTS.md` for this repo · `supabase/migrations/` · GitHub Actions CI running the existing test scripts | 0 |
| **L1. Engine layer** | Stockfish WASM in the browser (instant eval bar, best lines) · native Stockfish on the PC for deep/batch work · Syzygy tablebase lookups via the Lichess API | 0 |
| **L2. Game pipeline** | Auto-import all games (Lichess + Chess.com APIs + OTB PGNs) · nightly batch engine annotation · automatic error detection + classification · **"Error Fingerprint" dashboard** (error type × phase × structure × time left) | 0–1 |
| **L3. Memory upgrade** | Switch spaced repetition to **FSRS** (the modern algorithm Anki uses) across opening lines, positions and repairs | 1 |
| **L4. Opening Lab ("the nerd team")** | **Opponent prep:** username/FIDE ID → their tree → weak spots → prep file · **Human-aware repertoire builder** (Research R1) · **Novelty hunter:** engine-approved moves that are rare in master databases · repertoire coverage/gap reports | 1–2 |
| **L5. Research platform** | Python + Jupyter + DuckDB/Parquet over the **Lichess open database** (games, puzzles, evaluations) · Maia models · Colab notebooks for training | 2+ |

---

## 5. Pillar 3: The Agents (making Opus + Gemini as strong as possible)

### The core principle

> **LLMs are not chess engines.** We make mistakes in concrete calculation and can confidently invent wrong moves. **Engines are not coaches.** They can't explain *why* in human terms, plan your training, or write your code.
>
> **The winning architecture:** the engine is the source of truth, and the LLM is the analyst, coach, engineer and research partner. **Every concrete chess claim gets checked by a tool.**

```mermaid
flowchart LR
    You["You"] --> App["Lab App - PWA"]
    You --> Agents["Opus + Gemini"]
    Agents --> MCP["Chess MCP Server - our build"]
    MCP --> SF["Stockfish"]
    MCP --> TB["Syzygy Tablebases"]
    MCP --> EX["Lichess Explorer + Game APIs"]
    MCP --> MAIA["Maia human-move models"]
    MCP --> DB["Supabase - your games, repairs, vault"]
    Agents --> Repo["Repo docs = shared memory"]
    App --> DB
```

### What we build for the agents

1. **A custom Chess MCP server** (Node or Python) with tools like:
   - `engine_eval(fen, depth, multipv)` · `engine_analyse_game(pgn)`
   - `tablebase(fen)` · `explorer(fen, rating_band, speed)`
   - `maia_predict(fen, rating)`: what a human at rating X would play
   - `my_games(query)` · `my_errors(filter)` · `add_repair(...)` · `add_position(...)`
2. **Antigravity skills** (repeatable procedures): `analyze-game`, `prep-opponent`, `weekly-review`, `build-repertoire-chapter`, `run-experiment`.
3. **Scheduled automations:** nightly game import + analysis, a weekly training report, and a pre-tournament prep pack.
4. **Cross-model review:** Opus builds, Gemini reviews (or the other way round). Disagreements get settled by the engine and by tests.

### What *you* learn to get the most from us

| Skill | Why | Resources |
|---|---|---|
| **Context engineering** | We're only as good as the context we get. Clear specs, `AGENTS.md`, and logs work better than clever prompts. | Write and maintain `docs/` |
| **MCP + tool design** | Giving us the right tools matters more than what model we are | Model Context Protocol docs; we build one together |
| **Agent evals** | Measure whether the agent's analysis is actually right | Build a "chess coach eval set" (also Research R6) |
| **Python data stack** | python-chess, polars/pandas, DuckDB, numpy | Learn by doing in L2/L5 |
| **SQL/Postgres + pgvector** | Your chess memory lives in Supabase. Embeddings let you search positions by similarity. | Supabase docs |
| **Deep learning** | Needed for Maia, digital twins, interpretability | *Understanding Deep Learning* (Prince, free) · Karpathy *Zero to Hero* |
| **RL + search** | How engines think | Sutton & Barto · AlphaZero paper · Chess Programming Wiki |
| **Write your own engine** | The best possible CS + chess project: bitboards, alpha-beta, then NNUE | Chess Programming Wiki · `official-stockfish/nnue-pytorch` |

---

## 6. Pillar 4: The Research (new branches of chess)

This is the "above the program" part. Each idea below is chosen to be **(a) feasible for a CS+Math student with modest compute, (b) useful for your own play, and (c) original enough that a public write-up would interest people.** Where research already exists, I say so: we build on it, we don't pretend to be first.

### R1. Practical Opening Value (PoV): *start here*
**Question:** Engines tell us a position's objective value. What's its value **for a human at rating R**?
**Method:** Model the opening tree as a game where the opponent's moves follow a *human probability distribution* (Lichess explorer by rating band, or Maia). Use Stockfish/tablebases to score the leaves. Then compute **expected score** with expectimax. Add a "decision difficulty" metric (the entropy of the human move distribution plus the eval gap between the best and most popular moves).
**Output:** a repertoire ranking that maximises *your* practical chances and minimises your memorisation load. Math used: probability, game theory, information theory.
**Feasible on your laptop:** yes.

### R2. The Digital Twin (personal human-move model)
**Question:** Can we predict *your* mistakes before you make them?
**Builds on:** Maia (McIlroy-Young et al., 2020), Maia-2 (2024), and *Learning Models of Individual Behavior in Chess* (2022).
**Method:** Fine-tune a human-move model on your games. Use it as (a) a sparring partner that plays like *you*, so you can find blind spots, (b) a predictor of positions where you'll go wrong, which feed into training, and (c) the same thing pointed at **opponents** for prep.
**Needs:** Colab GPU.

### R3. Tablebase → human rules
**Question:** Syzygy tablebases contain perfect endgame knowledge that humans can't read. Can we **compress them into short rules humans can learn**?
**Method:** For specific endings (e.g. R+P vs R, Q vs R), extract features (king distances, files, ranks, opposition…) and fit interpretable models (decision trees, symbolic regression, rule lists). Then measure **accuracy vs rule length**.
**Why it's exciting:** it's practically uncharted, very mathematical, and directly makes you stronger in endgames.

### R4. Structure Space
**Question:** Can positions be mapped into a "structure space" where nearby points share plans?
**Method:** Represent pawn structures and piece-interaction graphs. Use embeddings and clustering (and, more speculatively, topological data analysis). Then map your repertoire *and* your error fingerprint into that space.
**Output:** study by **structure family** instead of by move order, and find which structures you consistently misplay.

### R5. Concept Discovery inside engines (frontier)
**Question:** What do neural engines "know" that humans don't, and can it be taught?
**Builds on:** McGrath et al., *Acquisition of chess knowledge in AlphaZero* (PNAS 2022) and Schut et al., *Bridging the Human–AI Knowledge Gap* (2023), where concepts found inside AlphaZero were taught to top grandmasters.
**Method:** Linear probes and sparse autoencoders on open networks (Lc0, NNUE), find candidate concepts, then turn them into training positions **and test them on yourself.**
**Needs:** strong ML skills (Phase 3+). This is the closest thing to "new chess understanding" there is.

### R6. Tool-augmented LLM coaching benchmark
**Question:** How good are LLMs (with engine tools) at *explaining* chess correctly?
**Method:** You, as the domain expert, build an evaluation set of positions with ground-truth explanations, then score models on it. It improves our partnership directly, and it's publishable AI research.

### R7. Self-experimentation science (N-of-1 trials)
**Question:** Which training methods actually work *for you*?
**Method:** Treat training like experiments: run alternating training blocks and use Bayesian analysis of puzzle accuracy, calculation-test scores, and rating changes. A Glicko-style model of your skill per area.
**Output:** a training plan driven by evidence instead of chess folklore.

### R8. Clock-time policy
**Question:** What's the best way to spend your time on the clock?
**Method:** Use the clock data in your online games and detect critical moments (eval swings, position complexity). Learn a policy for "think here, play fast there," then train that habit.

### How we run research

Each experiment gets a page in `docs/research/` with: **Question → Hypothesis → Method → Data → Results → What changed in my chess**. Pre-register the hypothesis before running anything (honest science). Publish the good ones on GitHub and a blog, and eventually arXiv. This builds a portfolio that also opens doors (chess AI teams, grad school, jobs), which pays for the chess dream.

---

## 7. Pillar 5: The Human

- **Sleep** 7.5–9 h. Calculation quality falls off sharply when you're tired.
- **Fitness:** 3× a week of cardio + strength. Classical games are 4–6 h of hard focus, and top players train physically for a reason.
- **Tilt protocol:** after 2 losses in a row online, stop. After every OTB loss, write a 5-line note, then move on.
- **The degree:** CS + Math + Applied Math is heavy. **It's the research engine and the financial floor.** Finish it strong.
- **Money:** titles need travel to international events (norms). Long-term income options include coaching juniors (from ~2000+), freelance software, and possibly turning the lab into a product.
- **Community:** the Wits chess club, a training partner around your level, and eventually a coach. Even occasional sessions with a strong IM/GM are worth a lot from 2100+. AI can't fully replace a human watching how you think at the board, at least not yet.

---

## 8. Metrics dashboard (what we track)

| Metric | Target trend |
|---|---|
| FIDE rating + tournament performance | ↑ |
| Blunders / mistakes per classical game | ↓ |
| Calculation test score (monthly, fixed test set) | ↑ |
| Endgame recall test (monthly) | 100% on the basics |
| Opening SRS retention | ≥ 90% |
| Games in time trouble (%) | ↓ |
| Error fingerprint: top 3 error types | Changing over time = growth |
| Training hours (logged honestly) | Consistent |
| Research experiments completed | ≥ 1 per quarter from Phase 1 |

---

## 9. Rules of the partnership

1. **Truth over comfort.** I'll tell you when something isn't working, including when an idea of mine was wrong.
2. **Engine-verified or it didn't happen.** No agent states a concrete chess claim without a tool check.
3. **The repo is our memory.** Decisions, logs and results get written down, every time.
4. **Small steps, shipped often.** Small PRs, tests, CI. The lab should never break your training.
5. **You play the moves.** The lab amplifies your thinking. It must never replace it. No engine during your own analysis until step 4.
6. **Review every Sunday, re-plan every quarter.** We adjust the blueprint using data.

---

## 10. Current Sprint: Holiday Bootcamp Launch (Starts Monday, 7 Dec 2026)

**Lab & Environment (Ready for Monday ✅)**
- [x] L0: Repo cleaned (`lab/archive/scoresheet-crops/`), `.gitignore`, `AGENTS.md`, `docs/`, and GitHub Actions CI created
- [x] L1: **MoveCraft (`index.html#build`, `#games`, `#train`) synced locally with NNUE eval bar + MultiPV + best-move arrow + offline device sync** (`js/engine.js`, default OFF to protect self-analysis) + native **Stockfish 19** installed in `lab/`
- [x] L2: Fetched `6,490` games (`2betoh` + `buyd`) + ran native **Stockfish 19** diagnosis → [docs/BASELINE_DIAGNOSIS.md](BASELINE_DIAGNOSIS.md)
- [x] Research: Python 3.14 lab (`chess`, `duckdb`, `polars`, `jupyterlab`) + working R1 calculator ([lab/r1_pov_prototype.py](../lab/r1_pov_prototype.py)) + R1 pre-registration ([docs/RESEARCH_R1_POV.md](RESEARCH_R1_POV.md))

**Chess & Research Targets (7 Dec 2026 – Jan 2027 · 8h/day — see [docs/TRAINING_LOG.md](TRAINING_LOG.md))**
- [ ] **Zero bullet**; play daily `30+0` on Chess.com + disciplined classical sparring vs bots, applying the 5-step protocol before pressing `E`
- [ ] Cut impulsive (`<5s`) middlegame blunders in winning positions (`+2.0` or better) to **zero**
- [ ] Deep calculation daily (*Calculation* / *Think Like a Grandmaster*, written variations) + Woodpecker cycle 1
- [ ] Complete *Silman's Complete Endgame Course* up through Class A / Expert at 100% recall
- [ ] Build core **English (`1.c4`)** and **King's Indian** chapters in `editor.html` guided by **Experiment R1** + select `1.e4` OTB weapon before February

Let's go, partner. Monday 7 December is Day 1. ♟️
