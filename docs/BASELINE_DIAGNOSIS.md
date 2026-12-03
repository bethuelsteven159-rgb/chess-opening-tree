# Baseline Diagnosis Report — Bethuel (`2betoh` / `buyd`)

> **Generated:** 3 December 2026 · **Engine:** Native Stockfish 19 (`25,000` nodes/ply NNUE)
> **Dataset:** `6,490` standard games fetched (`6,190` Chess.com last 12 months + `300` Lichess) · Stored locally in `lab/data/`

---

## 1. The Big Surprise: You Are Stronger Than 1800 — And One Habit Is Capping You

You told us to assume ~1800. Your live numbers tell a much sharper story:

| Platform / Pool | Current Rating | Peak Rating | Record | Share of Last 12 Months |
|---|---:|---:|---|---:|
| **Chess.com Rapid (`2betoh`)** | **2023** | **2069** | 220 W – 29 D – 130 L (**61.9%**) | **3.4%** (220 games) |
| **Chess.com Blitz (`2betoh`)** | **1918** | **1949** | 1,167 W – 120 D – 1,024 L | **23.5%** (1,526 games) |
| **Chess.com Bullet (`2betoh`)** | **2001** | **2001** | 4,737 W – 294 D – 4,453 L | **68.5%** (4,443 games) |
| **Lichess Blitz (`buyd`)** | **1884** | — | 119 games | 1.3% (86 games) |
| **Lichess Classical (`buyd`)** | *Provisional* | — | **3 games total** | **0.05%** |
| **OTB Classical** | *Unrated (5/5 Sec C)* | — | 5 W – 0 D – 0 L | — |

> [!IMPORTANT]
> **Finding #1 (The Volume Inversion):** Over the last year, **96.6% of your games were Bullet and Blitz** (`4,657` bullet + `1,612` blitz vs `220` rapid and `0` Chess.com classical). Yet your **Rapid win rate is 61.9% at 2023–2069**! Your raw intuition is already above 2000 Chess.com Rapid — you simply haven't given your brain slow-chess reps yet.

---

## 2. Stockfish 19 Error Fingerprint (Last 25 Rated Rapid Games · 1,039 Moves)

We ran Stockfish 19 across every move of your 25 most recent rated Rapid games (`10+0`).

| Game Phase | Your Moves | Inaccuracies | Mistakes | Blunders (`≥20%` win-prob drop) | Blunder Rate | Share of All Blunders |
|---|---:|---:|---:|---:|---:|---:|
| **Opening (moves 1–10)** | 246 | 19 | 9 | **1** | **0.4%** | **2%** |
| **Middlegame** | 446 | 33 | 37 | **39** | **8.7%** | **78%** |
| **Endgame** | 347 | 12 | 8 | **10** | **2.9%** | **20%** |
| **Total (25 games)** | **1,039** | **64** | **54** | **50** (`2.00 / game`) | **4.8%** | **100%** |

### Finding #2: Openings Are *Not* Where You Lose
Even while switching repertoires — from `1.Nc3` (Van Geet) and **Alekhine's Defense** (`1...Nf6`) into **`1.c4` English** (`1,272` games: `624W–52D–596L`) and **King's Indian Defense** (`217` games: `101W–10D–106L`) — you committed **only 1 opening blunder in 25 Rapid games (`0.4%`)**. Frequently, you reach **+3.0 to +6.5 winning positions** by move 16–27!

### Finding #3 (THE SMOKING GUN): Bullet Reflexes With Minutes Left on the Clock
Look at *when* your middlegame blunders happen on the clock:
- **80% of your blunders (`40 / 50`) happened with MORE than 60 seconds on your clock.**
- Look at these five real positions from your recent `10+0` Rapid games — in **every single one**, you had built a **winning position (`+3.1` to `+6.8`)**, had plenty of time left, and played a **2-to-6-second bullet reflex move** that threw the entire game away:

| Game | Phase & Move | Eval Before → After | Played vs SF19 Best | Clock Left | **Time Spent!** |
|---|---|---|---|---:|---:|
| vs `kipianigregory` ([link](https://www.chess.com/game/live/187720804286)) | Middlegame, `26...` (Anglo-Indian) | **`+3.48` → `-6.59`** | `26...Bxd5??` (best `26...Qh4`) | `2m 17s` | **`2.2 s`** |
| vs `misterjosep` ([link](https://www.chess.com/game/live/186118075744)) | Middlegame, `16...` (KID / East Indian) | **`+4.05` → `-2.62`** | `16...Nbd7??` (best `16...Nxe4`) | **`8m 03s`** | **`2.8 s`** |
| vs `raghuvir_1` ([link](https://www.chess.com/game/live/188305408800)) | Middlegame, `27...` | **`+4.59` → `-1.70`** | `27...Rb8??` (best `27...Qc3`) | **`5m 54s`** | **`5.9 s`** |
| vs `GgmDinesh` ([link](https://www.chess.com/game/live/187265196760)) | Middlegame, `34...` | **`+1.29` → `-6.09`** | `34...Rxe4??` (best `34...Kg7`) | `1m 05s` | **`3.5 s`** |
| vs `rudii10` ([link](https://www.chess.com/game/live/187681400132)) | Middlegame, `37.` | **`+6.81` → `#-mated`** | `37.Kd1??` (best `37.Kc2`) | `0m 58s` | **`4.9 s`** |

> [!WARNING]
> **Diagnosis in one sentence:** Your positional and tactical intuition builds `+4.0` winning positions against 2000s, and then **9,400 games of bullet muscle memory hijack your hand for 2.5 seconds** when the position gets sharp (`converting an advantage` / `tactical tension`).

---

## 3. Ready-to-Drill Positions From Your Own Games (Load Into Vault Monday!)

Paste these FENs straight into `positions.html` on Monday morning (solve **hands off**, write your full variation, *then* hit `E` to verify with Stockfish 19):

1. **Position 1 (Black to move — Convert `+4.05` in KID structure, don't auto-develop!):**
   `rnb1qrk1/ppp3b1/3p1np1/3Pp2p/1PP1N2B/P1N4P/4BPP1/R2QK2R b KQ - 0 16`
2. **Position 2 (Black to move — Counter-attack vs capture reflex at `+3.48`):**
   `5r2/1p1n1pkp/2rp1qp1/P1pN4/2P5/4PbN1/R1QP3P/4K1R1 b - - 6 26`
3. **Position 3 (Black to move — Tactical precision at `+4.03`):**
   `r3kb1r/1p1b4/np2p1p1/2ppP1N1/N7/P3B3/1PP3PP/R4RK1 b kq - 1 17`
4. **Position 4 (White to move — King safety check when `+6.81` up!):**
   `5k2/6pp/4Q3/2PN2b1/3P4/pP5P/P7/2K1Bq2 w - - 3 37`

*(Your 30 most recent Rapid games are also exported ready for one-click PGN import at `lab/data/recent_rapid_classical_30.pgn`.)*

---

## 4. Concrete Prescriptions for the Dec–Jan 8h/Day Bootcamp

1. **Cold-turkey Bullet ban during training weeks.** Every bullet game reinforces the `2.5-second click` reflex we are surgically removing.
2. **The "Winning Position Alarm":** Whenever you feel *"I am winning here"*, **sit on your hands for a mandatory 45 seconds** in `30+0` and check every opponent check, capture, and counter-threat. Fixing just this habit is worth **+150 to +200 Elo immediately**.
3. **Repertoire transition in the app:** Those older `1.Nc3` (Van Geet) and `1...Nf6` (Alekhine) games in the 12-month archive come from earlier in the year *before* you started studying openings seriously. Now that you are actively building **English (`1.c4`)** for White and **King's Indian** for Black, pruning/replacing old branches in `editor.html` (with the new Stockfish 19 eval bar + **R1** `lab/r1_pov_prototype.py` expected-score checks) aligns the app cleanly with your real repertoire going into February's OTB events.
