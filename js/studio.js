import { clearOfflineWorkspaceSession, workspaceStorage, workspaceUser } from "./auth/user-workspace.js";
import { requireOnlyMe } from "./auth/only-me-guard.js";
import { supabase } from "./config/supabase.js";
import {
  applyBoardAppearance,
  BOARD_THEMES,
  BOARD_THEME_VALUES,
  getStoredBoardAppearance,
  isSoundEnabled,
  setSoundEnabled
} from "./board-appearance.js";
import {
  bestBoardAttempt,
  createChessGame,
  moveTextMatches,
  sanCandidates
} from "./board-tools.js";
import { InteractiveBoard } from "./interactive-board.js";
import { playSound } from "./sound.js";
import { buildNotifications, visibleNotifications } from "./notification-utils.js";
import {
  cacheEngineForOffline,
  ENGINE_PROFILE_KEYS,
  ENGINE_PROFILES,
  engineStoreStats,
  evalToWhitePercent,
  formatEvalScore,
  getEnginePrefs,
  isEngineCachedOffline,
  loadEngineStore,
  normalizeFenKey,
  saveEnginePrefs,
  saveEngineStore,
  StockfishController
} from "./engine.js";
import {
  createDeviceSyncPayload,
  decodeClipboardSyncCode,
  encodeClipboardSyncCode,
  getLastSyncMeta,
  mergeIncomingSyncPayload,
  setLastSyncMeta
} from "./offline-sync.js";
import { createTrainController } from "./studio-train.js";
import { createGamesController } from "./studio-games.js";
import { createMeController } from "./studio-me.js";

await requireOnlyMe();

if (!window.OpeningDB) {
  throw new Error("OpeningDB is not available. Ensure js/db.js loads before js/studio.js.");
}

const THEME_STORAGE_KEY = "gm_opening_tree_theme_v1";
const SELECTED_NODE_KEY = "gm_opening_tree_selected_node_v1";
const STUDY_DAYS_KEY = "mc_study_days_v1";
const NOTIF_STATE_KEY = "gm_notifications_state_v1";
const NOTIF_SETTINGS_KEY = "gm_notifications_settings_v1";

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>'"]/g, ch => (
    { "&": "&amp;", "<": "&lt;", ">": "&gt;", "'": "&#39;", '"': "&quot;" }[ch]
  ));
}

function cleanSan(moveText) {
  const candidates = sanCandidates(moveText);
  return candidates[0] || String(moveText || "").trim();
}

function formatStoredMove(moveNumber, color, san) {
  const num = Math.max(1, Number.parseInt(moveNumber, 10) || 1);
  return `${num}${color === "b" ? "..." : "."}${san}`;
}

function applyAppTheme(theme) {
  const clean = theme === "light" ? "light" : "dark";
  document.documentElement.dataset.theme = clean;
  localStorage.setItem(THEME_STORAGE_KEY, clean);
  const metaTheme = document.querySelector('meta[name="theme-color"]');
  if (metaTheme) metaTheme.setAttribute("content", clean === "light" ? "#f4f1ea" : "#0c1017");
  return clean;
}

function getAppTheme() {
  return localStorage.getItem(THEME_STORAGE_KEY) === "light" ? "light" : "dark";
}

// Initialize theme & board palette immediately
applyAppTheme(getAppTheme());
applyBoardAppearance(getStoredBoardAppearance());

const state = {
  activeTab: "build",
  selectedNodeId: workspaceStorage.getItem(SELECTED_NODE_KEY) || null,
  treeFilter: "",
  nodes: [],
  repairs: [],
  games: [],
  annotations: [],
  positions: [],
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

let lastUndoFn = null;
let toastTimer = null;

/* ---------- Toast + Undo ---------- */
function toast(html, undoFn = null) {
  const host = document.getElementById("mcToastHost");
  if (!host) return;
  host.innerHTML = "";
  window.clearTimeout(toastTimer);

  lastUndoFn = typeof undoFn === "function" ? undoFn : null;

  const box = document.createElement("div");
  box.className = "mc-toast";
  const label = document.createElement("span");
  label.innerHTML = html;
  box.appendChild(label);

  if (lastUndoFn) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "mc-toast-action";
    btn.textContent = "Undo";
    btn.addEventListener("click", () => {
      const fn = lastUndoFn;
      lastUndoFn = null;
      host.innerHTML = "";
      fn?.();
    });
    box.appendChild(btn);
  }

  host.appendChild(box);
  toastTimer = window.setTimeout(() => {
    box.remove();
  }, lastUndoFn ? 5500 : 2200);
}

/* ---------- Pop-up Sheet Manager ---------- */
const sheetBackdrop = document.getElementById("sheetBackdrop");
const sheetTitleEl = document.getElementById("sheetTitle");
const sheetBodyEl = document.getElementById("sheetBody");

function openSheet(title, renderFn) {
  sheetTitleEl.textContent = title;
  sheetBodyEl.innerHTML = "";
  renderFn(sheetBodyEl);
  sheetBackdrop.classList.add("is-open");
}

function closeSheet() {
  sheetBackdrop.classList.remove("is-open");
}

document.getElementById("sheetCloseBtn").addEventListener("click", closeSheet);
sheetBackdrop.addEventListener("click", e => {
  if (e.target === sheetBackdrop) closeSheet();
});

/* ---------- Sync Status & Coalesced Saves ---------- */
const syncPill = document.getElementById("syncStatusBtn");
const syncText = document.getElementById("syncStatusText");
let activeSaves = 0;
let nodeSaveRunning = false;
let nodeSaveQueued = false;

function setSyncState(mode, label) {
  syncPill.classList.toggle("is-saving", mode === "saving");
  syncPill.classList.toggle("is-offline", mode === "offline");
  syncPill.classList.toggle("is-manual", mode === "manual");
  syncText.textContent = label;
}

function refreshIdleSyncBadge() {
  if (activeSaves > 0 || nodeSaveRunning) return;
  if (window.OpeningDB.isOfflineLocalGuest?.() || window.OpeningDB.isManualSyncOnly?.()) {
    const pending = window.OpeningDB.pendingSyncSummary?.()?.count || 0;
    setSyncState("manual", pending > 0 ? `Local (${pending})` : "Local only");
    return;
  }
  if (navigator.onLine === false) {
    setSyncState("offline", "Saved locally");
    return;
  }
  setSyncState("ok", "Synced");
}

window.addEventListener("online", refreshIdleSyncBadge);
window.addEventListener("offline", refreshIdleSyncBadge);

async function saveCollection(_label, fn) {
  activeSaves += 1;
  setSyncState("saving", "Saving...");
  try {
    await fn();
    activeSaves = Math.max(0, activeSaves - 1);
    if (activeSaves === 0 && !nodeSaveRunning) {
      refreshIdleSyncBadge();
    }
  } catch (err) {
    activeSaves = Math.max(0, activeSaves - 1);
    console.warn("Save warning:", err);
    setSyncState("offline", "Saved locally");
  }
}

async function saveNodes() {
  if (nodeSaveRunning) {
    nodeSaveQueued = true;
    return;
  }
  nodeSaveRunning = true;
  setSyncState("saving", "Saving...");
  try {
    do {
      nodeSaveQueued = false;
      const snapshot = state.nodes.map(n => window.OpeningDB.normalizeNode(n));
      await window.OpeningDB.saveAllNodes(snapshot, { allowEmpty: true });
    } while (nodeSaveQueued);

    if (activeSaves === 0) {
      refreshIdleSyncBadge();
    }
  } catch (err) {
    console.warn("Node sync warning:", err);
    setSyncState("offline", "Saved locally");
  } finally {
    nodeSaveRunning = false;
  }
}

/* ---------- Study Streak Tracking ---------- */
function getStudyDays() {
  try {
    const raw = workspaceStorage.getItem(STUDY_DAYS_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function recordStudyDay() {
  const today = new Date().toISOString().slice(0, 10);
  const days = new Set(getStudyDays());
  days.add(today);
  const sorted = [...days].sort().slice(-120);
  workspaceStorage.setItem(STUDY_DAYS_KEY, JSON.stringify(sorted));
}

function getStreakDays() {
  const days = new Set(getStudyDays());
  if (!days.size) return 0;
  let streak = 0;
  const cursor = new Date();
  const todayKey = cursor.toISOString().slice(0, 10);
  const yesterdayKey = new Date(cursor.getTime() - 86400000).toISOString().slice(0, 10);
  if (!days.has(todayKey) && !days.has(yesterdayKey)) return 0;

  let offset = days.has(todayKey) ? 0 : 1;
  while (offset < 365) {
    const key = new Date(cursor.getTime() - offset * 86400000).toISOString().slice(0, 10);
    if (!days.has(key)) break;
    streak += 1;
    offset += 1;
  }
  return streak;
}

/* ---------- Tree Helpers ---------- */
function nodeById(id) {
  return state.nodes.find(n => n.id === id) || null;
}

function childrenOf(parentId = null) {
  return state.nodes.filter(n => (n.parent_id || null) === (parentId || null));
}

function pathNodesFor(node) {
  const path = [];
  let cur = node;
  const guard = new Set();
  while (cur && !guard.has(cur.id)) {
    guard.add(cur.id);
    path.unshift(cur);
    cur = cur.parent_id ? nodeById(cur.parent_id) : null;
  }
  return path;
}

function preferredContinuation(node) {
  const out = [];
  let cur = node;
  const guard = new Set();
  while (true) {
    const kids = childrenOf(cur ? cur.id : null);
    if (!kids.length) break;
    const next = kids.find(k => k.is_preferred) || kids[0];
    if (!next || guard.has(next.id)) break;
    guard.add(next.id);
    out.push(next);
    cur = next;
  }
  return out;
}

function collectSubtreeNodes(rootId) {
  const collected = [];
  const visit = id => {
    const n = nodeById(id);
    if (!n) return;
    collected.push(n);
    childrenOf(id).forEach(child => visit(child.id));
  };
  visit(rootId);
  return collected;
}

function setSelectedNodeId(id) {
  state.selectedNodeId = id || null;
  if (state.selectedNodeId) workspaceStorage.setItem(SELECTED_NODE_KEY, state.selectedNodeId);
  else workspaceStorage.removeItem(SELECTED_NODE_KEY);
}

/* ---------- Stockfish 18 Eval Bar & Engine Readout ---------- */
const evalToggleBtn = document.getElementById("evalToggleBtn");
const evalToggleText = document.getElementById("evalToggleText");
let latestBuildBestMove = null;

const engine = new StockfishController({
  onUpdate: snap => paintEvalSnapshot(snap),
  onStatus: (kind, msg) => {
    if (kind === "error") {
      toast(escapeHtml(msg));
    }
  }
});

/* ---------- Shared Context ---------- */
const ctx = {
  state,
  engine,
  escapeHtml,
  cleanSan,
  formatStoredMove,
  openSheet,
  closeSheet,
  toast,
  saveCollection,
  saveNodes,
  getStudyDays,
  recordStudyDay,
  getStreakDays,
  selectBuildNode(id) {
    setSelectedNodeId(id);
    renderBuild();
  },
  navigate(tab, options = {}) {
    switchTab(tab, options);
  },
  onBoardPositionChanged() {
    syncActiveBoardEval();
  },
  refreshBadges,
  updateContextTitle
};

const trainCtrl = createTrainController(ctx);
const gamesCtrl = createGamesController(ctx);
const meCtrl = createMeController(ctx);

/* ---------- BUILD TAB CONTROLLER ---------- */
const buildBoardEl = document.getElementById("buildBoard");
const buildStripEl = document.getElementById("buildMoveStrip");
const buildBranchesEl = document.getElementById("buildBranchesRow");
const pcTreeListEl = document.getElementById("pcTreeList");
const pcTreeFilterIn = document.getElementById("pcTreeFilter");
const chipExplain = document.getElementById("chipExplain");
const chipTags = document.getElementById("chipTags");
const chipMark = document.getElementById("chipMark");
const chipMore = document.getElementById("chipMore");

let buildGame = createChessGame("w");

const buildBoard = new InteractiveBoard(buildBoardEl, {
  interactive: true,
  coords: true,
  onMove: (from, to, promotion) => handleBuildMove(from, to, promotion),
  onFlip: () => syncActiveBoardEval()
});

function activeEvalTargets() {
  if (state.activeTab === "build") {
    return {
      tab: "build",
      board: buildBoard,
      fen: buildGame?.fen?.() || "",
      stageEl: document.getElementById("buildBoardStage"),
      barEl: document.getElementById("buildEvalBar"),
      readoutEl: document.getElementById("buildEngineBar"),
      scoreEl: document.getElementById("buildEngineScore"),
      depthEl: document.getElementById("buildEngineDepthBtn"),
      pvEl: document.getElementById("buildEnginePv"),
      playBtn: document.getElementById("buildPlayBestBtn")
    };
  }
  if (state.activeTab === "games") {
    return {
      tab: "games",
      board: gamesCtrl.board,
      fen: gamesCtrl.currentFen(),
      stageEl: document.getElementById("gamesBoardStage"),
      barEl: document.getElementById("gamesEvalBar"),
      readoutEl: document.getElementById("gamesEngineBar"),
      scoreEl: document.getElementById("gamesEngineScore"),
      depthEl: document.getElementById("gamesEngineDepthBtn"),
      pvEl: document.getElementById("gamesEnginePv"),
      playBtn: null
    };
  }
  if (state.activeTab === "train" && trainCtrl.isCardFinished()) {
    return {
      tab: "train",
      board: trainCtrl.board,
      fen: trainCtrl.currentFen(),
      stageEl: document.getElementById("trainBoardStage"),
      barEl: document.getElementById("trainEvalBar"),
      readoutEl: null,
      scoreEl: null,
      depthEl: null,
      pvEl: null,
      playBtn: null
    };
  }
  return null;
}

function hideAllEvalUi() {
  ["build", "train", "games"].forEach(prefix => {
    const stage = document.getElementById(`${prefix}BoardStage`);
    const bar = document.getElementById(`${prefix}EvalBar`);
    stage?.classList.remove("has-eval");
    if (bar) bar.hidden = true;
  });
  const bEng = document.getElementById("buildEngineBar");
  const gEng = document.getElementById("gamesEngineBar");
  if (bEng) bEng.hidden = true;
  if (gEng) gEng.hidden = true;
  buildBoard.setArrows([]);
  gamesCtrl.board.setArrows([]);
  trainCtrl.board.setArrows([]);
}

function updateTopEvalPill(prefs, snap = null) {
  if (!evalToggleBtn || !evalToggleText) return;
  evalToggleBtn.classList.toggle("is-live", Boolean(prefs.enabled));
  evalToggleBtn.classList.toggle("is-cached", Boolean(!prefs.enabled && snap));

  if (prefs.enabled) {
    const profile = ENGINE_PROFILES[prefs.profile] || ENGINE_PROFILES.balanced;
    evalToggleText.textContent = snap ? formatEvalScore(snap, true) : profile.short;
  } else if (snap) {
    evalToggleText.textContent = `${formatEvalScore(snap, true)}`;
  } else {
    evalToggleText.textContent = "Eval";
  }
}

function paintEvalSnapshot(snap) {
  const target = activeEvalTargets();
  const prefs = getEnginePrefs();
  if (!target || !snap) return;

  if (snap.fen && target.fen && normalizeFenKey(snap.fen) !== normalizeFenKey(target.fen)) {
    return;
  }

  target.stageEl?.classList.add("has-eval");
  if (target.barEl) {
    target.barEl.hidden = false;
    const flipped = target.board.orientation === "b";
    target.barEl.classList.toggle("is-flipped", flipped);

    const whitePct = evalToWhitePercent(snap);
    const fillEl = target.barEl.querySelector(".mc-eval-fill");
    const scoreLbl = target.barEl.querySelector(".mc-eval-score");
    if (fillEl) fillEl.style.height = `${whitePct.toFixed(1)}%`;

    if (scoreLbl) {
      const whiteAhead = whitePct >= 50;
      const putAtTop = flipped ? whiteAhead : !whiteAhead;
      scoreLbl.classList.toggle("is-top", putAtTop);
      scoreLbl.classList.toggle("is-dark-bg", !whiteAhead);
      scoreLbl.textContent = formatEvalScore(snap, true);
    }
  }

  if (target.readoutEl) {
    target.readoutEl.hidden = false;
    const whitePct = evalToWhitePercent(snap);
    if (target.scoreEl) {
      target.scoreEl.textContent = formatEvalScore(snap, false);
      target.scoreEl.classList.toggle("is-black", whitePct < 49.5);
    }
    if (target.depthEl) {
      const isCached = Boolean(snap.cached && !snap.live);
      target.depthEl.classList.toggle("is-thinking", Boolean(snap.running && !isCached));
      target.depthEl.classList.toggle("is-cached", isCached);
      if (isCached) {
        target.depthEl.textContent = `${snap.source || "PC"} d${snap.depth || 18}`;
      } else if (snap.terminal) {
        target.depthEl.textContent = snap.terminal === "checkmate" ? "Mate" : "Draw";
      } else {
        target.depthEl.textContent = snap.running ? `SF18 d${snap.depth}` : `SF18 d${snap.depth} ✓`;
      }
    }
    if (target.pvEl) {
      if (snap.terminal === "checkmate") {
        target.pvEl.textContent = snap.winner === "w" ? "Checkmate • White wins" : "Checkmate • Black wins";
      } else if (snap.terminal === "draw") {
        target.pvEl.textContent = "Drawn position";
      } else if (Array.isArray(snap.lines) && snap.lines.length > 1) {
        target.pvEl.textContent = snap.lines
          .slice(0, 3)
          .map(l => `${l.bestSan || ""} (${formatEvalScore(l, true)})`)
          .filter(Boolean)
          .join("  ·  ");
      } else if (snap.pvSan?.length) {
        target.pvEl.textContent = snap.pvSan.join(" ");
      } else {
        target.pvEl.textContent = snap.cached ? "Synced evaluation" : "Ready";
      }
    }
    if (target.playBtn) {
      if (snap.bestFrom && snap.bestTo && snap.bestSan) {
        latestBuildBestMove = {
          from: snap.bestFrom,
          to: snap.bestTo,
          promotion: snap.bestUci?.length > 4 ? snap.bestUci[4].toLowerCase() : "q",
          san: snap.bestSan
        };
        target.playBtn.hidden = false;
        target.playBtn.textContent = `+ ${snap.bestSan}`;
      } else {
        latestBuildBestMove = null;
        target.playBtn.hidden = true;
      }
    }
  }

  // Paint Best-Move SVG Arrows on the active board
  if (prefs.showArrow && (prefs.enabled || snap.cached)) {
    const arrows = [];
    if (snap.bestFrom && snap.bestTo) {
      arrows.push({ from: snap.bestFrom, to: snap.bestTo, color: "rgba(52, 199, 138, 0.86)" });
    }
    if (prefs.enabled && Array.isArray(snap.lines) && snap.lines.length > 1) {
      const second = snap.lines[1];
      if (second?.bestFrom && second?.bestTo && (second.bestFrom !== snap.bestFrom || second.bestTo !== snap.bestTo)) {
        arrows.push({ from: second.bestFrom, to: second.bestTo, color: "rgba(88, 185, 240, 0.48)" });
      }
    }
    target.board.setArrows(arrows);
  } else {
    target.board.setArrows([]);
  }

  updateTopEvalPill(prefs, snap);
}

function syncActiveBoardEval() {
  const prefs = getEnginePrefs();
  const target = activeEvalTargets();

  // Hide inactive tabs' eval bars
  ["build", "train", "games"].forEach(prefix => {
    if (!target || target.tab !== prefix) {
      document.getElementById(`${prefix}BoardStage`)?.classList.remove("has-eval");
      const bar = document.getElementById(`${prefix}EvalBar`);
      if (bar) bar.hidden = true;
    }
  });
  if (!target || target.tab !== "build") {
    const bEng = document.getElementById("buildEngineBar");
    if (bEng) bEng.hidden = true;
    buildBoard.setArrows([]);
  }
  if (!target || target.tab !== "games") {
    const gEng = document.getElementById("gamesEngineBar");
    if (gEng) gEng.hidden = true;
    gamesCtrl.board.setArrows([]);
  }
  if (!target || target.tab !== "train") {
    trainCtrl.board.setArrows([]);
  }

  if (!target || !target.fen) {
    engine.stop();
    updateTopEvalPill(prefs, null);
    return;
  }

  if (prefs.enabled) {
    target.stageEl?.classList.add("has-eval");
    if (target.barEl) {
      target.barEl.hidden = false;
      target.barEl.classList.toggle("is-flipped", target.board.orientation === "b");
    }
    if (target.readoutEl) {
      target.readoutEl.hidden = false;
    }
    updateTopEvalPill(prefs, null);
    engine.evaluateFen(target.fen).catch(() => {});
    return;
  }

  // Live engine is OFF: zero CPU & zero data, but display synced PC evaluation if available!
  engine.stop();
  if (prefs.showSavedWhenOff) {
    const saved = engine.getCachedPositionEval(target.fen) ||
      (target.tab === "games" ? gamesCtrl.currentPlySavedEval() : null);
    if (saved && (saved.cached || saved.terminal)) {
      if (!saved.terminal && !saved.cached) {
        hideAllEvalUi();
        updateTopEvalPill(prefs, null);
        return;
      }
      if (saved.cached) {
        paintEvalSnapshot(saved);
        return;
      }
    }
  }

  hideAllEvalUi();
  updateTopEvalPill(prefs, null);
}

function toggleLiveEvalBar() {
  const cur = getEnginePrefs();
  const next = saveEnginePrefs({ enabled: !cur.enabled });
  const profile = ENGINE_PROFILES[next.profile] || ENGINE_PROFILES.balanced;
  syncActiveBoardEval();
  toast(
    next.enabled
      ? `&#9889; Stockfish 18 Eval Bar <b>ON</b> (${escapeHtml(profile.label)})`
      : "Eval Bar live engine paused"
  );
}

function handleBuildMove(from, to, promotion = "q") {
  if (!buildGame) return;
  const fenParts = String(buildGame.fen()).split(" ");
  const moverColor = fenParts[1] === "b" ? "b" : "w";
  const moveNumber = Number.parseInt(fenParts[5] || "1", 10) || 1;

  const moved = buildGame.move({ from, to, promotion });
  if (!moved) return;

  const parentId = state.selectedNodeId || null;
  const siblings = childrenOf(parentId);
  const existing = siblings.find(child => moveTextMatches(child.move, moved.san));

  if (buildGame.in_check?.()) playSound("check");
  else playSound(moved.captured ? "capture" : "move");

  if (existing) {
    setSelectedNodeId(existing.id);
    renderBuild();
    return;
  }

  const created = window.OpeningDB.normalizeNode({
    id: crypto.randomUUID(),
    parent_id: parentId,
    move: formatStoredMove(moveNumber, moverColor, moved.san),
    title: "",
    explanation: "",
    highlight_kind: "",
    tags: [],
    is_preferred: false,
    exclude_from_training: false
  });

  state.nodes.push(created);
  setSelectedNodeId(created.id);
  renderBuild();
  refreshBadges();
  saveNodes();

  if (siblings.length > 0) {
    toast(`&#127807; New branch: <b>${escapeHtml(moved.san)}</b> saved`);
  } else {
    toast(`&#10003; <b>${escapeHtml(moved.san)}</b> saved`);
  }
}

function deleteSelectedBuildMove() {
  const cur = state.selectedNodeId ? nodeById(state.selectedNodeId) : null;
  if (!cur) return;

  const removedNodes = collectSubtreeNodes(cur.id).map(n => ({ ...n }));
  const removeIds = new Set(removedNodes.map(n => n.id));
  const parentId = cur.parent_id || null;

  state.nodes = state.nodes.filter(n => !removeIds.has(n.id));
  setSelectedNodeId(parentId);
  playSound("delete");
  renderBuild();
  refreshBadges();
  saveNodes();

  const extraCount = removedNodes.length - 1;
  const extraLabel = extraCount > 0 ? ` (+${extraCount} after)` : "";

  toast(`Deleted <b>${escapeHtml(cleanSan(cur.move))}</b>${extraLabel}`, () => {
    const existingIds = new Set(state.nodes.map(n => n.id));
    removedNodes.forEach(n => {
      if (!existingIds.has(n.id)) state.nodes.push(n);
    });
    setSelectedNodeId(cur.id);
    renderBuild();
    refreshBadges();
    saveNodes();
    toast(`Restored <b>${escapeHtml(cleanSan(cur.move))}</b>`);
  });
}

function stepBuildPrev() {
  const cur = state.selectedNodeId ? nodeById(state.selectedNodeId) : null;
  if (!cur) return;
  setSelectedNodeId(cur.parent_id || null);
  renderBuild();
}

function stepBuildNext() {
  const kids = childrenOf(state.selectedNodeId || null);
  if (!kids.length) return;
  const next = kids.find(k => k.is_preferred) || kids[0];
  setSelectedNodeId(next.id);
  playSound("move");
  renderBuild();
}

function stepBuildStart() {
  setSelectedNodeId(null);
  renderBuild();
}

function activeLineTitle(path) {
  for (let i = path.length - 1; i >= 0; i -= 1) {
    if (path[i].title) return path[i].title;
  }
  if (path[0]) return `${path[0].move} Repertoire`;
  const roots = childrenOf(null);
  if (roots[0]?.title) return roots[0].title;
  return "New Opening";
}

function renderBuild() {
  if (state.selectedNodeId && !nodeById(state.selectedNodeId)) {
    setSelectedNodeId(null);
  }

  const cur = state.selectedNodeId ? nodeById(state.selectedNodeId) : null;
  const path = cur ? pathNodesFor(cur) : [];
  const attempt = bestBoardAttempt(path);
  buildGame = attempt?.game || createChessGame("w");
  buildBoard.render(buildGame, attempt?.lastMove || null);

  // Move Strip (path + dimmed continuation)
  const ahead = preferredContinuation(cur);
  const fullLine = [...path, ...ahead];
  buildStripEl.innerHTML = "";

  if (!fullLine.length) {
    buildStripEl.innerHTML = `<span class="mc-strip-empty">Start position — move any piece on the board to notate.</span>`;
  } else {
    fullLine.forEach((node, idx) => {
      const isBlack = /\.\.\./.test(node.move);
      const moveNoMatch = String(node.move).match(/^(\d+)/);
      const moveNo = moveNoMatch ? moveNoMatch[1] : String(Math.floor(idx / 2) + 1);

      if (!isBlack || idx === 0) {
        const numEl = document.createElement("span");
        numEl.className = "mc-mv-num";
        numEl.textContent = isBlack ? `${moveNo}...` : `${moveNo}.`;
        buildStripEl.appendChild(numEl);
      }

      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `mc-mv-btn${node.id === state.selectedNodeId ? " is-current" : ""}${idx >= path.length ? " is-ahead" : ""}`;
      const markSuffix =
        node.highlight_kind === "brilliant" ? "!!"
          : node.highlight_kind === "great" ? "!"
            : node.highlight_kind === "blunder" ? "??"
              : "";
      btn.textContent = `${cleanSan(node.move)}${markSuffix}${node.is_preferred ? " ★" : ""}${node.exclude_from_training ? " ⦸" : ""}`;

      if (node.explanation || node.title) {
        const dot = document.createElement("i");
        dot.className = "mc-mv-dot";
        btn.appendChild(dot);
      }

      btn.addEventListener("click", () => {
        setSelectedNodeId(node.id);
        playSound("move");
        renderBuild();
      });
      buildStripEl.appendChild(btn);
    });

    const curBtn = buildStripEl.querySelector(".is-current");
    if (curBtn) {
      buildStripEl.scrollLeft = curBtn.offsetLeft - buildStripEl.clientWidth / 2 + curBtn.clientWidth / 2;
    }
  }

  // Branch Pills (show whenever there are saved moves from this position)
  const nextKids = childrenOf(state.selectedNodeId || null);
  buildBranchesEl.innerHTML = "";
  if (nextKids.length > 0) {
    const lbl = document.createElement("span");
    lbl.style.cssText = "font-size:12px;color:var(--muted);flex:none";
    lbl.textContent = nextKids.length > 1 ? "Branches:" : "Next:";
    buildBranchesEl.appendChild(lbl);

    nextKids.forEach(kid => {
      const pill = document.createElement("button");
      pill.type = "button";
      pill.className = "mc-branch-pill";
      pill.textContent = `${cleanSan(kid.move)}${kid.is_preferred ? " ★" : ""}`;
      pill.addEventListener("click", () => {
        setSelectedNodeId(kid.id);
        playSound("move");
        renderBuild();
      });
      buildBranchesEl.appendChild(pill);
    });
  }

  // Tap-to-Reveal Chips state
  const hasNode = Boolean(cur);
  chipExplain.disabled = !hasNode;
  chipTags.disabled = !hasNode;
  chipMark.disabled = !hasNode;
  document.getElementById("btnBuildDelete").disabled = !hasNode;
  document.getElementById("btnBuildPrev").disabled = !hasNode;
  document.getElementById("btnBuildStart").disabled = !hasNode;
  document.getElementById("btnBuildNext").disabled = nextKids.length === 0;

  chipExplain.classList.toggle("is-on", Boolean(cur && (cur.explanation || cur.title)));
  document.getElementById("chipExplainLabel").textContent = cur?.explanation ? "Note ✓" : "Explain";

  const tagCount = cur?.tags?.length || 0;
  chipTags.classList.toggle("is-on", tagCount > 0);
  document.getElementById("chipTagsLabel").textContent = tagCount > 0 ? `Tags (${tagCount})` : "Tags";

  chipMark.classList.toggle("is-on", Boolean(cur && (cur.is_preferred || cur.highlight_kind || cur.exclude_from_training)));
  document.getElementById("chipMarkLabel").textContent = cur?.is_preferred ? "Main ★" : "Mark";

  renderTreeInto(pcTreeListEl, state.treeFilter);
  updateContextTitle();
  if (state.activeTab === "build") {
    syncActiveBoardEval();
  }
}

function renderTreeInto(container, filterQuery = "", onPick = null) {
  if (!container) return;
  const q = String(filterQuery || "").trim().toLowerCase();

  if (!state.nodes.length) {
    container.innerHTML = `<div style="padding:16px;color:var(--muted);font-size:13px">Your tree is empty. Drag a piece on the board to add move 1!</div>`;
    return;
  }

  const rows = [];
  const walk = (parentId, depth) => {
    const kids = childrenOf(parentId);
    kids.forEach(node => {
      const hay = [node.move, node.title, node.explanation, ...(node.tags || [])].join(" ").toLowerCase();
      if (!q || hay.includes(q)) {
        rows.push({ node, depth: q ? 0 : depth });
      }
      walk(node.id, depth + 1);
    });
  };
  walk(null, 0);

  if (!rows.length) {
    container.innerHTML = `<div style="padding:14px;color:var(--muted);font-size:13px">No moves match "${escapeHtml(filterQuery)}".</div>`;
    return;
  }

  container.innerHTML = rows.map(({ node, depth }) => {
    const indent = Math.min(depth * 14, 140);
    const active = node.id === state.selectedNodeId;
    const mark =
      node.highlight_kind === "brilliant" ? "!!"
        : node.highlight_kind === "great" ? "!"
          : node.highlight_kind === "blunder" ? "??"
            : "";
    return `
      <button type="button" class="mc-tree-node${active ? " is-current" : ""}" style="padding-left:${8 + indent}px" data-tree-id="${escapeHtml(node.id)}">
        <span class="mc-tree-san">${escapeHtml(node.move)}${mark}</span>
        ${node.title ? `<span class="mc-tree-title">${escapeHtml(node.title)}</span>` : ""}
        <span class="mc-tree-badges">
          ${node.is_preferred ? `<span title="Main line" style="color:var(--accent)">&#9733;</span>` : ""}
          ${node.explanation ? `<span title="Has note" style="color:var(--info)">&#128161;</span>` : ""}
          ${node.exclude_from_training ? `<span title="Excluded from training" style="color:var(--muted)">&#10680;</span>` : ""}
        </span>
      </button>
    `;
  }).join("");

  container.querySelectorAll("[data-tree-id]").forEach(btn => {
    btn.addEventListener("click", () => {
      setSelectedNodeId(btn.dataset.treeId);
      playSound("move");
      renderBuild();
      onPick?.();
    });
  });

  const activeEl = container.querySelector(".is-current");
  if (activeEl && !q) {
    activeEl.scrollIntoView({ block: "nearest" });
  }
}

/* ---------- Build Pop-up Sheets ---------- */
function openExplainSheet() {
  const cur = state.selectedNodeId ? nodeById(state.selectedNodeId) : null;
  if (!cur) return;

  openSheet(`Explain ${cur.move}`, body => {
    body.innerHTML = `
      <label class="mc-field">
        <span class="mc-label">Line or variation name (optional)</span>
        <input id="expTitleIn" class="mc-input" placeholder="e.g. Italian Game, Greco Gambit..." value="${escapeHtml(cur.title)}" />
      </label>
      <label class="mc-field">
        <span class="mc-label">Why this move?</span>
        <textarea id="expNoteIn" class="mc-textarea" placeholder="Key idea, target square, or trap to remember...">${escapeHtml(cur.explanation)}</textarea>
      </label>
      <div style="display:flex;justify-content:flex-end;gap:8px">
        <button id="expSaveBtn" class="mc-btn is-primary" type="button">Save note</button>
      </div>
    `;

    const saveBtn = body.querySelector("#expSaveBtn");
    saveBtn.addEventListener("click", () => {
      cur.title = body.querySelector("#expTitleIn").value.trim();
      cur.explanation = body.querySelector("#expNoteIn").value.trim();
      closeSheet();
      renderBuild();
      saveNodes();
      toast("Move explanation saved");
    });

    window.setTimeout(() => body.querySelector("#expNoteIn")?.focus(), 120);
  });
}

function collectKnownTags() {
  const counts = new Map();
  const defaults = ["Main line", "Tactical", "Trap", "Sideline", "Gambit", "Positional"];
  defaults.forEach(t => counts.set(t, 1));
  state.nodes.forEach(n => {
    (n.tags || []).forEach(t => {
      if (t && !/^\d{4}-\d{2}-\d{2}$/.test(t)) {
        counts.set(t, (counts.get(t) || 0) + 1);
      }
    });
  });
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 18)
    .map(([tag]) => tag);
}

function openTagsSheet() {
  const cur = state.selectedNodeId ? nodeById(state.selectedNodeId) : null;
  if (!cur) return;

  openSheet(`Tags for ${cur.move}`, body => {
    const paint = () => {
      const activeSet = new Set(cur.tags || []);
      const pool = [...new Set([...activeSet, ...collectKnownTags()])];

      body.innerHTML = `
        <div style="display:flex;flex-wrap:wrap;gap:7px" id="tagChipWrap">
          ${pool.map(tag => `
            <button type="button" class="mc-chip${activeSet.has(tag) ? " is-on" : ""}" data-tag-val="${escapeHtml(tag)}">
              ${escapeHtml(tag)}
            </button>
          `).join("")}
        </div>
        <div style="display:flex;gap:8px;margin-top:4px">
          <input id="customTagIn" class="mc-input" placeholder="Add new tag..." />
          <button id="addCustomTagBtn" class="mc-btn" type="button">Add</button>
        </div>
      `;

      body.querySelectorAll("[data-tag-val]").forEach(btn => {
        btn.addEventListener("click", () => {
          const val = btn.dataset.tagVal;
          if (activeSet.has(val)) cur.tags = (cur.tags || []).filter(t => t !== val);
          else cur.tags = [...(cur.tags || []), val];
          renderBuild();
          saveNodes();
          paint();
        });
      });

      const addCustom = () => {
        const val = body.querySelector("#customTagIn").value.trim();
        if (!val) return;
        if (!(cur.tags || []).includes(val)) {
          cur.tags = [...(cur.tags || []), val];
          renderBuild();
          saveNodes();
          paint();
        }
      };

      body.querySelector("#addCustomTagBtn").addEventListener("click", addCustom);
      body.querySelector("#customTagIn").addEventListener("keydown", e => {
        if (e.key === "Enter") { e.preventDefault(); addCustom(); }
      });
    };

    paint();
  });
}

function openMarkSheet() {
  const cur = state.selectedNodeId ? nodeById(state.selectedNodeId) : null;
  if (!cur) return;

  openSheet(`Mark ${cur.move}`, body => {
    const paint = () => {
      const highlights = [
        ["", "Normal"],
        ["brilliant", "!! Brilliant"],
        ["great", "! Great move"],
        ["blunder", "?? Blunder / trap"]
      ];
      body.innerHTML = `
        <button id="mkPreferredBtn" type="button" class="mc-chip${cur.is_preferred ? " is-on" : ""}" style="width:100%;justify-content:space-between;border-radius:12px;padding:11px 14px">
          <span>&#9733; Main line (preferred repertoire move)</span>
          <strong>${cur.is_preferred ? "On" : "Off"}</strong>
        </button>

        <div class="mc-field">
          <span class="mc-label">Move annotation</span>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:7px">
            ${highlights.map(([val, label]) => `
              <button type="button" class="mc-chip${cur.highlight_kind === val ? " is-on" : ""}" style="justify-content:center;border-radius:11px" data-hl="${val}">
                ${label}
              </button>
            `).join("")}
          </div>
        </div>

        <button id="mkTrainBtn" type="button" class="mc-chip${!cur.exclude_from_training ? " is-on" : ""}" style="width:100%;justify-content:space-between;border-radius:12px;padding:11px 14px">
          <span>&#127919; Include this move in Training</span>
          <strong>${!cur.exclude_from_training ? "Yes" : "Skipped"}</strong>
        </button>
      `;

      body.querySelector("#mkPreferredBtn").addEventListener("click", () => {
        cur.is_preferred = !cur.is_preferred;
        renderBuild();
        saveNodes();
        paint();
      });

      body.querySelectorAll("[data-hl]").forEach(btn => {
        btn.addEventListener("click", () => {
          cur.highlight_kind = btn.dataset.hl;
          renderBuild();
          saveNodes();
          paint();
        });
      });

      body.querySelector("#mkTrainBtn").addEventListener("click", () => {
        cur.exclude_from_training = !cur.exclude_from_training;
        cur.is_practice_card = !cur.exclude_from_training;
        renderBuild();
        refreshBadges();
        saveNodes();
        paint();
      });
    };

    paint();
  });
}

function openMobileTreeSheet() {
  openSheet("Repertoire tree", body => {
    body.innerHTML = `
      <div style="display:flex;gap:8px">
        <input id="mobTreeSearch" class="mc-input" type="search" placeholder="Search move or variation..." />
        <button id="mobNewRootBtn" class="mc-btn is-small" type="button" style="white-space:nowrap">+ Root</button>
      </div>
      <div id="mobTreeBox" class="mc-tree-box" style="max-height:56dvh"></div>
    `;

    const box = body.querySelector("#mobTreeBox");
    const searchIn = body.querySelector("#mobTreeSearch");
    renderTreeInto(box, "", () => closeSheet());

    searchIn.addEventListener("input", () => {
      renderTreeInto(box, searchIn.value, () => closeSheet());
    });

    body.querySelector("#mobNewRootBtn").addEventListener("click", () => {
      setSelectedNodeId(null);
      closeSheet();
      renderBuild();
      toast("Ready at start position — play move 1 on the board");
    });
  });
}

function openMoreSheet() {
  const cur = state.selectedNodeId ? nodeById(state.selectedNodeId) : null;
  const path = cur ? pathNodesFor(cur) : [];

  openSheet("More actions", body => {
    const actions = [
      {
        id: "actTrainHere",
        label: "&#127919; Train from this position",
        run: () => {
          closeSheet();
          switchTab("train", { fromNodeId: cur?.id || null });
        }
      },
      {
        id: "actCopyPgn",
        label: "&#128203; Copy current line PGN",
        disabled: !path.length,
        run: async () => {
          const text = path.map(n => n.move).join(" ");
          try {
            await navigator.clipboard.writeText(text);
            closeSheet();
            toast("Copied line to clipboard");
          } catch {
            closeSheet();
            toast(escapeHtml(text));
          }
        }
      },
      {
        id: "actNewRoot",
        label: "&#65291; Start new root opening",
        run: () => {
          setSelectedNodeId(null);
          closeSheet();
          renderBuild();
          toast("Start position ready — play move 1 on the board");
        }
      },
      {
        id: "actFlip",
        label: "&#8645; Flip board",
        run: () => {
          buildBoard.flip();
          closeSheet();
        }
      }
    ];

    if (cur) {
      actions.push({
        id: "actDeleteBranch",
        label: `&#128465; Delete ${escapeHtml(cleanSan(cur.move))} &amp; moves after it`,
        danger: true,
        run: () => {
          closeSheet();
          deleteSelectedBuildMove();
        }
      });
    }

    actions.forEach(a => {
      const btn = document.createElement("button");
      btn.id = a.id;
      btn.type = "button";
      btn.disabled = Boolean(a.disabled);
      btn.className = `mc-list-item${a.danger ? " is-danger" : ""}`;
      btn.style.cssText = `width:100%;text-align:left;font-weight:650;${a.danger ? "color:var(--danger)" : ""}`;
      btn.innerHTML = `<span>${a.label}</span>`;
      btn.addEventListener("click", a.run);
      body.appendChild(btn);
    });
  });
}

/* ---------- Context Switcher (Top Bar Title) ---------- */
function updateContextTitle() {
  const titleEl = document.getElementById("contextTitle");
  if (!titleEl) return;

  if (state.activeTab === "build") {
    const cur = state.selectedNodeId ? nodeById(state.selectedNodeId) : null;
    const path = cur ? pathNodesFor(cur) : [];
    titleEl.textContent = activeLineTitle(path);
  } else if (state.activeTab === "train") {
    titleEl.textContent = "Train";
  } else if (state.activeTab === "games") {
    titleEl.textContent = gamesCtrl.currentTitle();
  } else {
    titleEl.textContent = "MoveCraft";
  }
}

document.getElementById("contextSwitchBtn").addEventListener("click", () => {
  if (state.activeTab === "games") {
    gamesCtrl.openPicker();
    return;
  }
  if (state.activeTab === "train") {
    document.getElementById("trainQueueBtn").click();
    return;
  }

  // On Build or Me: quick root opening switcher + tree launcher
  openSheet("Switch opening", body => {
    const roots = childrenOf(null);
    if (roots.length) {
      roots.forEach(r => {
        const subCount = collectSubtreeNodes(r.id).length;
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "mc-list-item";
        btn.style.cssText = "width:100%;text-align:left";
        btn.innerHTML = `
          <div class="mc-list-item-main">
            <div class="mc-list-item-title">${escapeHtml(r.title || r.move)}</div>
            <div class="mc-list-item-sub">${escapeHtml(r.move)} • ${subCount} move${subCount === 1 ? "" : "s"}</div>
          </div>
        `;
        btn.addEventListener("click", () => {
          setSelectedNodeId(r.id);
          closeSheet();
          switchTab("build");
          renderBuild();
        });
        body.appendChild(btn);
      });
    }

    const row = document.createElement("div");
    row.style.cssText = "display:flex;gap:8px;flex-wrap:wrap;padding-top:4px";
    row.innerHTML = `
      <button id="swNewRoot" class="mc-btn is-primary" type="button">+ New root opening</button>
      <button id="swBrowseTree" class="mc-btn" type="button">Browse full tree</button>
    `;
    row.querySelector("#swNewRoot").addEventListener("click", () => {
      setSelectedNodeId(null);
      closeSheet();
      switchTab("build");
      renderBuild();
      toast("Start position ready — play move 1 on the board");
    });
    row.querySelector("#swBrowseTree").addEventListener("click", () => {
      closeSheet();
      switchTab("build");
      openMobileTreeSheet();
    });
    body.appendChild(row);
  });
});

/* ---------- Global Search Sheet ---------- */
function openSearchSheet() {
  openSheet("Search workspace", body => {
    body.innerHTML = `
      <input id="globalSearchIn" class="mc-input" type="search" placeholder="Search openings, moves, games, positions, notes..." />
      <div id="globalSearchResults" style="display:flex;flex-direction:column;gap:6px;max-height:56dvh;overflow-y:auto"></div>
    `;

    const input = body.querySelector("#globalSearchIn");
    const resultsEl = body.querySelector("#globalSearchResults");

    const runSearch = () => {
      const q = input.value.trim().toLowerCase();
      const hits = [];

      state.nodes.forEach(n => {
        const hay = [n.move, n.title, n.explanation, ...(n.tags || [])].join(" ").toLowerCase();
        if (!q || hay.includes(q)) {
          hits.push({
            label: n.title ? `${n.move} • ${n.title}` : n.move,
            sub: n.explanation || (n.tags || []).join(", ") || "Opening move",
            go: () => {
              setSelectedNodeId(n.id);
              closeSheet();
              switchTab("build");
              renderBuild();
            }
          });
        }
      });

      state.positions.forEach(p => {
        const hay = [p.title, p.lesson, p.best_human_move, ...(p.tags || [])].join(" ").toLowerCase();
        if (!q || hay.includes(q)) {
          hits.push({
            label: p.title || "Saved position",
            sub: `Position • ${p.best_human_move || p.position_type}`,
            go: () => {
              closeSheet();
              switchTab("games", { subMode: "positions", id: p.id });
            }
          });
        }
      });

      state.games.forEach(g => {
        const hay = [g.event, g.white_player, g.black_player, g.opening_name].join(" ").toLowerCase();
        if (!q || hay.includes(q)) {
          hits.push({
            label: g.event || `${g.white_player || "White"} vs ${g.black_player || "Black"}`,
            sub: `Game • ${g.result || "*"}`,
            go: () => {
              closeSheet();
              switchTab("games", { subMode: "games", id: g.id });
            }
          });
        }
      });

      resultsEl.innerHTML = "";
      const slice = hits.slice(0, 24);
      if (!slice.length) {
        resultsEl.innerHTML = `<div style="padding:10px;color:var(--muted);font-size:13px">No matching items.</div>`;
        return;
      }

      slice.forEach(h => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "mc-list-item";
        btn.style.cssText = "width:100%;text-align:left";
        btn.innerHTML = `
          <div class="mc-list-item-main">
            <div class="mc-list-item-title">${escapeHtml(h.label)}</div>
            <div class="mc-list-item-sub">${escapeHtml(h.sub)}</div>
          </div>
        `;
        btn.addEventListener("click", h.go);
        resultsEl.appendChild(btn);
      });
    };

    input.addEventListener("input", runSearch);
    runSearch();
    window.setTimeout(() => input.focus(), 80);
  });
}

/* ---------- Study Alerts Sheet ---------- */
function currentVisibleAlerts() {
  try {
    const nState = JSON.parse(workspaceStorage.getItem(NOTIF_STATE_KEY) || "{}") || {};
    const nSettings = JSON.parse(workspaceStorage.getItem(NOTIF_SETTINGS_KEY) || "{}") || {};
    const all = buildNotifications({
      reminders: state.reminders,
      goals: state.goals,
      reviewItems: state.reviewItems,
      nodes: state.nodes,
      positions: state.positions,
      repairs: state.repairs,
      events: state.tournamentNotes
    });
    return { all, visible: visibleNotifications(all, nState, nSettings), nState };
  } catch {
    return { all: [], visible: [], nState: {} };
  }
}

function openAlertsSheet() {
  openSheet("Study alerts", body => {
    const paint = () => {
      const { visible, nState } = currentVisibleAlerts();
      body.innerHTML = "";

      if (!visible.length) {
        body.innerHTML = `<p style="margin:0;color:var(--muted)">You're all caught up! Due reviews, reminders, and upcoming tournaments appear here.</p>`;
        return;
      }

      visible.forEach(item => {
        const card = document.createElement("div");
        card.className = "mc-list-item";
        card.style.flexDirection = "column";
        card.style.alignItems = "stretch";
        card.innerHTML = `
          <div>
            <div class="mc-list-item-title">${escapeHtml(item.title)}</div>
            <div class="mc-list-item-sub">${escapeHtml(item.detail)}</div>
          </div>
          <div style="display:flex;gap:6px;margin-top:6px">
            <button class="mc-btn is-small is-primary" type="button" data-al-open="1">${escapeHtml(item.action?.label || "Open")}</button>
            <button class="mc-btn is-small" type="button" data-al-snooze="1">Snooze 1d</button>
            <button class="mc-btn is-small" type="button" data-al-dismiss="1">Dismiss</button>
          </div>
        `;

        card.querySelector("[data-al-open]").addEventListener("click", () => {
          nState[item.id] = { ...nState[item.id], read: true };
          workspaceStorage.setItem(NOTIF_STATE_KEY, JSON.stringify(nState));
          closeSheet();
          refreshBadges();
          if (item.action?.type === "review" || item.action?.type === "repair") {
            switchTab("train");
          } else {
            switchTab("me");
          }
        });

        card.querySelector("[data-al-snooze]").addEventListener("click", () => {
          nState[item.id] = { ...nState[item.id], snoozedUntil: new Date(Date.now() + 86400000).toISOString() };
          workspaceStorage.setItem(NOTIF_STATE_KEY, JSON.stringify(nState));
          refreshBadges();
          paint();
        });

        card.querySelector("[data-al-dismiss]").addEventListener("click", () => {
          nState[item.id] = { ...nState[item.id], dismissed: true };
          workspaceStorage.setItem(NOTIF_STATE_KEY, JSON.stringify(nState));
          refreshBadges();
          paint();
        });

        body.appendChild(card);
      });
    };

    paint();
  });
}

/* ---------- Persist Merged Workspace State ---------- */
async function persistMergedWorkspace({ mergedState, mergedEngineStore, mergedStudyDays }) {
  state.nodes = mergedState.nodes;
  state.games = mergedState.games;
  state.annotations = mergedState.annotations;
  state.positions = mergedState.positions;
  state.repairs = mergedState.repairs;
  state.mistakes = mergedState.mistakes;
  state.reviewItems = mergedState.reviewItems;
  state.repairAttempts = mergedState.repairAttempts;
  state.supportCards = mergedState.supportCards;
  state.goals = mergedState.goals;
  state.reminders = mergedState.reminders;
  state.books = mergedState.books;
  state.bookNotes = mergedState.bookNotes;
  state.tournamentNotes = mergedState.tournamentNotes;
  state.quickIdeas = mergedState.quickIdeas;

  if (mergedEngineStore) {
    saveEngineStore(mergedEngineStore);
  }
  if (Array.isArray(mergedStudyDays) && mergedStudyDays.length) {
    workspaceStorage.setItem(STUDY_DAYS_KEY, JSON.stringify(mergedStudyDays));
  }

  await window.OpeningDB.saveAllNodes(state.nodes, { allowEmpty: true });
  await Promise.all([
    window.OpeningDB.saveAllRepairItems(state.repairs, { allowEmpty: true }),
    window.OpeningDB.saveAllGames(state.games, { allowEmpty: true }),
    window.OpeningDB.saveAllGameAnnotations(state.annotations, { allowEmpty: true }),
    window.OpeningDB.saveAllPositions(state.positions, { allowEmpty: true }),
    window.OpeningDB.saveAllMistakes(state.mistakes, { allowEmpty: true }),
    window.OpeningDB.saveAllReviewItems(state.reviewItems, { allowEmpty: true }),
    window.OpeningDB.saveAllRepairAttempts(state.repairAttempts, { allowEmpty: true }),
    window.OpeningDB.saveAllSupportCards(state.supportCards, { allowEmpty: true }),
    window.OpeningDB.saveAllGoals(state.goals, { allowEmpty: true }),
    window.OpeningDB.saveAllAppReminders(state.reminders, { allowEmpty: true }),
    window.OpeningDB.saveAllBooks(state.books, { allowEmpty: true }),
    window.OpeningDB.saveAllBookNotes(state.bookNotes, { allowEmpty: true }),
    window.OpeningDB.saveAllTournamentNotes(state.tournamentNotes, { allowEmpty: true }),
    window.OpeningDB.saveAllQuickIdeas(state.quickIdeas, { allowEmpty: true })
  ]);

  renderBuild();
  trainCtrl.refresh();
  gamesCtrl.refresh();
  meCtrl.refresh();
  refreshBadges();
  syncActiveBoardEval();
  refreshIdleSyncBadge();
}

function downloadJsonBlob(filename, payload) {
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = filename;
  link.click();
  URL.revokeObjectURL(link.href);
}

function exportDeviceSyncFile(mode = "full") {
  const payload = createDeviceSyncPayload({
    state,
    engineStore: loadEngineStore(),
    studyDays: getStudyDays(),
    boardSettings: getStoredBoardAppearance(),
    mode
  });
  const stamp = new Date().toISOString().slice(0, 10);
  const suffix = mode === "evals_only" ? "pc-evals" : "sync";
  downloadJsonBlob(`movecraft-${suffix}-${stamp}.json`, payload);
  setLastSyncMeta(workspaceStorage, {
    method: mode === "evals_only" ? "Exported PC eval pack" : "Exported offline sync file"
  });
  toast(mode === "evals_only" ? "PC evaluations pack downloaded" : "Offline sync file downloaded");
}

async function applySmartSyncMerge(incomingRaw, methodLabel = "Offline sync file") {
  const result = mergeIncomingSyncPayload({
    state,
    engineStore: loadEngineStore(),
    studyDays: getStudyDays(),
    incoming: incomingRaw,
    db: window.OpeningDB
  });
  await persistMergedWorkspace(result);
  setLastSyncMeta(workspaceStorage, { method: methodLabel });

  const s = result.summary;
  const parts = [];
  if (s.addedNodes > 0) parts.push(`+${s.addedNodes} moves`);
  if (s.addedGames > 0) parts.push(`+${s.addedGames} games`);
  if (s.mergedGameReports > 0) parts.push(`${s.mergedGameReports} game evals`);
  if (s.mergedPositionEvals > 0) parts.push(`${s.mergedPositionEvals} pos evals`);
  const summaryTxt = parts.length ? parts.join(", ") : "All devices up to date";
  toast(`&#10003; Synced: <b>${escapeHtml(summaryTxt)}</b>`);
}

async function runSmartCloudDeviceSync() {
  if (navigator.onLine === false) {
    toast("You're offline — use Export / Merge Sync File in Advanced Settings for zero-data sync!");
    return;
  }
  await saveCollection("Cloud Sync", async () => {
    await window.OpeningDB.runForcedOnlineSync(async () => {
      const remote = await window.OpeningDB.fetchRemoteSnapshot();
      const result = mergeIncomingSyncPayload({
        state,
        engineStore: loadEngineStore(),
        studyDays: getStudyDays(),
        incoming: remote,
        db: window.OpeningDB
      });
      await persistMergedWorkspace(result);
      await window.OpeningDB.commitAllChanges();
      setLastSyncMeta(workspaceStorage, { method: "Cloud smart sync" });
    });
  });
  refreshIdleSyncBadge();
  toast("&#9729; All devices synced &amp; merged");
}

/* ---------- Settings & Advanced Settings Sheet ---------- */
function exportFullBackup() {
  const payload = {
    version: 9,
    exported_at: new Date().toISOString(),
    nodes: state.nodes,
    repairs: state.repairs,
    games: state.games,
    game_annotations: state.annotations,
    positions: state.positions,
    mistakes: state.mistakes,
    review_items: state.reviewItems,
    repair_attempts: state.repairAttempts,
    support_cards: state.supportCards,
    goals: state.goals,
    app_reminders: state.reminders,
    books: state.books,
    book_notes: state.bookNotes,
    tournament_notes: state.tournamentNotes,
    quick_ideas: state.quickIdeas,
    engine_evals: loadEngineStore(),
    study_days: getStudyDays(),
    board_settings: getStoredBoardAppearance()
  };

  downloadJsonBlob(`movecraft-backup-${new Date().toISOString().slice(0, 10)}.json`, payload);
  toast("Full backup downloaded");
}

async function importBackupObject(raw) {
  const incomingNodes = Array.isArray(raw) ? raw : Array.isArray(raw?.nodes) ? raw.nodes : null;
  if (incomingNodes) {
    state.nodes = incomingNodes.map(n => window.OpeningDB.normalizeNode(n));
    await window.OpeningDB.saveAllNodes(state.nodes, { allowEmpty: true });
  }
  if (Array.isArray(raw?.repairs)) {
    state.repairs = raw.repairs.map(r => window.OpeningDB.normalizeRepairItem(r));
    await window.OpeningDB.saveAllRepairItems(state.repairs, { allowEmpty: true });
  }
  if (Array.isArray(raw?.games)) {
    state.games = raw.games.map(g => window.OpeningDB.normalizeGame(g));
    await window.OpeningDB.saveAllGames(state.games, { allowEmpty: true });
  }
  if (Array.isArray(raw?.game_annotations)) {
    state.annotations = raw.game_annotations.map(a => window.OpeningDB.normalizeGameAnnotation(a));
    await window.OpeningDB.saveAllGameAnnotations(state.annotations, { allowEmpty: true });
  }
  if (Array.isArray(raw?.positions)) {
    state.positions = raw.positions.map(p => window.OpeningDB.normalizePosition(p));
    await window.OpeningDB.saveAllPositions(state.positions, { allowEmpty: true });
  }
  if (Array.isArray(raw?.mistakes)) {
    state.mistakes = raw.mistakes.map(m => window.OpeningDB.normalizeMistake(m));
    await window.OpeningDB.saveAllMistakes(state.mistakes, { allowEmpty: true });
  }
  if (Array.isArray(raw?.review_items)) {
    state.reviewItems = raw.review_items.map(r => window.OpeningDB.normalizeReviewItem(r));
    await window.OpeningDB.saveAllReviewItems(state.reviewItems, { allowEmpty: true });
  }
  if (Array.isArray(raw?.support_cards)) {
    state.supportCards = raw.support_cards.map(c => window.OpeningDB.normalizeSupportCard(c));
    await window.OpeningDB.saveAllSupportCards(state.supportCards, { allowEmpty: true });
  }
  if (Array.isArray(raw?.goals)) {
    state.goals = raw.goals.map(g => window.OpeningDB.normalizeGoal(g));
    await window.OpeningDB.saveAllGoals(state.goals, { allowEmpty: true });
  }
  if (Array.isArray(raw?.app_reminders)) {
    state.reminders = raw.app_reminders.map(r => window.OpeningDB.normalizeAppReminder(r));
    await window.OpeningDB.saveAllAppReminders(state.reminders, { allowEmpty: true });
  }
  if (Array.isArray(raw?.books)) {
    state.books = raw.books.map(b => window.OpeningDB.normalizeBook(b));
    await window.OpeningDB.saveAllBooks(state.books, { allowEmpty: true });
  }
  if (Array.isArray(raw?.tournament_notes)) {
    state.tournamentNotes = raw.tournament_notes.map(t => window.OpeningDB.normalizeTournamentNote(t));
    await window.OpeningDB.saveAllTournamentNotes(state.tournamentNotes, { allowEmpty: true });
  }
  if (Array.isArray(raw?.quick_ideas)) {
    state.quickIdeas = raw.quick_ideas.map(i => window.OpeningDB.normalizeQuickIdea(i));
    await window.OpeningDB.saveAllQuickIdeas(state.quickIdeas, { allowEmpty: true });
  }
  if (raw?.engine_evals && typeof raw.engine_evals === "object") {
    saveEngineStore(raw.engine_evals);
  }
  if (Array.isArray(raw?.study_days)) {
    workspaceStorage.setItem(STUDY_DAYS_KEY, JSON.stringify(raw.study_days));
  }

  renderBuild();
  trainCtrl.refresh();
  gamesCtrl.refresh();
  meCtrl.refresh();
  refreshBadges();
  syncActiveBoardEval();
  toast("Backup restored & synced");
}

function refreshAllBoardsAppearance() {
  buildBoard.refreshPieceAssets();
  trainCtrl.board.refreshPieceAssets();
  gamesCtrl.board.refreshPieceAssets();
}

let treeScanRunning = false;

async function scanRepertoireTreeEvals(onProgress) {
  if (treeScanRunning) {
    engine.cancelBatch();
    treeScanRunning = false;
    return false;
  }
  if (!state.nodes.length) {
    toast("Add moves to your repertoire tree first");
    return false;
  }
  treeScanRunning = true;
  const prefs = getEnginePrefs();
  const profile = ENGINE_PROFILES[prefs.profile] || ENGINE_PROFILES.pc_deep;
  const fens = ["rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1"];

  for (const node of state.nodes) {
    const path = pathNodesFor(node);
    const attempt = bestBoardAttempt(path);
    if (attempt?.game) {
      fens.push(attempt.game.fen());
    }
  }

  const uniqueFens = [...new Set(fens)];
  try {
    for (let i = 0; i < uniqueFens.length; i += 1) {
      if (!treeScanRunning) break;
      const fen = uniqueFens[i];
      onProgress?.(i + 1, uniqueFens.length, profile.depth);
      const cached = engine.getCachedPositionEval(fen);
      if (cached && (cached.depth || 0) >= profile.depth) continue;
      await engine.evaluateFen(fen, { depth: profile.depth, multipv: 1, silent: true });
    }
    const finishedCleanly = treeScanRunning;
    treeScanRunning = false;
    syncActiveBoardEval();
    return finishedCleanly;
  } catch (err) {
    treeScanRunning = false;
    throw err;
  }
}

function openClipboardSyncSheet() {
  openSheet("Clipboard device sync", body => {
    body.innerHTML = `
      <p style="margin:0;font-size:13px;color:var(--muted)">
        Copy a compressed sync code from one device and paste it on another (via USB, Phone Link, KDE Connect, or local chat) — zero internet needed.
      </p>
      <div style="display:flex;gap:8px;flex-wrap:wrap">
        <button id="cbCopyFullBtn" class="mc-btn is-small is-primary" type="button">Copy full sync code</button>
        <button id="cbCopyEvalsBtn" class="mc-btn is-small" type="button">Copy PC evals only</button>
      </div>
      <label class="mc-field">
        <span class="mc-label">Paste sync code from other device</span>
        <textarea id="cbPasteIn" class="mc-textarea" style="font-family:var(--font-mono);font-size:12px" placeholder="MC1:..."></textarea>
      </label>
      <div style="display:flex;justify-content:flex-end;gap:8px">
        <button id="cbMergeBtn" class="mc-btn is-primary" type="button">Merge sync code</button>
      </div>
    `;

    const doCopy = async mode => {
      try {
        const payload = createDeviceSyncPayload({
          state,
          engineStore: loadEngineStore(),
          studyDays: getStudyDays(),
          boardSettings: getStoredBoardAppearance(),
          mode
        });
        const code = await encodeClipboardSyncCode(payload);
        body.querySelector("#cbPasteIn").value = code;
        await navigator.clipboard.writeText(code);
        toast("Sync code copied to clipboard");
      } catch (err) {
        toast(`Could not copy automatically — select the text box and copy.`);
      }
    };

    body.querySelector("#cbCopyFullBtn").addEventListener("click", () => doCopy("full"));
    body.querySelector("#cbCopyEvalsBtn").addEventListener("click", () => doCopy("evals_only"));

    body.querySelector("#cbMergeBtn").addEventListener("click", async () => {
      const rawText = body.querySelector("#cbPasteIn").value.trim();
      if (!rawText) return;
      try {
        const decoded = await decodeClipboardSyncCode(rawText);
        closeSheet();
        await saveCollection("Sync", () => applySmartSyncMerge(decoded, "Clipboard sync code"));
      } catch (err) {
        toast(escapeHtml(err?.message || "Invalid sync code"));
      }
    });
  });
}

function openSettingsSheet(options = {}) {
  let advOpen = Boolean(options?.openAdvanced);
  let engineCached = false;
  let cachingProgress = null;

  openSheet("Settings", body => {
    const checkCache = async () => {
      engineCached = await isEngineCachedOffline();
      paint();
    };

    const paint = () => {
      const appTheme = getAppTheme();
      const boardApp = getStoredBoardAppearance();
      const soundOn = isSoundEnabled();
      const engPrefs = getEnginePrefs();
      const manualOnly = Boolean(window.OpeningDB.isManualSyncOnly?.());
      const pendingInfo = window.OpeningDB.pendingSyncSummary?.() || { count: 0, labels: [] };
      const eStats = engineStoreStats();
      const lastSync = getLastSyncMeta(workspaceStorage);
      const lastSyncLabel = lastSync?.at
        ? `${lastSync.method} · ${new Date(lastSync.at).toLocaleString([], { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })}`
        : "Not synced yet on this device";

      body.innerHTML = `
        <div class="mc-field">
          <span class="mc-label">Board theme</span>
          <div class="mc-theme-grid">
            ${BOARD_THEME_VALUES.map(key => {
              const t = BOARD_THEMES[key];
              return `
                <button type="button" class="mc-theme-swatch${boardApp.boardTheme === key ? " is-active" : ""}" data-btheme="${key}">
                  <span class="mc-mini-board">
                    <i style="background:${t.light}"></i>
                    <i style="background:${t.dark}"></i>
                    <i style="background:${t.dark}"></i>
                    <i style="background:${t.light}"></i>
                  </span>
                  <span>
                    <strong style="display:block;font-size:13.5px">${escapeHtml(t.label)}</strong>
                    <small style="color:var(--muted);font-size:11.5px">${escapeHtml(t.desc)}</small>
                  </span>
                </button>
              `;
            }).join("")}
          </div>
        </div>

        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px">
          <button id="stThemeBtn" type="button" class="mc-list-item" style="text-align:left">
            <div class="mc-list-item-main">
              <div class="mc-list-item-title">Appearance</div>
              <div class="mc-list-item-sub">${appTheme === "light" ? "Light mode" : "Dark mode"}</div>
            </div>
          </button>

          <button id="stSoundBtn" type="button" class="mc-list-item" style="text-align:left">
            <div class="mc-list-item-main">
              <div class="mc-list-item-title">Move sounds</div>
              <div class="mc-list-item-sub">${soundOn ? "On" : "Muted"}</div>
            </div>
          </button>

          <button id="stPieceBtn" type="button" class="mc-list-item" style="text-align:left">
            <div class="mc-list-item-main">
              <div class="mc-list-item-title">Pieces</div>
              <div class="mc-list-item-sub">${boardApp.pieceStyle === "high-contrast" ? "High contrast" : "Classic"}</div>
            </div>
          </button>

          <button id="stClarityBtn" type="button" class="mc-list-item" style="text-align:left">
            <div class="mc-list-item-main">
              <div class="mc-list-item-title">Contrast</div>
              <div class="mc-list-item-sub">${boardApp.boardContrast === "high-clarity" ? "High clarity" : "Standard"}</div>
            </div>
          </button>
        </div>

        <!-- ADVANCED SETTINGS: Stockfish 18 Eval Bar & Offline Multi-Device Sync -->
        <div class="mc-adv-card${advOpen ? " is-open" : ""}" id="stAdvCard">
          <button id="stAdvToggleBtn" type="button" class="mc-adv-toggle">
            <span>&#9881; Advanced Settings <small style="color:var(--muted);font-weight:600">• Eval Bar &amp; Offline Device Sync</small></span>
            <span style="color:var(--muted)">${advOpen ? "&#9652;" : "&#9662;"}</span>
          </button>

          <div class="mc-adv-body">
            <!-- 1. Stockfish 18 Eval Bar & PC High Accuracy -->
            <div class="mc-field">
              <span class="mc-label">&#9889; Free Stockfish 18 NNUE Eval Bar</span>
              <button id="advEvalEnableBtn" type="button" class="mc-list-item" style="background:var(--surface);text-align:left">
                <div class="mc-list-item-main">
                  <div class="mc-list-item-title">Live Eval Bar</div>
                  <div class="mc-list-item-sub">${engPrefs.enabled ? "Running locally on CPU (0 data)" : "Paused — press V or tap Eval anytime"}</div>
                </div>
                <strong style="color:${engPrefs.enabled ? "var(--good)" : "var(--muted)"};font-size:13px">${engPrefs.enabled ? "ON" : "OFF"}</strong>
              </button>
            </div>

            <div class="mc-field">
              <span class="mc-label">Engine accuracy preset (use PC High/Max on desktop)</span>
              <div style="display:grid;grid-template-columns:1fr 1fr;gap:7px">
                ${ENGINE_PROFILE_KEYS.map(key => {
                  const p = ENGINE_PROFILES[key];
                  const active = engPrefs.profile === key;
                  return `
                    <button type="button" class="mc-list-item" style="background:var(--surface);text-align:left;border:1.5px solid ${active ? "var(--accent)" : "transparent"}" data-eng-prof="${key}">
                      <div class="mc-list-item-main">
                        <div class="mc-list-item-title" style="font-size:13px">${escapeHtml(p.label)}</div>
                        <div class="mc-list-item-sub" style="font-size:11.5px">Depth ${p.depth} · ${p.hash}MB</div>
                      </div>
                    </button>
                  `;
                }).join("")}
              </div>
            </div>

            <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:7px">
              <button id="advArrowBtn" type="button" class="mc-list-item" style="background:var(--surface);text-align:left;padding:9px 10px">
                <div class="mc-list-item-main">
                  <div class="mc-list-item-title" style="font-size:12.5px">Best arrow</div>
                  <div class="mc-list-item-sub" style="font-size:11.5px">${engPrefs.showArrow ? "Shown" : "Hidden"}</div>
                </div>
              </button>
              <button id="advLinesBtn" type="button" class="mc-list-item" style="background:var(--surface);text-align:left;padding:9px 10px">
                <div class="mc-list-item-main">
                  <div class="mc-list-item-title" style="font-size:12.5px">Top lines</div>
                  <div class="mc-list-item-sub" style="font-size:11.5px">${engPrefs.multipv} line${engPrefs.multipv > 1 ? "s" : ""}</div>
                </div>
              </button>
              <button id="advSavedEvalsBtn" type="button" class="mc-list-item" style="background:var(--surface);text-align:left;padding:9px 10px">
                <div class="mc-list-item-main">
                  <div class="mc-list-item-title" style="font-size:12.5px">PC evals</div>
                  <div class="mc-list-item-sub" style="font-size:11.5px">${engPrefs.showSavedWhenOff ? "Show offline" : "Hide"}</div>
                </div>
              </button>
            </div>

            <div style="display:flex;flex-wrap:wrap;gap:7px;align-items:center">
              <button id="advCacheEngineBtn" class="mc-btn is-small${engineCached ? "" : " is-primary"}" type="button" ${cachingProgress !== null ? "disabled" : ""}>
                ${cachingProgress !== null
                  ? `Caching ${cachingProgress}%...`
                  : engineCached
                    ? "&#10003; Engine Saved Offline"
                    : "Save Engine for Offline PC"}
              </button>
              <button id="advScanTreeBtn" class="mc-btn is-small" type="button">
                ${treeScanRunning ? "Stop Tree Scan" : "&#9889; Pre-Eval Repertoire Tree"}
              </button>
            </div>

            <!-- 2. Sync All Devices Anytime (Zero-Hotspot Offline Sync + Data-Saver Control) -->
            <div style="border-top:1px solid var(--border);padding-top:10px;display:flex;flex-direction:column;gap:9px">
              <span class="mc-label">&#128259; Sync All Devices Anytime (Save Data / No Hotspot)</span>

              <button id="advManualSyncBtn" type="button" class="mc-list-item" style="background:var(--surface);text-align:left">
                <div class="mc-list-item-main">
                  <div class="mc-list-item-title">Data-Saver / Manual Sync Mode</div>
                  <div class="mc-list-item-sub">${manualOnly ? "Zero background network — syncs only when you tap Sync" : "Auto-syncs to cloud when online"}</div>
                </div>
                <strong style="color:${manualOnly ? "var(--info)" : "var(--muted)"};font-size:12.5px">${manualOnly ? "MANUAL" : "AUTO"}</strong>
              </button>

              <div style="font-size:12px;color:var(--muted);line-height:1.45">
                <b>Zero-hotspot PC &harr; Phone sync:</b> Export a sync file, send via USB cable, Bluetooth, or Quick Share, then tap <b>Merge Sync File</b> on your other device. Deeper PC Stockfish evals &amp; edits from both devices merge automatically!
              </div>

              <div style="display:flex;flex-wrap:wrap;gap:7px">
                <button id="advMergeFileBtn" class="mc-btn is-small is-primary" type="button">&#128257; Merge Sync File</button>
                <button id="advExportSyncBtn" class="mc-btn is-small" type="button">Export Sync File</button>
                <button id="advExportEvalsBtn" class="mc-btn is-small" type="button">Export PC Evals Only</button>
                <button id="advClipboardSyncBtn" class="mc-btn is-small" type="button">Sync Code</button>
              </div>

              <div style="display:flex;flex-wrap:wrap;gap:7px;align-items:center;padding-top:2px">
                <button id="advCloudMergeBtn" class="mc-btn is-small" type="button">&#9729; Smart Sync Cloud Now</button>
                <span style="font-size:11.5px;color:var(--muted)">
                  ${eStats.positionCount} cached evals${eStats.maxDepth ? ` (max d${eStats.maxDepth})` : ""} • ${pendingInfo.count ? `${pendingInfo.count} local queue` : "0 queued"}
                </span>
              </div>
              <div style="font-size:11px;color:var(--muted)">${escapeHtml(lastSyncLabel)}</div>
            </div>
          </div>
        </div>

        <div class="mc-field">
          <span class="mc-label">Backups</span>
          <div style="display:flex;flex-wrap:wrap;gap:8px">
            <button id="stSyncNowBtn" class="mc-btn is-small is-primary" type="button">Sync now</button>
            <button id="stExportBtn" class="mc-btn is-small" type="button">Export backup</button>
            <button id="stImportBtn" class="mc-btn is-small" type="button">Restore backup</button>
          </div>
        </div>

        <div style="display:flex;align-items:center;justify-content:space-between;padding-top:6px;border-top:1px solid var(--border)">
          <span style="font-size:12px;color:var(--muted);overflow:hidden;text-overflow:ellipsis">${escapeHtml(workspaceUser?.email || "Offline Studio")}</span>
          <button id="stLogoutBtn" class="mc-btn is-small is-danger" type="button">Sign out</button>
        </div>
      `;

      body.querySelectorAll("[data-btheme]").forEach(btn => {
        btn.addEventListener("click", () => {
          applyBoardAppearance({ ...boardApp, boardTheme: btn.dataset.btheme });
          playSound("move");
          paint();
        });
      });

      body.querySelector("#stThemeBtn").addEventListener("click", () => {
        applyAppTheme(appTheme === "light" ? "dark" : "light");
        paint();
      });

      body.querySelector("#stSoundBtn").addEventListener("click", () => {
        const next = !soundOn;
        setSoundEnabled(next);
        if (next) playSound("move");
        paint();
      });

      body.querySelector("#stPieceBtn").addEventListener("click", () => {
        const nextStyle = boardApp.pieceStyle === "high-contrast" ? "classic" : "high-contrast";
        applyBoardAppearance({ ...boardApp, pieceStyle: nextStyle });
        refreshAllBoardsAppearance();
        paint();
      });

      body.querySelector("#stClarityBtn").addEventListener("click", () => {
        const nextContrast = boardApp.boardContrast === "high-clarity" ? "normal" : "high-clarity";
        applyBoardAppearance({ ...boardApp, boardContrast: nextContrast });
        paint();
      });

      // Advanced Settings toggle & controls
      body.querySelector("#stAdvToggleBtn").addEventListener("click", () => {
        advOpen = !advOpen;
        paint();
      });

      body.querySelector("#advEvalEnableBtn")?.addEventListener("click", () => {
        saveEnginePrefs({ enabled: !engPrefs.enabled });
        syncActiveBoardEval();
        paint();
      });

      body.querySelectorAll("[data-eng-prof]").forEach(btn => {
        btn.addEventListener("click", () => {
          saveEnginePrefs({ profile: btn.dataset.engProf });
          syncActiveBoardEval();
          paint();
        });
      });

      body.querySelector("#advArrowBtn")?.addEventListener("click", () => {
        saveEnginePrefs({ showArrow: !engPrefs.showArrow });
        syncActiveBoardEval();
        paint();
      });

      body.querySelector("#advLinesBtn")?.addEventListener("click", () => {
        const nextPv = (engPrefs.multipv % 3) + 1;
        saveEnginePrefs({ multipv: nextPv });
        syncActiveBoardEval();
        paint();
      });

      body.querySelector("#advSavedEvalsBtn")?.addEventListener("click", () => {
        saveEnginePrefs({ showSavedWhenOff: !engPrefs.showSavedWhenOff });
        syncActiveBoardEval();
        paint();
      });

      body.querySelector("#advCacheEngineBtn")?.addEventListener("click", async () => {
        if (navigator.onLine === false && !engineCached) {
          toast("Connect briefly once to cache Stockfish 18 — then it runs 100% offline forever!");
          return;
        }
        try {
          cachingProgress = 1;
          paint();
          await cacheEngineForOffline(pct => {
            cachingProgress = pct;
            const btn = body.querySelector("#advCacheEngineBtn");
            if (btn) btn.textContent = `Caching ${pct}%...`;
          });
          cachingProgress = null;
          engineCached = true;
          paint();
          toast("&#9889; Stockfish 18 saved offline — 0 data needed from now on!");
        } catch (err) {
          cachingProgress = null;
          paint();
          toast(escapeHtml(err?.message || "Could not cache engine offline"));
        }
      });

      body.querySelector("#advScanTreeBtn")?.addEventListener("click", async () => {
        const btn = body.querySelector("#advScanTreeBtn");
        if (treeScanRunning) {
          engine.cancelBatch();
          treeScanRunning = false;
          paint();
          toast("Stopped tree evaluation");
          return;
        }
        try {
          paint();
          const done = await scanRepertoireTreeEvals((cur, total, d) => {
            const b = body.querySelector("#advScanTreeBtn");
            if (b) b.textContent = `Scanning ${cur}/${total} (d${d}) · Stop`;
          });
          paint();
          if (done) {
            toast("&#9889; Repertoire tree evaluated — export Sync File to share with your phone!");
          }
        } catch (err) {
          paint();
          toast(escapeHtml(err?.message || "Tree scan stopped"));
        }
      });

      body.querySelector("#advManualSyncBtn")?.addEventListener("click", () => {
        window.OpeningDB.setManualSyncOnly?.(!manualOnly);
        refreshIdleSyncBadge();
        paint();
      });

      body.querySelector("#advExportSyncBtn")?.addEventListener("click", () => exportDeviceSyncFile("full"));
      body.querySelector("#advExportEvalsBtn")?.addEventListener("click", () => exportDeviceSyncFile("evals_only"));

      body.querySelector("#advMergeFileBtn")?.addEventListener("click", () => {
        const syncIn = document.getElementById("syncFileInput");
        syncIn.onchange = async ev => {
          const file = ev.target.files?.[0];
          if (!file) return;
          try {
            const parsed = JSON.parse(await file.text());
            closeSheet();
            await saveCollection("Offline Sync", () => applySmartSyncMerge(parsed, `Merged ${file.name}`));
          } catch (err) {
            toast(`Merge failed: ${escapeHtml(err.message || "Invalid sync file")}`);
          } finally {
            syncIn.value = "";
          }
        };
        syncIn.click();
      });

      body.querySelector("#advClipboardSyncBtn")?.addEventListener("click", () => {
        openClipboardSyncSheet();
      });

      body.querySelector("#advCloudMergeBtn")?.addEventListener("click", async () => {
        closeSheet();
        await runSmartCloudDeviceSync();
      });

      body.querySelector("#stSyncNowBtn").addEventListener("click", async () => {
        closeSheet();
        await runSmartCloudDeviceSync();
      });

      body.querySelector("#stExportBtn").addEventListener("click", exportFullBackup);

      body.querySelector("#stImportBtn").addEventListener("click", () => {
        const fileIn = document.getElementById("backupFileInput");
        fileIn.onchange = async ev => {
          const file = ev.target.files?.[0];
          if (!file) return;
          try {
            const parsed = JSON.parse(await file.text());
            closeSheet();
            await saveCollection("Import", () => importBackupObject(parsed));
          } catch (err) {
            toast(`Import failed: ${escapeHtml(err.message || "Invalid file")}`);
          } finally {
            fileIn.value = "";
          }
        };
        fileIn.click();
      });

      body.querySelector("#stLogoutBtn").addEventListener("click", async () => {
        clearOfflineWorkspaceSession();
        try {
          await supabase.auth.signOut();
        } catch {
          // Allow clean sign-out even while offline.
        }
        window.location.replace("./login.html");
      });
    };

    paint();
    checkCache();
  });
}

/* ---------- Navigation & Badges ---------- */
function refreshBadges() {
  const dueCount = trainCtrl.dueCountTotal();
  const railBadge = document.getElementById("railTrainBadge");
  const tabBadge = document.getElementById("tabTrainBadge");

  if (railBadge) {
    railBadge.hidden = dueCount <= 0;
    railBadge.textContent = dueCount > 99 ? "99+" : String(dueCount);
  }
  if (tabBadge) {
    tabBadge.hidden = dueCount <= 0;
    tabBadge.textContent = dueCount > 99 ? "99+" : String(dueCount);
  }

  const { visible, nState } = currentVisibleAlerts();
  const unread = visible.filter(i => !nState[i.id]?.read).length;
  document.getElementById("railAlertDot").hidden = unread === 0;
  document.getElementById("topAlertDot").hidden = unread === 0;

  meCtrl.updateStats(dueCount);
}

function switchTab(tab, options = {}) {
  const valid = ["build", "train", "games", "me"];
  const clean = valid.includes(tab) ? tab : "build";
  state.activeTab = clean;

  document.getElementById("viewBuild").classList.toggle("is-active", clean === "build");
  document.getElementById("viewTrain").classList.toggle("is-active", clean === "train");
  document.getElementById("viewGames").classList.toggle("is-active", clean === "games");
  document.getElementById("viewMe").classList.toggle("is-active", clean === "me");

  document.querySelectorAll("[data-nav]").forEach(btn => {
    btn.classList.toggle("is-active", btn.dataset.nav === clean);
  });

  if (window.location.hash !== `#${clean}`) {
    history.replaceState(null, "", `#${clean}`);
  }

  if (clean === "build") {
    renderBuild();
  } else if (clean === "train") {
    if (options.fromNodeId !== undefined) {
      trainCtrl.startFromNode(options.fromNodeId);
    } else if (options.positionId) {
      trainCtrl.startPositionById(options.positionId);
    } else if (options.mode) {
      trainCtrl.setMode(options.mode);
    } else {
      trainCtrl.activate();
    }
  } else if (clean === "games") {
    if (options.subMode) {
      gamesCtrl.setSubMode(options.subMode, options.id || null);
    } else {
      gamesCtrl.activate();
    }
  } else if (clean === "me") {
    if (options.section) meCtrl.openSection(options.section);
    else meCtrl.activate();
  }

  updateContextTitle();
  syncActiveBoardEval();
}

/* ---------- Wire Buttons & Keyboard Shortcuts ---------- */
document.querySelectorAll("[data-nav]").forEach(btn => {
  btn.addEventListener("click", () => switchTab(btn.dataset.nav));
});

document.getElementById("btnBuildStart").addEventListener("click", stepBuildStart);
document.getElementById("btnBuildPrev").addEventListener("click", stepBuildPrev);
document.getElementById("btnBuildDelete").addEventListener("click", deleteSelectedBuildMove);
document.getElementById("btnBuildNext").addEventListener("click", stepBuildNext);
document.getElementById("btnBuildFlip").addEventListener("click", () => buildBoard.flip());

evalToggleBtn?.addEventListener("click", toggleLiveEvalBar);
document.getElementById("buildEngineDepthBtn")?.addEventListener("click", () => openSettingsSheet({ openAdvanced: true }));
document.getElementById("gamesEngineDepthBtn")?.addEventListener("click", () => openSettingsSheet({ openAdvanced: true }));
document.getElementById("buildPlayBestBtn")?.addEventListener("click", () => {
  if (!latestBuildBestMove) return;
  handleBuildMove(latestBuildBestMove.from, latestBuildBestMove.to, latestBuildBestMove.promotion);
});

chipExplain.addEventListener("click", openExplainSheet);
chipTags.addEventListener("click", openTagsSheet);
chipMark.addEventListener("click", openMarkSheet);
document.getElementById("chipTreeMobile").addEventListener("click", openMobileTreeSheet);
chipMore.addEventListener("click", openMoreSheet);

pcTreeFilterIn?.addEventListener("input", () => {
  state.treeFilter = pcTreeFilterIn.value;
  renderTreeInto(pcTreeListEl, state.treeFilter);
});
document.getElementById("btnPcNewRoot")?.addEventListener("click", () => {
  setSelectedNodeId(null);
  renderBuild();
  toast("Start position ready — play move 1 on the board");
});
document.getElementById("btnPcTrainHere")?.addEventListener("click", () => {
  switchTab("train", { fromNodeId: state.selectedNodeId });
});

document.getElementById("topSettingsBtn").addEventListener("click", () => openSettingsSheet());
document.getElementById("railSettingsBtn").addEventListener("click", () => openSettingsSheet());
document.getElementById("topSearchBtn").addEventListener("click", openSearchSheet);
document.getElementById("railSearchBtn").addEventListener("click", openSearchSheet);
document.getElementById("topAlertsBtn").addEventListener("click", openAlertsSheet);
document.getElementById("railAlertsBtn").addEventListener("click", openAlertsSheet);
syncPill.addEventListener("click", () => openSettingsSheet({ openAdvanced: true }));

document.addEventListener("keydown", e => {
  if (e.key === "Escape" && sheetBackdrop.classList.contains("is-open")) {
    e.preventDefault();
    closeSheet();
    return;
  }

  const inInput = Boolean(e.target?.closest?.("input, textarea, select, [contenteditable='true']"));
  if (inInput) return;

  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
    e.preventDefault();
    openSearchSheet();
    return;
  }

  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "z" && lastUndoFn) {
    e.preventDefault();
    const fn = lastUndoFn;
    lastUndoFn = null;
    document.getElementById("mcToastHost").innerHTML = "";
    fn();
    return;
  }

  if (sheetBackdrop.classList.contains("is-open")) return;

  if (e.key === "/") {
    e.preventDefault();
    openSearchSheet();
    return;
  }

  if (e.key === "v" || e.key === "V") {
    e.preventDefault();
    toggleLiveEvalBar();
    return;
  }

  if (state.activeTab === "build") {
    if (e.key === "ArrowLeft") { e.preventDefault(); stepBuildPrev(); return; }
    if (e.key === "ArrowRight") { e.preventDefault(); stepBuildNext(); return; }
    if (e.key === "Home") { e.preventDefault(); stepBuildStart(); return; }
    if (e.key === "Backspace" || e.key === "Delete") { e.preventDefault(); deleteSelectedBuildMove(); return; }
    if (e.key === "f" || e.key === "F") { e.preventDefault(); buildBoard.flip(); return; }
    if (e.key === "e" || e.key === "E") { e.preventDefault(); openExplainSheet(); return; }
    if (e.key === "s" || e.key === "S") {
      const cur = state.selectedNodeId ? nodeById(state.selectedNodeId) : null;
      if (cur) {
        e.preventDefault();
        cur.is_preferred = !cur.is_preferred;
        renderBuild();
        saveNodes();
        toast(cur.is_preferred ? "&#9733; Marked as main line" : "Removed main line mark");
      }
      return;
    }
    if (e.key === "t" || e.key === "T") {
      e.preventDefault();
      switchTab("train", { fromNodeId: state.selectedNodeId });
    }
  } else if (state.activeTab === "games") {
    if (gamesCtrl.handleKey(e)) e.preventDefault();
  }
});

/* ---------- Route Hash Handling ---------- */
function applyInitialRoute() {
  const hash = window.location.hash.replace(/^#/, "").toLowerCase();
  if (hash === "train") switchTab("train");
  else if (hash === "repairs") switchTab("train", { mode: "repairs" });
  else if (hash === "games") switchTab("games", { subMode: "games" });
  else if (hash === "positions") switchTab("games", { subMode: "positions" });
  else if (hash === "me") switchTab("me");
  else if (hash === "cards") switchTab("me", { section: "cards" });
  else switchTab("build");
}

/* ---------- Boot & Hydrate Data ---------- */
async function boot() {
  setSyncState("saving", "Loading...");
  try {
    state.nodes = await window.OpeningDB.loadNodes();
    if (!state.selectedNodeId || !nodeById(state.selectedNodeId)) {
      const firstRoot = childrenOf(null)[0];
      if (firstRoot) setSelectedNodeId(firstRoot.id);
    }
    renderBuild();
    applyInitialRoute();

    const [
      repairs,
      games,
      annotations,
      positions,
      mistakes,
      reviewItems,
      repairAttempts,
      supportCards,
      goals,
      reminders,
      books,
      bookNotes,
      tournamentNotes,
      quickIdeas
    ] = await Promise.all([
      window.OpeningDB.loadRepairItems(),
      window.OpeningDB.loadGames(),
      window.OpeningDB.loadGameAnnotations(),
      window.OpeningDB.loadPositions(),
      window.OpeningDB.loadMistakes(),
      window.OpeningDB.loadReviewItems(),
      window.OpeningDB.loadRepairAttempts(),
      window.OpeningDB.loadSupportCards(),
      window.OpeningDB.loadGoals(),
      window.OpeningDB.loadAppReminders(),
      window.OpeningDB.loadBooks(),
      window.OpeningDB.loadBookNotes(),
      window.OpeningDB.loadTournamentNotes(),
      window.OpeningDB.loadQuickIdeas()
    ]);

    state.repairs = repairs;
    state.games = games;
    state.annotations = annotations;
    state.positions = positions;
    state.mistakes = mistakes;
    state.reviewItems = reviewItems;
    state.repairAttempts = repairAttempts;
    state.supportCards = supportCards;
    state.goals = goals;
    state.reminders = reminders;
    state.books = books;
    state.bookNotes = bookNotes;
    state.tournamentNotes = tournamentNotes;
    state.quickIdeas = quickIdeas;

    trainCtrl.refresh();
    gamesCtrl.refresh();
    meCtrl.refresh();
    refreshBadges();
    syncActiveBoardEval();
    refreshIdleSyncBadge();
  } catch (err) {
    console.error("Workspace load error:", err);
    setSyncState("offline", "Offline");
    renderBuild();
  }
}

boot();
