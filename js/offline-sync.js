import { moveTextMatches } from "./board-tools.js";
import { decodeAnnotationEngineTag, emptyEngineStore } from "./engine.js";

const LAST_SYNC_META_KEY = "mc_last_device_sync_v1";

export function getLastSyncMeta(storage) {
  try {
    const raw = storage.getItem(LAST_SYNC_META_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function setLastSyncMeta(storage, meta) {
  const clean = {
    at: new Date().toISOString(),
    method: meta?.method || "manual",
    detail: meta?.detail || ""
  };
  try {
    storage.setItem(LAST_SYNC_META_KEY, JSON.stringify(clean));
  } catch {
    // Ignore storage errors.
  }
  return clean;
}

function isoTime(item) {
  const raw = item?.updated_at || item?.last_reviewed_at || item?.attempted_at || item?.created_at || "";
  const ms = Date.parse(raw);
  return Number.isFinite(ms) ? ms : 0;
}

function normalizeIncomingCollections(raw) {
  if (!raw || typeof raw !== "object") return {};
  if (Array.isArray(raw)) {
    return { nodes: raw };
  }
  return {
    nodes: Array.isArray(raw.nodes) ? raw.nodes : null,
    repairs: Array.isArray(raw.repairs) ? raw.repairs : null,
    games: Array.isArray(raw.games) ? raw.games : null,
    annotations: Array.isArray(raw.game_annotations)
      ? raw.game_annotations
      : Array.isArray(raw.annotations)
        ? raw.annotations
        : null,
    positions: Array.isArray(raw.positions) ? raw.positions : null,
    mistakes: Array.isArray(raw.mistakes) ? raw.mistakes : null,
    reviewItems: Array.isArray(raw.review_items)
      ? raw.review_items
      : Array.isArray(raw.reviewItems)
        ? raw.reviewItems
        : null,
    repairAttempts: Array.isArray(raw.repair_attempts)
      ? raw.repair_attempts
      : Array.isArray(raw.repairAttempts)
        ? raw.repairAttempts
        : null,
    supportCards: Array.isArray(raw.support_cards)
      ? raw.support_cards
      : Array.isArray(raw.supportCards)
        ? raw.supportCards
        : null,
    goals: Array.isArray(raw.goals) ? raw.goals : null,
    reminders: Array.isArray(raw.app_reminders)
      ? raw.app_reminders
      : Array.isArray(raw.reminders)
        ? raw.reminders
        : null,
    books: Array.isArray(raw.books) ? raw.books : null,
    bookNotes: Array.isArray(raw.book_notes)
      ? raw.book_notes
      : Array.isArray(raw.bookNotes)
        ? raw.bookNotes
        : null,
    tournamentNotes: Array.isArray(raw.tournament_notes)
      ? raw.tournament_notes
      : Array.isArray(raw.tournamentNotes)
        ? raw.tournamentNotes
        : null,
    quickIdeas: Array.isArray(raw.quick_ideas)
      ? raw.quick_ideas
      : Array.isArray(raw.quickIdeas)
        ? raw.quickIdeas
        : null,
    engineEvals: raw.engine_evals && typeof raw.engine_evals === "object" ? raw.engine_evals : null,
    studyDays: Array.isArray(raw.study_days) ? raw.study_days : null
  };
}

function mergeNodesSmart(localNodes = [], incomingNodes = [], normalizeNode) {
  const norm = typeof normalizeNode === "function" ? normalizeNode : x => x;
  const byId = new Map();
  let addedNodes = 0;

  for (const raw of localNodes) {
    const n = norm(raw);
    byId.set(n.id, { ...n });
  }

  for (const raw of incomingNodes) {
    const inc = norm(raw);
    const existing = byId.get(inc.id);
    if (!existing) {
      byId.set(inc.id, { ...inc });
      addedNodes += 1;
    } else {
      const mergedTags = [...new Set([...(existing.tags || []), ...(inc.tags || [])])];
      const newer = isoTime(inc) >= isoTime(existing);
      byId.set(inc.id, norm({
        ...existing,
        ...(newer ? inc : {}),
        title: (newer ? inc.title : existing.title) || existing.title || inc.title || "",
        explanation:
          (inc.explanation && inc.explanation.length > (existing.explanation || "").length)
            ? inc.explanation
            : (existing.explanation || inc.explanation || ""),
        highlight_kind: (newer ? inc.highlight_kind : existing.highlight_kind) || existing.highlight_kind || inc.highlight_kind || "",
        is_preferred: Boolean(existing.is_preferred || inc.is_preferred),
        tags: mergedTags
      }));
    }
  }

  // Deduplicate identical sibling moves created independently offline on two devices
  const remapId = new Map();
  const resolveId = id => {
    let cur = id || null;
    const guard = new Set();
    while (cur && remapId.has(cur) && !guard.has(cur)) {
      guard.add(cur);
      cur = remapId.get(cur);
    }
    return cur;
  };

  let changed = true;
  while (changed) {
    changed = false;
    const groups = new Map();
    for (const node of byId.values()) {
      const pid = resolveId(node.parent_id);
      node.parent_id = pid;
      if (!groups.has(pid)) groups.set(pid, []);
      groups.get(pid).push(node);
    }

    for (const siblings of groups.values()) {
      for (let i = 0; i < siblings.length; i += 1) {
        const primary = siblings[i];
        if (!byId.has(primary.id)) continue;
        for (let j = i + 1; j < siblings.length; j += 1) {
          const dup = siblings[j];
          if (!byId.has(dup.id)) continue;
          if (moveTextMatches(primary.move, dup.move)) {
            primary.title = primary.title || dup.title || "";
            primary.explanation =
              (dup.explanation || "").length > (primary.explanation || "").length
                ? dup.explanation
                : (primary.explanation || dup.explanation || "");
            primary.tags = [...new Set([...(primary.tags || []), ...(dup.tags || [])])];
            primary.is_preferred = Boolean(primary.is_preferred || dup.is_preferred);
            primary.highlight_kind = primary.highlight_kind || dup.highlight_kind || "";
            remapId.set(dup.id, primary.id);
            byId.delete(dup.id);
            changed = true;
          }
        }
      }
    }
  }

  // Ensure every parent_id exists (orphan guard)
  const finalNodes = [...byId.values()].map(n => {
    const pid = resolveId(n.parent_id);
    return norm({
      ...n,
      parent_id: pid && byId.has(pid) && pid !== n.id ? pid : null
    });
  });

  return { nodes: finalNodes, addedNodes };
}

function mergeFlatById(localItems = [], incomingItems = [], normalizer = x => x) {
  const byId = new Map();
  let added = 0;
  let updated = 0;

  for (const item of localItems) {
    const clean = normalizer(item);
    byId.set(clean.id, clean);
  }

  for (const item of incomingItems) {
    const clean = normalizer(item);
    const existing = byId.get(clean.id);
    if (!existing) {
      byId.set(clean.id, clean);
      added += 1;
    } else if (isoTime(clean) > isoTime(existing)) {
      byId.set(clean.id, clean);
      updated += 1;
    }
  }

  return { items: [...byId.values()], added, updated };
}

function mergeAnnotationsSmart(localAnns = [], incomingAnns = [], normalizeAnn = x => x) {
  const byId = new Map();
  const byGamePly = new Map();
  let updated = 0;

  for (const raw of localAnns) {
    const a = normalizeAnn(raw);
    byId.set(a.id, a);
    if (a.game_id) byGamePly.set(`${a.game_id}:${a.ply}`, a.id);
  }

  for (const raw of incomingAnns) {
    const inc = normalizeAnn(raw);
    const matchId = byId.has(inc.id)
      ? inc.id
      : inc.game_id && byGamePly.has(`${inc.game_id}:${inc.ply}`)
        ? byGamePly.get(`${inc.game_id}:${inc.ply}`)
        : null;

    if (!matchId) {
      byId.set(inc.id, inc);
      if (inc.game_id) byGamePly.set(`${inc.game_id}:${inc.ply}`, inc.id);
      updated += 1;
      continue;
    }

    const cur = byId.get(matchId);
    const incNewer = isoTime(inc) >= isoTime(cur);

    // Keep deeper Stockfish SF:... evaluation tag if either device evaluated this move
    const curSf = decodeAnnotationEngineTag(cur.evaluation_human);
    const incSf = decodeAnnotationEngineTag(inc.evaluation_human);
    let mergedEvalHuman = incNewer
      ? (inc.evaluation_human || cur.evaluation_human)
      : (cur.evaluation_human || inc.evaluation_human);

    if (curSf && incSf) {
      mergedEvalHuman = incSf.depth >= curSf.depth ? inc.evaluation_human : cur.evaluation_human;
    } else if (incSf && !cur.evaluation_human) {
      mergedEvalHuman = inc.evaluation_human;
    } else if (curSf && !inc.evaluation_human) {
      mergedEvalHuman = cur.evaluation_human;
    }

    const merged = normalizeAnn({
      ...(incNewer ? { ...cur, ...inc } : { ...inc, ...cur }),
      id: cur.id,
      human_comment_before: (incNewer ? inc.human_comment_before : cur.human_comment_before) || cur.human_comment_before || inc.human_comment_before || "",
      human_comment_after: (incNewer ? inc.human_comment_after : cur.human_comment_after) || cur.human_comment_after || inc.human_comment_after || "",
      is_critical: Boolean(cur.is_critical || inc.is_critical),
      mistake_flag: Boolean(cur.mistake_flag || inc.mistake_flag),
      lesson_flag: Boolean(cur.lesson_flag || inc.lesson_flag),
      evaluation_human: mergedEvalHuman
    });

    if (JSON.stringify(merged) !== JSON.stringify(cur)) {
      byId.set(cur.id, merged);
      updated += 1;
    }
  }

  return { items: [...byId.values()], updated };
}

function mergeReviewItemsSmart(localReviews = [], incomingReviews = [], normalizeRev = x => x) {
  const bySource = new Map();
  for (const raw of localReviews) {
    const r = normalizeRev(raw);
    const key = r.source_type && r.source_id ? `${r.source_type}:${r.source_id}` : r.id;
    bySource.set(key, r);
  }
  for (const raw of incomingReviews) {
    const inc = normalizeRev(raw);
    const key = inc.source_type && inc.source_id ? `${inc.source_type}:${inc.source_id}` : inc.id;
    const cur = bySource.get(key);
    if (!cur || isoTime(inc) > isoTime(cur)) {
      bySource.set(key, cur ? normalizeRev({ ...inc, id: cur.id }) : inc);
    }
  }
  return [...bySource.values()];
}

export function mergeEngineStores(localStore, incomingStore) {
  const base = localStore || emptyEngineStore();
  const inc = incomingStore || emptyEngineStore();

  const positions = { ...(base.positions || {}) };
  let mergedPositionEvals = 0;
  let maxDepth = 0;

  for (const p of Object.values(positions)) {
    if ((p?.depth || 0) > maxDepth) maxDepth = p.depth;
  }

  for (const [fenKey, entry] of Object.entries(inc.positions || {})) {
    if (!entry || typeof entry !== "object") continue;
    const cur = positions[fenKey];
    const incDepth = entry.depth || 0;
    const curDepth = cur?.depth || 0;
    if (!cur || incDepth > curDepth || (incDepth === curDepth && isoTime(entry) > isoTime(cur))) {
      positions[fenKey] = entry;
      mergedPositionEvals += 1;
      if (incDepth > maxDepth) maxDepth = incDepth;
    }
  }

  const games = { ...(base.games || {}) };
  let mergedGameReports = 0;
  for (const [gameId, report] of Object.entries(inc.games || {})) {
    if (!report || typeof report !== "object") continue;
    const cur = games[gameId];
    const incDepth = report.depth || 0;
    const curDepth = cur?.depth || 0;
    if (!cur || incDepth >= curDepth) {
      games[gameId] = report;
      mergedGameReports += 1;
      if (incDepth > maxDepth) maxDepth = incDepth;
    }
  }

  return {
    store: {
      version: 1,
      updated_at: new Date().toISOString(),
      positions,
      games
    },
    mergedPositionEvals,
    mergedGameReports,
    maxDepth
  };
}

export function createDeviceSyncPayload({ state, engineStore, studyDays = [], boardSettings = null, mode = "full" }) {
  const isPc = typeof window !== "undefined" && window.innerWidth >= 960;
  if (mode === "evals_only") {
    // Ultra-lightweight PC -> Phone evaluation & accuracy sync bundle
    const evalAnnotations = (state.annotations || []).filter(a => String(a.evaluation_human || "").startsWith("SF:"));
    return {
      format: "movecraft_device_sync",
      version: 2,
      mode: "evals_only",
      device: isPc ? "PC" : "Mobile",
      exported_at: new Date().toISOString(),
      game_annotations: evalAnnotations,
      engine_evals: engineStore || emptyEngineStore()
    };
  }

  return {
    format: "movecraft_device_sync",
    version: 2,
    mode: "full",
    device: isPc ? "PC" : "Mobile",
    exported_at: new Date().toISOString(),
    nodes: state.nodes || [],
    repairs: state.repairs || [],
    games: state.games || [],
    game_annotations: state.annotations || [],
    positions: state.positions || [],
    mistakes: state.mistakes || [],
    review_items: state.reviewItems || [],
    repair_attempts: state.repairAttempts || [],
    support_cards: state.supportCards || [],
    goals: state.goals || [],
    app_reminders: state.reminders || [],
    books: state.books || [],
    book_notes: state.bookNotes || [],
    tournament_notes: state.tournamentNotes || [],
    quick_ideas: state.quickIdeas || [],
    engine_evals: engineStore || emptyEngineStore(),
    study_days: studyDays,
    board_settings: boardSettings
  };
}

export function mergeIncomingSyncPayload({ state, engineStore, studyDays = [], incoming, db }) {
  const inc = normalizeIncomingCollections(incoming);

  const nodeRes = inc.nodes
    ? mergeNodesSmart(state.nodes, inc.nodes, db.normalizeNode)
    : { nodes: state.nodes, addedNodes: 0 };

  const gameRes = inc.games
    ? mergeFlatById(state.games, inc.games, db.normalizeGame)
    : { items: state.games, added: 0, updated: 0 };

  const annRes = inc.annotations
    ? mergeAnnotationsSmart(state.annotations, inc.annotations, db.normalizeGameAnnotation)
    : { items: state.annotations, updated: 0 };

  const posRes = inc.positions
    ? mergeFlatById(state.positions, inc.positions, db.normalizePosition)
    : { items: state.positions, added: 0, updated: 0 };

  const repRes = inc.repairs
    ? mergeFlatById(state.repairs, inc.repairs, db.normalizeRepairItem)
    : { items: state.repairs, added: 0, updated: 0 };

  const misRes = inc.mistakes
    ? mergeFlatById(state.mistakes, inc.mistakes, db.normalizeMistake)
    : { items: state.mistakes, added: 0, updated: 0 };

  const revItems = inc.reviewItems
    ? mergeReviewItemsSmart(state.reviewItems, inc.reviewItems, db.normalizeReviewItem)
    : state.reviewItems;

  const repAttRes = inc.repairAttempts
    ? mergeFlatById(state.repairAttempts, inc.repairAttempts, db.normalizeRepairAttempt)
    : { items: state.repairAttempts, added: 0, updated: 0 };

  const cardRes = inc.supportCards
    ? mergeFlatById(state.supportCards, inc.supportCards, db.normalizeSupportCard)
    : { items: state.supportCards, added: 0, updated: 0 };

  const goalRes = inc.goals
    ? mergeFlatById(state.goals, inc.goals, db.normalizeGoal)
    : { items: state.goals, added: 0, updated: 0 };

  const remRes = inc.reminders
    ? mergeFlatById(state.reminders, inc.reminders, db.normalizeAppReminder)
    : { items: state.reminders, added: 0, updated: 0 };

  const bookRes = inc.books
    ? mergeFlatById(state.books, inc.books, db.normalizeBook)
    : { items: state.books, added: 0, updated: 0 };

  const bNoteRes = inc.bookNotes
    ? mergeFlatById(state.bookNotes, inc.bookNotes, db.normalizeBookNote)
    : { items: state.bookNotes, added: 0, updated: 0 };

  const evRes = inc.tournamentNotes
    ? mergeFlatById(state.tournamentNotes, inc.tournamentNotes, db.normalizeTournamentNote)
    : { items: state.tournamentNotes, added: 0, updated: 0 };

  const ideaRes = inc.quickIdeas
    ? mergeFlatById(state.quickIdeas, inc.quickIdeas, db.normalizeQuickIdea)
    : { items: state.quickIdeas, added: 0, updated: 0 };

  const engineRes = inc.engineEvals
    ? mergeEngineStores(engineStore, inc.engineEvals)
    : { store: engineStore, mergedPositionEvals: 0, mergedGameReports: 0, maxDepth: 0 };

  const mergedStudyDays = [...new Set([...(studyDays || []), ...(inc.studyDays || [])])].sort().slice(-180);

  return {
    mergedState: {
      nodes: nodeRes.nodes,
      games: gameRes.items,
      annotations: annRes.items,
      positions: posRes.items,
      repairs: repRes.items,
      mistakes: misRes.items,
      reviewItems: revItems,
      repairAttempts: repAttRes.items,
      supportCards: cardRes.items,
      goals: goalRes.items,
      reminders: remRes.items,
      books: bookRes.items,
      bookNotes: bNoteRes.items,
      tournamentNotes: evRes.items,
      quickIdeas: ideaRes.items
    },
    mergedEngineStore: engineRes.store,
    mergedStudyDays,
    summary: {
      addedNodes: nodeRes.addedNodes,
      addedGames: gameRes.added,
      addedPositions: posRes.added,
      updatedAnnotations: annRes.updated,
      mergedPositionEvals: engineRes.mergedPositionEvals,
      mergedGameReports: engineRes.mergedGameReports,
      maxDepth: engineRes.maxDepth
    }
  };
}

function bytesToBase64(bytes) {
  let binary = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

function base64ToBytes(b64) {
  const binary = atob(b64);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

export async function encodeClipboardSyncCode(payload) {
  const json = JSON.stringify(payload);
  const rawBytes = new TextEncoder().encode(json);

  if (typeof CompressionStream === "function") {
    const cs = new CompressionStream("gzip");
    const writer = cs.writable.getWriter();
    writer.write(rawBytes);
    writer.close();
    const compressedBuf = await new Response(cs.readable).arrayBuffer();
    return `MC1:${bytesToBase64(new Uint8Array(compressedBuf))}`;
  }

  return `MC0:${bytesToBase64(rawBytes)}`;
}

export async function decodeClipboardSyncCode(code) {
  const trimmed = String(code || "").trim();
  if (!trimmed) throw new Error("Paste a MoveCraft sync code first.");

  if (trimmed.startsWith("{") || trimmed.startsWith("[")) {
    return JSON.parse(trimmed);
  }

  if (trimmed.startsWith("MC1:")) {
    if (typeof DecompressionStream !== "function") {
      throw new Error("Compressed sync codes require a modern browser — use Sync File instead.");
    }
    const bytes = base64ToBytes(trimmed.slice(4));
    const ds = new DecompressionStream("gzip");
    const writer = ds.writable.getWriter();
    writer.write(bytes);
    writer.close();
    const text = await new Response(ds.readable).text();
    return JSON.parse(text);
  }

  if (trimmed.startsWith("MC0:")) {
    const bytes = base64ToBytes(trimmed.slice(4));
    const text = new TextDecoder().decode(bytes);
    return JSON.parse(text);
  }

  throw new Error("Unrecognized sync code format.");
}
