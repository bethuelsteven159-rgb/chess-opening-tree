# Research Experiment R1: Practical Opening Value (PoV)

> **Status:** Pre-registered · Ready for Dec 2026 – Jan 2027 Holiday Sprint
> **Researcher:** Bethuel (`2betoh` / `buyd`, CS + Math + Applied Math @ Wits)
> **Prototype:** [lab/r1_pov_prototype.py](../lab/r1_pov_prototype.py)

---

## 1. Research Question

Classical opening theory treats chess as a two-player zero-sum game under **minimax rationality**: an opening move $a \in A(s)$ is judged by Stockfish's minimax value $V_{\text{SF}}(s \cdot a)$.

Against human opponents at rating band $R$ (e.g. $R \in [1600, 2200]$), opponents do **not** play minimax-optimal replies — they sample from an empirical human policy $\pi_R(b \mid s')$ shaped by familiarity, visual temptation, and calculation horizon.

**Core question:** Can we formalise and compute a **Practical Opening Value** $\text{PoV}_R(s, a)$ that ranks candidate repertoire lines (specifically inside **1.c4 English** for White and **King's Indian Defense** for Black) by **expected score per unit of memorisation load**?

---

## 2. Mathematical Formulation

Let $s$ be a repertoire decision node for our side, and $a \in A(s)$ a candidate move leading to state $s' = s \cdot a$.

1. **Win-probability map (Lichess logistic calibration):**
   $$W(c) = \frac{1}{1 + \exp(-0.00368208 \, c)}, \quad c \in [-1000, 1000]\text{ centipawns}$$

2. **Objective Engine Value:**
   $$V_{\text{obj}}(s, a) = W\!\big(\text{cp}_{\text{SF}}(s')\big)$$

3. **Depth-$k$ Expectimax Practical Value against human policy $\pi_R$:**
   $$\text{PoV}_R^{(1)}(s, a) = \sum_{b \in A(s')} \pi_R(b \mid s') \, W\!\big(\text{cp}_{\text{SF}}(s' \cdot b)\big)$$
   More generally, at our nodes we take $\max_a$ (we prepare our move in the opening tree) and at opponent nodes we take $\mathbb{E}_{b \sim \pi_R}[\cdot]$ until cumulative branch probability drops below $\varepsilon$ (the **memorisation budget**).

4. **Practical Edge (Human Mistake Inducement):**
   $$\Delta_R(s, a) = \text{PoV}_R^{(1)}(s, a) - V_{\text{obj}}(s, a) \ge 0$$
   By minimax optimality of Stockfish, $\Delta_R(s, a)$ measures how much expected score our move gains purely from **typical human inaccuracy** in $s'$.

5. **Opponent Decision Difficulty (Information-Theoretic Complexity):**
   - **Reply Entropy:** $H_R(s') = -\sum_b \pi_R(b \mid s') \log_2 \pi_R(b \mid s')$
   - **Sharpness / Trap Index:** gap between the **most popular** human reply $b^* = \arg\max_b \pi_R(b \mid s')$ and the **engine-best** reply $b_{\text{SF}}$.

6. **Memorisation Efficiency:**
   For a subtree $T$ of size $|T|$ prepared nodes covering probability mass $M_R(T)$ of human games, define **Net Practical Gain per Memorised Node**:
   $$\eta_R(T) = \frac{\mathbb{E}_{\pi_R}[\text{PoV}(T)] - V_0}{|T|}$$

---

## 3. Pre-Registered Hypotheses

- **H1 (Sound sidelines beat mainlines on $\eta_R$ at 1800–2100):** Within `1.c4` (English) and the King's Indian (`1.d4 Nf6 2.c4 g6`), candidate sidelines with objective penalty $\le 25\text{ cp}$ (`V_obj` drop $\le 2.3\%$) exist whose depth-2 Practical Value $\text{PoV}_{1800-2000}$ exceeds the theoretical mainline by $\ge +3.0\%$ expected score while requiring $\le 50\%$ as many tree nodes to cover $80\%$ of human replies.
- **H2 (Sharpness predicts human underperformance better than raw eval):** Across 500 opening tabiyas sampled from the Lichess database, the eval gap between the top-1 human move and top-2 engine move explains more variance in empirical score error than $H_R(s')$ alone.
- **H3 (Personal transfer test):** Lines selected via $\eta_R$ and drilled in `chess-opening-tree` during Dec 2026 – Jan 2027 achieve a higher move-15 expected score in Bethuel's 30+0 games than his pre-blueprint baseline openings.

---

## 4. What You Learn While Building R1 (Dec–Jan Curriculum Link)

1. **`python-chess` mastery:** board state traversal, UCI engine communication, PGN streaming.
2. **DuckDB + Polars over Lichess Open Database:** streaming `.pgn.zst` monthly dumps into columnar Parquet tables of opening positions by rating bucket (no rate limits, 100% offline reproducible).
3. **Stochastic game trees & expectimax pruning:** bridging Applied Math (Markov chains / decision trees) with CS algorithms.
4. **Direct integration into `editor.html`:** turning R1 output into repertoire chapters inside `chess-opening-tree`.
