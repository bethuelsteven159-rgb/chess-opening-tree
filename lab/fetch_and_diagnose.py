"""
Fetch Bethuel's games from Chess.com (2betoh) and Lichess (buyd),
build a local analytical dataset (JSON + PGN), and run native Stockfish 19
on recent longer-time-control games to generate a real Baseline Diagnosis Report.
"""
from __future__ import annotations

import io
import json
import math
import re
import time
from collections import Counter, defaultdict
from datetime import datetime, timezone
from pathlib import Path

import chess
import chess.engine
import chess.pgn
import requests

ROOT = Path(__file__).resolve().parent.parent
DATA_DIR = ROOT / "lab" / "data"
DOCS_DIR = ROOT / "docs"
STOCKFISH_EXE = (
    ROOT / "lab" / "engines" / "sf19" / "stockfish" / "stockfish-windows-x86-64-universal.exe"
)

CHESSCOM_USER = "2betoh"
LICHESS_USER = "buyd"
HEADERS = {"User-Agent": "chess-opening-tree-lab/1.0 (contact: bethuelsteven159-rgb)"}


def win_prob(cp: float) -> float:
    cp_clamped = max(-1000.0, min(1000.0, cp))
    return 1.0 / (1.0 + math.exp(-0.00368208 * cp_clamped))


def score_to_cp(score: chess.engine.PovScore, pov_color: chess.Color) -> float:
    rel = score.pov(pov_color)
    if rel.is_mate():
        m = rel.mate()
        if m is None:
            return 0.0
        # In python-chess, Mate(+0) cannot occur, and Mate(0) means side-to-move is mated:
        # pov() already flips sign -> MateGiven (+0) vs Mated (-0) via rel == chess.engine.MateGiven
        if rel == chess.engine.MateGiven or m > 0:
            return 1000.0
        return -1000.0
    return float(rel.score() or 0)


def parse_clock_seconds(comment: str) -> float | None:
    m = re.search(r"\[%clk\s+(\d+):(\d+):(\d+(?:\.\d+)?)\]", comment or "")
    if not m:
        return None
    return int(m.group(1)) * 3600 + int(m.group(2)) * 60 + float(m.group(3))


def parse_initial_seconds(tc: str) -> int:
    if not tc or tc == "-":
        return 0
    part = tc.split("/")[0]
    if "+" in part:
        base, inc = part.split("+", 1)
        try:
            return int(base) + 40 * int(inc)
        except ValueError:
            return 0
    try:
        return int(part)
    except ValueError:
        return 0


def phase_of_board(board: chess.Board, ply: int) -> str:
    if ply <= 20:
        return "opening"
    non_pawn_material = 0
    vals = {chess.KNIGHT: 3, chess.BISHOP: 3, chess.ROOK: 5, chess.QUEEN: 9}
    for pt, val in vals.items():
        non_pawn_material += val * (
            len(board.pieces(pt, chess.WHITE)) + len(board.pieces(pt, chess.BLACK))
        )
    if non_pawn_material <= 26:
        return "endgame"
    return "middlegame"


def fetch_chesscom() -> tuple[dict, list[dict]]:
    profile = {}
    stats = {}
    r_prof = requests.get(f"https://api.chess.com/pub/player/{CHESSCOM_USER}", headers=HEADERS, timeout=20)
    if r_prof.ok:
        profile = r_prof.json()
    r_stats = requests.get(f"https://api.chess.com/pub/player/{CHESSCOM_USER}/stats", headers=HEADERS, timeout=20)
    if r_stats.ok:
        stats = r_stats.json()

    r_arch = requests.get(
        f"https://api.chess.com/pub/player/{CHESSCOM_USER}/games/archives", headers=HEADERS, timeout=20
    )
    games: list[dict] = []
    if r_arch.ok:
        archives = r_arch.json().get("archives", [])
        # Fetch up to last 12 monthly archives to keep runtime fast & relevant
        for url in archives[-12:]:
            rg = requests.get(url, headers=HEADERS, timeout=30)
            if rg.ok:
                games.extend(rg.json().get("games", []))
    return {"profile": profile, "stats": stats}, games


def fetch_lichess() -> tuple[dict, list[dict]]:
    profile = {}
    rp = requests.get(f"https://lichess.org/api/user/{LICHESS_USER}", headers=HEADERS, timeout=20)
    if rp.ok:
        profile = rp.json()

    rg = requests.get(
        f"https://lichess.org/api/games/user/{LICHESS_USER}",
        params={"max": 300, "pgnInJson": "true", "clocks": "true", "opening": "true"},
        headers={**HEADERS, "Accept": "application/x-ndjson"},
        timeout=60,
    )
    games: list[dict] = []
    if rg.ok:
        for line in rg.text.splitlines():
            line = line.strip()
            if line:
                try:
                    games.append(json.loads(line))
                except json.JSONDecodeError:
                    pass
    return profile, games


def normalise_games(cc_games: list[dict], li_games: list[dict]) -> list[dict]:
    records: list[dict] = []
    u_cc = CHESSCOM_USER.lower()
    for g in cc_games:
        if g.get("rules", "chess") != "chess":
            continue
        pgn = g.get("pgn") or ""
        if not pgn:
            continue
        white = g.get("white", {})
        black = g.get("black", {})
        is_white = white.get("username", "").lower() == u_cc
        me = white if is_white else black
        opp = black if is_white else white
        res_code = me.get("result", "")
        if res_code == "win":
            outcome = "win"
        elif res_code in {"agreed", "repetition", "stalemate", "insufficient", "50move", "timevsinsufficient"}:
            outcome = "draw"
        else:
            outcome = "loss"

        eco_m = re.search(r'\[ECO\s+"([^"]+)"\]', pgn)
        eco_url_m = re.search(r'\[ECOUrl\s+"([^"]+)"\]', pgn)
        opening_name = ""
        if eco_url_m:
            opening_name = eco_url_m.group(1).rsplit("/", 1)[-1].replace("-", " ")

        records.append(
            {
                "platform": "chess.com",
                "end_time": int(g.get("end_time") or 0),
                "time_class": g.get("time_class", "unknown"),
                "time_control": str(g.get("time_control", "")),
                "rated": bool(g.get("rated", False)),
                "color": "white" if is_white else "black",
                "my_rating": me.get("rating"),
                "opp_rating": opp.get("rating"),
                "opp_name": opp.get("username", "?"),
                "outcome": outcome,
                "result_detail": res_code if outcome != "win" else opp.get("result", "win"),
                "eco": eco_m.group(1) if eco_m else "",
                "opening": opening_name,
                "url": g.get("url", ""),
                "pgn": pgn,
            }
        )

    u_li = LICHESS_USER.lower()
    for g in li_games:
        if g.get("variant", "standard") != "standard":
            continue
        pgn = g.get("pgn") or ""
        if not pgn:
            continue
        players = g.get("players", {})
        w_user = (players.get("white", {}).get("user") or {}).get("name", "")
        is_white = w_user.lower() == u_li
        me = players.get("white" if is_white else "black", {})
        opp = players.get("black" if is_white else "white", {})
        opp_name = (opp.get("user") or {}).get("name", "AI/Anon")
        winner = g.get("winner")
        if winner is None:
            outcome = "draw"
        elif (winner == "white" and is_white) or (winner == "black" and not is_white):
            outcome = "win"
        else:
            outcome = "loss"

        tc = ""
        clk = g.get("clock")
        if clk:
            tc = f"{clk.get('initial', 0)}+{clk.get('increment', 0)}"
        opening = g.get("opening") or {}
        records.append(
            {
                "platform": "lichess",
                "end_time": int((g.get("lastMoveAt") or g.get("createdAt") or 0) // 1000),
                "time_class": g.get("speed", "unknown"),
                "time_control": tc,
                "rated": bool(g.get("rated", False)),
                "color": "white" if is_white else "black",
                "my_rating": me.get("rating"),
                "opp_rating": opp.get("rating"),
                "opp_name": opp_name,
                "outcome": outcome,
                "result_detail": g.get("status", ""),
                "eco": opening.get("eco", ""),
                "opening": opening.get("name", ""),
                "url": f"https://lichess.org/{g.get('id', '')}",
                "pgn": pgn,
            }
        )

    records.sort(key=lambda r: r["end_time"])
    return records


def analyse_recent_serious_games(records: list[dict], max_games: int = 25) -> dict:
    # Prefer classical & rapid rated human games; fall back to blitz if fewer than max_games
    serious = [
        r for r in records if r["time_class"] in {"classical", "rapid"} and r["rated"]
    ]
    if len(serious) < max_games:
        extra = [
            r for r in records if r["time_class"] == "blitz" and r["rated"]
        ]
        pool = (extra + serious)[-max_games:]
    else:
        pool = serious[-max_games:]

    if not pool or not STOCKFISH_EXE.exists():
        return {"games_analysed": 0}

    phase_stats: dict[str, Counter] = defaultdict(Counter)
    clock_stats: Counter = Counter()
    examples: list[dict] = []
    total_my_moves = 0
    games_done = 0

    with chess.engine.SimpleEngine.popen_uci(str(STOCKFISH_EXE)) as engine:
        engine.configure({"Threads": 4, "Hash": 64})
        limit = chess.engine.Limit(nodes=25000)

        for rec in pool:
            game = chess.pgn.read_game(io.StringIO(rec["pgn"]))
            if game is None:
                continue
            my_color = chess.WHITE if rec["color"] == "white" else chess.BLACK
            board = game.board()
            init_sec = parse_initial_seconds(rec["time_control"])
            prev_my_clk: float | None = float(init_sec) if init_sec else None

            info_before = engine.analyse(board, limit)
            cp_before = score_to_cp(info_before["score"], my_color)
            best_before = info_before.get("pv", [None])[0]

            ply = 0
            for node in game.mainline():
                move = node.move
                mover = board.turn
                fen_before = board.fen()
                san_played = board.san(move)
                best_san = board.san(best_before) if best_before and best_before in board.legal_moves else ""
                ply += 1
                phase = phase_of_board(board, ply)

                board.push(move)
                clk_after = parse_clock_seconds(node.comment)

                info_after = engine.analyse(board, limit)
                cp_after = score_to_cp(info_after["score"], my_color)
                next_best = info_after.get("pv", [None])[0]

                if mover == my_color:
                    total_my_moves += 1
                    phase_stats[phase]["moves"] += 1
                    wp_drop = win_prob(cp_before) - win_prob(cp_after)
                    cp_drop = cp_before - cp_after

                    spent = None
                    if prev_my_clk is not None and clk_after is not None:
                        spent = max(0.0, prev_my_clk - clk_after)
                    if clk_after is not None:
                        prev_my_clk = clk_after

                    severity = None
                    if wp_drop >= 0.20 and cp_drop >= 180:
                        severity = "blunder"
                    elif wp_drop >= 0.10 and cp_drop >= 90:
                        severity = "mistake"
                    elif wp_drop >= 0.06 and cp_drop >= 55:
                        severity = "inaccuracy"

                    if severity:
                        phase_stats[phase][severity] += 1
                        if clk_after is not None:
                            if clk_after < 60:
                                clock_stats[f"{severity}_under_60s"] += 1
                            else:
                                clock_stats[f"{severity}_above_60s"] += 1
                            if spent is not None and spent < 3.0 and clk_after >= 60:
                                clock_stats[f"{severity}_impulsive_lt3s"] += 1

                        if severity == "blunder" and best_san and best_san != san_played:
                            examples.append(
                                {
                                    "wp_drop": round(wp_drop, 3),
                                    "cp_before": round(cp_before),
                                    "cp_after": round(cp_after),
                                    "phase": phase,
                                    "move_no": (ply + 1) // 2,
                                    "color": rec["color"],
                                    "played": san_played,
                                    "best": best_san,
                                    "fen": fen_before,
                                    "clk_after": clk_after,
                                    "spent": round(spent, 1) if spent is not None else None,
                                    "opp": rec["opp_name"],
                                    "tc": rec["time_control"],
                                    "time_class": rec["time_class"],
                                    "opening": rec["opening"],
                                    "url": rec["url"],
                                }
                            )

                cp_before = cp_after
                best_before = next_best

            games_done += 1

    examples.sort(key=lambda e: e["wp_drop"], reverse=True)
    return {
        "games_analysed": games_done,
        "pool_time_classes": dict(Counter(r["time_class"] for r in pool)),
        "total_my_moves": total_my_moves,
        "phase_stats": {k: dict(v) for k, v in phase_stats.items()},
        "clock_stats": dict(clock_stats),
        "top_blunders": examples[:8],
    }


def main() -> None:
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    DOCS_DIR.mkdir(parents=True, exist_ok=True)

    t0 = time.time()
    cached_file = DATA_DIR / "games_normalised.json"
    cc_meta_file = DATA_DIR / "platform_meta.json"
    if cached_file.exists() and cc_meta_file.exists():
        print("Using cached normalised games in lab/data/games_normalised.json...")
        records = json.loads(cached_file.read_text(encoding="utf-8"))["games"]
        meta_bundle = json.loads(cc_meta_file.read_text(encoding="utf-8"))
        cc_meta, li_meta = meta_bundle["cc_meta"], meta_bundle["li_meta"]
    else:
        print("Fetching Chess.com (2betoh)...")
        cc_meta, cc_games = fetch_chesscom()
        print(f"  Chess.com games fetched (last 12 archive months): {len(cc_games)}")

        print("Fetching Lichess (buyd)...")
        li_meta, li_games = fetch_lichess()
        print(f"  Lichess games fetched: {len(li_games)}")

        records = normalise_games(cc_games, li_games)
        print(f"Total standard games normalised: {len(records)}")
        cached_file.write_text(
            json.dumps({"count": len(records), "games": records}, indent=2),
            encoding="utf-8",
        )
        cc_meta_file.write_text(
            json.dumps({"cc_meta": cc_meta, "li_meta": li_meta}, indent=2),
            encoding="utf-8",
        )
    serious_pgns = [
        r["pgn"].strip()
        for r in records
        if r["time_class"] in {"classical", "rapid"}
    ][-30:]
    (DATA_DIR / "recent_rapid_classical_30.pgn").write_text(
        "\n\n".join(serious_pgns) + ("\n" if serious_pgns else ""),
        encoding="utf-8",
    )

    # Aggregate statistics
    by_tc = defaultdict(lambda: Counter())
    for r in records:
        key = f"{r['platform']}:{r['time_class']}"
        by_tc[key]["games"] += 1
        by_tc[key][r["outcome"]] += 1

    loss_reasons = Counter(
        r["result_detail"] for r in records if r["outcome"] == "loss"
    )
    openings_white = Counter(
        (r["eco"] + " " + r["opening"]).strip()
        for r in records
        if r["color"] == "white" and (r["eco"] or r["opening"])
    )
    openings_black = Counter(
        (r["eco"] + " " + r["opening"]).strip()
        for r in records
        if r["color"] == "black" and (r["eco"] or r["opening"])
    )
    c4_games = [r for r in records if r["color"] == "white" and re.search(r"\b1\.\s*c4\b", r["pgn"])]
    kid_games = [
        r
        for r in records
        if r["color"] == "black"
        and ("King" in r["opening"] and "Indian" in r["opening"] or r["eco"].startswith(("E6", "E7", "E8", "E9")))
    ]

    print("Running Stockfish 19 diagnosis on recent Rapid/Classical games...")
    sf_diag = analyse_recent_serious_games(records, max_games=25)
    elapsed = round(time.time() - t0, 1)

    summary = {
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "elapsed_sec": elapsed,
        "chesscom_stats": {
            k: {
                "last": v.get("last", {}).get("rating"),
                "best": v.get("best", {}).get("rating"),
                "record": v.get("record"),
            }
            for k, v in (cc_meta.get("stats") or {}).items()
            if isinstance(v, dict) and ("last" in v or "record" in v)
        },
        "lichess_perfs": {
            k: {"rating": v.get("rating"), "games": v.get("games"), "rd": v.get("rd")}
            for k, v in (li_meta.get("perfs") or {}).items()
            if isinstance(v, dict) and v.get("games", 0) > 0
        },
        "total_games_analysed_metadata": len(records),
        "by_platform_time_class": {k: dict(v) for k, v in by_tc.items()},
        "loss_reasons": dict(loss_reasons.most_common(10)),
        "top_openings_white": openings_white.most_common(8),
        "top_openings_black": openings_black.most_common(8),
        "english_1c4_sample": {
            "games": len(c4_games),
            "wins": sum(1 for r in c4_games if r["outcome"] == "win"),
            "draws": sum(1 for r in c4_games if r["outcome"] == "draw"),
            "losses": sum(1 for r in c4_games if r["outcome"] == "loss"),
        },
        "kings_indian_sample": {
            "games": len(kid_games),
            "wins": sum(1 for r in kid_games if r["outcome"] == "win"),
            "draws": sum(1 for r in kid_games if r["outcome"] == "draw"),
            "losses": sum(1 for r in kid_games if r["outcome"] == "loss"),
        },
        "stockfish_diagnosis": sf_diag,
    }

    (DATA_DIR / "baseline_summary.json").write_text(
        json.dumps(summary, indent=2), encoding="utf-8"
    )
    print(f"Done in {elapsed}s -> lab/data/baseline_summary.json")


if __name__ == "__main__":
    main()
