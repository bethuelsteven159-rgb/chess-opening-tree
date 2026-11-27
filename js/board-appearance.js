export const PIECE_STYLE_STORAGE_KEY = "gm_opening_tree_piece_style_v1";
export const BOARD_CONTRAST_STORAGE_KEY = "gm_opening_tree_board_contrast_v1";
export const BOARD_THEME_STORAGE_KEY = "gm_opening_tree_board_theme_v1";
export const SOUND_STORAGE_KEY = "gm_opening_tree_sound_v1";

export const PIECE_STYLE_VALUES = ["classic", "high-contrast"];
export const BOARD_CONTRAST_VALUES = ["normal", "high-clarity"];

export const BOARD_THEMES = {
  midnight: {
    id: "midnight",
    label: "Midnight",
    desc: "Calm slate & cream",
    light: "#e9e2d0",
    dark: "#7386a6",
    lightHi: "#f5efe0",
    darkHi: "#5c7091"
  },
  walnut: {
    id: "walnut",
    label: "Walnut",
    desc: "Classic wooden board",
    light: "#f0d9b5",
    dark: "#b58863",
    lightHi: "#f7e5c8",
    darkHi: "#9e704c"
  },
  tournament: {
    id: "tournament",
    label: "Tournament",
    desc: "Club green & buff",
    light: "#eeeed2",
    dark: "#769656",
    lightHi: "#f6f6df",
    darkHi: "#618243"
  },
  paper: {
    id: "paper",
    label: "Paper",
    desc: "Soft & easy on the eyes",
    light: "#f5efe4",
    dark: "#c8b291",
    lightHi: "#fbf7ef",
    darkHi: "#b09774"
  }
};

export const BOARD_THEME_VALUES = Object.keys(BOARD_THEMES);

const PIECE_CODE_MAP = {
  k: "K",
  q: "Q",
  r: "R",
  b: "B",
  n: "N",
  p: "P"
};

const PIECE_NAME_MAP = {
  k: "king",
  q: "queen",
  r: "rook",
  b: "bishop",
  n: "knight",
  p: "pawn"
};

export function resolvePieceStyle(value) {
  return PIECE_STYLE_VALUES.includes(value) ? value : "classic";
}

export function resolveBoardContrast(value) {
  return BOARD_CONTRAST_VALUES.includes(value) ? value : "normal";
}

export function resolveBoardTheme(value) {
  return BOARD_THEME_VALUES.includes(value) ? value : "midnight";
}

export function isSoundEnabled() {
  return localStorage.getItem(SOUND_STORAGE_KEY) !== "off";
}

export function setSoundEnabled(enabled) {
  localStorage.setItem(SOUND_STORAGE_KEY, enabled ? "on" : "off");
  return enabled;
}

export function getStoredBoardAppearance() {
  return {
    pieceStyle: resolvePieceStyle(localStorage.getItem(PIECE_STYLE_STORAGE_KEY)),
    boardContrast: resolveBoardContrast(localStorage.getItem(BOARD_CONTRAST_STORAGE_KEY)),
    boardTheme: resolveBoardTheme(localStorage.getItem(BOARD_THEME_STORAGE_KEY))
  };
}

export function applyBoardAppearance(settings = getStoredBoardAppearance()) {
  const current = getStoredBoardAppearance();
  const pieceStyle = resolvePieceStyle(settings.pieceStyle ?? current.pieceStyle);
  const boardContrast = resolveBoardContrast(settings.boardContrast ?? current.boardContrast);
  const boardTheme = resolveBoardTheme(settings.boardTheme ?? current.boardTheme);
  const palette = BOARD_THEMES[boardTheme] || BOARD_THEMES.midnight;
  const hi = boardContrast === "high-clarity";
  const lightSq = hi ? palette.lightHi : palette.light;
  const darkSq = hi ? palette.darkHi : palette.dark;

  const root = document.documentElement;
  root.dataset.pieceStyle = pieceStyle;
  root.dataset.boardContrast = boardContrast;
  root.dataset.boardTheme = boardTheme;
  root.style.setProperty("--sq-light", lightSq);
  root.style.setProperty("--sq-dark", darkSq);
  root.style.setProperty("--board-light", lightSq);
  root.style.setProperty("--board-dark", darkSq);

  document.body?.setAttribute("data-piece-style", pieceStyle);
  document.body?.setAttribute("data-board-contrast", boardContrast);
  document.body?.setAttribute("data-board-theme", boardTheme);

  localStorage.setItem(PIECE_STYLE_STORAGE_KEY, pieceStyle);
  localStorage.setItem(BOARD_CONTRAST_STORAGE_KEY, boardContrast);
  localStorage.setItem(BOARD_THEME_STORAGE_KEY, boardTheme);

  return { pieceStyle, boardContrast, boardTheme };
}

export function boardAppearanceSummary(settings = getStoredBoardAppearance()) {
  const resolved = applyBoardAppearance(settings);
  const themeLabel = BOARD_THEMES[resolved.boardTheme]?.label || "Midnight";
  const pieceLabelText = resolved.pieceStyle === "high-contrast" ? "High contrast" : "Classic";
  return `${themeLabel} • ${pieceLabelText} pieces`;
}

export function pieceAssetPath(piece, style = getStoredBoardAppearance().pieceStyle) {
  if (!piece?.color || !piece?.type) return "";
  const color = piece.color === "b" ? "b" : "w";
  const typeCode = PIECE_CODE_MAP[piece.type] || "P";
  return `assets/pieces/${resolvePieceStyle(style)}/${color}${typeCode}.svg`;
}

export function pieceLabel(piece) {
  if (!piece?.color || !piece?.type) return "Piece";
  const color = piece.color === "b" ? "Black" : "White";
  return `${color} ${PIECE_NAME_MAP[piece.type] || "piece"}`;
}
