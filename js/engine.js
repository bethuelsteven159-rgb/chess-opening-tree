import { workspaceStorage } from "./auth/user-workspace.js";
import { createChessGame } from "./board-tools.js";

export const ENGINE_CACHE_NAME = "movecraft-stockfish-v18";
export const ENGINE_WORKER_URL = "vendor/stockfish/stockfish-18-lite-single.js";
export const ENGINE_WASM_URL = "vendor/stockfish/stockfish-18-lite-single.wasm";
export const ENGINE_PREFS_KEY = "mc_engine_prefs_v1";
export const ENGINE_STORE_KEY = "mc_engine_evals_v1";

export const ENGINE_PROFILES = {
  eco: {
    key: "eco",
    label: "Mobile Eco",
    short: "d14 Eco",
    depth: 14,
    hash: 16,
    desc: "Fast, low battery & mobile friendly"
  },
  balanced: {
    key: "balanced",
    label: "Club Balanced",
    short: "d18 Club",
    depth: 18,
    hash: 32,
    desc: "Strong tactical & positional check"
  },
  pc_deep: {
    key: "pc_deep",
    label: "PC High Accuracy",
    short: "d22 PC",
    depth: 22,
    hash: 96,
    desc: "Deep desktop NNUE calculation"
  },
  pc_ultra: {
    key: "pc_ultra",
    label: "PC Maximum",
    short: "d25 Max",
    depth: 25,
    hash: 128,
    desc: "Maximum offline PC accuracy"
  }
};

export const ENGINE_PROFILE_KEYS = ["eco", "balanced", "pc_deep", "pc_ultra"];

function isLikelyDesktop() {
  if (typeof window === "undefined") return false;
  return window.innerWidth >= 960;
}

export function defaultEnginePrefs() {
  return {
    enabled: false,
    profile: isLikelyDesktop() ? "pc_deep" : "eco",
    multipv: isLikelyDesktop() ? 2 : 1,
    showArrow: true,
    showSavedWhenOff: true
  };
}

export function getEnginePrefs() {
  const defaults = defaultEnginePrefs();
  try {
    const raw = localStorage.getItem(ENGINE_PREFS_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) || {};
    return {
      enabled: Boolean(parsed.enabled),
      profile: ENGINE_PROFILES[parsed.profile] ? parsed.profile : defaults.profile,
      multipv: Math.max(1, Math.min(3, Number.parseInt(parsed.multipv, 10) || defaults.multipv)),
      showArrow: parsed.showArrow !== false,
      showSavedWhenOff: parsed.showSavedWhenOff !== false
    };
  } catch {
    return defaults;
  }
}

export function saveEnginePrefs(next) {
  const current = getEnginePrefs();
  const merged = {
    ...current,
    ...next,
    profile: ENGINE_PROFILES[next?.profile || current.profile] ? (next?.profile || current.profile) : current.profile,
    multipv: Math.max(1, Math.min(3, Number.parseInt(next?.multipv ?? current.multipv, 10) || 1))
  };
  try {
    localStorage.setItem(ENGINE_PREFS_KEY, JSON.stringify(merged));
  } catch {
    // Ignore storage quota issues.
  }
  return merged;
}

export function normalizeFenKey(fen) {
  const parts = String(fen || "").trim().split(/\s+/);
  if (parts.length >= 4) {
    return `${parts[0]} ${parts[1]} ${parts[2]} ${parts[3]}`;
  }
  return String(fen || "").trim();
}

export function emptyEngineStore() {
  return {
    version: 1,
    updated_at: new Date().toISOString(),
    positions: {},
    games: {}
  };
}

export function loadEngineStore() {
  try {
    const raw = workspaceStorage.getItem(ENGINE_STORE_KEY);
    if (!raw) return emptyEngineStore();
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return emptyEngineStore();
    return {
      version: 1,
      updated_at: parsed.updated_at || new Date().toISOString(),
      positions: parsed.positions && typeof parsed.positions === "object" ? parsed.positions : {},
      games: parsed.games && typeof parsed.games === "object" ? parsed.games : {}
    };
  } catch {
    return emptyEngineStore();
  }
}

export function saveEngineStore(store) {
  const clean = {
    version: 1,
    updated_at: new Date().toISOString(),
    positions: store?.positions && typeof store.positions === "object" ? store.positions : {},
    games: store?.games && typeof store.games === "object" ? store.games : {}
  };
  try {
    // Prune oldest shallow positions only if cache exceeds 3500 entries to stay well inside localStorage limits
    const keys = Object.keys(clean.positions);
    if (keys.length > 3500) {
      keys
        .sort((a, b) => (clean.positions[a]?.depth || 0) - (clean.positions[b]?.depth || 0))
        .slice(0, keys.length - 3000)
        .forEach(k => { delete clean.positions[k]; });
    }
    workspaceStorage.setItem(ENGINE_STORE_KEY, JSON.stringify(clean));
  } catch {
    // Ignore quota warnings.
  }
  return clean;
}

export function engineStoreStats(store = loadEngineStore()) {
  const posEntries = Object.values(store?.positions || {});
  const gameEntries = Object.values(store?.games || {});
  let maxDepth = 0;
  for (const p of posEntries) {
    if ((p?.depth || 0) > maxDepth) maxDepth = p.depth;
  }
  for (const g of gameEntries) {
    if ((g?.depth || 0) > maxDepth) maxDepth = g.depth;
  }
  return {
    positionCount: posEntries.length,
    gameCount: gameEntries.length,
    maxDepth
  };
}

export function winPercentFromEval(cp, mate = null) {
  if (mate !== null && mate !== undefined) {
    if (mate > 0) return 100;
    if (mate < 0) return 0;
  }
  const safeCp = Math.max(-1500, Math.min(1500, Number(cp) || 0));
  const chances = 2 / (1 + Math.exp(-0.00368208 * safeCp)) - 1;
  return 50 + 50 * chances;
}

export function evalToWhitePercent(evalData) {
  if (!evalData) return 50;
  if (evalData.terminal === "checkmate") {
    return evalData.winner === "w" ? 100 : 0;
  }
  if (evalData.terminal === "draw") {
    return 50;
  }
  if (evalData.mate !== null && evalData.mate !== undefined) {
    return evalData.mate > 0 ? (evalData.mate === 1 ? 100 : 98.5) : (evalData.mate === -1 ? 0 : 1.5);
  }
  const winPct = winPercentFromEval(evalData.cp, null);
  return Math.max(3, Math.min(97, winPct));
}

export function formatEvalScore(evalData, compact = false) {
  if (!evalData) return "0.0";
  if (evalData.terminal === "checkmate") {
    return evalData.winner === "w" ? "1-0" : "0-1";
  }
  if (evalData.terminal === "draw") {
    return compact ? "0.0" : "0.00";
  }
  if (evalData.mate !== null && evalData.mate !== undefined) {
    return evalData.mate > 0 ? `M${evalData.mate}` : `-M${Math.abs(evalData.mate)}`;
  }
  const pawns = (Number(evalData.cp) || 0) / 100;
  if (Math.abs(pawns) < 0.04) return compact ? "0.0" : "0.00";
  const sign = pawns > 0 ? "+" : "";
  if (compact || Math.abs(pawns) >= 10) {
    return `${sign}${pawns.toFixed(1)}`;
  }
  return `${sign}${pawns.toFixed(2)}`;
}

export function moveAccuracyFromWinDrop(winDrop) {
  const drop = Math.max(0, Number(winDrop) || 0);
  const raw = 103.1668 * Math.exp(-0.04354 * drop) - 3.1669;
  return Math.max(0, Math.min(100, raw));
}

export function classifyMoveDrop(winDrop, playedBest = false) {
  if (playedBest || winDrop <= 0.6) return "best";
  if (winDrop <= 2.2) return "excellent";
  if (winDrop <= 5.5) return "good";
  if (winDrop <= 11.5) return "inaccuracy";
  if (winDrop <= 22.0) return "mistake";
  return "blunder";
}

export function encodeAnnotationEngineTag(entry) {
  if (!entry) return "";
  const scoreToken =
    entry.mateAfter !== null && entry.mateAfter !== undefined
      ? `M${entry.mateAfter}`
      : String(Math.round(entry.cpAfter ?? 0));
  return `SF:d${entry.depth || 16}:${scoreToken}:${entry.classification || "good"}:${entry.bestSan || ""}:${Math.round(entry.cpl || 0)}`;
}

export function decodeAnnotationEngineTag(text) {
  const raw = String(text || "").trim();
  if (!raw.startsWith("SF:")) return null;
  const parts = raw.split(":");
  if (parts.length < 5) return null;
  const depth = Number.parseInt(parts[1].replace(/^d/i, ""), 10) || 16;
  const scoreRaw = parts[2] || "0";
  let cpAfter = null;
  let mateAfter = null;
  if (scoreRaw.startsWith("M") || scoreRaw.startsWith("-M")) {
    mateAfter = Number.parseInt(scoreRaw.replace("M", ""), 10);
  } else {
    cpAfter = Number.parseInt(scoreRaw, 10) || 0;
  }
  return {
    depth,
    cpAfter,
    mateAfter,
    classification: parts[3] || "good",
    bestSan: parts[4] || "",
    cpl: Number.parseInt(parts[5] || "0", 10) || 0
  };
}

export async function isEngineCachedOffline() {
  if (typeof caches === "undefined") return false;
  try {
    const [jsHit, wasmHit] = await Promise.all([
      caches.match(ENGINE_WORKER_URL),
      caches.match(ENGINE_WASM_URL)
    ]);
    return Boolean(jsHit && wasmHit);
  } catch {
    return false;
  }
}

export async function cacheEngineForOffline(onProgress = null) {
  if (typeof caches === "undefined") {
    throw new Error("Offline Cache API is not supported in this browser.");
  }
  const cache = await caches.open(ENGINE_CACHE_NAME);

  const jsResp = await fetch(ENGINE_WORKER_URL, { cache: "no-cache" });
  if (!jsResp.ok) throw new Error("Could not download Stockfish worker script.");
  await cache.put(ENGINE_WORKER_URL, jsResp.clone());
  onProgress?.(8);

  const wasmResp = await fetch(ENGINE_WASM_URL, { cache: "no-cache" });
  if (!wasmResp.ok) throw new Error("Could not download Stockfish NNUE binary.");

  const totalBytes = Number.parseInt(wasmResp.headers.get("content-length") || "7295411", 10) || 7295411;
  if (wasmResp.body && typeof wasmResp.body.getReader === "function") {
    const reader = wasmResp.body.getReader();
    const chunks = [];
    let received = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      chunks.push(value);
      received += value.byteLength;
      const pct = Math.min(99, 8 + Math.round((received / totalBytes) * 90));
      onProgress?.(pct);
    }
    const blob = new Blob(chunks, { type: "application/wasm" });
    await cache.put(
      ENGINE_WASM_URL,
      new Response(blob, {
        status: 200,
        headers: { "Content-Type": "application/wasm" }
      })
    );
  } else {
    await cache.put(ENGINE_WASM_URL, wasmResp.clone());
  }

  onProgress?.(100);
  return true;
}

export function detectTerminalEval(fen) {
  const game = createChessGame("w");
  if (!game) return null;
  if (fen) {
    try {
      const ok = game.load(fen);
      if (ok === false) return null;
    } catch {
      return null;
    }
  }
  if (game.in_checkmate?.()) {
    const winner = game.turn() === "w" ? "b" : "w";
    return {
      terminal: "checkmate",
      winner,
      cp: null,
      mate: 0,
      depth: 99,
      bestUci: "",
      bestSan: "",
      pvSan: [],
      lines: []
    };
  }
  if (game.in_draw?.() || game.in_stalemate?.() || game.in_threefold_repetition?.() || game.insufficient_material?.()) {
    return {
      terminal: "draw",
      cp: 0,
      mate: null,
      depth: 99,
      bestUci: "",
      bestSan: "",
      pvSan: [],
      lines: []
    };
  }
  return null;
}

export function uciPvToSan(fen, uciMoves = [], maxMoves = 7) {
  const game = createChessGame("w");
  if (!game) return { bestUci: uciMoves[0] || "", bestSan: "", bestFrom: "", bestTo: "", pvSan: [] };
  if (fen) {
    try {
      game.load(fen);
    } catch {
      return { bestUci: uciMoves[0] || "", bestSan: "", bestFrom: "", bestTo: "", pvSan: [] };
    }
  }

  const pvSan = [];
  let bestSan = "";
  let bestFrom = "";
  let bestTo = "";
  const limit = Math.min(uciMoves.length, maxMoves);

  for (let i = 0; i < limit; i += 1) {
    const uci = uciMoves[i];
    if (!uci || uci.length < 4) break;
    const from = uci.slice(0, 2);
    const to = uci.slice(2, 4);
    const promotion = uci.length > 4 ? uci[4].toLowerCase() : undefined;
    const moved = game.move(promotion ? { from, to, promotion } : { from, to });
    if (!moved) break;
    if (i === 0) {
      bestSan = moved.san;
      bestFrom = moved.from;
      bestTo = moved.to;
    }
    pvSan.push(moved.san);
  }

  return {
    bestUci: uciMoves[0] || "",
    bestSan,
    bestFrom,
    bestTo,
    pvSan
  };
}

export function parseUciInfo(line, fen) {
  if (!line || !line.startsWith("info ") || !line.includes(" score ") || line.includes("lowerbound") || line.includes("upperbound")) {
    return null;
  }
  const depthMatch = line.match(/\bdepth\s+(\d+)/);
  const scoreMatch = line.match(/\bscore\s+(cp|mate)\s+(-?\d+)/);
  if (!depthMatch || !scoreMatch) return null;

  const depth = Number.parseInt(depthMatch[1], 10);
  const multipvMatch = line.match(/\bmultipv\s+(\d+)/);
  const multipv = multipvMatch ? Number.parseInt(multipvMatch[1], 10) : 1;
  const turn = String(fen || "").split(/\s+/)[1] === "b" ? "b" : "w";
  const sign = turn === "b" ? -1 : 1;

  const kind = scoreMatch[1];
  const rawScore = Number.parseInt(scoreMatch[2], 10);
  const cp = kind === "cp" ? rawScore * sign : null;
  const mate = kind === "mate" ? rawScore * sign : null;

  let wdl = null;
  const wdlMatch = line.match(/\bwdl\s+(\d+)\s+(\d+)\s+(\d+)/);
  if (wdlMatch) {
    const w = Number.parseInt(wdlMatch[1], 10);
    const d = Number.parseInt(wdlMatch[2], 10);
    const l = Number.parseInt(wdlMatch[3], 10);
    wdl = turn === "b" ? [l, d, w] : [w, d, l];
  }

  const pvMatch = line.match(/\bpv\s+(.+)$/);
  const uciMoves = pvMatch ? pvMatch[1].trim().split(/\s+/) : [];
  const converted = uciPvToSan(fen, uciMoves, 7);

  return {
    depth,
    multipv,
    cp,
    mate,
    wdl,
    ...converted
  };
}

export class StockfishController {
  constructor({ onUpdate, onStatus } = {}) {
    this.onUpdate = onUpdate || null;
    this.onStatus = onStatus || null;
    this.worker = null;
    this.ready = false;
    this.readyCallbacks = [];
    this.searching = false;
    this.aborting = false;
    this.activeJob = null;
    this.queuedJob = null;
    this.appliedConfig = { hash: 0, multipv: 0 };
    this.batchCancelled = false;
  }

  ensureWorker() {
    if (this.worker) {
      if (this.ready) return Promise.resolve();
      return new Promise(resolve => this.readyCallbacks.push(resolve));
    }

    this.onStatus?.("loading", "Loading Stockfish 18...");

    return new Promise((resolve, reject) => {
      try {
        const worker = new Worker(ENGINE_WORKER_URL);
        this.worker = worker;
        this.readyCallbacks.push(resolve);

        worker.onmessage = ev => {
          const text = typeof ev.data === "string" ? ev.data.trim() : "";
          if (!text) return;
          this.handleWorkerLine(text);
        };

        worker.onerror = err => {
          console.error("Stockfish worker error:", err);
          this.onStatus?.("error", "Engine unavailable offline — cache it in Advanced Settings while online.");
          this.worker = null;
          this.ready = false;
          reject(err);
        };

        worker.postMessage("uci");
        worker.postMessage("setoption name UCI_ShowWDL value true");
        worker.postMessage("isready");
      } catch (err) {
        this.onStatus?.("error", "Could not start Stockfish worker.");
        reject(err);
      }
    });
  }

  handleWorkerLine(line) {
    if (line === "readyok") {
      this.ready = true;
      this.onStatus?.("ready", "Stockfish 18 ready");
      const cbs = this.readyCallbacks.splice(0);
      cbs.forEach(fn => fn());
      if (!this.searching && this.queuedJob) {
        this.startNextJob();
      }
      return;
    }

    if (line.startsWith("info ") && this.searching && !this.aborting && this.activeJob) {
      const parsed = parseUciInfo(line, this.activeJob.fen);
      if (!parsed) return;

      this.activeJob.linesByPv.set(parsed.multipv, parsed);
      const lines = [...this.activeJob.linesByPv.entries()]
        .sort((a, b) => a[0] - b[0])
        .map(([, item]) => item);
      const top = lines[0];
      if (!top) return;

      const snapshot = {
        fen: this.activeJob.fen,
        fenKey: this.activeJob.fenKey,
        cp: top.cp,
        mate: top.mate,
        depth: top.depth,
        targetDepth: this.activeJob.depth,
        bestUci: top.bestUci,
        bestSan: top.bestSan,
        bestFrom: top.bestFrom,
        bestTo: top.bestTo,
        pvSan: top.pvSan,
        wdl: top.wdl,
        lines,
        live: true,
        running: true
      };

      this.activeJob.latest = snapshot;
      this.activeJob.onProgress?.(snapshot);
      if (!this.activeJob.silent) {
        this.onUpdate?.(snapshot);
      }
      return;
    }

    if (line.startsWith("bestmove")) {
      const finishedJob = this.activeJob;
      const wasAborted = this.aborting;
      this.searching = false;
      this.aborting = false;
      this.activeJob = null;

      if (finishedJob && !wasAborted) {
        const bestMatch = line.match(/^bestmove\s+([a-h][1-8][a-h][1-8][qrbn]?)/);
        let finalSnap = finishedJob.latest;
        if (!finalSnap && bestMatch) {
          const conv = uciPvToSan(finishedJob.fen, [bestMatch[1]], 1);
          finalSnap = {
            fen: finishedJob.fen,
            fenKey: finishedJob.fenKey,
            cp: 0,
            mate: null,
            depth: finishedJob.depth,
            targetDepth: finishedJob.depth,
            ...conv,
            lines: [],
            live: true,
            running: false
          };
        }
        if (finalSnap) {
          finalSnap = { ...finalSnap, running: false };
          this.persistPositionEval(finalSnap);
          if (!finishedJob.silent) {
            this.onUpdate?.(finalSnap);
          }
        }
        finishedJob.resolve?.(finalSnap);
      } else if (finishedJob) {
        finishedJob.resolve?.(null);
      }

      if (this.queuedJob) {
        this.startNextJob();
      }
    }
  }

  persistPositionEval(snap) {
    if (!snap || !snap.fenKey || (snap.depth || 0) < 10) return;
    const store = loadEngineStore();
    const existing = store.positions[snap.fenKey];
    if (existing && (existing.depth || 0) > (snap.depth || 0)) {
      return;
    }
    store.positions[snap.fenKey] = {
      cp: snap.cp,
      mate: snap.mate,
      depth: snap.depth,
      bestUci: snap.bestUci || "",
      bestSan: snap.bestSan || "",
      bestFrom: snap.bestFrom || "",
      bestTo: snap.bestTo || "",
      pvSan: (snap.pvSan || []).slice(0, 7),
      wdl: snap.wdl || null,
      source: isLikelyDesktop() ? "PC" : "Mobile",
      updated_at: new Date().toISOString()
    };
    saveEngineStore(store);
  }

  getCachedPositionEval(fen) {
    const terminal = detectTerminalEval(fen);
    if (terminal) return { ...terminal, cached: false };
    const fenKey = normalizeFenKey(fen);
    const store = loadEngineStore();
    const hit = store.positions[fenKey];
    if (!hit) return null;
    let bestFrom = hit.bestFrom || "";
    let bestTo = hit.bestTo || "";
    if ((!bestFrom || !bestTo) && hit.bestUci && hit.bestUci.length >= 4) {
      bestFrom = hit.bestUci.slice(0, 2);
      bestTo = hit.bestUci.slice(2, 4);
    }
    return {
      ...hit,
      fen,
      fenKey,
      bestFrom,
      bestTo,
      lines: [
        {
          multipv: 1,
          depth: hit.depth,
          cp: hit.cp,
          mate: hit.mate,
          bestSan: hit.bestSan,
          bestUci: hit.bestUci,
          pvSan: hit.pvSan || []
        }
      ],
      cached: true,
      live: false,
      running: false
    };
  }

  stop() {
    this.queuedJob = null;
    if (this.searching && this.worker && !this.aborting) {
      this.aborting = true;
      this.worker.postMessage("stop");
    }
  }

  startNextJob() {
    if (!this.ready || this.searching || !this.queuedJob || !this.worker) return;
    const job = this.queuedJob;
    this.queuedJob = null;

    if (this.appliedConfig.hash !== job.hash) {
      this.worker.postMessage(`setoption name Hash value ${job.hash}`);
      this.appliedConfig.hash = job.hash;
    }
    if (this.appliedConfig.multipv !== job.multipv) {
      this.worker.postMessage(`setoption name MultiPV value ${job.multipv}`);
      this.appliedConfig.multipv = job.multipv;
    }

    this.activeJob = job;
    this.searching = true;
    this.aborting = false;
    this.worker.postMessage(`position fen ${job.fen}`);
    this.worker.postMessage(`go depth ${job.depth}`);
  }

  async evaluateFen(fen, options = {}) {
    const cleanFen = String(fen || "").trim();
    if (!cleanFen) return null;

    const terminal = detectTerminalEval(cleanFen);
    if (terminal) {
      if (!options.silent) this.onUpdate?.(terminal);
      return terminal;
    }

    const prefs = getEnginePrefs();
    const profile = ENGINE_PROFILES[options.profile || prefs.profile] || ENGINE_PROFILES.balanced;
    const depth = options.depth || profile.depth;
    const hash = options.hash || profile.hash;
    const multipv = options.multipv || prefs.multipv || 1;
    const fenKey = normalizeFenKey(cleanFen);

    // Emit any deeper cached eval immediately while live engine refines or if already deeper
    const cached = this.getCachedPositionEval(cleanFen);
    if (cached && !options.silent) {
      this.onUpdate?.({ ...cached, running: true });
    }

    await this.ensureWorker();

    return new Promise(resolve => {
      const job = {
        fen: cleanFen,
        fenKey,
        depth,
        hash,
        multipv,
        silent: Boolean(options.silent),
        onProgress: options.onProgress || null,
        linesByPv: new Map(),
        latest: null,
        resolve
      };

      if (this.queuedJob) {
        this.queuedJob.resolve?.(null);
      }
      this.queuedJob = job;

      if (this.searching && !this.aborting) {
        this.aborting = true;
        this.worker.postMessage("stop");
      } else if (!this.searching) {
        this.startNextJob();
      }
    });
  }

  cancelBatch() {
    this.batchCancelled = true;
    this.stop();
  }

  async analyzeGameAnnotations(game, annotations, options = {}, onStep = null) {
    if (!game || !Array.isArray(annotations) || !annotations.length) return null;
    this.batchCancelled = false;

    const prefs = getEnginePrefs();
    const profile = ENGINE_PROFILES[options.profile || prefs.profile] || ENGINE_PROFILES.pc_deep;
    const depth = options.depth || profile.depth;
    const sorted = [...annotations].sort((a, b) => a.ply - b.ply);

    const startFen = sorted[0]?.fen_before || "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
    const startCached = this.getCachedPositionEval(startFen);
    let prevEval = startCached && (startCached.depth || 0) >= depth
      ? startCached
      : await this.evaluateFen(startFen, { depth, multipv: 1, silent: true });

    if (this.batchCancelled) return null;

    const plies = {};
    const whiteAccs = [];
    const blackAccs = [];
    const whiteCpls = [];
    const blackCpls = [];
    const counts = {
      white: { best: 0, excellent: 0, good: 0, inaccuracy: 0, mistake: 0, blunder: 0 },
      black: { best: 0, excellent: 0, good: 0, inaccuracy: 0, mistake: 0, blunder: 0 }
    };

    for (let i = 0; i < sorted.length; i += 1) {
      if (this.batchCancelled) return null;
      const ann = sorted[i];
      const fenAfter = ann.fen_after;
      onStep?.({ ply: i + 1, total: sorted.length, san: ann.san, depth });

      const cachedAfter = this.getCachedPositionEval(fenAfter);
      const afterEval = cachedAfter && (cachedAfter.depth || 0) >= depth
        ? cachedAfter
        : await this.evaluateFen(fenAfter, { depth, multipv: 1, silent: true });

      if (this.batchCancelled || !afterEval) return null;

      const isWhiteMove = ann.ply % 2 === 1;
      const sideKey = isWhiteMove ? "white" : "black";

      const winWhiteBefore = winPercentFromEval(prevEval?.cp ?? 20, prevEval?.mate ?? null);
      const winWhiteAfter = afterEval.terminal === "checkmate"
        ? (afterEval.winner === "w" ? 100 : 0)
        : afterEval.terminal === "draw"
          ? 50
          : winPercentFromEval(afterEval.cp ?? 0, afterEval.mate ?? null);

      const moverWinBefore = isWhiteMove ? winWhiteBefore : 100 - winWhiteBefore;
      const moverWinAfter = isWhiteMove ? winWhiteAfter : 100 - winWhiteAfter;
      const winDrop = Math.max(0, moverWinBefore - moverWinAfter);

      const cpWhiteBefore = prevEval?.mate !== null && prevEval?.mate !== undefined
        ? (prevEval.mate > 0 ? 1000 : -1000)
        : (prevEval?.cp ?? 20);
      const cpWhiteAfter = afterEval.terminal === "checkmate"
        ? (afterEval.winner === "w" ? 1000 : -1000)
        : afterEval.mate !== null && afterEval.mate !== undefined
          ? (afterEval.mate > 0 ? 1000 : -1000)
          : (afterEval.cp ?? 0);

      const cpl = Math.max(
        0,
        Math.min(1000, isWhiteMove ? cpWhiteBefore - cpWhiteAfter : cpWhiteAfter - cpWhiteBefore)
      );

      const playedBest = Boolean(prevEval?.bestSan && prevEval.bestSan === ann.san);
      const classification = classifyMoveDrop(winDrop, playedBest);
      const moveAcc = moveAccuracyFromWinDrop(winDrop);

      counts[sideKey][classification] = (counts[sideKey][classification] || 0) + 1;
      if (isWhiteMove) {
        whiteAccs.push(moveAcc);
        whiteCpls.push(cpl);
      } else {
        blackAccs.push(moveAcc);
        blackCpls.push(cpl);
      }

      plies[ann.ply] = {
        ply: ann.ply,
        cpBefore: prevEval?.cp ?? 20,
        mateBefore: prevEval?.mate ?? null,
        cpAfter: afterEval.cp,
        mateAfter: afterEval.mate ?? null,
        terminal: afterEval.terminal || null,
        winner: afterEval.winner || null,
        depth,
        bestSan: prevEval?.bestSan || "",
        bestUci: prevEval?.bestUci || "",
        playedSan: ann.san,
        cpl: Math.round(cpl),
        winDrop: Number(winDrop.toFixed(1)),
        moveAcc: Number(moveAcc.toFixed(1)),
        classification
      };

      prevEval = afterEval;
    }

    const avg = arr => (arr.length ? arr.reduce((s, v) => s + v, 0) / arr.length : 100);
    const report = {
      game_id: game.id,
      depth,
      source_device: isLikelyDesktop() ? "PC" : "Mobile",
      analyzed_at: new Date().toISOString(),
      white_accuracy: Number(avg(whiteAccs).toFixed(1)),
      black_accuracy: Number(avg(blackAccs).toFixed(1)),
      white_acpl: Math.round(avg(whiteCpls)),
      black_acpl: Math.round(avg(blackCpls)),
      counts,
      plies
    };

    const store = loadEngineStore();
    const prevReport = store.games[game.id];
    if (!prevReport || (report.depth || 0) >= (prevReport.depth || 0)) {
      store.games[game.id] = report;
      saveEngineStore(store);
    }

    return report;
  }
}

export function getStoredGameReport(gameId, annotations = []) {
  if (!gameId) return null;
  const store = loadEngineStore();
  if (store.games[gameId]) return store.games[gameId];

  // Reconstruct from synced SF:... annotation tags if synced via cloud from PC!
  const tagged = annotations.filter(a => a.game_id === gameId && String(a.evaluation_human || "").startsWith("SF:"));
  if (!tagged.length) return null;

  const plies = {};
  const whiteAccs = [];
  const blackAccs = [];
  const whiteCpls = [];
  const blackCpls = [];
  const counts = {
    white: { best: 0, excellent: 0, good: 0, inaccuracy: 0, mistake: 0, blunder: 0 },
    black: { best: 0, excellent: 0, good: 0, inaccuracy: 0, mistake: 0, blunder: 0 }
  };
  let maxDepth = 0;

  for (const ann of tagged) {
    const decoded = decodeAnnotationEngineTag(ann.evaluation_human);
    if (!decoded) continue;
    if (decoded.depth > maxDepth) maxDepth = decoded.depth;
    const isWhite = ann.ply % 2 === 1;
    const sideKey = isWhite ? "white" : "black";
    counts[sideKey][decoded.classification] = (counts[sideKey][decoded.classification] || 0) + 1;
    const approxAcc = Math.max(0, Math.min(100, 100 - decoded.cpl * 0.22));
    if (isWhite) {
      whiteAccs.push(approxAcc);
      whiteCpls.push(decoded.cpl);
    } else {
      blackAccs.push(approxAcc);
      blackCpls.push(decoded.cpl);
    }
    plies[ann.ply] = {
      ply: ann.ply,
      cpAfter: decoded.cpAfter,
      mateAfter: decoded.mateAfter,
      depth: decoded.depth,
      bestSan: decoded.bestSan,
      playedSan: ann.san,
      cpl: decoded.cpl,
      classification: decoded.classification
    };
  }

  const avg = arr => (arr.length ? arr.reduce((s, v) => s + v, 0) / arr.length : 100);
  return {
    game_id: gameId,
    depth: maxDepth || 18,
    source_device: "Synced",
    analyzed_at: null,
    white_accuracy: Number(avg(whiteAccs).toFixed(1)),
    black_accuracy: Number(avg(blackAccs).toFixed(1)),
    white_acpl: Math.round(avg(whiteCpls)),
    black_acpl: Math.round(avg(blackCpls)),
    counts,
    plies
  };
}
