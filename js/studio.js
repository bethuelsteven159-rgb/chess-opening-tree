import { workspaceStorage, workspaceUser } from "./auth/user-workspace.js";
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
  syncText.textContent = label;
}

async function saveCollection(_label, fn) {
  activeSaves += 1;
  setSyncState("saving", "Saving...");
  try {
    await fn();
    activeSaves = Math.max(0, activeSaves - 1);
    if (activeSaves === 0 && !nodeSaveRunning) {
      setSyncState(navigator.onLine === false ? "offline" : "ok", navigator.onLine === false ? "Saved locally" : "Synced");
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
      setSyncState(navigator.onLine === false ? "offline" : "ok", navigator.onLine === false ? "Saved locally" : "Synced");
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

/* ---------- Shared Context ---------- */
const ctx = {
  state,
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
  onMove: (from, to, promotion) => handleBuildMove(from, to, promotion)
});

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

/* ---------- Settings Sheet (Themes, Pieces, Sound, Backup, Account) ---------- */
function exportFullBackup() {
  const payload = {
    version: 8,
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
    board_settings: getStoredBoardAppearance()
  };

  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = `movecraft-backup-${new Date().toISOString().slice(0, 10)}.json`;
  link.click();
  URL.revokeObjectURL(link.href);
  toast("Backup downloaded");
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

  renderBuild();
  trainCtrl.refresh();
  gamesCtrl.refresh();
  meCtrl.refresh();
  refreshBadges();
  toast("Backup restored & synced");
}

function refreshAllBoardsAppearance() {
  buildBoard.refreshPieceAssets();
  trainCtrl.board.refreshPieceAssets();
  gamesCtrl.board.refreshPieceAssets();
}

function openSettingsSheet() {
  openSheet("Settings", body => {
    const paint = () => {
      const appTheme = getAppTheme();
      const boardApp = getStoredBoardAppearance();
      const soundOn = isSoundEnabled();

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

        <div class="mc-field">
          <span class="mc-label">Cloud sync &amp; backups</span>
          <div style="display:flex;flex-wrap:wrap;gap:8px">
            <button id="stSyncNowBtn" class="mc-btn is-small is-primary" type="button">Sync now</button>
            <button id="stExportBtn" class="mc-btn is-small" type="button">Export backup</button>
            <button id="stImportBtn" class="mc-btn is-small" type="button">Import backup</button>
          </div>
        </div>

        <div style="display:flex;align-items:center;justify-content:space-between;padding-top:6px;border-top:1px solid var(--border)">
          <span style="font-size:12px;color:var(--muted);overflow:hidden;text-overflow:ellipsis">${escapeHtml(workspaceUser?.email || "Signed in")}</span>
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

      body.querySelector("#stSyncNowBtn").addEventListener("click", async () => {
        closeSheet();
        await saveCollection("Sync", () => window.OpeningDB.commitAllChanges());
        toast("Cloud sync complete");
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
        await supabase.auth.signOut();
        window.location.replace("./login.html");
      });
    };

    paint();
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

document.getElementById("topSettingsBtn").addEventListener("click", openSettingsSheet);
document.getElementById("railSettingsBtn").addEventListener("click", openSettingsSheet);
document.getElementById("topSearchBtn").addEventListener("click", openSearchSheet);
document.getElementById("railSearchBtn").addEventListener("click", openSearchSheet);
document.getElementById("topAlertsBtn").addEventListener("click", openAlertsSheet);
document.getElementById("railAlertsBtn").addEventListener("click", openAlertsSheet);
syncPill.addEventListener("click", openSettingsSheet);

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
    setSyncState(navigator.onLine === false ? "offline" : "ok", navigator.onLine === false ? "Offline" : "Synced");
  } catch (err) {
    console.error("Workspace load error:", err);
    setSyncState("offline", "Offline");
    renderBuild();
  }
}

boot();
