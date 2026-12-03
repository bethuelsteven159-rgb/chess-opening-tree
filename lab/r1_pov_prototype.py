"""
Research R1 Prototype: Practical Opening Value (PoV)
====================================================
Scores candidate opening moves for a human player at rating band R by combining:
  1. Human opponent reply distribution p(b | s, R) from Lichess Opening Explorer
     (or local PGN database fallback)
  2. Engine leaf evaluation V_SF(s') converted to expected score W(s') in [0, 1]
  3. Opponent Decision Difficulty H(s') (Shannon entropy of human reply choices
     weighted by expected eval loss of popular human replies vs engine best)

Usage:
  lab\\.venv\\Scripts\\python.exe lab\\r1_pov_prototype.py --fen startpos --side white --moves c4,e4,d4,Nf3
  lab\\.venv\\Scripts\\python.exe lab\\r1_pov_prototype.py --pgn "1. d4 Nf6 2. c4 g6 3. Nc3" --side black --moves Bg7,d5
"""
from __future__ import annotations

import argparse
import io
import json
import math
import os
from collections import Counter
from dataclasses import dataclass
from pathlib import Path

import chess
import chess.engine
import chess.pgn
import requests

ROOT = Path(__file__).resolve().parent.parent
STOCKFISH_EXE = (
    ROOT / "lab" / "engines" / "sf19" / "stockfish" / "stockfish-windows-x86-64-universal.exe"
)
LOCAL_GAMES_JSON = ROOT / "lab" / "data" / "games_normalised.json"
EXPLORER_URL = "https://explorer.lichess.ovh/lichess"
_LOCAL_INDEX: dict[str, Counter] | None = None


def _board_epd_key(board: chess.Board) -> str:
    return " ".join(board.fen().split(" ")[:4])


def _get_local_opening_index(max_plies: int = 16) -> dict[str, Counter]:
    global _LOCAL_INDEX
    if _LOCAL_INDEX is not None:
        return _LOCAL_INDEX
    index: dict[str, Counter] = {}
    if not LOCAL_GAMES_JSON.exists():
        _LOCAL_INDEX = index
        return index
    data = json.loads(LOCAL_GAMES_JSON.read_text(encoding="utf-8")).get("games", [])
    for rec in data:
        pgn_text = rec.get("pgn") or ""
        if not pgn_text:
            continue
        game = chess.pgn.read_game(io.StringIO(pgn_text))
        if game is None:
            continue
        b = game.board()
        for ply, move in enumerate(game.mainline_moves()):
            if ply >= max_plies:
                break
            key = _board_epd_key(b)
            san = b.san(move)
            uci = move.uci()
            if key not in index:
                index[key] = Counter()
            index[key][(uci, san)] += 1
            b.push(move)
    _LOCAL_INDEX = index
    return index


def win_prob_from_cp(cp: float) -> float:
    cp_c = max(-1000.0, min(1000.0, cp))
    return 1.0 / (1.0 + math.exp(-0.00368208 * cp_c))


def pov_cp(score: chess.engine.PovScore, color: chess.Color) -> float:
    rel = score.pov(color)
    if rel.is_mate():
        m = rel.mate() or 0
        return 1000.0 if m > 0 else (-1000.0 if m < 0 else 0.0)
    return float(rel.score() or 0.0)


def query_human_distribution(
    fen: str, ratings: str = "1600,1800,2000", speeds: str = "rapid,classical", top_k: int = 5
) -> list[dict]:
    """Fetch human move frequencies at rating band R from Lichess Explorer (if reachable)."""
    headers = {"User-Agent": "chess-opening-tree-r1/1.0"}
    token = os.environ.get("LICHESS_TOKEN", "").strip()
    if token:
        headers["Authorization"] = f"Bearer {token}"

    try:
        resp = requests.get(
            EXPLORER_URL,
            params={"fen": fen, "ratings": ratings, "speeds": speeds, "moves": top_k},
            headers=headers,
            timeout=12,
        )
        if not resp.ok:
            return _query_local_fallback(fen, top_k=top_k)
        data = resp.json()
    except Exception:
        return _query_local_fallback(fen, top_k=top_k)

    moves = data.get("moves", [])
    total = sum(m.get("white", 0) + m.get("draws", 0) + m.get("black", 0) for m in moves)
    if total <= 0:
        return _query_local_fallback(fen, top_k=top_k)

    dist = []
    for m in moves:
        cnt = m.get("white", 0) + m.get("draws", 0) + m.get("black", 0)
        if cnt <= 0:
            continue
        emp_white_score = (m.get("white", 0) + 0.5 * m.get("draws", 0)) / cnt
        dist.append(
            {
                "uci": m["uci"],
                "san": m["san"],
                "count": cnt,
                "prob": cnt / total,
                "empirical_white_score": emp_white_score,
                "source": "lichess",
            }
        )
    return dist


def _query_local_fallback(fen: str, top_k: int = 5) -> list[dict]:
    key = " ".join(fen.split(" ")[:4])
    counts = _get_local_opening_index().get(key)
    if not counts:
        return []
    top = counts.most_common(top_k)
    total = sum(c for _, c in top)
    if total <= 0:
        return []
    return [
        {
            "uci": uci,
            "san": san,
            "count": cnt,
            "prob": cnt / total,
            "empirical_white_score": 0.5,
            "source": "local_db",
        }
        for (uci, san), cnt in top
    ]


def shannon_entropy_bits(probs: list[float]) -> float:
    val = -sum(p * math.log2(p) for p in probs if p > 0)
    return 0.0 if abs(val) < 1e-9 else val


@dataclass
class CandidateReport:
    san: str
    engine_cp: float
    engine_win_prob: float
    practical_expected_score: float
    practical_edge_pct: float
    opp_entropy_bits: float
    human_sample_games: int
    top_opp_replies: str


def evaluate_candidates(
    board: chess.Board,
    side: chess.Color,
    candidate_sans: list[str],
    ratings: str = "1600,1800,2000",
    nodes: int = 60000,
) -> list[CandidateReport]:
    reports: list[CandidateReport] = []
    with chess.engine.SimpleEngine.popen_uci(str(STOCKFISH_EXE)) as engine:
        engine.configure({"Threads": 4, "Hash": 64})
        limit = chess.engine.Limit(nodes=nodes)

        for san in candidate_sans:
            move = board.parse_san(san.strip())
            b1 = board.copy()
            b1.push(move)

            # Objective engine value after our candidate move
            info_obj = engine.analyse(b1, limit)
            obj_cp = pov_cp(info_obj["score"], side)
            obj_wp = win_prob_from_cp(obj_cp)

            # Human opponent reply distribution in resulting position b1
            dist = query_human_distribution(b1.fen(), ratings=ratings)
            total_games = sum(d["count"] for d in dist)

            if dist:
                # Expectimax over opponent's actual human move probabilities
                exp_wp = 0.0
                reply_summaries = []
                for d in dist:
                    b2 = b1.copy()
                    b2.push_uci(d["uci"])
                    info_leaf = engine.analyse(b2, limit)
                    leaf_cp = pov_cp(info_leaf["score"], side)
                    leaf_wp = win_prob_from_cp(leaf_cp)
                    exp_wp += d["prob"] * leaf_wp
                    reply_summaries.append(
                        f"{d['san']} ({d['prob']*100:.0f}% -> {leaf_cp:+.0f}cp)"
                    )
                entropy = shannon_entropy_bits([d["prob"] for d in dist])
                top_str = ", ".join(reply_summaries[:3])
            else:
                exp_wp = obj_wp
                entropy = 0.0
                top_str = "(Explorer unavailable / off-book; using objective engine value)"

            reports.append(
                CandidateReport(
                    san=san.strip(),
                    engine_cp=round(obj_cp, 1),
                    engine_win_prob=round(obj_wp * 100, 1),
                    practical_expected_score=round(exp_wp * 100, 1),
                    practical_edge_pct=round((exp_wp - obj_wp) * 100, 2),
                    opp_entropy_bits=round(entropy, 2),
                    human_sample_games=total_games,
                    top_opp_replies=top_str,
                )
            )

    reports.sort(key=lambda r: r.practical_expected_score, reverse=True)
    return reports


def main() -> None:
    parser = argparse.ArgumentParser(description="R1 Practical Opening Value (PoV) calculator")
    parser.add_argument("--fen", default="startpos", help="FEN or 'startpos'")
    parser.add_argument("--pgn", default="", help="Optional PGN move prefix instead of FEN")
    parser.add_argument("--side", choices=["white", "black"], default="white")
    parser.add_argument("--moves", required=True, help="Comma-separated candidate SAN moves")
    parser.add_argument("--ratings", default="1600,1800,2000", help="Lichess rating buckets")
    parser.add_argument("--nodes", type=int, default=50000, help="Stockfish nodes per position")
    args = parser.parse_args()

    if args.pgn:
        game = chess.pgn.read_game(io.StringIO(args.pgn))
        board = game.end().board() if game else chess.Board()
    elif args.fen == "startpos":
        board = chess.Board()
    else:
        board = chess.Board(args.fen)

    side = chess.WHITE if args.side == "white" else chess.BLACK
    candidates = [m for m in args.moves.split(",") if m.strip()]
    rows = evaluate_candidates(board, side, candidates, ratings=args.ratings, nodes=args.nodes)

    print(f"\nPosition FEN: {board.fen()}")
    print(f"Perspective:  {args.side.upper()} | Human band: {args.ratings}\n")
    print(f"{'Move':<8} {'SF(cp)':>8} {'Obj%':>7} {'PoV%':>7} {'Gain%':>7} {'H(opp)':>7}  Top human replies")
    print("-" * 92)
    for r in rows:
        print(
            f"{r.san:<8} {r.engine_cp:>+8.0f} {r.engine_win_prob:>6.1f}% "
            f"{r.practical_expected_score:>6.1f}% {r.practical_edge_pct:>+6.2f}% "
            f"{r.opp_entropy_bits:>6.2f}b  {r.top_opp_replies}"
        )


if __name__ == "__main__":
    main()
