import { pieceAssetPath, pieceLabel } from "./board-appearance.js";

const FILES = ["a", "b", "c", "d", "e", "f", "g", "h"];
const PROMOTION_PIECES = ["q", "r", "b", "n"];

export class InteractiveBoard {
  constructor(el, options = {}) {
    this.el = el;
    this.options = options;
    this.orientation = options.orientation === "b" ? "b" : "w";
    this.interactive = options.interactive !== false;
    this.showCoords = options.coords !== false;
    this.selected = null;
    this.targets = [];
    this.moveDetailsByTarget = new Map();
    this.lastMove = null;
    this.drag = null;
    this.game = null;
    this.promoOverlay = null;
    this.arrowSvg = null;
    this.arrows = [];
    this.lastFen = "";
    this.squares = {};

    this.el.classList.add("mc-board");
    this.buildGrid();
    if (this.interactive) {
      this.bindEvents();
    }
  }

  buildGrid() {
    this.closePromotion();
    this.el.innerHTML = "";
    this.squares = {};

    for (let i = 0; i < 64; i += 1) {
      const row = Math.floor(i / 8);
      const col = i % 8;
      const rank = this.orientation === "w" ? 8 - row : row + 1;
      const file = this.orientation === "w" ? FILES[col] : FILES[7 - col];
      const sq = `${file}${rank}`;

      const cell = document.createElement("div");
      cell.className = `mc-sq ${(row + col) % 2 === 0 ? "is-light" : "is-dark"}`;
      cell.dataset.sq = sq;

      if (this.showCoords) {
        if (col === 0) {
          const rankEl = document.createElement("span");
          rankEl.className = "mc-coord is-rank";
          rankEl.textContent = String(rank);
          cell.appendChild(rankEl);
        }
        if (row === 7) {
          const fileEl = document.createElement("span");
          fileEl.className = "mc-coord is-file";
          fileEl.textContent = file;
          cell.appendChild(fileEl);
        }
      }

      this.el.appendChild(cell);
      this.squares[sq] = cell;
    }

    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("class", "mc-board-arrows");
    svg.setAttribute("viewBox", "0 0 8 8");
    svg.setAttribute("preserveAspectRatio", "none");
    svg.setAttribute("aria-hidden", "true");
    this.el.appendChild(svg);
    this.arrowSvg = svg;

    if (this.game) {
      this.render(this.game, this.lastMove, true);
    }
    this.paintArrows();
  }

  setOrientation(side) {
    const clean = side === "b" ? "b" : "w";
    if (this.orientation === clean) return;
    this.orientation = clean;
    this.buildGrid();
    this.options.onFlip?.(this.orientation);
  }

  flip() {
    this.setOrientation(this.orientation === "w" ? "b" : "w");
    return this.orientation;
  }

  refreshPieceAssets() {
    if (this.game) {
      this.render(this.game, this.lastMove, true);
    }
  }

  squareCoords(sq) {
    if (!sq || sq.length < 2) return null;
    const f = FILES.indexOf(sq[0]);
    const r = Number.parseInt(sq[1], 10);
    if (f < 0 || f > 7 || !Number.isFinite(r) || r < 1 || r > 8) return null;
    const col = this.orientation === "w" ? f : 7 - f;
    const row = this.orientation === "w" ? 8 - r : r - 1;
    return { x: col + 0.5, y: row + 0.5 };
  }

  setArrows(arrows = []) {
    this.arrows = Array.isArray(arrows) ? arrows : [];
    this.paintArrows();
  }

  paintArrows() {
    if (!this.arrowSvg) return;
    this.arrowSvg.innerHTML = "";
    if (!this.arrows.length) return;

    const ns = "http://www.w3.org/2000/svg";
    this.arrows.forEach((arrow, index) => {
      const p1 = this.squareCoords(arrow.from);
      const p2 = this.squareCoords(arrow.to);
      if (!p1 || !p2 || (p1.x === p2.x && p1.y === p2.y)) return;

      const dx = p2.x - p1.x;
      const dy = p2.y - p1.y;
      const len = Math.hypot(dx, dy);
      if (len < 0.2) return;

      const ux = dx / len;
      const uy = dy / len;
      const px = -uy;
      const py = ux;

      const isPrimary = index === 0;
      const headLen = isPrimary ? 0.38 : 0.31;
      const headHalf = isPrimary ? 0.22 : 0.17;
      const strokeW = isPrimary ? 0.155 : 0.11;
      const color = arrow.color || (isPrimary ? "rgba(52, 199, 138, 0.86)" : "rgba(88, 185, 240, 0.52)");

      const startX = p1.x + ux * 0.14;
      const startY = p1.y + uy * 0.14;
      const tipX = p2.x - ux * 0.06;
      const tipY = p2.y - uy * 0.06;
      const baseX = tipX - ux * headLen;
      const baseY = tipY - uy * headLen;

      const g = document.createElementNS(ns, "g");

      const line = document.createElementNS(ns, "line");
      line.setAttribute("x1", startX.toFixed(3));
      line.setAttribute("y1", startY.toFixed(3));
      line.setAttribute("x2", baseX.toFixed(3));
      line.setAttribute("y2", baseY.toFixed(3));
      line.setAttribute("stroke", color);
      line.setAttribute("stroke-width", String(strokeW));
      line.setAttribute("stroke-linecap", "round");
      g.appendChild(line);

      const poly = document.createElementNS(ns, "polygon");
      const pts = [
        `${tipX.toFixed(3)},${tipY.toFixed(3)}`,
        `${(baseX + px * headHalf).toFixed(3)},${(baseY + py * headHalf).toFixed(3)}`,
        `${(baseX - px * headHalf).toFixed(3)},${(baseY - py * headHalf).toFixed(3)}`
      ].join(" ");
      poly.setAttribute("points", pts);
      poly.setAttribute("fill", color);
      g.appendChild(poly);

      this.arrowSvg.appendChild(g);
    });
  }

  render(game, lastMove = this.lastMove, preserveArrows = false) {
    this.closePromotion();
    this.game = game;
    this.lastMove = lastMove || null;
    if (!game) return;
    const nextFen = typeof game.fen === "function" ? game.fen() : "";
    if (!preserveArrows && nextFen !== this.lastFen) {
      this.arrows = [];
      this.paintArrows();
    }
    this.lastFen = nextFen;

    const matrix = game.board();
    for (let r = 0; r < 8; r += 1) {
      for (let f = 0; f < 8; f += 1) {
        const sq = `${FILES[f]}${8 - r}`;
        const piece = matrix[r][f];
        const cell = this.squares[sq];
        if (!cell) continue;

        let img = cell.querySelector("img.mc-piece");
        if (!piece) {
          if (img) img.remove();
          cell.setAttribute("aria-label", `${sq} empty`);
          continue;
        }

        const src = pieceAssetPath(piece);
        if (!img) {
          img = document.createElement("img");
          img.className = "mc-piece";
          img.draggable = false;
          cell.appendChild(img);
        }
        if (img.getAttribute("src") !== src) {
          img.setAttribute("src", src);
        }
        img.alt = pieceLabel(piece);
        img.dataset.pieceColor = piece.color;
        img.dataset.pieceType = piece.type;
        img.style.opacity = "";
        cell.setAttribute("aria-label", `${sq} ${pieceLabel(piece)}`);
      }
    }

    for (const cell of Object.values(this.squares)) {
      cell.classList.remove("is-last", "is-selected", "is-target", "is-capture", "is-check", "is-hover");
    }

    if (this.lastMove?.from && this.squares[this.lastMove.from]) {
      this.squares[this.lastMove.from].classList.add("is-last");
    }
    if (this.lastMove?.to && this.squares[this.lastMove.to]) {
      this.squares[this.lastMove.to].classList.add("is-last");
    }

    if (typeof game.in_check === "function" && game.in_check()) {
      const turn = game.turn();
      for (let r = 0; r < 8; r += 1) {
        for (let f = 0; f < 8; f += 1) {
          const piece = matrix[r][f];
          if (piece && piece.type === "k" && piece.color === turn) {
            const kingSq = `${FILES[f]}${8 - r}`;
            this.squares[kingSq]?.classList.add("is-check");
          }
        }
      }
    }

    this.selected = null;
    this.targets = [];
    this.moveDetailsByTarget.clear();
  }

  clearSelection() {
    for (const cell of Object.values(this.squares)) {
      cell.classList.remove("is-selected", "is-target", "is-capture", "is-hover");
    }
    this.selected = null;
    this.targets = [];
    this.moveDetailsByTarget.clear();
  }

  legalMovesFrom(sq) {
    if (!this.interactive || !this.game) return [];
    if (typeof this.options.canInteract === "function" && !this.options.canInteract(this.game)) {
      return [];
    }
    if (typeof this.options.legalMoves === "function") {
      return this.options.legalMoves(sq, this.game) || [];
    }
    return this.game.moves({ square: sq, verbose: true }) || [];
  }

  selectSquare(sq, moves) {
    this.clearSelection();
    this.selected = sq;
    this.squares[sq]?.classList.add("is-selected");

    for (const m of moves) {
      if (!this.moveDetailsByTarget.has(m.to)) {
        this.moveDetailsByTarget.set(m.to, []);
      }
      this.moveDetailsByTarget.get(m.to).push(m);
    }

    this.targets = [...this.moveDetailsByTarget.keys()];
    for (const targetSq of this.targets) {
      const targetCell = this.squares[targetSq];
      if (!targetCell) continue;
      const hasEnemyPiece = Boolean(targetCell.querySelector("img.mc-piece")) ||
        this.moveDetailsByTarget.get(targetSq).some(entry => entry.flags?.includes("e"));
      targetCell.classList.add(hasEnemyPiece ? "is-capture" : "is-target");
    }
  }

  flashSquare(sq, className = "is-good", durationMs = 700) {
    const cell = this.squares[sq];
    if (!cell) return;
    cell.classList.add(className);
    window.setTimeout(() => cell.classList.remove(className), durationMs);
  }

  shake() {
    this.el.classList.remove("is-shaking");
    void this.el.offsetWidth;
    this.el.classList.add("is-shaking");
  }

  closePromotion() {
    if (this.promoOverlay) {
      this.promoOverlay.remove();
      this.promoOverlay = null;
    }
  }

  promptPromotion(from, to, color) {
    this.closePromotion();
    const overlay = document.createElement("div");
    overlay.className = "mc-promo-backdrop";

    const picker = document.createElement("div");
    picker.className = "mc-promo-picker";
    picker.setAttribute("role", "dialog");
    picker.setAttribute("aria-label", "Choose promotion piece");

    PROMOTION_PIECES.forEach(type => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "mc-promo-btn";
      const img = document.createElement("img");
      img.src = pieceAssetPath({ color, type });
      img.alt = pieceLabel({ color, type });
      btn.appendChild(img);
      btn.addEventListener("click", ev => {
        ev.stopPropagation();
        this.closePromotion();
        this.options.onMove?.(from, to, type);
      });
      picker.appendChild(btn);
    });

    overlay.appendChild(picker);
    overlay.addEventListener("click", ev => {
      ev.stopPropagation();
      this.closePromotion();
    });

    this.el.appendChild(overlay);
    this.promoOverlay = overlay;
  }

  commitTarget(from, to) {
    const candidates = this.moveDetailsByTarget.get(to) || [];
    const isPromotion = candidates.some(m => Boolean(m.promotion));
    const moverColor = candidates[0]?.color || this.game?.turn?.() || "w";
    this.clearSelection();

    if (isPromotion && candidates.length > 1) {
      this.promptPromotion(from, to, moverColor);
      return;
    }

    this.options.onMove?.(from, to, "q");
  }

  bindEvents() {
    const el = this.el;

    el.addEventListener("pointerdown", e => {
      if (e.target.closest(".mc-promo-backdrop")) return;
      const cell = e.target.closest(".mc-sq");
      if (!cell) return;

      const sq = cell.dataset.sq;
      if (this.selected && this.targets.includes(sq)) {
        e.preventDefault();
        this.commitTarget(this.selected, sq);
        return;
      }

      if (this.selected === sq) {
        this.clearSelection();
        return;
      }

      const moves = this.legalMovesFrom(sq);
      if (!moves.length) {
        this.clearSelection();
        return;
      }

      this.selectSquare(sq, moves);
      const img = cell.querySelector("img.mc-piece");
      if (!img) return;

      e.preventDefault();
      const rect = cell.getBoundingClientRect();
      const ghost = img.cloneNode(true);
      ghost.className = "mc-drag-ghost";
      ghost.style.width = `${rect.width}px`;
      ghost.style.height = `${rect.height}px`;
      document.body.appendChild(ghost);
      img.style.opacity = "0.24";

      this.drag = { sq, ghost, img, size: rect.width, moved: false, startX: e.clientX, startY: e.clientY };
      this.positionGhost(e);

      try {
        el.setPointerCapture(e.pointerId);
      } catch {
        // Ignore pointer capture errors on synthetic events.
      }
    });

    el.addEventListener("pointermove", e => {
      if (!this.drag) return;
      if (Math.hypot(e.clientX - this.drag.startX, e.clientY - this.drag.startY) > 5) {
        this.drag.moved = true;
      }
      this.positionGhost(e);

      const under = document.elementFromPoint(e.clientX, e.clientY);
      const overCell = under?.closest?.(".mc-sq");
      for (const c of Object.values(this.squares)) c.classList.remove("is-hover");
      if (overCell && this.squares[overCell.dataset.sq] === overCell && this.targets.includes(overCell.dataset.sq)) {
        overCell.classList.add("is-hover");
      }
    });

    const finishDrag = (e, cancelled) => {
      if (!this.drag) return;
      const d = this.drag;
      this.drag = null;
      d.ghost.remove();
      d.img.style.opacity = "";
      for (const c of Object.values(this.squares)) c.classList.remove("is-hover");
      if (cancelled) return;

      const under = document.elementFromPoint(e.clientX, e.clientY);
      const overCell = under?.closest?.(".mc-sq");
      if (overCell && this.squares[overCell.dataset.sq] === overCell && overCell.dataset.sq !== d.sq && this.targets.includes(overCell.dataset.sq)) {
        this.commitTarget(d.sq, overCell.dataset.sq);
      }
    };

    el.addEventListener("pointerup", e => finishDrag(e, false));
    el.addEventListener("pointercancel", e => finishDrag(e, true));
  }

  positionGhost(e) {
    if (!this.drag) return;
    const half = this.drag.size / 2;
    this.drag.ghost.style.left = `${e.clientX - half}px`;
    this.drag.ghost.style.top = `${e.clientY - half}px`;
  }
}
