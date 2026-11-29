import { workspaceStorage, requireWorkspaceUserId } from "./auth/user-workspace.js";
const LEGACY_NODE_STORAGE_KEY = "gm_opening_tree_local_v1";
const NODE_STORAGE_KEY = "gm_opening_tree_local_v2";
const REPAIR_STORAGE_KEY = "gm_opening_tree_repairs_v1";
const GAME_STORAGE_KEY = "gm_opening_tree_games_v1";
const GAME_ANNOTATION_STORAGE_KEY = "gm_opening_tree_game_annotations_v1";
const POSITION_STORAGE_KEY = "gm_opening_tree_positions_v1";
const MISTAKE_STORAGE_KEY = "gm_opening_tree_mistakes_v1";
const SUPPORT_CARD_STORAGE_KEY = "gm_opening_tree_support_cards_v1";
const GOAL_STORAGE_KEY = "gm_opening_tree_goals_v1";
const APP_REMINDER_STORAGE_KEY = "gm_opening_tree_app_reminders_v1";
const BOOK_STORAGE_KEY = "gm_opening_tree_books_v1";
const BOOK_NOTE_STORAGE_KEY = "gm_opening_tree_book_notes_v1";
const TOURNAMENT_NOTE_STORAGE_KEY = "gm_opening_tree_tournament_notes_v1";
const QUICK_IDEA_STORAGE_KEY = "gm_opening_tree_quick_ideas_v1";
const REVIEW_ITEM_STORAGE_KEY = "gm_opening_tree_review_items_v1";
const REPAIR_ATTEMPT_STORAGE_KEY = "gm_opening_tree_repair_attempts_v1";
const NODE_SNAPSHOT_KEY = "gm_opening_tree_local_snapshot_v1";
const REPAIR_SNAPSHOT_KEY = "gm_opening_tree_repairs_snapshot_v1";
const GAME_SNAPSHOT_KEY = "gm_opening_tree_games_snapshot_v1";
const GAME_ANNOTATION_SNAPSHOT_KEY = "gm_opening_tree_game_annotations_snapshot_v1";
const POSITION_SNAPSHOT_KEY = "gm_opening_tree_positions_snapshot_v1";
const MISTAKE_SNAPSHOT_KEY = "gm_opening_tree_mistakes_snapshot_v1";
const SUPPORT_CARD_SNAPSHOT_KEY = "gm_opening_tree_support_cards_snapshot_v1";
const GOAL_SNAPSHOT_KEY = "gm_opening_tree_goals_snapshot_v1";
const APP_REMINDER_SNAPSHOT_KEY = "gm_opening_tree_app_reminders_snapshot_v1";
const BOOK_SNAPSHOT_KEY = "gm_opening_tree_books_snapshot_v1";
const BOOK_NOTE_SNAPSHOT_KEY = "gm_opening_tree_book_notes_snapshot_v1";
const TOURNAMENT_NOTE_SNAPSHOT_KEY = "gm_opening_tree_tournament_notes_snapshot_v1";
const QUICK_IDEA_SNAPSHOT_KEY = "gm_opening_tree_quick_ideas_snapshot_v1";
const REVIEW_ITEM_SNAPSHOT_KEY = "gm_opening_tree_review_items_snapshot_v1";
const REPAIR_ATTEMPT_SNAPSHOT_KEY = "gm_opening_tree_repair_attempts_snapshot_v1";
const PENDING_NODE_SYNC_KEY = "gm_opening_tree_nodes_pending_sync_v1";
const PENDING_REPAIR_SYNC_KEY = "gm_opening_tree_repairs_pending_sync_v1";
const PENDING_GAME_SYNC_KEY = "gm_opening_tree_games_pending_sync_v1";
const PENDING_GAME_ANNOTATION_SYNC_KEY = "gm_opening_tree_game_annotations_pending_sync_v1";
const PENDING_POSITION_SYNC_KEY = "gm_opening_tree_positions_pending_sync_v1";
const PENDING_MISTAKE_SYNC_KEY = "gm_opening_tree_mistakes_pending_sync_v1";
const PENDING_SUPPORT_CARD_SYNC_KEY = "gm_opening_tree_support_cards_pending_sync_v1";
const PENDING_GOAL_SYNC_KEY = "gm_opening_tree_goals_pending_sync_v1";
const PENDING_APP_REMINDER_SYNC_KEY = "gm_opening_tree_app_reminders_pending_sync_v1";
const PENDING_BOOK_SYNC_KEY = "gm_opening_tree_books_pending_sync_v1";
const PENDING_BOOK_NOTE_SYNC_KEY = "gm_opening_tree_book_notes_pending_sync_v1";
const PENDING_TOURNAMENT_NOTE_SYNC_KEY = "gm_opening_tree_tournament_notes_pending_sync_v1";
const PENDING_QUICK_IDEA_SYNC_KEY = "gm_opening_tree_quick_ideas_pending_sync_v1";
const PENDING_REVIEW_ITEM_SYNC_KEY = "gm_opening_tree_review_items_pending_sync_v1";
const PENDING_REPAIR_ATTEMPT_SYNC_KEY = "gm_opening_tree_repair_attempts_pending_sync_v1";

const supportCache = new Map();

const GAME_STATUS_VALUES = [
  "imported_only",
  "quick_classified",
  "human_analysis_started",
  "human_analysis_complete",
  "engine_checked_later",
  "lessons_extracted",
  "repairs_created"
];

const POSITION_TYPE_VALUES = [
  "opening",
  "middlegame",
  "endgame",
  "tactic",
  "defense",
  "conversion",
  "strategy",
  "calculation",
  "pawn_structure",
  "king_safety",
  "rook_endgame",
  "minor_piece_endgame",
  "queen_endgame",
  "fortress",
  "technique",
  "custom"
];
const REPAIR_STATUS_VALUES = ["captured", "understood", "scheduled", "testing", "solved", "reopened"];
const REPAIR_SEVERITY_VALUES = ["low", "normal", "high", "critical"];
const REPAIR_CATEGORY_VALUES = [
  "opening",
  "middlegame",
  "endgame",
  "tactic",
  "defense",
  "conversion",
  "strategy",
  "calculation",
  "psychology",
  "time_management",
  "other"
];

const MISTAKE_CATEGORY_VALUES = [
  "opening",
  "calculation",
  "tactics",
  "strategy",
  "endgame",
  "time_management",
  "psychology_emotion",
  "conversion",
  "defense"
];

const MISTAKE_SEVERITY_VALUES = ["small", "medium", "serious", "game_losing"];
const GAME_PHASE_VALUES = ["opening", "middlegame", "endgame"];
const SUPPORT_CARD_TYPE_VALUES = ["identity", "principle", "quote", "anti_tilt", "advice", "checklist", "mindset", "study_rule", "tournament", "note"];
const SUPPORT_CARD_CATEGORY_VALUES = ["vision", "discipline", "emotional_control", "study_process", "tournament_strength", "confidence", "recovery", "other"];
const SUPPORT_PRIORITY_VALUES = ["low", "normal", "high", "critical"];
const GOAL_TYPE_VALUES = ["ultimate", "annual", "quarterly", "monthly", "rating", "tournament", "book", "process", "mindset", "custom"];
const GOAL_STATUS_VALUES = ["not_started", "active", "paused", "achieved", "abandoned"];
const REMINDER_TYPE_VALUES = ["goal", "book", "tournament", "admin", "mindset", "review", "custom"];
const REMINDER_REPEAT_VALUES = ["none", "daily", "weekly", "monthly", "custom_days"];
const REMINDER_STATUS_VALUES = ["active", "done", "snoozed", "archived"];
const REMINDER_WEEKDAY_VALUES = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"];
const BOOK_FORMAT_VALUES = ["book", "pdf", "course", "video_series", "article", "website", "other"];
const BOOK_STATUS_VALUES = ["want_to_read", "currently_reading", "paused", "finished", "dropped", "reference"];
const BOOK_AREA_VALUES = [
  "opening",
  "middlegame",
  "endgame",
  "tactics",
  "calculation",
  "strategy",
  "game_collection",
  "psychology",
  "tournament_play",
  "biography",
  "general",
  "other"
];
const TOURNAMENT_STATUS_VALUES = ["planned", "active", "completed", "cancelled"];
const QUICK_IDEA_TYPE_VALUES = ["general", "opening", "training", "book", "mindset", "tournament", "app_improvement", "other"];
const QUICK_IDEA_STATUS_VALUES = ["inbox", "converted", "archived"];
const REVIEW_SOURCE_TYPE_VALUES = ["opening_line", "position", "repair", "book_note"];
const REVIEW_ITEM_STATUS_VALUES = ["active", "paused", "archived"];
const REVIEW_RESULT_VALUES = ["again", "hard", "good", "easy"];

const seedNodes = [
  {
    id: crypto.randomUUID(),
    parent_id: null,
    move: "1.e4",
    title: "King's Pawn Opening",
    explanation: "Claim the center, open the bishop and queen, and steer the repertoire toward active open games.",
    tags: ["White", "center", "classical"],
    exclude_from_training: false,
    is_practice_card: true,
    is_preferred: true
  },
  {
    id: crypto.randomUUID(),
    parent_id: null,
    move: "1...e5",
    title: "Open Game vs 1.e4",
    explanation: "Meet central control with central control and keep your development fast and direct.",
    tags: ["Black", "1.e4", "classical"],
    exclude_from_training: false,
    is_practice_card: true,
    is_preferred: true
  },
  {
    id: crypto.randomUUID(),
    parent_id: null,
    move: "1...d5",
    title: "Queen's Gambit family",
    explanation: "A practical answer to 1.d4 that keeps the structure healthy and the plans easy to remember.",
    tags: ["Black", "1.d4", "structure"],
    exclude_from_training: false,
    is_practice_card: true,
    is_preferred: false
  }
];

seedNodes.push(
  {
    id: crypto.randomUUID(),
    parent_id: seedNodes[0].id,
    move: "2.Nf3",
    title: "Develop and pressure e5",
    explanation: "Natural development, fast castling, and flexible central plans.",
    tags: ["development"],
    exclude_from_training: false,
    is_practice_card: true,
    is_preferred: false
  },
  {
    id: crypto.randomUUID(),
    parent_id: seedNodes[0].id,
    move: "2.Bc4",
    title: "Italian setup idea",
    explanation: "Eye f7, build with c3 and d4, and keep the kingside pieces flowing naturally.",
    tags: ["Italian", "bishop"],
    exclude_from_training: false,
    is_practice_card: true,
    is_preferred: true
  },
  {
    id: crypto.randomUUID(),
    parent_id: seedNodes[1].id,
    move: "2.Nf3",
    title: "Classical open games",
    explanation: "Expect Italian, Scotch, or Ruy Lopez structures and sharpen your tactical awareness.",
    tags: ["open games"],
    exclude_from_training: false,
    is_practice_card: true,
    is_preferred: true
  },
  {
    id: crypto.randomUUID(),
    parent_id: seedNodes[2].id,
    move: "2.c4",
    title: "Queen's Gambit structures",
    explanation: "Challenge the center from the side and learn when to hold or release the pawn tension.",
    tags: ["QGD", "Slav"],
    exclude_from_training: false,
    is_practice_card: true,
    is_preferred: true
  }
);

const MANUAL_SYNC_ONLY_KEY = "mc_manual_sync_only_v1";

function isManualSyncOnly() {
  try {
    return localStorage.getItem(MANUAL_SYNC_ONLY_KEY) === "true";
  } catch {
    return false;
  }
}

function setManualSyncOnly(enabled) {
  try {
    localStorage.setItem(MANUAL_SYNC_ONLY_KEY, enabled ? "true" : "false");
  } catch {
    // Ignore storage errors.
  }
  return Boolean(enabled);
}

function isOfflineLocalGuest() {
  try {
    return Boolean(localStorage.getItem("gm_offline_local_user_v1"));
  } catch {
    return false;
  }
}

function getRawClient() {
  const cfg = window.APP_CONFIG || {};

  if (window.GM_SUPABASE_CLIENT) {
    return window.GM_SUPABASE_CLIENT;
  }

  const ready =
    cfg.SUPABASE_URL &&
    cfg.SUPABASE_ANON_KEY &&
    !cfg.SUPABASE_URL.includes("PASTE_") &&
    !cfg.SUPABASE_ANON_KEY.includes("PASTE_") &&
    window.supabase;

  if (!ready) return null;

  window.GM_SUPABASE_CLIENT = window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY);
  return window.GM_SUPABASE_CLIENT;
}

function getClient() {
  if (isOfflineLocalGuest()) return null;
  if (isManualSyncOnly() && !window.__MC_FORCE_ONLINE_SYNC__) return null;
  return getRawClient();
}

function normalizeTags(tags) {
  return Array.isArray(tags) ? tags.map(tag => String(tag || "").trim()).filter(Boolean) : [];
}

function normalizeText(value) {
  return String(value || "").trim();
}

function normalizeDateKey(value) {
  return String(value || "").trim().slice(0, 10);
}

function normalizeOptionalDateTime(value) {
  const text = String(value || "").trim();
  return text || null;
}

function normalizeStringArray(values) {
  return Array.isArray(values) ? values.map(value => String(value || "").trim()).filter(Boolean) : [];
}

function normalizeIdArray(values) {
  return normalizeStringArray(values);
}

function normalizeNumberOrNull(value) {
  if (value === "" || value === null || value === undefined) return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function normalizeIntegerOrNull(value, options = {}) {
  const parsed = Number.parseInt(value, 10);
  if (!Number.isFinite(parsed)) return null;
  if (options.min !== undefined && parsed < options.min) return null;
  if (options.max !== undefined && parsed > options.max) return null;
  return parsed;
}

function clampNumber(value, min, max) {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return null;
  return Math.max(min, Math.min(max, parsed));
}

function normalizeBoolean(value, fallback = false) {
  if (value === true || value === false) return value;
  if (value === "true") return true;
  if (value === "false") return false;
  return fallback;
}

function normalizeNode(node) {
  const excludeFromTraining =
    node.exclude_from_training === true ||
    node.do_not_use_for_training === true ||
    node.is_practice_card === false;

  return {
    id: node.id || crypto.randomUUID(),
    parent_id: node.parent_id || null,
    move: node.move || "New move",
    title: node.title || "",
    explanation: node.explanation || "",
    highlight_kind: ["blunder", "great", "brilliant"].includes(node.highlight_kind) ? node.highlight_kind : "",
    tags: normalizeTags(node.tags),
    exclude_from_training: excludeFromTraining,
    is_practice_card: !excludeFromTraining,
    is_preferred: node.is_preferred === true,
    created_at: node.created_at || new Date().toISOString()
  };
}

function normalizeRepairItem(item) {
  const linkedOpeningNodeId = item.linked_opening_node_id || item.related_node_id || null;
  const legacyStatus = item.status === "needs_work" ? "captured" : item.status;

  return {
    id: item.id || crypto.randomUUID(),
    related_node_id: linkedOpeningNodeId,
    linked_opening_node_id: linkedOpeningNodeId,
    position_path: String(item.position_path || "").trim(),
    mistake: String(item.mistake || "").trim(),
    lesson: String(item.lesson || "").trim(),
    repair: String(item.repair || item.repair_action || "").trim(),
    repair_action: String(item.repair_action || item.repair || "").trim(),
    test_question: String(item.test_question || "").trim(),
    correct_response: String(item.correct_response || "").trim(),
    linked_position_id: item.linked_position_id || null,
    linked_game_id: item.linked_game_id || null,
    linked_annotation_id: item.linked_annotation_id || null,
    severity: normalizeChoice(item.severity, REPAIR_SEVERITY_VALUES, "normal"),
    category: normalizeChoice(item.category, REPAIR_CATEGORY_VALUES, "other"),
    status: normalizeChoice(legacyStatus, REPAIR_STATUS_VALUES, "captured"),
    review_enabled: normalizeBoolean(item.review_enabled, true),
    last_reviewed_at: normalizeOptionalDateTime(item.last_reviewed_at),
    next_review_at: normalizeOptionalDateTime(item.next_review_at),
    created_at: item.created_at || new Date().toISOString(),
    updated_at: item.updated_at || item.created_at || new Date().toISOString()
  };
}

function normalizeChoice(value, allowed, fallback = "") {
  return allowed.includes(value) ? value : fallback;
}

function normalizeGame(game) {
  return {
    id: game.id || crypto.randomUUID(),
    event: String(game.event || "").trim(),
    site: String(game.site || "").trim(),
    date: String(game.date || "").trim(),
    round: String(game.round || "").trim(),
    time_control: String(game.time_control || "").trim(),
    platform: String(game.platform || "").trim(),
    user_color: normalizeChoice(String(game.user_color || "").toLowerCase(), ["white", "black"], "white"),
    white_player: String(game.white_player || game.white || "").trim(),
    black_player: String(game.black_player || game.black || "").trim(),
    result: String(game.result || "*").trim() || "*",
    opening_name: String(game.opening_name || "").trim(),
    eco: String(game.eco || "").trim(),
    pgn: String(game.pgn || "").trim(),
    final_fen: String(game.final_fen || "").trim(),
    summary: String(game.summary || "").trim(),
    tags: normalizeTags(game.tags),
    analysis_status: normalizeChoice(game.analysis_status, GAME_STATUS_VALUES, "imported_only"),
    analysis_complete: normalizeBoolean(game.analysis_complete, false),
    analysis_completed_at: normalizeOptionalDateTime(game.analysis_completed_at),
    linked_opening_node_id: game.linked_opening_node_id || null,
    linked_opening_title: String(game.linked_opening_title || "").trim(),
    created_at: game.created_at || new Date().toISOString(),
    updated_at: game.updated_at || new Date().toISOString()
  };
}

function normalizeGameAnnotation(annotation) {
  const parsedPly = Number.parseInt(annotation.ply, 10);
  const parsedMoveNumber = Number.parseInt(annotation.move_number, 10);

  return {
    id: annotation.id || crypto.randomUUID(),
    game_id: annotation.game_id || null,
    move_number: Number.isFinite(parsedMoveNumber) && parsedMoveNumber > 0 ? parsedMoveNumber : null,
    ply: Number.isFinite(parsedPly) && parsedPly >= 0 ? parsedPly : 0,
    san: String(annotation.san || "").trim(),
    from_square: String(annotation.from_square || annotation.from || "").trim(),
    to_square: String(annotation.to_square || annotation.to || "").trim(),
    fen_before: String(annotation.fen_before || "").trim(),
    fen_after: String(annotation.fen_after || "").trim(),
    human_comment_before: String(annotation.human_comment_before || "").trim(),
    human_comment_after: String(annotation.human_comment_after || "").trim(),
    candidate_moves: normalizeTags(annotation.candidate_moves),
    rejected_candidate_moves: normalizeTags(annotation.rejected_candidate_moves),
    expected_reply: String(annotation.expected_reply || "").trim(),
    actual_reply: String(annotation.actual_reply || "").trim(),
    evaluation_human: String(annotation.evaluation_human || "").trim(),
    confidence_level: String(annotation.confidence_level || "").trim(),
    emotional_state: String(annotation.emotional_state || "").trim(),
    is_critical: annotation.is_critical === true,
    critical_type: String(annotation.critical_type || "").trim(),
    mistake_flag: annotation.mistake_flag === true,
    lesson_flag: annotation.lesson_flag === true,
    position_id: annotation.position_id || null,
    mistake_id: annotation.mistake_id || null,
    repair_id: annotation.repair_id || null,
    created_at: annotation.created_at || new Date().toISOString(),
    updated_at: annotation.updated_at || new Date().toISOString()
  };
}

function normalizePosition(position) {
  const parsedMoveNumber = Number.parseInt(position.move_number, 10);

  return {
    id: position.id || crypto.randomUUID(),
    fen: String(position.fen || "").trim(),
    pgn_context: String(position.pgn_context || "").trim(),
    side_to_move: normalizeChoice(position.side_to_move, ["w", "b"], "w"),
    move_number: Number.isFinite(parsedMoveNumber) && parsedMoveNumber > 0 ? parsedMoveNumber : null,
    source_type: String(position.source_type || "").trim(),
    source_id: position.source_id || null,
    source_label: String(position.source_label || "").trim(),
    source_url: String(position.source_url || "").trim(),
    title: String(position.title || "").trim(),
    short_question: String(position.short_question || "").trim(),
    position_type: normalizeChoice(position.position_type, POSITION_TYPE_VALUES, "middlegame"),
    themes: normalizeTags(position.themes),
    tags: normalizeTags(position.tags),
    difficulty: String(position.difficulty || "").trim(),
    priority: String(position.priority || "").trim(),
    human_evaluation: String(position.human_evaluation || "").trim(),
    correct_idea: String(position.correct_idea || "").trim(),
    wrong_idea: String(position.wrong_idea || "").trim(),
    candidate_moves: normalizeTags(position.candidate_moves),
    best_human_move: String(position.best_human_move || "").trim(),
    lesson: String(position.lesson || "").trim(),
    linked_repair_id: position.linked_repair_id || null,
    linked_opening_node_id: position.linked_opening_node_id || null,
    linked_game_id: position.linked_game_id || null,
    linked_book_id: position.linked_book_id || null,
    linked_book_note_id: position.linked_book_note_id || null,
    review_enabled: normalizeBoolean(position.review_enabled, true),
    last_reviewed_at: normalizeOptionalDateTime(position.last_reviewed_at),
    next_review_at: normalizeOptionalDateTime(position.next_review_at),
    created_at: position.created_at || new Date().toISOString(),
    updated_at: position.updated_at || new Date().toISOString()
  };
}

function normalizeMistake(mistake) {
  const parsedMoveNumber = Number.parseInt(mistake.move_number, 10);

  return {
    id: mistake.id || crypto.randomUUID(),
    title: String(mistake.title || "").trim(),
    source_type: String(mistake.source_type || "").trim(),
    source_id: mistake.source_id || null,
    position_id: mistake.position_id || null,
    linked_opening_node_id: mistake.linked_opening_node_id || null,
    move_number: Number.isFinite(parsedMoveNumber) && parsedMoveNumber > 0 ? parsedMoveNumber : null,
    category: normalizeChoice(mistake.category, MISTAKE_CATEGORY_VALUES, "calculation"),
    cause: String(mistake.cause || "").trim(),
    severity: normalizeChoice(mistake.severity, MISTAKE_SEVERITY_VALUES, "medium"),
    phase: normalizeChoice(mistake.phase, GAME_PHASE_VALUES, "middlegame"),
    side: normalizeChoice(String(mistake.side || "").toLowerCase(), ["white", "black"], "white"),
    what_i_played: String(mistake.what_i_played || "").trim(),
    what_i_missed: String(mistake.what_i_missed || "").trim(),
    why_it_happened: String(mistake.why_it_happened || "").trim(),
    correct_thinking_rule: String(mistake.correct_thinking_rule || "").trim(),
    recurrence_key: String(mistake.recurrence_key || "").trim(),
    tags: normalizeTags(mistake.tags),
    created_at: mistake.created_at || new Date().toISOString(),
    updated_at: mistake.updated_at || new Date().toISOString()
  };
}

function normalizeSupportCard(card) {
  return {
    id: card.id || crypto.randomUUID(),
    title: normalizeText(card.title),
    body: normalizeText(card.body),
    card_type: normalizeChoice(card.card_type, SUPPORT_CARD_TYPE_VALUES, "note"),
    category: normalizeChoice(card.category, SUPPORT_CARD_CATEGORY_VALUES, "other"),
    pinned: card.pinned === true,
    priority: normalizeChoice(card.priority, SUPPORT_PRIORITY_VALUES, "normal"),
    tags: normalizeTags(card.tags),
    source: normalizeText(card.source),
    source_url: normalizeText(card.source_url),
    status: normalizeChoice(card.status, ["active", "archived"], "active"),
    created_at: card.created_at || new Date().toISOString(),
    updated_at: card.updated_at || new Date().toISOString(),
    last_reviewed_at: normalizeOptionalDateTime(card.last_reviewed_at),
    review_count: Math.max(0, normalizeIntegerOrNull(card.review_count, { min: 0 }) || 0)
  };
}

function normalizeGoal(goal) {
  return {
    id: goal.id || crypto.randomUUID(),
    title: normalizeText(goal.title),
    goal_type: normalizeChoice(goal.goal_type, GOAL_TYPE_VALUES, "custom"),
    description: normalizeText(goal.description),
    why: normalizeText(goal.why),
    success_criteria: normalizeText(goal.success_criteria),
    current_value: normalizeNumberOrNull(goal.current_value),
    target_value: normalizeNumberOrNull(goal.target_value),
    unit: normalizeText(goal.unit),
    manual_progress_percent: clampNumber(goal.manual_progress_percent, 0, 100),
    target_date: normalizeDateKey(goal.target_date),
    status: normalizeChoice(goal.status, GOAL_STATUS_VALUES, "active"),
    priority: normalizeChoice(goal.priority, SUPPORT_PRIORITY_VALUES, "normal"),
    parent_goal_id: goal.parent_goal_id || null,
    linked_book_id: goal.linked_book_id || null,
    linked_support_card_ids: normalizeIdArray(goal.linked_support_card_ids),
    tags: normalizeTags(goal.tags),
    created_at: goal.created_at || new Date().toISOString(),
    updated_at: goal.updated_at || new Date().toISOString(),
    completed_at: normalizeOptionalDateTime(goal.completed_at),
    last_touched_at: normalizeOptionalDateTime(goal.last_touched_at)
  };
}

function normalizeAppReminder(reminder) {
  return {
    id: reminder.id || crypto.randomUUID(),
    title: normalizeText(reminder.title),
    note: normalizeText(reminder.note),
    reminder_type: normalizeChoice(reminder.reminder_type, REMINDER_TYPE_VALUES, "custom"),
    due_date: normalizeDateKey(reminder.due_date),
    due_time: normalizeText(reminder.due_time),
    repeat_rule: normalizeChoice(reminder.repeat_rule, REMINDER_REPEAT_VALUES, "none"),
    repeat_interval: Math.max(1, normalizeIntegerOrNull(reminder.repeat_interval, { min: 1 }) || 1),
    repeat_days: normalizeStringArray(reminder.repeat_days).filter(day => REMINDER_WEEKDAY_VALUES.includes(day)),
    status: normalizeChoice(reminder.status, REMINDER_STATUS_VALUES, "active"),
    snooze_until: normalizeDateKey(reminder.snooze_until),
    priority: normalizeChoice(reminder.priority, SUPPORT_PRIORITY_VALUES, "normal"),
    linked_goal_id: reminder.linked_goal_id || null,
    linked_book_id: reminder.linked_book_id || null,
    linked_support_card_id: reminder.linked_support_card_id || null,
    tags: normalizeTags(reminder.tags),
    created_at: reminder.created_at || new Date().toISOString(),
    updated_at: reminder.updated_at || new Date().toISOString(),
    completed_at: normalizeOptionalDateTime(reminder.completed_at)
  };
}

function normalizeBook(book) {
  return {
    id: book.id || crypto.randomUUID(),
    title: normalizeText(book.title),
    author: normalizeText(book.author),
    format: normalizeChoice(book.format, BOOK_FORMAT_VALUES, "book"),
    status: normalizeChoice(book.status, BOOK_STATUS_VALUES, "want_to_read"),
    area: normalizeChoice(book.area, BOOK_AREA_VALUES, "general"),
    reason: normalizeText(book.reason),
    what_it_teaches: normalizeText(book.what_it_teaches),
    current_page: normalizeIntegerOrNull(book.current_page, { min: 0 }),
    total_pages: normalizeIntegerOrNull(book.total_pages, { min: 1 }),
    progress_percent: clampNumber(book.progress_percent, 0, 100),
    started_at: normalizeDateKey(book.started_at),
    target_finish_date: normalizeDateKey(book.target_finish_date),
    finished_at: normalizeDateKey(book.finished_at),
    rating: normalizeIntegerOrNull(book.rating, { min: 1, max: 5 }),
    key_lessons: normalizeText(book.key_lessons),
    action_items: normalizeText(book.action_items),
    source_url: normalizeText(book.source_url),
    file_label: normalizeText(book.file_label),
    tags: normalizeTags(book.tags),
    created_at: book.created_at || new Date().toISOString(),
    updated_at: book.updated_at || new Date().toISOString()
  };
}

function normalizeBookNote(note) {
  return {
    id: note.id || crypto.randomUUID(),
    book_id: note.book_id || null,
    title: normalizeText(note.title),
    page: normalizeText(note.page),
    chapter: normalizeText(note.chapter),
    note: normalizeText(note.note),
    lesson: normalizeText(note.lesson),
    action_item: normalizeText(note.action_item),
    tags: normalizeTags(note.tags),
    linked_opening_node_id: note.linked_opening_node_id || null,
    linked_position_id: note.linked_position_id || null,
    linked_repair_id: note.linked_repair_id || null,
    review_enabled: normalizeBoolean(note.review_enabled, false),
    created_at: note.created_at || new Date().toISOString(),
    updated_at: note.updated_at || new Date().toISOString()
  };
}

function normalizeTournamentNote(note) {
  return {
    id: note.id || crypto.randomUUID(),
    event_name: normalizeText(note.event_name),
    event_date: normalizeDateKey(note.event_date),
    event_location: normalizeText(note.event_location),
    time_control: normalizeText(note.time_control),
    section: normalizeText(note.section),
    status: normalizeChoice(note.status, TOURNAMENT_STATUS_VALUES, "planned"),
    pre_event_goal: normalizeText(note.pre_event_goal),
    opening_focus: normalizeText(note.opening_focus),
    mental_focus: normalizeText(note.mental_focus),
    practical_checklist: normalizeText(note.practical_checklist),
    round_notes: normalizeText(note.round_notes),
    after_event_lessons: normalizeText(note.after_event_lessons),
    linked_goal_id: note.linked_goal_id || null,
    linked_game_id: note.linked_game_id || null,
    linked_position_id: note.linked_position_id || null,
    linked_repair_id: note.linked_repair_id || null,
    tags: normalizeTags(note.tags),
    created_at: note.created_at || new Date().toISOString(),
    updated_at: note.updated_at || new Date().toISOString()
  };
}

function normalizeQuickIdea(idea) {
  return {
    id: idea.id || crypto.randomUUID(),
    title: normalizeText(idea.title),
    body: normalizeText(idea.body),
    idea_type: normalizeChoice(idea.idea_type, QUICK_IDEA_TYPE_VALUES, "general"),
    status: normalizeChoice(idea.status, QUICK_IDEA_STATUS_VALUES, "inbox"),
    converted_to_type: normalizeText(idea.converted_to_type),
    converted_to_id: normalizeText(idea.converted_to_id),
    tags: normalizeTags(idea.tags),
    created_at: idea.created_at || new Date().toISOString(),
    updated_at: idea.updated_at || new Date().toISOString()
  };
}

function normalizeReviewItem(item) {
  return {
    id: item.id || crypto.randomUUID(),
    source_type: normalizeChoice(item.source_type, REVIEW_SOURCE_TYPE_VALUES, "position"),
    source_id: String(item.source_id || "").trim(),
    source_label: normalizeText(item.source_label),
    due_at: normalizeOptionalDateTime(item.due_at),
    last_reviewed_at: normalizeOptionalDateTime(item.last_reviewed_at),
    interval_days: Math.max(0, normalizeIntegerOrNull(item.interval_days, { min: 0 }) || 0),
    ease_score: Number.isFinite(Number(item.ease_score)) ? Number(item.ease_score) : 2.5,
    review_count: Math.max(0, normalizeIntegerOrNull(item.review_count, { min: 0 }) || 0),
    success_count: Math.max(0, normalizeIntegerOrNull(item.success_count, { min: 0 }) || 0),
    fail_count: Math.max(0, normalizeIntegerOrNull(item.fail_count, { min: 0 }) || 0),
    current_streak: Math.max(0, normalizeIntegerOrNull(item.current_streak, { min: 0 }) || 0),
    lapse_count: Math.max(0, normalizeIntegerOrNull(item.lapse_count, { min: 0 }) || 0),
    priority: normalizeChoice(item.priority, SUPPORT_PRIORITY_VALUES, "normal"),
    status: normalizeChoice(item.status, REVIEW_ITEM_STATUS_VALUES, "active"),
    confidence_after_review: normalizeIntegerOrNull(item.confidence_after_review, { min: 1, max: 5 }),
    review_notes: normalizeText(item.review_notes),
    last_result: normalizeChoice(item.last_result, REVIEW_RESULT_VALUES, ""),
    created_at: item.created_at || new Date().toISOString(),
    updated_at: item.updated_at || new Date().toISOString()
  };
}

function normalizeRepairAttempt(attempt) {
  return {
    id: attempt.id || crypto.randomUUID(),
    repair_id: attempt.repair_id || null,
    attempted_at: normalizeOptionalDateTime(attempt.attempted_at) || new Date().toISOString(),
    result: normalizeChoice(attempt.result, REVIEW_RESULT_VALUES, "again"),
    answer_text: normalizeText(attempt.answer_text),
    confidence: normalizeIntegerOrNull(attempt.confidence, { min: 1, max: 5 }),
    note: normalizeText(attempt.note),
    created_at: attempt.created_at || attempt.attempted_at || new Date().toISOString(),
    updated_at: attempt.updated_at || attempt.attempted_at || new Date().toISOString()
  };
}

function readLocalJson(key) {
  const raw = workspaceStorage.getItem(key);
  return raw ? JSON.parse(raw) : null;
}

function writeLocalJson(key, value) {
  workspaceStorage.setItem(key, JSON.stringify(value));
  window.dispatchEvent(new CustomEvent("gm-study-data-change"));
}

function clearLocalJson(key) {
  workspaceStorage.removeItem(key);
}

function hasLocalJson(key) {
  return workspaceStorage.getItem(key) !== null;
}

function readStoredArray(key, normalizer) {
  const raw = readLocalJson(key);
  return Array.isArray(raw) ? raw.map(normalizer) : [];
}

function writeNonEmptySnapshot(key, value) {
  if (Array.isArray(value) && value.length) {
    writeLocalJson(key, value);
  }
}

function storeCurrentNodes(nodes) {
  writeLocalJson(NODE_STORAGE_KEY, nodes);
  writeNonEmptySnapshot(NODE_SNAPSHOT_KEY, nodes);
}

function storeCurrentRepairs(items) {
  writeLocalJson(REPAIR_STORAGE_KEY, items);
  writeNonEmptySnapshot(REPAIR_SNAPSHOT_KEY, items);
}

function storeCurrentFlatCollection(storageKey, snapshotKey, items) {
  writeLocalJson(storageKey, items);
  writeNonEmptySnapshot(snapshotKey, items);
}

function loadLocalFlatCollection(storageKey, snapshotKey, normalizer, fallback = []) {
  if (hasLocalJson(storageKey)) {
    const clean = readStoredArray(storageKey, normalizer);
    storeCurrentFlatCollection(storageKey, snapshotKey, clean);
    return clean;
  }

  const snapshot = readStoredArray(snapshotKey, normalizer);
  if (snapshot.length) {
    storeCurrentFlatCollection(storageKey, snapshotKey, snapshot);
    return snapshot;
  }

  const clean = fallback.map(normalizer);
  storeCurrentFlatCollection(storageKey, snapshotKey, clean);
  return clean;
}

function loadPendingNodes() {
  return readStoredArray(PENDING_NODE_SYNC_KEY, normalizeNode);
}

function loadPendingRepairs() {
  return readStoredArray(PENDING_REPAIR_SYNC_KEY, normalizeRepairItem);
}

function loadPendingGames() {
  return readStoredArray(PENDING_GAME_SYNC_KEY, normalizeGame);
}

function loadPendingGameAnnotations() {
  return readStoredArray(PENDING_GAME_ANNOTATION_SYNC_KEY, normalizeGameAnnotation);
}

function loadPendingPositions() {
  return readStoredArray(PENDING_POSITION_SYNC_KEY, normalizePosition);
}

function loadPendingMistakes() {
  return readStoredArray(PENDING_MISTAKE_SYNC_KEY, normalizeMistake);
}

function loadPendingReviewItems() {
  return readStoredArray(PENDING_REVIEW_ITEM_SYNC_KEY, normalizeReviewItem);
}

function loadPendingRepairAttempts() {
  return readStoredArray(PENDING_REPAIR_ATTEMPT_SYNC_KEY, normalizeRepairAttempt);
}

function hasPendingNodes() {
  return hasLocalJson(PENDING_NODE_SYNC_KEY);
}

function hasPendingRepairs() {
  return hasLocalJson(PENDING_REPAIR_SYNC_KEY);
}

function hasPendingGames() {
  return hasLocalJson(PENDING_GAME_SYNC_KEY);
}

function hasPendingGameAnnotations() {
  return hasLocalJson(PENDING_GAME_ANNOTATION_SYNC_KEY);
}

function hasPendingPositions() {
  return hasLocalJson(PENDING_POSITION_SYNC_KEY);
}

function hasPendingMistakes() {
  return hasLocalJson(PENDING_MISTAKE_SYNC_KEY);
}

function hasPendingReviewItems() {
  return hasLocalJson(PENDING_REVIEW_ITEM_SYNC_KEY);
}

function hasPendingRepairAttempts() {
  return hasLocalJson(PENDING_REPAIR_ATTEMPT_SYNC_KEY);
}

function markPendingNodes(nodes) {
  writeLocalJson(PENDING_NODE_SYNC_KEY, nodes);
}

function markPendingRepairs(items) {
  writeLocalJson(PENDING_REPAIR_SYNC_KEY, items);
}

function markPendingGames(items) {
  writeLocalJson(PENDING_GAME_SYNC_KEY, items);
}

function markPendingGameAnnotations(items) {
  writeLocalJson(PENDING_GAME_ANNOTATION_SYNC_KEY, items);
}

function markPendingPositions(items) {
  writeLocalJson(PENDING_POSITION_SYNC_KEY, items);
}

function markPendingMistakes(items) {
  writeLocalJson(PENDING_MISTAKE_SYNC_KEY, items);
}

function markPendingReviewItems(items) {
  writeLocalJson(PENDING_REVIEW_ITEM_SYNC_KEY, items);
}

function markPendingRepairAttempts(items) {
  writeLocalJson(PENDING_REPAIR_ATTEMPT_SYNC_KEY, items);
}

function clearPendingNodes() {
  clearLocalJson(PENDING_NODE_SYNC_KEY);
}

function clearPendingRepairs() {
  clearLocalJson(PENDING_REPAIR_SYNC_KEY);
}

function clearPendingGames() {
  clearLocalJson(PENDING_GAME_SYNC_KEY);
}

function clearPendingGameAnnotations() {
  clearLocalJson(PENDING_GAME_ANNOTATION_SYNC_KEY);
}

function clearPendingPositions() {
  clearLocalJson(PENDING_POSITION_SYNC_KEY);
}

function clearPendingMistakes() {
  clearLocalJson(PENDING_MISTAKE_SYNC_KEY);
}

function clearPendingReviewItems() {
  clearLocalJson(PENDING_REVIEW_ITEM_SYNC_KEY);
}

function clearPendingRepairAttempts() {
  clearLocalJson(PENDING_REPAIR_ATTEMPT_SYNC_KEY);
}

function loadPendingFlatCollection(storageKey, normalizer) {
  return readStoredArray(storageKey, normalizer);
}

function hasPendingFlatCollection(storageKey) {
  return hasLocalJson(storageKey);
}

function markPendingFlatCollection(storageKey, items) {
  writeLocalJson(storageKey, items);
}

function clearPendingFlatCollection(storageKey) {
  clearLocalJson(storageKey);
}

function loadLocalNodes() {
  if (hasLocalJson(NODE_STORAGE_KEY)) {
    const clean = readStoredArray(NODE_STORAGE_KEY, normalizeNode);
    storeCurrentNodes(clean);
    return clean;
  }

  if (hasLocalJson(LEGACY_NODE_STORAGE_KEY)) {
    const clean = readStoredArray(LEGACY_NODE_STORAGE_KEY, normalizeNode);
    storeCurrentNodes(clean);
    return clean;
  }

  const snapshot = readStoredArray(NODE_SNAPSHOT_KEY, normalizeNode);
  if (snapshot.length) {
    storeCurrentNodes(snapshot);
    return snapshot;
  }

  const cleanSeed = seedNodes.map(normalizeNode);
  storeCurrentNodes(cleanSeed);
  return cleanSeed;
}

function loadLocalRepairs() {
  if (hasLocalJson(REPAIR_STORAGE_KEY)) {
    const clean = readStoredArray(REPAIR_STORAGE_KEY, normalizeRepairItem);
    storeCurrentRepairs(clean);
    return clean;
  }

  const snapshot = readStoredArray(REPAIR_SNAPSHOT_KEY, normalizeRepairItem);
  if (snapshot.length) {
    storeCurrentRepairs(snapshot);
    return snapshot;
  }

  const clean = [];
  storeCurrentRepairs(clean);
  return clean;
}

function storeCurrentGames(items) {
  storeCurrentFlatCollection(GAME_STORAGE_KEY, GAME_SNAPSHOT_KEY, items);
}

function storeCurrentGameAnnotations(items) {
  storeCurrentFlatCollection(GAME_ANNOTATION_STORAGE_KEY, GAME_ANNOTATION_SNAPSHOT_KEY, items);
}

function storeCurrentPositions(items) {
  storeCurrentFlatCollection(POSITION_STORAGE_KEY, POSITION_SNAPSHOT_KEY, items);
}

function storeCurrentMistakes(items) {
  storeCurrentFlatCollection(MISTAKE_STORAGE_KEY, MISTAKE_SNAPSHOT_KEY, items);
}

function storeCurrentSupportCards(items) {
  storeCurrentFlatCollection(SUPPORT_CARD_STORAGE_KEY, SUPPORT_CARD_SNAPSHOT_KEY, items);
}

function storeCurrentGoals(items) {
  storeCurrentFlatCollection(GOAL_STORAGE_KEY, GOAL_SNAPSHOT_KEY, items);
}

function storeCurrentAppReminders(items) {
  storeCurrentFlatCollection(APP_REMINDER_STORAGE_KEY, APP_REMINDER_SNAPSHOT_KEY, items);
}

function storeCurrentBooks(items) {
  storeCurrentFlatCollection(BOOK_STORAGE_KEY, BOOK_SNAPSHOT_KEY, items);
}

function storeCurrentBookNotes(items) {
  storeCurrentFlatCollection(BOOK_NOTE_STORAGE_KEY, BOOK_NOTE_SNAPSHOT_KEY, items);
}

function storeCurrentTournamentNotes(items) {
  storeCurrentFlatCollection(TOURNAMENT_NOTE_STORAGE_KEY, TOURNAMENT_NOTE_SNAPSHOT_KEY, items);
}

function storeCurrentQuickIdeas(items) {
  storeCurrentFlatCollection(QUICK_IDEA_STORAGE_KEY, QUICK_IDEA_SNAPSHOT_KEY, items);
}

function storeCurrentReviewItems(items) {
  storeCurrentFlatCollection(REVIEW_ITEM_STORAGE_KEY, REVIEW_ITEM_SNAPSHOT_KEY, items);
}

function storeCurrentRepairAttempts(items) {
  storeCurrentFlatCollection(REPAIR_ATTEMPT_STORAGE_KEY, REPAIR_ATTEMPT_SNAPSHOT_KEY, items);
}

function loadLocalGames() {
  return loadLocalFlatCollection(GAME_STORAGE_KEY, GAME_SNAPSHOT_KEY, normalizeGame, []);
}

function loadLocalGameAnnotations() {
  return loadLocalFlatCollection(GAME_ANNOTATION_STORAGE_KEY, GAME_ANNOTATION_SNAPSHOT_KEY, normalizeGameAnnotation, []);
}

function loadLocalPositions() {
  return loadLocalFlatCollection(POSITION_STORAGE_KEY, POSITION_SNAPSHOT_KEY, normalizePosition, []);
}

function loadLocalMistakes() {
  return loadLocalFlatCollection(MISTAKE_STORAGE_KEY, MISTAKE_SNAPSHOT_KEY, normalizeMistake, []);
}

function loadLocalSupportCards() {
  return loadLocalFlatCollection(SUPPORT_CARD_STORAGE_KEY, SUPPORT_CARD_SNAPSHOT_KEY, normalizeSupportCard, []);
}

function loadLocalGoals() {
  return loadLocalFlatCollection(GOAL_STORAGE_KEY, GOAL_SNAPSHOT_KEY, normalizeGoal, []);
}

function loadLocalAppReminders() {
  return loadLocalFlatCollection(APP_REMINDER_STORAGE_KEY, APP_REMINDER_SNAPSHOT_KEY, normalizeAppReminder, []);
}

function loadLocalBooks() {
  return loadLocalFlatCollection(BOOK_STORAGE_KEY, BOOK_SNAPSHOT_KEY, normalizeBook, []);
}

function loadLocalBookNotes() {
  return loadLocalFlatCollection(BOOK_NOTE_STORAGE_KEY, BOOK_NOTE_SNAPSHOT_KEY, normalizeBookNote, []);
}

function loadLocalTournamentNotes() {
  return loadLocalFlatCollection(TOURNAMENT_NOTE_STORAGE_KEY, TOURNAMENT_NOTE_SNAPSHOT_KEY, normalizeTournamentNote, []);
}

function loadLocalQuickIdeas() {
  return loadLocalFlatCollection(QUICK_IDEA_STORAGE_KEY, QUICK_IDEA_SNAPSHOT_KEY, normalizeQuickIdea, []);
}

function loadLocalReviewItems() {
  return loadLocalFlatCollection(REVIEW_ITEM_STORAGE_KEY, REVIEW_ITEM_SNAPSHOT_KEY, normalizeReviewItem, []);
}

function loadLocalRepairAttempts() {
  return loadLocalFlatCollection(REPAIR_ATTEMPT_STORAGE_KEY, REPAIR_ATTEMPT_SNAPSHOT_KEY, normalizeRepairAttempt, []);
}

function describeError(error) {
  return `${error?.message || ""} ${error?.details || ""} ${error?.hint || ""}`.toLowerCase();
}

function isConnectivityError(error) {
  const text = describeError(error);
  return (
    error?.name === "TypeError" ||
    text.includes("failed to fetch") ||
    text.includes("fetch failed") ||
    text.includes("network") ||
    text.includes("offline") ||
    text.includes("load failed")
  );
}

function isMissingColumnError(error, columnName) {
  const text = describeError(error);
  return text.includes(columnName.toLowerCase()) || (text.includes("column") && text.includes("schema cache"));
}

function isMissingTableError(error, tableName) {
  const text = describeError(error);
  return text.includes(tableName.toLowerCase()) || text.includes("does not exist") || text.includes("relation");
}

function isSchemaDriftError(error) {
  const text = describeError(error);
  return (
    text.includes("schema cache") ||
    text.includes("could not find") ||
    text.includes("column") ||
    text.includes("record") && text.includes("schema") ||
    text.includes("does not exist") ||
    text.includes("relation")
  );
}

function warnSchemaDrift(label, error) {
  console.warn(
    `${label} could not fully sync to Supabase because the remote schema is behind this app build. ` +
    `Keeping the latest save locally until you run the updated supabase/schema.sql.`,
    error
  );
}

function rowsMatchExactly(sourceRows, expectedRows) {
  if (sourceRows.length !== expectedRows.length) return false;

  const serializedById = new Map(
    sourceRows.map(row => [row.id, JSON.stringify(row)])
  );

  return expectedRows.every(row => serializedById.get(row.id) === JSON.stringify(row));
}

function ensureUniqueIds(items, label) {
  const seen = new Set();

  for (const item of items) {
    if (seen.has(item.id)) {
      throw new Error(`Cannot save ${label}: duplicate id ${item.id}.`);
    }

    seen.add(item.id);
  }
}

function topologicallySortNodes(nodes) {
  ensureUniqueIds(nodes, "opening tree");

  const byId = new Map(nodes.map(node => [node.id, node]));
  const visiting = new Set();
  const visited = new Set();
  const ordered = [];

  function visit(node) {
    if (visited.has(node.id)) return;

    if (visiting.has(node.id)) {
      throw new Error("Cannot save the opening tree because it contains a parent cycle.");
    }

    visiting.add(node.id);

    if (node.parent_id) {
      const parent = byId.get(node.parent_id);
      if (!parent) {
        throw new Error(`Cannot save move "${node.move}" because its parent is missing from the tree.`);
      }

      visit(parent);
    }

    visiting.delete(node.id);
    visited.add(node.id);
    ordered.push(node);
  }

  for (const node of nodes) {
    visit(node);
  }

  return ordered;
}

function deleteRootsForRemovedNodes(remoteNodes, keepIds) {
  const remoteById = new Map(remoteNodes.map(node => [node.id, node]));
  const removeIds = remoteNodes
    .filter(node => !keepIds.has(node.id))
    .map(node => node.id);
  const removeSet = new Set(removeIds);

  return removeIds.filter(id => {
    const parentId = remoteById.get(id)?.parent_id || null;
    return !parentId || !removeSet.has(parentId);
  });
}

async function supportsColumn(client, table, columnName) {
  const cacheKey = `${table}:${columnName}`;
  if (supportCache.has(cacheKey)) return supportCache.get(cacheKey);

  const { error } = await client.from(table).select(columnName).limit(1);

  if (!error) {
    supportCache.set(cacheKey, true);
    return true;
  }

  if (isMissingColumnError(error, columnName)) {
    console.warn(`Supabase table ${table} is missing ${columnName}. Run the updated supabase/schema.sql to sync the new app fields.`);
    supportCache.set(cacheKey, false);
    return false;
  }

  throw error;
}

async function openingNodeSupport(client, table) {
  const [highlightKind, isPreferred, excludeFromTraining, isPracticeCard] = await Promise.all([
    supportsColumn(client, table, "highlight_kind"),
    supportsColumn(client, table, "is_preferred"),
    supportsColumn(client, table, "exclude_from_training"),
    supportsColumn(client, table, "is_practice_card")
  ]);

  return { highlightKind, isPreferred, excludeFromTraining, isPracticeCard };
}

function stripUnsupportedNodeFields(node, support) {
  const row = { ...node };
  if (!support.highlightKind) delete row.highlight_kind;
  if (!support.isPreferred) delete row.is_preferred;
  if (!support.excludeFromTraining) delete row.exclude_from_training;
  if (support.isPracticeCard) row.is_practice_card = node.exclude_from_training !== true;
  else delete row.is_practice_card;
  return row;
}

async function flatTableAvailable(client, table, label) {
  const cacheKey = `table:${table}`;
  if (supportCache.has(cacheKey)) return supportCache.get(cacheKey);

  const { error } = await client.from(table).select("id").limit(1);

  if (!error) {
    supportCache.set(cacheKey, true);
    return true;
  }

  if (isMissingTableError(error, table)) {
    console.warn(`Supabase table ${table} does not exist yet. ${label} will stay in localStorage until you run the updated supabase/schema.sql.`);
    supportCache.set(cacheKey, false);
    return false;
  }

  throw error;
}

async function repairTableAvailable(client, table) {
  return flatTableAvailable(client, table, "Repairs");
}

async function loadNodesFromRemote(client, table) {
  const { data, error } = await client
    .from(table)
    .select("*")
    .eq("user_id", requireWorkspaceUserId())
    .order("created_at", { ascending: true });

  if (error) {
    console.error("Supabase load failed:", error);
    throw error;
  }

  return (data || []).map(normalizeNode);
}

async function loadRepairItemsFromRemote(client, table) {
  const { data, error } = await client
    .from(table)
    .select("*")
    .eq("user_id", requireWorkspaceUserId())
    .order("created_at", { ascending: false });

  if (error) {
    console.error("Supabase repair load failed:", error);
    throw error;
  }

  return (data || []).map(normalizeRepairItem);
}

async function loadGamesFromRemote(client, table) {
  const { data, error } = await client
    .from(table)
    .select("*")
    .eq("user_id", requireWorkspaceUserId())
    .order("created_at", { ascending: false });

  if (error) {
    console.error("Supabase game load failed:", error);
    throw error;
  }

  return (data || []).map(normalizeGame);
}

async function loadGameAnnotationsFromRemote(client, table) {
  const { data, error } = await client
    .from(table)
    .select("*")
    .eq("user_id", requireWorkspaceUserId())
    .order("game_id", { ascending: true })
    .order("ply", { ascending: true });

  if (error) {
    console.error("Supabase annotation load failed:", error);
    throw error;
  }

  return (data || []).map(normalizeGameAnnotation);
}

async function loadPositionsFromRemote(client, table) {
  const { data, error } = await client
    .from(table)
    .select("*")
    .eq("user_id", requireWorkspaceUserId())
    .order("created_at", { ascending: false });

  if (error) {
    console.error("Supabase position load failed:", error);
    throw error;
  }

  return (data || []).map(normalizePosition);
}

async function loadMistakesFromRemote(client, table) {
  const { data, error } = await client
    .from(table)
    .select("*")
    .eq("user_id", requireWorkspaceUserId())
    .order("created_at", { ascending: false });

  if (error) {
    console.error("Supabase mistake load failed:", error);
    throw error;
  }

  return (data || []).map(normalizeMistake);
}

async function loadSupportCardsFromRemote(client, table) {
  const { data, error } = await client
    .from(table)
    .select("*")
    .eq("user_id", requireWorkspaceUserId())
    .order("pinned", { ascending: false })
    .order("updated_at", { ascending: false });

  if (error) {
    console.error("Supabase support card load failed:", error);
    throw error;
  }

  return (data || []).map(normalizeSupportCard);
}

async function loadGoalsFromRemote(client, table) {
  const { data, error } = await client
    .from(table)
    .select("*")
    .eq("user_id", requireWorkspaceUserId())
    .order("updated_at", { ascending: false });

  if (error) {
    console.error("Supabase goal load failed:", error);
    throw error;
  }

  return (data || []).map(normalizeGoal);
}

async function loadAppRemindersFromRemote(client, table) {
  const { data, error } = await client
    .from(table)
    .select("*")
    .eq("user_id", requireWorkspaceUserId())
    .order("updated_at", { ascending: false });

  if (error) {
    console.error("Supabase reminder load failed:", error);
    throw error;
  }

  return (data || []).map(normalizeAppReminder);
}

async function loadBooksFromRemote(client, table) {
  const { data, error } = await client
    .from(table)
    .select("*")
    .eq("user_id", requireWorkspaceUserId())
    .order("updated_at", { ascending: false });

  if (error) {
    console.error("Supabase book load failed:", error);
    throw error;
  }

  return (data || []).map(normalizeBook);
}

async function loadBookNotesFromRemote(client, table) {
  const { data, error } = await client
    .from(table)
    .select("*")
    .eq("user_id", requireWorkspaceUserId())
    .order("book_id", { ascending: true })
    .order("created_at", { ascending: true });

  if (error) {
    console.error("Supabase book note load failed:", error);
    throw error;
  }

  return (data || []).map(normalizeBookNote);
}

async function loadTournamentNotesFromRemote(client, table) {
  const { data, error } = await client
    .from(table)
    .select("*")
    .eq("user_id", requireWorkspaceUserId())
    .order("created_at", { ascending: false });

  if (error) {
    console.error("Supabase tournament note load failed:", error);
    throw error;
  }

  return (data || []).map(normalizeTournamentNote);
}

async function loadQuickIdeasFromRemote(client, table) {
  const { data, error } = await client
    .from(table)
    .select("*")
    .eq("user_id", requireWorkspaceUserId())
    .order("created_at", { ascending: false });

  if (error) {
    console.error("Supabase quick idea load failed:", error);
    throw error;
  }

  return (data || []).map(normalizeQuickIdea);
}

async function loadReviewItemsFromRemote(client, table) {
  const { data, error } = await client
    .from(table)
    .select("*")
    .eq("user_id", requireWorkspaceUserId())
    .order("due_at", { ascending: true })
    .order("updated_at", { ascending: false });

  if (error) {
    console.error("Supabase review item load failed:", error);
    throw error;
  }

  return (data || []).map(normalizeReviewItem);
}

async function loadRepairAttemptsFromRemote(client, table) {
  const { data, error } = await client
    .from(table)
    .select("*")
    .eq("user_id", requireWorkspaceUserId())
    .order("attempted_at", { ascending: false });

  if (error) {
    console.error("Supabase repair attempt load failed:", error);
    throw error;
  }

  return (data || []).map(normalizeRepairAttempt);
}

function groupNodesByDepth(orderedNodes) {
  const depthById = new Map();
  const layers = [];

  for (const node of orderedNodes) {
    const depth = node.parent_id && depthById.has(node.parent_id)
      ? depthById.get(node.parent_id) + 1
      : 0;
    depthById.set(node.id, depth);
    if (!layers[depth]) layers[depth] = [];
    layers[depth].push(node);
  }

  return layers.filter(Boolean);
}

async function syncNodesToRemote(client, table, clean, options = {}) {
  const { allowEmpty = false } = options;
  const support = await openingNodeSupport(client, table);
  const remoteNodes = await loadNodesFromRemote(client, table);

  if (!allowEmpty && !clean.length && remoteNodes.length) {
    throw new Error("Refusing to replace a non-empty opening tree with an empty save payload.");
  }

  const orderedNodes = topologicallySortNodes(clean);
  const remoteSerialized = new Map(remoteNodes.map(node => [node.id, JSON.stringify(node)]));
  const changedNodes = orderedNodes.filter(node => remoteSerialized.get(node.id) !== JSON.stringify(node));

  for (const layer of groupNodesByDepth(changedNodes)) {
    const payload = layer.map(node => ({ ...stripUnsupportedNodeFields(node, support), user_id: requireWorkspaceUserId() }));
    const { error } = await client.from(table).upsert(payload, { onConflict: "id" });

    if (error) {
      console.error("Supabase upsert failed:", error);
      throw error;
    }
  }

  const keepIds = new Set(clean.map(node => node.id));
  const deleteRoots = deleteRootsForRemovedNodes(remoteNodes, keepIds);

  if (deleteRoots.length) {
    const { error } = await client.from(table).delete().eq("user_id", requireWorkspaceUserId()).in("id", deleteRoots);

    if (error) {
      console.error("Supabase delete failed:", error);
      throw error;
    }
  }
}

async function syncRepairItemsToRemote(client, table, clean, options = {}) {
  const { allowEmpty = false } = options;
  const remoteItems = await loadRepairItemsFromRemote(client, table);

  if (!allowEmpty && !clean.length && remoteItems.length) {
    throw new Error("Refusing to replace a non-empty repair list with an empty save payload.");
  }

  ensureUniqueIds(clean, "repair list");

  const remoteSerialized = new Map(remoteItems.map(item => [item.id, JSON.stringify(item)]));
  const changedItems = clean.filter(item => remoteSerialized.get(item.id) !== JSON.stringify(item));

  if (changedItems.length) {
    const payload = changedItems.map(item => ({ ...item, user_id: requireWorkspaceUserId() }));
    const { error } = await client.from(table).upsert(payload, { onConflict: "id" });

    if (error) {
      console.error("Supabase repair upsert failed:", error);
      throw error;
    }
  }

  const keepIds = new Set(clean.map(item => item.id));
  const removeIds = remoteItems
    .filter(item => !keepIds.has(item.id))
    .map(item => item.id);

  if (removeIds.length) {
    const { error } = await client.from(table).delete().eq("user_id", requireWorkspaceUserId()).in("id", removeIds);

    if (error) {
      console.error("Supabase repair delete failed:", error);
      throw error;
    }
  }
}

async function syncFlatRowsToRemote(client, table, clean, label, remoteLoader, options = {}) {
  const { allowEmpty = false } = options;
  const remoteItems = await remoteLoader(client, table);

  if (!allowEmpty && !clean.length && remoteItems.length) {
    throw new Error(`Refusing to replace a non-empty ${label} with an empty save payload.`);
  }

  ensureUniqueIds(clean, label);

  const remoteSerialized = new Map(remoteItems.map(item => [item.id, JSON.stringify(item)]));
  const changedItems = clean.filter(item => remoteSerialized.get(item.id) !== JSON.stringify(item));

  if (changedItems.length) {
    const payload = changedItems.map(item => ({ ...item, user_id: requireWorkspaceUserId() }));
    const { error } = await client.from(table).upsert(payload, { onConflict: "id" });

    if (error) {
      console.error(`Supabase ${label} upsert failed:`, error);
      throw error;
    }
  }

  const keepIds = new Set(clean.map(item => item.id));
  const removeIds = remoteItems
    .filter(item => !keepIds.has(item.id))
    .map(item => item.id);

  if (removeIds.length) {
    const { error } = await client.from(table).delete().eq("user_id", requireWorkspaceUserId()).in("id", removeIds);

    if (error) {
      console.error(`Supabase ${label} delete failed:`, error);
      throw error;
    }
  }
}

async function loadNodes() {
  const localNodes = loadLocalNodes();
  const pendingNodes = loadPendingNodes();
  const pendingNodesExist = hasPendingNodes();
  const client = getClient();
  const table = window.APP_CONFIG?.TABLE_NAME || "opening_nodes";

  if (!client) {
    if (pendingNodesExist) {
      storeCurrentNodes(pendingNodes);
      return pendingNodes;
    }

    return localNodes;
  }

  let remoteNodes;
  try {
    remoteNodes = await loadNodesFromRemote(client, table);
  } catch (error) {
    if (isConnectivityError(error)) {
      console.warn("Opening tree remote load is unavailable. Using the local copy instead.", error);
      if (pendingNodesExist) {
        storeCurrentNodes(pendingNodes);
        return pendingNodes;
      }

      return localNodes;
    }

    throw error;
  }

  if (pendingNodesExist && !rowsMatchExactly(remoteNodes, pendingNodes)) {
    console.warn("Remote opening tree does not match the pending local sync. Preserving the local recovery copy instead of overwriting it.");
    storeCurrentNodes(pendingNodes);
    return pendingNodes;
  }

  if (!remoteNodes.length && localNodes.length) {
    console.warn("Remote opening tree is empty while local data still exists. Preserving the local tree instead of overwriting it.");
    return localNodes;
  }

  storeCurrentNodes(remoteNodes);
  clearPendingNodes();
  return remoteNodes;
}

async function saveAllNodes(nodes, options = {}) {
  const { allowEmpty = false } = options;
  const clean = nodes.map(normalizeNode);
  const client = getClient();
  const table = window.APP_CONFIG?.TABLE_NAME || "opening_nodes";

  if (!allowEmpty && !clean.length) {
    if (client) {
      const remoteNodes = await loadNodesFromRemote(client, table);
      if (remoteNodes.length) {
        throw new Error("Refusing to replace a non-empty opening tree with an empty bulk save.");
      }
    } else if (loadLocalNodes().length) {
      throw new Error("Refusing to replace a non-empty local opening tree with an empty bulk save.");
    }
  }

  storeCurrentNodes(clean);
  markPendingNodes(clean);

  if (!client) {
    return clean;
  }

  try {
    await syncNodesToRemote(client, table, clean, { allowEmpty });
    storeCurrentNodes(clean);
    clearPendingNodes();
  } catch (error) {
    if (isConnectivityError(error)) {
      console.warn("Opening tree sync is unavailable. Keeping the latest save locally until the next sync.", error);
      return clean;
    }

    if (isSchemaDriftError(error)) {
      warnSchemaDrift("Opening tree", error);
      return clean;
    }

    throw error;
  }

  return clean;
}

async function upsertNode(node) {
  const nodes = await loadNodes();
  const clean = normalizeNode(node);

  const index = nodes.findIndex(entry => entry.id === clean.id);
  if (index >= 0) nodes[index] = clean;
  else nodes.push(clean);

  await saveAllNodes(nodes);
  return clean;
}

async function deleteNodeAndChildren(id) {
  const nodes = await loadNodes();

  const childrenOf = parentId =>
    nodes
      .filter(node => node.parent_id === parentId)
      .flatMap(node => [node.id, ...childrenOf(node.id)]);

  const removeIds = new Set([id, ...childrenOf(id)]);
  const kept = nodes.filter(node => !removeIds.has(node.id));

  await saveAllNodes(kept, { allowEmpty: true });

  const repairs = await loadRepairItems();
  const filteredRepairs = repairs.map(repair =>
    removeIds.has(repair.related_node_id)
      ? { ...repair, related_node_id: null }
      : repair
  );

  await saveAllRepairItems(filteredRepairs, { allowEmpty: true });
  return kept;
}

async function loadRepairItems() {
  const localRepairs = loadLocalRepairs();
  const pendingRepairs = loadPendingRepairs();
  const pendingRepairsExist = hasPendingRepairs();
  const client = getClient();
  const table = window.APP_CONFIG?.REPAIR_TABLE_NAME || "repair_items";
  let repairReady = false;

  if (client) {
    try {
      repairReady = await repairTableAvailable(client, table);
    } catch (error) {
      if (isConnectivityError(error)) {
        console.warn("Repair table check is unavailable. Using the local copy instead.", error);
        if (pendingRepairsExist) {
          storeCurrentRepairs(pendingRepairs);
          return pendingRepairs;
        }

        return localRepairs;
      }

      throw error;
    }
  }

  if (!client || !repairReady) {
    if (pendingRepairsExist) {
      storeCurrentRepairs(pendingRepairs);
      return pendingRepairs;
    }

    return localRepairs;
  }

  let remoteItems;
  try {
    remoteItems = await loadRepairItemsFromRemote(client, table);
  } catch (error) {
    if (isConnectivityError(error)) {
      console.warn("Repair remote load is unavailable. Using the local copy instead.", error);
      if (pendingRepairsExist) {
        storeCurrentRepairs(pendingRepairs);
        return pendingRepairs;
      }

      return localRepairs;
    }

    throw error;
  }

  if (pendingRepairsExist && !rowsMatchExactly(remoteItems, pendingRepairs)) {
    console.warn("Remote repair list does not match the pending local sync. Preserving the local recovery copy instead of overwriting it.");
    storeCurrentRepairs(pendingRepairs);
    return pendingRepairs;
  }

  if (!remoteItems.length && localRepairs.length) {
    console.warn("Remote repair list is empty while local data still exists. Preserving the local repair copy instead of overwriting it.");
    return localRepairs;
  }

  storeCurrentRepairs(remoteItems);
  clearPendingRepairs();
  return remoteItems;
}

async function saveAllRepairItems(items, options = {}) {
  const { allowEmpty = false } = options;
  const clean = items.map(normalizeRepairItem);
  const client = getClient();
  const table = window.APP_CONFIG?.REPAIR_TABLE_NAME || "repair_items";
  let repairReady = false;

  if (!allowEmpty && !clean.length) {
    if (client) {
      repairReady = await repairTableAvailable(client, table);
    }

    if (client && repairReady) {
      const remoteItems = await loadRepairItemsFromRemote(client, table);
      if (remoteItems.length) {
        throw new Error("Refusing to replace a non-empty repair list with an empty bulk save.");
      }
    } else if (loadLocalRepairs().length) {
      throw new Error("Refusing to replace a non-empty local repair list with an empty bulk save.");
    }
  }

  storeCurrentRepairs(clean);
  markPendingRepairs(clean);

  if (client && !repairReady) {
    try {
      repairReady = await repairTableAvailable(client, table);
    } catch (error) {
      if (isConnectivityError(error)) {
        console.warn("Repair table check is unavailable. Keeping the latest repair save locally until the next sync.", error);
        return clean;
      }

      throw error;
    }
  }

  if (!client || !repairReady) {
    return clean;
  }

  try {
    await syncRepairItemsToRemote(client, table, clean, { allowEmpty });
    storeCurrentRepairs(clean);
    clearPendingRepairs();
  } catch (error) {
    if (isConnectivityError(error)) {
      console.warn("Repair sync is unavailable. Keeping the latest repair save locally until the next sync.", error);
      return clean;
    }

    if (isSchemaDriftError(error)) {
      warnSchemaDrift("Repairs", error);
      return clean;
    }

    throw error;
  }

  return clean;
}

async function upsertRepairItem(item) {
  const repairs = await loadRepairItems();
  const clean = normalizeRepairItem(item);

  const index = repairs.findIndex(entry => entry.id === clean.id);
  if (index >= 0) repairs[index] = clean;
  else repairs.unshift(clean);

  await saveAllRepairItems(repairs);
  return clean;
}

async function deleteRepairItem(id) {
  const repairs = await loadRepairItems();
  const kept = repairs.filter(entry => entry.id !== id);
  await saveAllRepairItems(kept, { allowEmpty: true });

  const positions = await loadPositions();
  const updatedPositions = positions.map(position =>
    position.linked_repair_id === id
      ? { ...position, linked_repair_id: null, updated_at: new Date().toISOString() }
      : position
  );
  await saveAllPositions(updatedPositions, { allowEmpty: true });

  const annotations = await loadGameAnnotations();
  const updatedAnnotations = annotations.map(annotation =>
    annotation.repair_id === id
      ? { ...annotation, repair_id: null, updated_at: new Date().toISOString() }
      : annotation
  );
  await saveAllGameAnnotations(updatedAnnotations, { allowEmpty: true });

  const reviewItems = await loadReviewItems();
  const keptReviewItems = reviewItems.filter(item => !(item.source_type === "repair" && item.source_id === id));
  await saveAllReviewItems(keptReviewItems, { allowEmpty: true });

  const attempts = await loadRepairAttempts();
  const keptAttempts = attempts.filter(entry => entry.repair_id !== id);
  await saveAllRepairAttempts(keptAttempts, { allowEmpty: true });

  return kept;
}

async function loadRemoteBackedFlatCollection(options) {
  const {
    label,
    table,
    remoteLoader,
    loadLocal,
    loadPending,
    hasPending,
    storeCurrent,
    clearPending
  } = options;
  const localItems = loadLocal();
  const pendingItems = loadPending();
  const pendingItemsExist = hasPending();
  const client = getClient();
  let tableReady = false;

  if (client) {
    try {
      tableReady = await flatTableAvailable(client, table, label);
    } catch (error) {
      if (isConnectivityError(error)) {
        console.warn(`${label} table check is unavailable. Using the local copy instead.`, error);
        if (pendingItemsExist) {
          storeCurrent(pendingItems);
          return pendingItems;
        }

        return localItems;
      }

      throw error;
    }
  }

  if (!client || !tableReady) {
    if (pendingItemsExist) {
      storeCurrent(pendingItems);
      return pendingItems;
    }

    return localItems;
  }

  let remoteItems;
  try {
    remoteItems = await remoteLoader(client, table);
  } catch (error) {
    if (isConnectivityError(error)) {
      console.warn(`${label} remote load is unavailable. Using the local copy instead.`, error);
      if (pendingItemsExist) {
        storeCurrent(pendingItems);
        return pendingItems;
      }

      return localItems;
    }

    throw error;
  }

  if (pendingItemsExist && !rowsMatchExactly(remoteItems, pendingItems)) {
    console.warn(`Remote ${label.toLowerCase()} does not match the pending local sync. Preserving the local recovery copy instead of overwriting it.`);
    storeCurrent(pendingItems);
    return pendingItems;
  }

  if (!remoteItems.length && localItems.length) {
    console.warn(`Remote ${label.toLowerCase()} is empty while local data still exists. Preserving the local copy instead of overwriting it.`);
    return localItems;
  }

  storeCurrent(remoteItems);
  clearPending();
  return remoteItems;
}

async function saveRemoteBackedFlatCollection(items, options) {
  const {
    allowEmpty = false,
    label,
    table,
    remoteLoader,
    loadLocal,
    storeCurrent,
    markPending,
    clearPending,
    normalizer
  } = options;
  const clean = items.map(normalizer);
  const client = getClient();
  let tableReady = false;

  if (!allowEmpty && !clean.length) {
    if (client) {
      tableReady = await flatTableAvailable(client, table, label);
    }

    if (client && tableReady) {
      const remoteItems = await remoteLoader(client, table);
      if (remoteItems.length) {
        throw new Error(`Refusing to replace a non-empty ${label.toLowerCase()} with an empty bulk save.`);
      }
    } else if (loadLocal().length) {
      throw new Error(`Refusing to replace a non-empty local ${label.toLowerCase()} with an empty bulk save.`);
    }
  }

  storeCurrent(clean);
  markPending(clean);

  if (client && !tableReady) {
    try {
      tableReady = await flatTableAvailable(client, table, label);
    } catch (error) {
      if (isConnectivityError(error)) {
        console.warn(`${label} table check is unavailable. Keeping the latest save locally until the next sync.`, error);
        return clean;
      }

      throw error;
    }
  }

  if (!client || !tableReady) {
    return clean;
  }

  try {
    await syncFlatRowsToRemote(client, table, clean, label.toLowerCase(), remoteLoader, { allowEmpty });
    storeCurrent(clean);
    clearPending();
  } catch (error) {
    if (isConnectivityError(error)) {
      console.warn(`${label} sync is unavailable. Keeping the latest save locally until the next sync.`, error);
      return clean;
    }

    if (isSchemaDriftError(error)) {
      warnSchemaDrift(label, error);
      return clean;
    }

    throw error;
  }

  return clean;
}

async function commitAllChanges() {
  await saveAllNodes(await loadNodes(), { allowEmpty: true });
  await saveAllRepairItems(await loadRepairItems(), { allowEmpty: true });
  await saveAllGames(await loadGames(), { allowEmpty: true });
  await saveAllGameAnnotations(await loadGameAnnotations(), { allowEmpty: true });
  await saveAllPositions(await loadPositions(), { allowEmpty: true });
  await saveAllMistakes(await loadMistakes(), { allowEmpty: true });
  await saveAllSupportCards(await loadSupportCards(), { allowEmpty: true });
  await saveAllGoals(await loadGoals(), { allowEmpty: true });
  await saveAllAppReminders(await loadAppReminders(), { allowEmpty: true });
  await saveAllBooks(await loadBooks(), { allowEmpty: true });
  await saveAllBookNotes(await loadBookNotes(), { allowEmpty: true });
  await saveAllTournamentNotes(await loadTournamentNotes(), { allowEmpty: true });
  await saveAllQuickIdeas(await loadQuickIdeas(), { allowEmpty: true });
  await saveAllReviewItems(await loadReviewItems(), { allowEmpty: true });
  await saveAllRepairAttempts(await loadRepairAttempts(), { allowEmpty: true });
  return true;
}

async function loadGames() {
  return loadRemoteBackedFlatCollection({
    label: "Games",
    table: window.APP_CONFIG?.GAMES_TABLE_NAME || "games",
    remoteLoader: loadGamesFromRemote,
    loadLocal: loadLocalGames,
    loadPending: loadPendingGames,
    hasPending: hasPendingGames,
    storeCurrent: storeCurrentGames,
    clearPending: clearPendingGames
  });
}

async function saveAllGames(items, options = {}) {
  return saveRemoteBackedFlatCollection(items, {
    ...options,
    label: "Games",
    table: window.APP_CONFIG?.GAMES_TABLE_NAME || "games",
    remoteLoader: loadGamesFromRemote,
    loadLocal: loadLocalGames,
    storeCurrent: storeCurrentGames,
    markPending: markPendingGames,
    clearPending: clearPendingGames,
    normalizer: normalizeGame
  });
}

async function upsertGame(game) {
  const games = await loadGames();
  const clean = normalizeGame(game);
  const index = games.findIndex(entry => entry.id === clean.id);

  if (index >= 0) games[index] = clean;
  else games.unshift(clean);

  await saveAllGames(games);
  return clean;
}

async function deleteGame(id) {
  const games = await loadGames();
  const keptGames = games.filter(entry => entry.id !== id);
  await saveAllGames(keptGames, { allowEmpty: true });

  const annotations = await loadGameAnnotations();
  const keptAnnotations = annotations.filter(entry => entry.game_id !== id);
  await saveAllGameAnnotations(keptAnnotations, { allowEmpty: true });

  const positions = await loadPositions();
  const updatedPositions = positions.map(position =>
    position.linked_game_id === id
      ? { ...position, linked_game_id: null, updated_at: new Date().toISOString() }
      : position
  );
  await saveAllPositions(updatedPositions, { allowEmpty: true });

  return keptGames;
}

async function loadGameAnnotations() {
  return loadRemoteBackedFlatCollection({
    label: "Game annotations",
    table: window.APP_CONFIG?.GAME_ANNOTATIONS_TABLE_NAME || "game_annotations",
    remoteLoader: loadGameAnnotationsFromRemote,
    loadLocal: loadLocalGameAnnotations,
    loadPending: loadPendingGameAnnotations,
    hasPending: hasPendingGameAnnotations,
    storeCurrent: storeCurrentGameAnnotations,
    clearPending: clearPendingGameAnnotations
  });
}

async function saveAllGameAnnotations(items, options = {}) {
  return saveRemoteBackedFlatCollection(items, {
    ...options,
    label: "Game annotations",
    table: window.APP_CONFIG?.GAME_ANNOTATIONS_TABLE_NAME || "game_annotations",
    remoteLoader: loadGameAnnotationsFromRemote,
    loadLocal: loadLocalGameAnnotations,
    storeCurrent: storeCurrentGameAnnotations,
    markPending: markPendingGameAnnotations,
    clearPending: clearPendingGameAnnotations,
    normalizer: normalizeGameAnnotation
  });
}

async function upsertGameAnnotation(annotation) {
  const annotations = await loadGameAnnotations();
  const clean = normalizeGameAnnotation(annotation);
  const index = annotations.findIndex(entry => entry.id === clean.id);

  if (index >= 0) annotations[index] = clean;
  else annotations.push(clean);

  annotations.sort((left, right) => {
    if (left.game_id !== right.game_id) {
      return String(left.game_id || "").localeCompare(String(right.game_id || ""));
    }
    return left.ply - right.ply;
  });

  await saveAllGameAnnotations(annotations);
  return clean;
}

async function deleteGameAnnotation(id) {
  const annotations = await loadGameAnnotations();
  const kept = annotations.filter(entry => entry.id !== id);
  await saveAllGameAnnotations(kept, { allowEmpty: true });
  return kept;
}

async function loadPositions() {
  return loadRemoteBackedFlatCollection({
    label: "Positions",
    table: window.APP_CONFIG?.POSITIONS_TABLE_NAME || "positions",
    remoteLoader: loadPositionsFromRemote,
    loadLocal: loadLocalPositions,
    loadPending: loadPendingPositions,
    hasPending: hasPendingPositions,
    storeCurrent: storeCurrentPositions,
    clearPending: clearPendingPositions
  });
}

async function saveAllPositions(items, options = {}) {
  return saveRemoteBackedFlatCollection(items, {
    ...options,
    label: "Positions",
    table: window.APP_CONFIG?.POSITIONS_TABLE_NAME || "positions",
    remoteLoader: loadPositionsFromRemote,
    loadLocal: loadLocalPositions,
    storeCurrent: storeCurrentPositions,
    markPending: markPendingPositions,
    clearPending: clearPendingPositions,
    normalizer: normalizePosition
  });
}

async function upsertPosition(position) {
  const positions = await loadPositions();
  const clean = normalizePosition(position);
  const index = positions.findIndex(entry => entry.id === clean.id);

  if (index >= 0) positions[index] = clean;
  else positions.unshift(clean);

  await saveAllPositions(positions);
  return clean;
}

async function deletePosition(id) {
  const positions = await loadPositions();
  const keptPositions = positions.filter(entry => entry.id !== id);
  await saveAllPositions(keptPositions, { allowEmpty: true });

  const annotations = await loadGameAnnotations();
  const updatedAnnotations = annotations.map(annotation =>
    annotation.position_id === id
      ? { ...annotation, position_id: null, updated_at: new Date().toISOString() }
      : annotation
  );
  await saveAllGameAnnotations(updatedAnnotations, { allowEmpty: true });

  const mistakes = await loadMistakes();
  const updatedMistakes = mistakes.map(mistake =>
    mistake.position_id === id
      ? { ...mistake, position_id: null, updated_at: new Date().toISOString() }
      : mistake
  );
  await saveAllMistakes(updatedMistakes, { allowEmpty: true });

  const reviewItems = await loadReviewItems();
  const keptReviewItems = reviewItems.filter(item => !(item.source_type === "position" && item.source_id === id));
  await saveAllReviewItems(keptReviewItems, { allowEmpty: true });

  return keptPositions;
}

async function loadMistakes() {
  return loadRemoteBackedFlatCollection({
    label: "Mistakes",
    table: window.APP_CONFIG?.MISTAKES_TABLE_NAME || "mistakes",
    remoteLoader: loadMistakesFromRemote,
    loadLocal: loadLocalMistakes,
    loadPending: loadPendingMistakes,
    hasPending: hasPendingMistakes,
    storeCurrent: storeCurrentMistakes,
    clearPending: clearPendingMistakes
  });
}

async function saveAllMistakes(items, options = {}) {
  return saveRemoteBackedFlatCollection(items, {
    ...options,
    label: "Mistakes",
    table: window.APP_CONFIG?.MISTAKES_TABLE_NAME || "mistakes",
    remoteLoader: loadMistakesFromRemote,
    loadLocal: loadLocalMistakes,
    storeCurrent: storeCurrentMistakes,
    markPending: markPendingMistakes,
    clearPending: clearPendingMistakes,
    normalizer: normalizeMistake
  });
}

async function upsertMistake(mistake) {
  const mistakes = await loadMistakes();
  const clean = normalizeMistake(mistake);
  const index = mistakes.findIndex(entry => entry.id === clean.id);

  if (index >= 0) mistakes[index] = clean;
  else mistakes.unshift(clean);

  await saveAllMistakes(mistakes);
  return clean;
}

async function deleteMistake(id) {
  const mistakes = await loadMistakes();
  const keptMistakes = mistakes.filter(entry => entry.id !== id);
  await saveAllMistakes(keptMistakes, { allowEmpty: true });

  const annotations = await loadGameAnnotations();
  const updatedAnnotations = annotations.map(annotation =>
    annotation.mistake_id === id
      ? { ...annotation, mistake_id: null, updated_at: new Date().toISOString() }
      : annotation
  );
  await saveAllGameAnnotations(updatedAnnotations, { allowEmpty: true });

  return keptMistakes;
}

async function loadSupportCards() {
  return loadRemoteBackedFlatCollection({
    label: "Support cards",
    table: window.APP_CONFIG?.SUPPORT_CARDS_TABLE_NAME || "support_cards",
    remoteLoader: loadSupportCardsFromRemote,
    loadLocal: loadLocalSupportCards,
    loadPending: () => loadPendingFlatCollection(PENDING_SUPPORT_CARD_SYNC_KEY, normalizeSupportCard),
    hasPending: () => hasPendingFlatCollection(PENDING_SUPPORT_CARD_SYNC_KEY),
    storeCurrent: storeCurrentSupportCards,
    clearPending: () => clearPendingFlatCollection(PENDING_SUPPORT_CARD_SYNC_KEY)
  });
}

async function saveAllSupportCards(items, options = {}) {
  return saveRemoteBackedFlatCollection(items, {
    ...options,
    label: "Support cards",
    table: window.APP_CONFIG?.SUPPORT_CARDS_TABLE_NAME || "support_cards",
    remoteLoader: loadSupportCardsFromRemote,
    loadLocal: loadLocalSupportCards,
    storeCurrent: storeCurrentSupportCards,
    markPending: itemsToStore => markPendingFlatCollection(PENDING_SUPPORT_CARD_SYNC_KEY, itemsToStore),
    clearPending: () => clearPendingFlatCollection(PENDING_SUPPORT_CARD_SYNC_KEY),
    normalizer: normalizeSupportCard
  });
}

async function upsertSupportCard(card) {
  const cards = await loadSupportCards();
  const clean = normalizeSupportCard(card);
  const index = cards.findIndex(entry => entry.id === clean.id);

  if (index >= 0) cards[index] = clean;
  else cards.unshift(clean);

  await saveAllSupportCards(cards);
  return clean;
}

async function deleteSupportCard(id) {
  const cards = await loadSupportCards();
  const keptCards = cards.filter(entry => entry.id !== id);
  await saveAllSupportCards(keptCards, { allowEmpty: true });

  const goals = await loadGoals();
  const updatedGoals = goals.map(goal => ({
    ...goal,
    linked_support_card_ids: (goal.linked_support_card_ids || []).filter(cardId => cardId !== id),
    updated_at: new Date().toISOString()
  }));
  await saveAllGoals(updatedGoals, { allowEmpty: true });

  const reminders = await loadAppReminders();
  const updatedReminders = reminders.map(reminder =>
    reminder.linked_support_card_id === id
      ? { ...reminder, linked_support_card_id: null, updated_at: new Date().toISOString() }
      : reminder
  );
  await saveAllAppReminders(updatedReminders, { allowEmpty: true });

  return keptCards;
}

async function loadGoals() {
  return loadRemoteBackedFlatCollection({
    label: "Goals",
    table: window.APP_CONFIG?.GOALS_TABLE_NAME || "goals",
    remoteLoader: loadGoalsFromRemote,
    loadLocal: loadLocalGoals,
    loadPending: () => loadPendingFlatCollection(PENDING_GOAL_SYNC_KEY, normalizeGoal),
    hasPending: () => hasPendingFlatCollection(PENDING_GOAL_SYNC_KEY),
    storeCurrent: storeCurrentGoals,
    clearPending: () => clearPendingFlatCollection(PENDING_GOAL_SYNC_KEY)
  });
}

async function saveAllGoals(items, options = {}) {
  return saveRemoteBackedFlatCollection(items, {
    ...options,
    label: "Goals",
    table: window.APP_CONFIG?.GOALS_TABLE_NAME || "goals",
    remoteLoader: loadGoalsFromRemote,
    loadLocal: loadLocalGoals,
    storeCurrent: storeCurrentGoals,
    markPending: itemsToStore => markPendingFlatCollection(PENDING_GOAL_SYNC_KEY, itemsToStore),
    clearPending: () => clearPendingFlatCollection(PENDING_GOAL_SYNC_KEY),
    normalizer: normalizeGoal
  });
}

async function upsertGoal(goal) {
  const goals = await loadGoals();
  const clean = normalizeGoal(goal);
  const index = goals.findIndex(entry => entry.id === clean.id);

  if (index >= 0) goals[index] = clean;
  else goals.unshift(clean);

  await saveAllGoals(goals);
  return clean;
}

async function deleteGoal(id) {
  const goals = await loadGoals();
  const keptGoals = goals
    .filter(entry => entry.id !== id)
    .map(goal => (
      goal.parent_goal_id === id
        ? { ...goal, parent_goal_id: null, updated_at: new Date().toISOString() }
        : goal
    ));
  await saveAllGoals(keptGoals, { allowEmpty: true });

  const reminders = await loadAppReminders();
  const updatedReminders = reminders.map(reminder =>
    reminder.linked_goal_id === id
      ? { ...reminder, linked_goal_id: null, updated_at: new Date().toISOString() }
      : reminder
  );
  await saveAllAppReminders(updatedReminders, { allowEmpty: true });

  const tournamentNotes = await loadTournamentNotes();
  const updatedTournamentNotes = tournamentNotes.map(note =>
    note.linked_goal_id === id
      ? { ...note, linked_goal_id: null, updated_at: new Date().toISOString() }
      : note
  );
  await saveAllTournamentNotes(updatedTournamentNotes, { allowEmpty: true });

  return keptGoals;
}

async function loadAppReminders() {
  return loadRemoteBackedFlatCollection({
    label: "App reminders",
    table: window.APP_CONFIG?.APP_REMINDERS_TABLE_NAME || "app_reminders",
    remoteLoader: loadAppRemindersFromRemote,
    loadLocal: loadLocalAppReminders,
    loadPending: () => loadPendingFlatCollection(PENDING_APP_REMINDER_SYNC_KEY, normalizeAppReminder),
    hasPending: () => hasPendingFlatCollection(PENDING_APP_REMINDER_SYNC_KEY),
    storeCurrent: storeCurrentAppReminders,
    clearPending: () => clearPendingFlatCollection(PENDING_APP_REMINDER_SYNC_KEY)
  });
}

async function saveAllAppReminders(items, options = {}) {
  return saveRemoteBackedFlatCollection(items, {
    ...options,
    label: "App reminders",
    table: window.APP_CONFIG?.APP_REMINDERS_TABLE_NAME || "app_reminders",
    remoteLoader: loadAppRemindersFromRemote,
    loadLocal: loadLocalAppReminders,
    storeCurrent: storeCurrentAppReminders,
    markPending: itemsToStore => markPendingFlatCollection(PENDING_APP_REMINDER_SYNC_KEY, itemsToStore),
    clearPending: () => clearPendingFlatCollection(PENDING_APP_REMINDER_SYNC_KEY),
    normalizer: normalizeAppReminder
  });
}

async function upsertAppReminder(reminder) {
  const reminders = await loadAppReminders();
  const clean = normalizeAppReminder(reminder);
  const index = reminders.findIndex(entry => entry.id === clean.id);

  if (index >= 0) reminders[index] = clean;
  else reminders.unshift(clean);

  await saveAllAppReminders(reminders);
  return clean;
}

async function deleteAppReminder(id) {
  const reminders = await loadAppReminders();
  const kept = reminders.filter(entry => entry.id !== id);
  await saveAllAppReminders(kept, { allowEmpty: true });
  return kept;
}

async function loadBooks() {
  return loadRemoteBackedFlatCollection({
    label: "Books",
    table: window.APP_CONFIG?.BOOKS_TABLE_NAME || "books",
    remoteLoader: loadBooksFromRemote,
    loadLocal: loadLocalBooks,
    loadPending: () => loadPendingFlatCollection(PENDING_BOOK_SYNC_KEY, normalizeBook),
    hasPending: () => hasPendingFlatCollection(PENDING_BOOK_SYNC_KEY),
    storeCurrent: storeCurrentBooks,
    clearPending: () => clearPendingFlatCollection(PENDING_BOOK_SYNC_KEY)
  });
}

async function saveAllBooks(items, options = {}) {
  return saveRemoteBackedFlatCollection(items, {
    ...options,
    label: "Books",
    table: window.APP_CONFIG?.BOOKS_TABLE_NAME || "books",
    remoteLoader: loadBooksFromRemote,
    loadLocal: loadLocalBooks,
    storeCurrent: storeCurrentBooks,
    markPending: itemsToStore => markPendingFlatCollection(PENDING_BOOK_SYNC_KEY, itemsToStore),
    clearPending: () => clearPendingFlatCollection(PENDING_BOOK_SYNC_KEY),
    normalizer: normalizeBook
  });
}

async function upsertBook(book) {
  const books = await loadBooks();
  const clean = normalizeBook(book);
  const index = books.findIndex(entry => entry.id === clean.id);

  if (index >= 0) books[index] = clean;
  else books.unshift(clean);

  await saveAllBooks(books);
  return clean;
}

async function deleteBook(id) {
  const books = await loadBooks();
  const keptBooks = books.filter(entry => entry.id !== id);
  await saveAllBooks(keptBooks, { allowEmpty: true });

  const goals = await loadGoals();
  const updatedGoals = goals.map(goal =>
    goal.linked_book_id === id
      ? { ...goal, linked_book_id: null, updated_at: new Date().toISOString() }
      : goal
  );
  await saveAllGoals(updatedGoals, { allowEmpty: true });

  const reminders = await loadAppReminders();
  const updatedReminders = reminders.map(reminder =>
    reminder.linked_book_id === id
      ? { ...reminder, linked_book_id: null, updated_at: new Date().toISOString() }
      : reminder
  );
  await saveAllAppReminders(updatedReminders, { allowEmpty: true });

  const notes = await loadBookNotes();
  const keptNotes = notes.filter(note => note.book_id !== id);
  await saveAllBookNotes(keptNotes, { allowEmpty: true });

  return keptBooks;
}

async function loadBookNotes() {
  return loadRemoteBackedFlatCollection({
    label: "Book notes",
    table: window.APP_CONFIG?.BOOK_NOTES_TABLE_NAME || "book_notes",
    remoteLoader: loadBookNotesFromRemote,
    loadLocal: loadLocalBookNotes,
    loadPending: () => loadPendingFlatCollection(PENDING_BOOK_NOTE_SYNC_KEY, normalizeBookNote),
    hasPending: () => hasPendingFlatCollection(PENDING_BOOK_NOTE_SYNC_KEY),
    storeCurrent: storeCurrentBookNotes,
    clearPending: () => clearPendingFlatCollection(PENDING_BOOK_NOTE_SYNC_KEY)
  });
}

async function saveAllBookNotes(items, options = {}) {
  return saveRemoteBackedFlatCollection(items, {
    ...options,
    label: "Book notes",
    table: window.APP_CONFIG?.BOOK_NOTES_TABLE_NAME || "book_notes",
    remoteLoader: loadBookNotesFromRemote,
    loadLocal: loadLocalBookNotes,
    storeCurrent: storeCurrentBookNotes,
    markPending: itemsToStore => markPendingFlatCollection(PENDING_BOOK_NOTE_SYNC_KEY, itemsToStore),
    clearPending: () => clearPendingFlatCollection(PENDING_BOOK_NOTE_SYNC_KEY),
    normalizer: normalizeBookNote
  });
}

async function upsertBookNote(note) {
  const notes = await loadBookNotes();
  const clean = normalizeBookNote(note);
  const index = notes.findIndex(entry => entry.id === clean.id);

  if (index >= 0) notes[index] = clean;
  else notes.unshift(clean);

  await saveAllBookNotes(notes);
  return clean;
}

async function deleteBookNote(id) {
  const notes = await loadBookNotes();
  const kept = notes.filter(entry => entry.id !== id);
  await saveAllBookNotes(kept, { allowEmpty: true });

  const reviewItems = await loadReviewItems();
  const keptReviewItems = reviewItems.filter(item => !(item.source_type === "book_note" && item.source_id === id));
  await saveAllReviewItems(keptReviewItems, { allowEmpty: true });

  return kept;
}

async function loadTournamentNotes() {
  return loadRemoteBackedFlatCollection({
    label: "Tournament notes",
    table: window.APP_CONFIG?.TOURNAMENT_NOTES_TABLE_NAME || "tournament_notes",
    remoteLoader: loadTournamentNotesFromRemote,
    loadLocal: loadLocalTournamentNotes,
    loadPending: () => loadPendingFlatCollection(PENDING_TOURNAMENT_NOTE_SYNC_KEY, normalizeTournamentNote),
    hasPending: () => hasPendingFlatCollection(PENDING_TOURNAMENT_NOTE_SYNC_KEY),
    storeCurrent: storeCurrentTournamentNotes,
    clearPending: () => clearPendingFlatCollection(PENDING_TOURNAMENT_NOTE_SYNC_KEY)
  });
}

async function saveAllTournamentNotes(items, options = {}) {
  return saveRemoteBackedFlatCollection(items, {
    ...options,
    label: "Tournament notes",
    table: window.APP_CONFIG?.TOURNAMENT_NOTES_TABLE_NAME || "tournament_notes",
    remoteLoader: loadTournamentNotesFromRemote,
    loadLocal: loadLocalTournamentNotes,
    storeCurrent: storeCurrentTournamentNotes,
    markPending: itemsToStore => markPendingFlatCollection(PENDING_TOURNAMENT_NOTE_SYNC_KEY, itemsToStore),
    clearPending: () => clearPendingFlatCollection(PENDING_TOURNAMENT_NOTE_SYNC_KEY),
    normalizer: normalizeTournamentNote
  });
}

async function upsertTournamentNote(note) {
  const notes = await loadTournamentNotes();
  const clean = normalizeTournamentNote(note);
  const index = notes.findIndex(entry => entry.id === clean.id);

  if (index >= 0) notes[index] = clean;
  else notes.unshift(clean);

  await saveAllTournamentNotes(notes);
  return clean;
}

async function deleteTournamentNote(id) {
  const notes = await loadTournamentNotes();
  const kept = notes.filter(entry => entry.id !== id);
  await saveAllTournamentNotes(kept, { allowEmpty: true });
  return kept;
}

async function loadQuickIdeas() {
  return loadRemoteBackedFlatCollection({
    label: "Quick ideas",
    table: window.APP_CONFIG?.QUICK_IDEAS_TABLE_NAME || "quick_ideas",
    remoteLoader: loadQuickIdeasFromRemote,
    loadLocal: loadLocalQuickIdeas,
    loadPending: () => loadPendingFlatCollection(PENDING_QUICK_IDEA_SYNC_KEY, normalizeQuickIdea),
    hasPending: () => hasPendingFlatCollection(PENDING_QUICK_IDEA_SYNC_KEY),
    storeCurrent: storeCurrentQuickIdeas,
    clearPending: () => clearPendingFlatCollection(PENDING_QUICK_IDEA_SYNC_KEY)
  });
}

async function saveAllQuickIdeas(items, options = {}) {
  return saveRemoteBackedFlatCollection(items, {
    ...options,
    label: "Quick ideas",
    table: window.APP_CONFIG?.QUICK_IDEAS_TABLE_NAME || "quick_ideas",
    remoteLoader: loadQuickIdeasFromRemote,
    loadLocal: loadLocalQuickIdeas,
    storeCurrent: storeCurrentQuickIdeas,
    markPending: itemsToStore => markPendingFlatCollection(PENDING_QUICK_IDEA_SYNC_KEY, itemsToStore),
    clearPending: () => clearPendingFlatCollection(PENDING_QUICK_IDEA_SYNC_KEY),
    normalizer: normalizeQuickIdea
  });
}

async function upsertQuickIdea(idea) {
  const ideas = await loadQuickIdeas();
  const clean = normalizeQuickIdea(idea);
  const index = ideas.findIndex(entry => entry.id === clean.id);

  if (index >= 0) ideas[index] = clean;
  else ideas.unshift(clean);

  await saveAllQuickIdeas(ideas);
  return clean;
}

async function deleteQuickIdea(id) {
  const ideas = await loadQuickIdeas();
  const kept = ideas.filter(entry => entry.id !== id);
  await saveAllQuickIdeas(kept, { allowEmpty: true });
  return kept;
}

async function loadReviewItems() {
  return loadRemoteBackedFlatCollection({
    label: "Review items",
    table: window.APP_CONFIG?.REVIEW_ITEMS_TABLE_NAME || "review_items",
    remoteLoader: loadReviewItemsFromRemote,
    loadLocal: loadLocalReviewItems,
    loadPending: loadPendingReviewItems,
    hasPending: hasPendingReviewItems,
    storeCurrent: storeCurrentReviewItems,
    clearPending: clearPendingReviewItems
  });
}

async function saveAllReviewItems(items, options = {}) {
  return saveRemoteBackedFlatCollection(items, {
    ...options,
    label: "Review items",
    table: window.APP_CONFIG?.REVIEW_ITEMS_TABLE_NAME || "review_items",
    remoteLoader: loadReviewItemsFromRemote,
    loadLocal: loadLocalReviewItems,
    storeCurrent: storeCurrentReviewItems,
    markPending: markPendingReviewItems,
    clearPending: clearPendingReviewItems,
    normalizer: normalizeReviewItem
  });
}

async function upsertReviewItem(item) {
  const items = await loadReviewItems();
  const clean = normalizeReviewItem(item);
  const index = items.findIndex(entry => entry.id === clean.id);

  if (index >= 0) items[index] = clean;
  else items.unshift(clean);

  await saveAllReviewItems(items);
  return clean;
}

async function deleteReviewItem(id) {
  const items = await loadReviewItems();
  const kept = items.filter(entry => entry.id !== id);
  await saveAllReviewItems(kept, { allowEmpty: true });
  return kept;
}

async function loadRepairAttempts() {
  return loadRemoteBackedFlatCollection({
    label: "Repair attempts",
    table: window.APP_CONFIG?.REPAIR_ATTEMPTS_TABLE_NAME || "repair_attempts",
    remoteLoader: loadRepairAttemptsFromRemote,
    loadLocal: loadLocalRepairAttempts,
    loadPending: loadPendingRepairAttempts,
    hasPending: hasPendingRepairAttempts,
    storeCurrent: storeCurrentRepairAttempts,
    clearPending: clearPendingRepairAttempts
  });
}

async function saveAllRepairAttempts(items, options = {}) {
  return saveRemoteBackedFlatCollection(items, {
    ...options,
    label: "Repair attempts",
    table: window.APP_CONFIG?.REPAIR_ATTEMPTS_TABLE_NAME || "repair_attempts",
    remoteLoader: loadRepairAttemptsFromRemote,
    loadLocal: loadLocalRepairAttempts,
    storeCurrent: storeCurrentRepairAttempts,
    markPending: markPendingRepairAttempts,
    clearPending: clearPendingRepairAttempts,
    normalizer: normalizeRepairAttempt
  });
}

async function upsertRepairAttempt(item) {
  const items = await loadRepairAttempts();
  const clean = normalizeRepairAttempt(item);
  const index = items.findIndex(entry => entry.id === clean.id);

  if (index >= 0) items[index] = clean;
  else items.unshift(clean);

  await saveAllRepairAttempts(items);
  return clean;
}

async function deleteRepairAttempt(id) {
  const items = await loadRepairAttempts();
  const kept = items.filter(entry => entry.id !== id);
  await saveAllRepairAttempts(kept, { allowEmpty: true });
  return kept;
}

window.OpeningDB = {
  notificationData() {
    const rows = key => {
      const value = readLocalJson(key);
      return Array.isArray(value) ? value : [];
    };
    return {
      goals: rows(GOAL_STORAGE_KEY), reminders: rows(APP_REMINDER_STORAGE_KEY),
      reviewItems: rows(REVIEW_ITEM_STORAGE_KEY), nodes: rows(NODE_STORAGE_KEY),
      positions: rows(POSITION_STORAGE_KEY), repairs: rows(REPAIR_STORAGE_KEY),
      events: rows(TOURNAMENT_NOTE_STORAGE_KEY)
    };
  },
  loadNodes,
  saveAllNodes,
  upsertNode,
  deleteNodeAndChildren,
  normalizeNode,
  loadRepairItems,
  saveAllRepairItems,
  upsertRepairItem,
  deleteRepairItem,
  normalizeRepairItem,
  loadGames,
  saveAllGames,
  upsertGame,
  deleteGame,
  normalizeGame,
  loadGameAnnotations,
  saveAllGameAnnotations,
  upsertGameAnnotation,
  deleteGameAnnotation,
  normalizeGameAnnotation,
  loadPositions,
  saveAllPositions,
  upsertPosition,
  deletePosition,
  normalizePosition,
  loadMistakes,
  saveAllMistakes,
  upsertMistake,
  deleteMistake,
  normalizeMistake,
  loadSupportCards,
  saveAllSupportCards,
  upsertSupportCard,
  deleteSupportCard,
  normalizeSupportCard,
  loadGoals,
  saveAllGoals,
  upsertGoal,
  deleteGoal,
  normalizeGoal,
  loadAppReminders,
  saveAllAppReminders,
  upsertAppReminder,
  deleteAppReminder,
  normalizeAppReminder,
  loadBooks,
  saveAllBooks,
  upsertBook,
  deleteBook,
  normalizeBook,
  loadBookNotes,
  saveAllBookNotes,
  upsertBookNote,
  deleteBookNote,
  normalizeBookNote,
  loadTournamentNotes,
  saveAllTournamentNotes,
  upsertTournamentNote,
  deleteTournamentNote,
  normalizeTournamentNote,
  loadQuickIdeas,
  saveAllQuickIdeas,
  upsertQuickIdea,
  deleteQuickIdea,
  normalizeQuickIdea,
  loadReviewItems,
  saveAllReviewItems,
  upsertReviewItem,
  deleteReviewItem,
  normalizeReviewItem,
  loadRepairAttempts,
  saveAllRepairAttempts,
  upsertRepairAttempt,
  deleteRepairAttempt,
  normalizeRepairAttempt,
  commitAllChanges,
  isManualSyncOnly,
  setManualSyncOnly,
  isOfflineLocalGuest,
  pendingSyncSummary() {
    const entries = [
      ["Repertoire moves", PENDING_NODE_SYNC_KEY],
      ["Repairs", PENDING_REPAIR_SYNC_KEY],
      ["Games", PENDING_GAME_SYNC_KEY],
      ["Game notes", PENDING_GAME_ANNOTATION_SYNC_KEY],
      ["Positions", PENDING_POSITION_SYNC_KEY],
      ["Mistakes", PENDING_MISTAKE_SYNC_KEY],
      ["Study cards", PENDING_SUPPORT_CARD_SYNC_KEY],
      ["Goals", PENDING_GOAL_SYNC_KEY],
      ["Reminders", PENDING_APP_REMINDER_SYNC_KEY],
      ["Books", PENDING_BOOK_SYNC_KEY],
      ["Book notes", PENDING_BOOK_NOTE_SYNC_KEY],
      ["Events", PENDING_TOURNAMENT_NOTE_SYNC_KEY],
      ["Ideas", PENDING_QUICK_IDEA_SYNC_KEY],
      ["Review schedule", PENDING_REVIEW_ITEM_SYNC_KEY],
      ["Repair attempts", PENDING_REPAIR_ATTEMPT_SYNC_KEY]
    ];
    const pendingLabels = [];
    for (const [label, key] of entries) {
      try {
        if (workspaceStorage.getItem(key) !== null) pendingLabels.push(label);
      } catch {
        // Ignore storage read errors.
      }
    }
    return {
      count: pendingLabels.length,
      labels: pendingLabels
    };
  },
  async runForcedOnlineSync(fn) {
    const prev = window.__MC_FORCE_ONLINE_SYNC__;
    window.__MC_FORCE_ONLINE_SYNC__ = true;
    try {
      return await fn();
    } finally {
      window.__MC_FORCE_ONLINE_SYNC__ = prev;
    }
  },
  async fetchRemoteSnapshot() {
    const client = getRawClient();
    if (!client || isOfflineLocalGuest()) {
      throw new Error("Sign in online with Google first to sync via cloud, or use Offline Sync File.");
    }
    const cfg = window.APP_CONFIG || {};
    const safeLoad = async (table, label, loader) => {
      const ok = await flatTableAvailable(client, table, label);
      return ok ? loader(client, table) : [];
    };
    const [
      nodes,
      repairs,
      games,
      game_annotations,
      positions,
      mistakes,
      support_cards,
      goals,
      app_reminders,
      books,
      book_notes,
      tournament_notes,
      quick_ideas,
      review_items,
      repair_attempts
    ] = await Promise.all([
      loadNodesFromRemote(client, cfg.TABLE_NAME || "opening_nodes"),
      safeLoad(cfg.REPAIR_TABLE_NAME || "repair_items", "Repairs", loadRepairItemsFromRemote),
      safeLoad(cfg.GAMES_TABLE_NAME || "games", "Games", loadGamesFromRemote),
      safeLoad(cfg.GAME_ANNOTATIONS_TABLE_NAME || "game_annotations", "Annotations", loadGameAnnotationsFromRemote),
      safeLoad(cfg.POSITIONS_TABLE_NAME || "positions", "Positions", loadPositionsFromRemote),
      safeLoad(cfg.MISTAKES_TABLE_NAME || "mistakes", "Mistakes", loadMistakesFromRemote),
      safeLoad("support_cards", "Support cards", loadSupportCardsFromRemote),
      safeLoad("goals", "Goals", loadGoalsFromRemote),
      safeLoad("app_reminders", "Reminders", loadAppRemindersFromRemote),
      safeLoad("books", "Books", loadBooksFromRemote),
      safeLoad("book_notes", "Book notes", loadBookNotesFromRemote),
      safeLoad("tournament_notes", "Events", loadTournamentNotesFromRemote),
      safeLoad("quick_ideas", "Ideas", loadQuickIdeasFromRemote),
      safeLoad("review_items", "Reviews", loadReviewItemsFromRemote),
      safeLoad("repair_attempts", "Repair attempts", loadRepairAttemptsFromRemote)
    ]);

    return {
      nodes,
      repairs,
      games,
      game_annotations,
      positions,
      mistakes,
      support_cards,
      goals,
      app_reminders,
      books,
      book_notes,
      tournament_notes,
      quick_ideas,
      review_items,
      repair_attempts
    };
  }
};
