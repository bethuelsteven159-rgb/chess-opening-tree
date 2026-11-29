// Run: node --experimental-vm-modules scripts/test-engine-offline-sync.cjs
const fs = require("node:fs");
const vm = require("node:vm");
const assert = require("node:assert/strict");
const { randomUUID } = require("node:crypto");

function makeStorage() {
  const store = {};
  Object.defineProperties(store, {
    getItem: { value: k => store[k] ?? null },
    setItem: { value: (k, v) => { store[k] = String(v); } },
    removeItem: { value: k => { delete store[k]; } }
  });
  return store;
}

(async () => {
  // Load chess.min.js into a test context so SAN/FEN conversions run against the real chess library
  const localStorage = makeStorage();
  const navigatorObj = { onLine: true };
  const windowObj = {
    innerWidth: 1280,
    location: { replace() {} },
    dispatchEvent() {},
    APP_CONFIG: {
      SUPABASE_URL: "https://example.supabase.co",
      SUPABASE_ANON_KEY: "anon-key"
    }
  };

  const context = vm.createContext({
    window: windowObj,
    self: windowObj,
    localStorage,
    navigator: navigatorObj,
    console,
    crypto: { randomUUID },
    TextEncoder,
    TextDecoder,
    CompressionStream,
    DecompressionStream,
    Response,
    Blob,
    btoa: s => Buffer.from(s, "binary").toString("base64"),
    atob: s => Buffer.from(s, "base64").toString("binary"),
    CustomEvent: class {}
  });

  vm.runInContext(fs.readFileSync("vendor/chess.min.js", "utf8"), context);
  if (!windowObj.Chess && context.Chess) {
    windowObj.Chess = context.Chess;
  }

  let remoteHits = 0;
  const mockSupabase = {
    auth: {
      getSession: async () => ({
        data: { session: { user: { id: "u-1", email: "player@example.com" } } },
        error: null
      }),
      onAuthStateChange: () => {}
    },
    from: () => ({
      select: () => ({
        limit: async () => { remoteHits += 1; return { data: [], error: null }; },
        eq: () => ({
          order: async () => { remoteHits += 1; return { data: [], error: null }; }
        })
      }),
      upsert: async () => { remoteHits += 1; return { error: null }; },
      delete: () => ({ eq: () => ({ in: async () => ({ error: null }) }) })
    })
  };
  windowObj.GM_SUPABASE_CLIENT = mockSupabase;

  const moduleCache = new Map();
  async function loadModule(relPath) {
    if (moduleCache.has(relPath)) return moduleCache.get(relPath);
    if (relPath === "js/config/supabase.js") {
      const m = new vm.SyntheticModule(["supabase"], function () {
        this.setExport("supabase", mockSupabase);
      }, { context });
      await m.link(() => {});
      await m.evaluate();
      moduleCache.set(relPath, m);
      return m;
    }
    const code = fs.readFileSync(relPath, "utf8");
    const mod = new vm.SourceTextModule(code, { context, identifier: relPath });
    moduleCache.set(relPath, mod);
    await mod.link(async specifier => {
      const baseDir = relPath.split("/").slice(0, -1).join("/");
      const parts = `${baseDir}/${specifier}`.split("/");
      const norm = [];
      for (const p of parts) {
        if (!p || p === ".") continue;
        if (p === "..") norm.pop();
        else norm.push(p);
      }
      return loadModule(norm.join("/"));
    });
    await mod.evaluate();
    return mod;
  }

  await loadModule("js/auth/user-workspace.js");
  await loadModule("js/db.js");
  const engineMod = (await loadModule("js/engine.js")).namespace;
  const syncMod = (await loadModule("js/offline-sync.js")).namespace;

  const db = windowObj.OpeningDB;

  // 1. Verify Stockfish UCI parsing & White-POV normalization
  const blackTurnFen = "rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1";
  const parsedBlack = engineMod.parseUciInfo(
    "info depth 22 seldepth 31 multipv 1 score cp -35 wdl 40 905 55 pv e7e5 g1f3 b8c6",
    blackTurnFen
  );
  assert.equal(parsedBlack.depth, 22);
  assert.equal(parsedBlack.cp, 35, "Black-POV -35cp must become +35cp White-POV");
  assert.deepEqual([...parsedBlack.wdl], [55, 905, 40]);
  assert.equal(parsedBlack.bestSan, "e5");
  assert.equal(parsedBlack.bestFrom, "e7");
  assert.equal(parsedBlack.bestTo, "e5");
  assert.deepEqual([...parsedBlack.pvSan], ["e5", "Nf3", "Nc6"]);

  assert.equal(engineMod.formatEvalScore({ cp: 135, mate: null }), "+1.35");
  assert.equal(engineMod.formatEvalScore({ cp: null, mate: -3 }), "-M3");
  assert.ok(engineMod.evalToWhitePercent({ cp: 200, mate: null }) > 65);
  assert.ok(engineMod.evalToWhitePercent({ cp: -200, mate: null }) < 35);

  // 2. Verify Manual / Data-Saver Sync Mode blocks network calls while preserving offline queue
  db.setManualSyncOnly(true);
  const hitsBefore = remoteHits;
  await db.saveAllNodes([{ id: "n1", parent_id: null, move: "1.e4", title: "Phone root" }], { allowEmpty: true });
  assert.equal(remoteHits, hitsBefore, "Manual sync mode must make zero remote requests during normal edits");
  assert.equal(db.pendingSyncSummary().count, 1);

  // 3. Verify Smart Two-Way Offline Sync across Phone & PC (branch deduplication + depth-aware evals + note coexistence)
  const phoneState = {
    nodes: [
      db.normalizeNode({ id: "phone-e4", parent_id: null, move: "1.e4", title: "King's Pawn" }),
      db.normalizeNode({ id: "phone-nf3", parent_id: "phone-e4", move: "1...e5" })
    ],
    games: [db.normalizeGame({ id: "g1", white_player: "Me", black_player: "Rival", pgn: "1. e4 e5 *" })],
    annotations: [
      db.normalizeGameAnnotation({
        id: "a1",
        game_id: "g1",
        ply: 1,
        move_number: 1,
        san: "e4",
        human_comment_after: "Phone reflection note",
        evaluation_human: "",
        updated_at: "2026-11-29T20:00:00.000Z"
      })
    ],
    positions: [],
    repairs: [],
    mistakes: [],
    reviewItems: [],
    repairAttempts: [],
    supportCards: [],
    goals: [],
    reminders: [],
    books: [],
    bookNotes: [],
    tournamentNotes: [],
    quickIdeas: []
  };

  const phoneEngineStore = {
    version: 1,
    positions: {
      "rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq -": { cp: 28, mate: null, depth: 14, bestSan: "e5" }
    },
    games: {}
  };

  const pcIncomingPack = {
    format: "movecraft_device_sync",
    version: 2,
    nodes: [
      { id: "pc-e4", parent_id: null, move: "1.e4", explanation: "PC deep opening note" },
      { id: "pc-c5", parent_id: "pc-e4", move: "1...c5", title: "Sicilian Defense" }
    ],
    games: [{ id: "g1", white_player: "Me", black_player: "Rival", pgn: "1. e4 e5 *" }],
    game_annotations: [
      {
        id: "a1",
        game_id: "g1",
        ply: 1,
        move_number: 1,
        san: "e4",
        human_comment_after: "",
        evaluation_human: "SF:d22:35:best:e4:0",
        updated_at: "2026-11-29T19:00:00.000Z"
      }
    ],
    engine_evals: {
      version: 1,
      positions: {
        "rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq -": { cp: 35, mate: null, depth: 22, bestSan: "e5" }
      },
      games: {
        g1: { game_id: "g1", depth: 22, white_accuracy: 96.4, black_accuracy: 91.0, plies: { 1: { cpAfter: 35, depth: 22, classification: "best" } } }
      }
    },
    study_days: ["2026-11-28", "2026-11-29"]
  };

  const merged = syncMod.mergeIncomingSyncPayload({
    state: phoneState,
    engineStore: phoneEngineStore,
    studyDays: ["2026-11-27"],
    incoming: pcIncomingPack,
    db
  });

  const roots = merged.mergedState.nodes.filter(n => !n.parent_id);
  assert.equal(roots.length, 1, "Duplicate 1.e4 roots from Phone and PC must merge into one root");
  const rootChildren = merged.mergedState.nodes.filter(n => n.parent_id === roots[0].id);
  assert.equal(rootChildren.length, 2, "Both 1...e5 (Phone) and 1...c5 (PC) must attach under unified 1.e4");
  assert.equal(roots[0].explanation, "PC deep opening note");

  const mergedPosEval = merged.mergedEngineStore.positions["rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq -"];
  assert.equal(mergedPosEval.depth, 22, "Higher-depth PC Stockfish evaluation (d22) must beat shallow mobile eval (d14)");
  assert.equal(merged.mergedState.annotations[0].human_comment_after, "Phone reflection note");
  assert.equal(merged.mergedState.annotations[0].evaluation_human, "SF:d22:35:best:e4:0");
  assert.deepEqual([...merged.mergedStudyDays], ["2026-11-27", "2026-11-28", "2026-11-29"]);

  // 4. Verify compressed clipboard sync code round-trip
  const code = await syncMod.encodeClipboardSyncCode(pcIncomingPack);
  assert.ok(code.startsWith("MC1:"));
  const decoded = await syncMod.decodeClipboardSyncCode(code);
  assert.equal(decoded.engine_evals.games.g1.depth, 22);

  // 5. Verify offline PC reload keeps cached user session even when Supabase getSession fails offline
  const offlineWin = { location: { replace() {} }, dispatchEvent() {} };
  const offlineCtx = vm.createContext({
    window: offlineWin,
    localStorage, // already contains gm_cached_auth_user_v1 from player@example.com
    navigator: { onLine: false },
    console,
    crypto: { randomUUID },
    CustomEvent: class {}
  });
  const failingSupabase = new vm.SyntheticModule(["supabase"], function () {
    this.setExport("supabase", {
      auth: {
        getSession: async () => ({ data: { session: null }, error: new Error("Failed to fetch") }),
        onAuthStateChange: () => {}
      }
    });
  }, { context: offlineCtx });
  const offlineWs = new vm.SourceTextModule(fs.readFileSync("js/auth/user-workspace.js", "utf8"), { context: offlineCtx });
  await offlineWs.link(() => failingSupabase);
  await offlineWs.evaluate();
  assert.equal(offlineWs.namespace.workspaceUser.id, "u-1", "Cached user must remain accessible when PC opens offline");

  console.log("PASS: Stockfish 18 UCI math, Manual Data-Saver mode, Smart Two-Way Offline Device Merge, Clipboard Sync Code, and Offline PC Auth resilience.");
})().catch(err => {
  console.error(err);
  process.exitCode = 1;
});
