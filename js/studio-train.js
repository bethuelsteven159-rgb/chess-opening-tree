import { InteractiveBoard } from "./interactive-board.js";
import { playSound } from "./sound.js";
import {
  bestBoardAttempt,
  createChessGame,
  moveTextMatches,
  tryApplyMove
} from "./board-tools.js";
import {
  buildLeafLines,
  ensureReviewItem,
  moveColor,
  reviewDueState,
  scheduleReviewResult
} from "./review-utils.js";

function spawnConfetti(container) {
  if (!container) return;
  const palette = ["#eab354", "#34c78a", "#58b9f0", "#f08c4b", "#ef6b6b"];
  for (let i = 0; i < 56; i += 1) {
    const piece = document.createElement("i");
    piece.className = "mc-confetti";
    piece.style.setProperty("--cx", `${Math.round((Math.random() * 2 - 1) * 240)}px`);
    piece.style.setProperty("--cy", `${Math.round(-(Math.random() * 220 + 50))}px`);
    piece.style.setProperty("--cr", `${Math.round(Math.random() * 720)}deg`);
    piece.style.background = palette[i % palette.length];
    piece.style.animationDelay = `${Math.round(Math.random() * 110)}ms`;
    container.appendChild(piece);
    window.setTimeout(() => piece.remove(), 1450);
  }
}

export function createTrainController(ctx) {
  const boardEl = document.getElementById("trainBoard");
  const boardWrap = document.getElementById("trainBoardWrap");
  const streakEl = document.getElementById("trainStreakBadge");
  const lineTitleEl = document.getElementById("trainLineTitle");
  const progLabelEl = document.getElementById("trainProgressLabel");
  const progBarEl = document.getElementById("trainProgressBar");
  const bannerEl = document.getElementById("trainStatusBanner");
  const statusTextEl = document.getElementById("trainStatusText");
  const gradeRowEl = document.getElementById("trainGradeRow");
  const colorBtn = document.getElementById("trainColorBtn");
  const queueBtn = document.getElementById("trainQueueBtn");
  const addRepairBtn = document.getElementById("trainAddRepairBtn");
  const whyBtn = document.getElementById("btnTrainWhy");
  const pcQueueEl = document.getElementById("trainPcQueue");
  const heatmapEl = document.getElementById("trainHeatmap");
  const daysLabelEl = document.getElementById("trainDaysLabel");

  const tState = {
    mode: "today", // "today" | "openings" | "positions" | "repairs"
    side: "w", // "w" | "b" | "all"
    streak: 0,
    mistakesInCard: 0,
    hintStage: 0,
    busy: false,
    currentItem: null,
    // For opening line sessions:
    path: [],
    startIndex: 0,
    plyIndex: 0,
    userColor: "w",
    lastExplainedNode: null,
    finished: false,
    revealed: false
  };

  let opponentTimer = null;

  const board = new InteractiveBoard(boardEl, {
    interactive: true,
    coords: true,
    canInteract: () => !tState.busy && !tState.finished && Boolean(tState.currentItem),
    onMove: (from, to, promotion) => handleBoardMove(from, to, promotion),
    onFlip: () => ctx.onBoardPositionChanged?.()
  });

  function clearOpponentTimer() {
    if (opponentTimer) {
      window.clearTimeout(opponentTimer);
      opponentTimer = null;
    }
  }

  function setBanner(kind, html, actionBtn = null) {
    bannerEl.className = `mc-status-banner${kind === "ok" ? " is-ok" : kind === "bad" ? " is-bad" : ""}`;
    statusTextEl.innerHTML = html;
    const oldExtra = bannerEl.querySelector(".mc-banner-extra");
    if (oldExtra) oldExtra.remove();
    if (actionBtn) {
      actionBtn.classList.add("mc-banner-extra");
      bannerEl.appendChild(actionBtn);
    }
  }

  function updateStreak(val) {
    tState.streak = Math.max(0, val);
    streakEl.innerHTML = `&#128293; ${tState.streak}`;
  }

  function reviewFor(sourceType, sourceId) {
    return ctx.state.reviewItems.find(
      r => r.source_type === sourceType && r.source_id === sourceId
    ) || null;
  }

  function buildQueueForMode(mode = tState.mode) {
    const leafLines = buildLeafLines(ctx.state.nodes, ctx.state.reviewItems)
      .filter(line => line.prompts.length > 0);

    const openingCards = leafLines
      .filter(line => {
        if (mode === "openings" && tState.side !== "all") {
          const key = tState.side === "b" ? "black" : "white";
          return (line.prompts_by_color?.[key] || []).length > 0;
        }
        return true;
      })
      .map(line => {
        const preferredSide =
          tState.side !== "all"
            ? tState.side
            : line.color === "black"
              ? "b"
              : "w";
        return {
          id: `opening_line:${line.leaf_node_id}`,
          kind: "opening_line",
          sourceId: line.leaf_node_id,
          title: line.title,
          subtitle: `${line.ply_count} moves • ${line.due_state === "due" ? "Due" : line.due_state === "new" ? "New" : "Reviewed"}`,
          dueState: line.due_state,
          line,
          side: preferredSide,
          startIndex: 0
        };
      });

    const positionCards = ctx.state.positions
      .filter(p => p.review_enabled !== false)
      .map(pos => {
        const rev = reviewFor("position", pos.id);
        const due = reviewDueState(rev);
        return {
          id: `position:${pos.id}`,
          kind: "position",
          sourceId: pos.id,
          title: pos.title || "Saved position",
          subtitle: `${pos.position_type || "position"} • ${pos.best_human_move ? "Play best move" : "Recall plan"}`,
          dueState: due,
          position: pos
        };
      });

    const repairCards = ctx.state.repairs
      .filter(r => r.status !== "solved" && r.review_enabled !== false)
      .map(rep => {
        const rev = reviewFor("repair", rep.id);
        const due = reviewDueState(rev);
        return {
          id: `repair:${rep.id}`,
          kind: "repair",
          sourceId: rep.id,
          title: rep.mistake || "Repair item",
          subtitle: `${rep.category || "repair"} • ${rep.status}`,
          dueState: due,
          repair: rep
        };
      });

    const rankDue = d => (d === "due" ? 0 : d === "new" ? 1 : 2);

    if (mode === "openings") {
      return openingCards.sort((a, b) => rankDue(a.dueState) - rankDue(b.dueState) || a.title.localeCompare(b.title));
    }
    if (mode === "positions") {
      return positionCards.sort((a, b) => rankDue(a.dueState) - rankDue(b.dueState) || a.title.localeCompare(b.title));
    }
    if (mode === "repairs") {
      return repairCards.sort((a, b) => rankDue(a.dueState) - rankDue(b.dueState) || a.title.localeCompare(b.title));
    }

    // "today": due + new across all 3, fallback to all opening lines if everything is reviewed!
    const dueAndNew = [...repairCards, ...positionCards, ...openingCards]
      .filter(item => item.dueState === "due" || item.dueState === "new")
      .sort((a, b) => rankDue(a.dueState) - rankDue(b.dueState) || a.title.localeCompare(b.title));

    return dueAndNew.length ? dueAndNew : openingCards;
  }

  function dueCountTotal() {
    const leafLines = buildLeafLines(ctx.state.nodes, ctx.state.reviewItems).filter(l => l.prompts.length > 0);
    const dueLines = leafLines.filter(l => l.due_state === "due" || l.due_state === "new").length;
    const duePos = ctx.state.positions
      .filter(p => p.review_enabled !== false)
      .filter(p => ["due", "new"].includes(reviewDueState(reviewFor("position", p.id)))).length;
    const dueRep = ctx.state.repairs
      .filter(r => r.status !== "solved" && r.review_enabled !== false).length;
    return dueLines + duePos + dueRep;
  }

  function renderHeatmap() {
    if (!heatmapEl) return;
    const daysSet = new Set(ctx.getStudyDays());
    heatmapEl.innerHTML = "";
    let activeCount = 0;
    const today = new Date();
    for (let i = 20; i >= 0; i -= 1) {
      const d = new Date(today.getTime() - i * 86400000);
      const key = d.toISOString().slice(0, 10);
      const cell = document.createElement("i");
      cell.title = key;
      if (daysSet.has(key)) {
        cell.classList.add("is-done");
        activeCount += 1;
      }
      heatmapEl.appendChild(cell);
    }
    if (daysLabelEl) {
      const streak = ctx.getStreakDays();
      daysLabelEl.textContent = streak > 0 ? `${streak}-day streak` : `${activeCount} active days`;
    }
  }

  function renderPcQueue() {
    if (!pcQueueEl) return;
    const queue = buildQueueForMode();
    if (!queue.length) {
      pcQueueEl.innerHTML = `<div style="padding:14px;color:var(--muted);font-size:13px">Nothing in this lane yet.</div>`;
      return;
    }
    pcQueueEl.innerHTML = queue.map(item => {
      const active = tState.currentItem?.id === item.id;
      const badge = item.dueState === "due" ? "Due" : item.dueState === "new" ? "New" : "";
      return `
        <button type="button" class="mc-tree-node${active ? " is-current" : ""}" data-q-id="${ctx.escapeHtml(item.id)}">
          <span style="font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${ctx.escapeHtml(item.title)}</span>
          <span class="mc-tree-badges" style="color:var(--muted)">${ctx.escapeHtml(badge)}</span>
        </button>`;
    }).join("");

    pcQueueEl.querySelectorAll("[data-q-id]").forEach(btn => {
      btn.addEventListener("click", () => {
        const found = queue.find(q => q.id === btn.dataset.qId);
        if (found) loadCard(found);
      });
    });
  }

  function updateWhyButton(node) {
    tState.lastExplainedNode = node && (node.explanation || node.title) ? node : null;
    whyBtn.disabled = !tState.lastExplainedNode;
  }

  function isAutoPlayedNode(node) {
    if (!node) return true;
    if (node.exclude_from_training === true) return true;
    return moveColor(node.move) !== tState.userColor;
  }

  function countUserMovesInSession() {
    let total = 0;
    let done = 0;
    for (let i = tState.startIndex; i < tState.path.length; i += 1) {
      if (!isAutoPlayedNode(tState.path[i])) {
        total += 1;
        if (i < tState.plyIndex) done += 1;
      }
    }
    return { done, total: Math.max(1, total) };
  }

  function updateLineProgress() {
    const { done, total } = countUserMovesInSession();
    progLabelEl.textContent = `${done} / ${total}`;
    progBarEl.style.width = `${Math.min(100, Math.round((done / total) * 100))}%`;
  }

  function stepAutoMovesIfNeeded() {
    clearOpponentTimer();
    if (!tState.currentItem || tState.currentItem.kind !== "opening_line") return;

    if (tState.plyIndex >= tState.path.length) {
      completeCurrentCard();
      return;
    }

    const nextNode = tState.path[tState.plyIndex];
    if (!isAutoPlayedNode(nextNode)) {
      tState.busy = false;
      tState.hintStage = 0;
      const prevNode = tState.plyIndex > 0 ? tState.path[tState.plyIndex - 1] : null;
      if (prevNode) {
        setBanner("info", `They played <b>${ctx.escapeHtml(ctx.cleanSan(prevNode.move))}</b>. Your move.`);
      } else {
        setBanner("info", `Your turn (${tState.userColor === "b" ? "Black" : "White"}). Play your repertoire move.`);
      }
      return;
    }

    tState.busy = true;
    opponentTimer = window.setTimeout(() => {
      const moved = tryApplyMove(board.game, nextNode.move);
      if (!moved) {
        tState.busy = false;
        completeCurrentCard();
        return;
      }
      tState.plyIndex += 1;
      board.render(board.game, { from: moved.from, to: moved.to });
      playSound(moved.captured ? "capture" : "move");
      if (nextNode.explanation) updateWhyButton(nextNode);
      updateLineProgress();
      stepAutoMovesIfNeeded();
    }, 520);
  }

  function loadOpeningLineCard(card) {
    const path = card.line.moves;
    tState.path = path;
    tState.startIndex = Math.max(0, Math.min(card.startIndex || 0, Math.max(0, path.length - 1)));
    tState.plyIndex = tState.startIndex;
    tState.userColor = card.side === "b" ? "b" : "w";

    board.setOrientation(tState.userColor);

    const prefix = path.slice(0, tState.startIndex);
    const attempt = bestBoardAttempt(prefix.length ? prefix : path.slice(0, 1));
    const startTurn = attempt?.startingTurn || "w";
    const game = createChessGame(startTurn);
    let lastMove = null;
    for (const node of prefix) {
      const m = tryApplyMove(game, node.move);
      if (m) lastMove = { from: m.from, to: m.to };
    }

    board.render(game, lastMove);
    lineTitleEl.textContent = card.title;
    updateWhyButton(prefix[prefix.length - 1] || null);
    updateLineProgress();
    stepAutoMovesIfNeeded();
  }

  function loadPositionCard(card) {
    const pos = card.position;
    const game = createChessGame("w");
    if (pos.fen) {
      try {
        game.load(pos.fen);
      } catch {
        // Keep starting board if FEN invalid.
      }
    }
    const side = pos.side_to_move === "b" || game.turn() === "b" ? "b" : "w";
    tState.userColor = side;
    board.setOrientation(side);
    board.render(game, null);

    lineTitleEl.textContent = card.title;
    progLabelEl.textContent = "0 / 1";
    progBarEl.style.width = "0%";
    updateWhyButton({
      title: pos.title || "Position lesson",
      explanation: [pos.correct_idea, pos.lesson].filter(Boolean).join("\n\n")
    });

    const hasTargetMove = Boolean(pos.best_human_move && pos.best_human_move.trim());
    if (hasTargetMove) {
      tState.busy = false;
      setBanner("info", ctx.escapeHtml(pos.short_question || "Find the best move in this position."));
    } else {
      tState.busy = true;
      const revealBtn = document.createElement("button");
      revealBtn.type = "button";
      revealBtn.className = "mc-btn is-small is-primary";
      revealBtn.textContent = "Reveal plan";
      revealBtn.addEventListener("click", () => {
        progLabelEl.textContent = "1 / 1";
        progBarEl.style.width = "100%";
        tState.finished = true;
        gradeRowEl.hidden = false;
        setBanner("ok", `<b>Idea:</b> ${ctx.escapeHtml(pos.correct_idea || pos.lesson || "Reviewed.")}`);
      });
      setBanner("info", ctx.escapeHtml(pos.short_question || pos.title || "What is the right plan here?"), revealBtn);
    }
  }

  function loadRepairCard(card) {
    const rep = card.repair;
    const linkedPos = rep.linked_position_id
      ? ctx.state.positions.find(p => p.id === rep.linked_position_id)
      : null;
    const linkedNode = rep.linked_opening_node_id
      ? ctx.state.nodes.find(n => n.id === rep.linked_opening_node_id)
      : null;

    if (linkedPos?.fen) {
      const game = createChessGame("w");
      try { game.load(linkedPos.fen); } catch {}
      board.setOrientation(game.turn() === "b" ? "b" : "w");
      board.render(game, null);
    } else if (linkedNode) {
      const path = [];
      let cur = linkedNode;
      while (cur) {
        path.unshift(cur);
        cur = cur.parent_id ? ctx.state.nodes.find(n => n.id === cur.parent_id) : null;
      }
      const attempt = bestBoardAttempt(path);
      if (attempt?.game) {
        board.setOrientation(moveColor(linkedNode.move) === "b" ? "b" : "w");
        board.render(attempt.game, attempt.lastMove);
      }
    } else {
      board.render(createChessGame("w"), null);
    }

    tState.busy = true;
    lineTitleEl.textContent = rep.category ? `Repair • ${rep.category}` : "Repair card";
    progLabelEl.textContent = "0 / 1";
    progBarEl.style.width = "0%";
    updateWhyButton({
      title: rep.mistake || "Repair",
      explanation: [rep.lesson, rep.repair_action || rep.repair].filter(Boolean).join("\n\n")
    });

    const revealBtn = document.createElement("button");
    revealBtn.type = "button";
    revealBtn.className = "mc-btn is-small is-primary";
    revealBtn.textContent = "Reveal fix";
    revealBtn.addEventListener("click", () => {
      progLabelEl.textContent = "1 / 1";
      progBarEl.style.width = "100%";
      tState.finished = true;
      gradeRowEl.hidden = false;
      const fixText = rep.correct_response || rep.repair_action || rep.repair || rep.lesson || "Reviewed.";
      setBanner("ok", `<b>Fix:</b> ${ctx.escapeHtml(fixText)}`);
    });

    setBanner("info", `<b>Spot &amp; fix:</b> ${ctx.escapeHtml(rep.test_question || rep.mistake)}`, revealBtn);
  }

  function loadCard(card) {
    clearOpponentTimer();
    tState.currentItem = card;
    tState.mistakesInCard = 0;
    tState.hintStage = 0;
    tState.finished = false;
    tState.revealed = false;
    gradeRowEl.hidden = true;

    if (!card) {
      board.render(createChessGame("w"), null);
      lineTitleEl.textContent = "All caught up";
      progLabelEl.textContent = "0 / 0";
      progBarEl.style.width = "0%";
      setBanner("info", "No training items in this lane yet. Add moves on Build to start!");
      renderPcQueue();
      ctx.onBoardPositionChanged?.();
      return;
    }

    if (card.kind === "opening_line") loadOpeningLineCard(card);
    else if (card.kind === "position") loadPositionCard(card);
    else if (card.kind === "repair") loadRepairCard(card);

    renderPcQueue();
    ctx.onBoardPositionChanged?.();
  }

  function completeCurrentCard() {
    tState.finished = true;
    tState.busy = true;
    progBarEl.style.width = "100%";
    playSound("win");
    spawnConfetti(boardWrap);
    ctx.recordStudyDay();
    ctx.refreshBadges();
    renderHeatmap();
    gradeRowEl.hidden = false;
    ctx.onBoardPositionChanged?.();

    const cleanRun = tState.mistakesInCard === 0;
    setBanner(
      "ok",
      cleanRun
        ? `&#127942; Nailed it! Clean run — rate or tap <b>Next</b>.`
        : `&#10003; Line complete! Rate recall to schedule your next review.`
    );
  }

  async function submitGrade(grade) {
    const item = tState.currentItem;
    if (!item) return;

    const sourceType = item.kind;
    const sourceId = item.sourceId;
    const baseReview = ensureReviewItem(ctx.state.reviewItems, sourceType, sourceId, item.title);
    const updated = scheduleReviewResult(baseReview, grade);

    const idx = ctx.state.reviewItems.findIndex(r => r.id === updated.id);
    if (idx >= 0) ctx.state.reviewItems[idx] = updated;
    else ctx.state.reviewItems.unshift(updated);

    ctx.saveCollection("Review", () => window.OpeningDB.upsertReviewItem(updated));
    ctx.refreshBadges();
    nextCard(item.id);
  }

  function handleBoardMove(from, to, promotion = "q") {
    const item = tState.currentItem;
    if (!item || tState.busy || tState.finished) return;

    const moved = board.game.move({ from, to, promotion });
    if (!moved) return;

    if (item.kind === "opening_line") {
      const targetNode = tState.path[tState.plyIndex];
      if (!targetNode) return;

      if (moveTextMatches(targetNode.move, moved.san)) {
        tState.plyIndex += 1;
        tState.hintStage = 0;
        updateStreak(tState.streak + 1);
        board.render(board.game, { from: moved.from, to: moved.to });
        board.flashSquare(moved.to, "is-good", 650);
        playSound("good");
        if (targetNode.explanation || targetNode.title) updateWhyButton(targetNode);
        updateLineProgress();

        if (tState.plyIndex >= tState.path.length) {
          completeCurrentCard();
        } else {
          setBanner("ok", `&#10003; <b>${ctx.escapeHtml(moved.san)}</b> — nice!${tState.streak >= 3 ? " &#128293;" : ""}`);
          stepAutoMovesIfNeeded();
        }
        return;
      }

      // Check if user played another valid sibling move in their repertoire!
      const siblings = ctx.state.nodes.filter(
        n => (n.parent_id || null) === (targetNode.parent_id || null) && n.id !== targetNode.id
      );
      const matchingSibling = siblings.find(s => moveTextMatches(s.move, moved.san));

      board.game.undo();
      board.render(board.game, board.lastMove);

      if (matchingSibling) {
        playSound("move");
        setBanner(
          "info",
          `<b>${ctx.escapeHtml(moved.san)}</b> is another branch in your tree — find the move for <b>${ctx.escapeHtml(item.title)}</b>!`
        );
        return;
      }

      tState.mistakesInCard += 1;
      updateStreak(0);
      board.shake();
      playSound("bad");
      setBanner("bad", `Not <b>${ctx.escapeHtml(moved.san)}</b>. Try again or tap &#128161; Hint.`);
      return;
    }

    if (item.kind === "position") {
      const targetSan = item.position.best_human_move || "";
      if (moveTextMatches(targetSan, moved.san)) {
        updateStreak(tState.streak + 1);
        board.render(board.game, { from: moved.from, to: moved.to });
        board.flashSquare(moved.to, "is-good", 700);
        progLabelEl.textContent = "1 / 1";
        progBarEl.style.width = "100%";
        completeCurrentCard();
        if (item.position.correct_idea || item.position.lesson) {
          setBanner("ok", `&#10003; <b>${ctx.escapeHtml(moved.san)}</b>! ${ctx.escapeHtml(item.position.correct_idea || item.position.lesson)}`);
        }
      } else {
        tState.mistakesInCard += 1;
        board.game.undo();
        board.render(board.game, board.lastMove);
        updateStreak(0);
        board.shake();
        playSound("bad");
        setBanner("bad", `Not <b>${ctx.escapeHtml(moved.san)}</b>. Try again or tap &#128161; Hint.`);
      }
    }
  }

  function giveHint() {
    const item = tState.currentItem;
    if (!item || tState.finished || !board.game) return;

    let targetSan = "";
    if (item.kind === "opening_line") {
      targetSan = tState.path[tState.plyIndex]?.move || "";
    } else if (item.kind === "position") {
      targetSan = item.position.best_human_move || "";
    }
    if (!targetSan) return;

    const preview = tryApplyMove(board.game, targetSan);
    if (!preview) return;
    board.game.undo();

    tState.hintStage += 1;
    board.flashSquare(preview.from, "is-hint", 2100);
    if (tState.hintStage >= 2) {
      board.flashSquare(preview.to, "is-hint", 2100);
      setBanner("info", `&#128161; Answer: <b>${ctx.escapeHtml(preview.san)}</b> (${preview.from} &rarr; ${preview.to})`);
    } else {
      setBanner("info", `&#128161; Hint: move the glowing piece on <b>${preview.from}</b>.`);
    }
  }

  function openWhySheet() {
    const node = tState.lastExplainedNode;
    if (!node) return;
    ctx.openSheet(node.title || ctx.cleanSan(node.move || "Move note"), body => {
      const p = document.createElement("p");
      p.style.margin = "0";
      p.style.whiteSpace = "pre-wrap";
      p.style.lineHeight = "1.6";
      p.textContent = node.explanation || "No written note for this move yet.";
      body.appendChild(p);
    });
  }

  function nextCard(excludeId = "") {
    // If previous card finished and wasn't explicitly graded yet, auto-record Good/Again!
    if (tState.finished && tState.currentItem && !gradeRowEl.hidden && excludeId !== tState.currentItem.id) {
      const autoGrade = tState.mistakesInCard === 0 ? "good" : "again";
      submitGrade(autoGrade);
      return;
    }

    const queue = buildQueueForMode();
    if (!queue.length) {
      loadCard(null);
      return;
    }
    const idx = queue.findIndex(q => q.id === (excludeId || tState.currentItem?.id));
    const next = idx >= 0 ? queue[(idx + 1) % queue.length] : queue[0];
    loadCard(next);
  }

  function openQueueSheet() {
    const queue = buildQueueForMode();
    ctx.openSheet("Choose training card", body => {
      if (!queue.length) {
        body.innerHTML = `<p style="color:var(--muted);margin:0">Nothing queued in this mode yet.</p>`;
        return;
      }
      queue.forEach(item => {
        const row = document.createElement("button");
        row.type = "button";
        row.className = "mc-list-item";
        row.style.width = "100%";
        row.style.textAlign = "left";
        row.innerHTML = `
          <div class="mc-list-item-main">
            <div class="mc-list-item-title">${ctx.escapeHtml(item.title)}</div>
            <div class="mc-list-item-sub">${ctx.escapeHtml(item.subtitle)}</div>
          </div>
          <span style="font-size:12px;color:var(--accent);font-weight:700">${tState.currentItem?.id === item.id ? "Active" : "Start"}</span>
        `;
        row.addEventListener("click", () => {
          ctx.closeSheet();
          loadCard(item);
        });
        body.appendChild(row);
      });
    });
  }

  function openNewRepairSheet() {
    ctx.openSheet("New repair card", body => {
      body.innerHTML = `
        <label class="mc-field">
          <span class="mc-label">Mistake or habit to fix</span>
          <input id="repMistakeIn" class="mc-input" placeholder="e.g. Castling into kingside pawn storm" />
        </label>
        <label class="mc-field">
          <span class="mc-label">Concrete rule / fix</span>
          <textarea id="repFixIn" class="mc-textarea" placeholder="What will you check before playing next time?"></textarea>
        </label>
        <div style="display:flex;justify-content:flex-end;gap:8px">
          <button id="repSaveBtn" class="mc-btn is-primary" type="button">Save repair</button>
        </div>
      `;
      body.querySelector("#repSaveBtn").addEventListener("click", async () => {
        const mistake = body.querySelector("#repMistakeIn").value.trim();
        const repair = body.querySelector("#repFixIn").value.trim();
        if (!mistake) return;
        const created = window.OpeningDB.normalizeRepairItem({
          id: crypto.randomUUID(),
          mistake,
          lesson: repair,
          repair,
          repair_action: repair,
          status: "captured"
        });
        ctx.state.repairs.unshift(created);
        ctx.closeSheet();
        ctx.saveCollection("Repairs", () => window.OpeningDB.upsertRepairItem(created));
        ctx.toast("Repair card saved");
        ctx.refreshBadges();
        if (tState.mode === "repairs") nextCard();
      });
    });
  }

  function setMode(mode) {
    tState.mode = mode;
    document.querySelectorAll("[data-train-mode]").forEach(btn => {
      btn.classList.toggle("is-active", btn.dataset.trainMode === mode);
    });
    colorBtn.hidden = mode !== "openings";
    addRepairBtn.hidden = mode !== "repairs";
    const queue = buildQueueForMode(mode);
    loadCard(queue[0] || null);
  }

  function startFromNode(nodeId, preferredSide = null) {
    setMode("openings");
    const leafLines = buildLeafLines(ctx.state.nodes, ctx.state.reviewItems).filter(l => l.prompts.length > 0);
    let targetLine = null;
    let startIdx = 0;

    if (nodeId) {
      targetLine = leafLines.find(line => line.moves.some(n => n.id === nodeId)) || null;
      if (targetLine) {
        const foundIdx = targetLine.moves.findIndex(n => n.id === nodeId);
        startIdx = Math.max(0, foundIdx);
      }
    }

    if (!targetLine) targetLine = leafLines[0] || null;
    if (!targetLine) {
      loadCard(null);
      return;
    }

    const side = preferredSide ||
      (nodeId ? moveColor(ctx.state.nodes.find(n => n.id === nodeId)?.move) : null) ||
      (targetLine.color === "black" ? "b" : "w");

    loadCard({
      id: `opening_line:${targetLine.leaf_node_id}`,
      kind: "opening_line",
      sourceId: targetLine.leaf_node_id,
      title: targetLine.title,
      subtitle: `${targetLine.ply_count} moves`,
      dueState: targetLine.due_state,
      line: targetLine,
      side,
      startIndex: startIdx
    });
  }

  function startPositionById(positionId) {
    setMode("positions");
    const queue = buildQueueForMode("positions");
    const match = queue.find(q => q.sourceId === positionId) || queue[0] || null;
    loadCard(match);
  }

  // Bind UI controls
  document.querySelectorAll("[data-train-mode]").forEach(btn => {
    btn.addEventListener("click", () => setMode(btn.dataset.trainMode));
  });

  colorBtn.addEventListener("click", () => {
    const order = ["w", "b", "all"];
    tState.side = order[(order.indexOf(tState.side) + 1) % order.length];
    const label = tState.side === "w" ? "White" : tState.side === "b" ? "Black" : "Both";
    colorBtn.textContent = `Side: ${label}`;
    const queue = buildQueueForMode();
    loadCard(queue[0] || null);
  });

  queueBtn.addEventListener("click", openQueueSheet);
  addRepairBtn.addEventListener("click", openNewRepairSheet);

  document.getElementById("btnTrainHint").addEventListener("click", giveHint);
  whyBtn.addEventListener("click", openWhySheet);
  document.getElementById("btnTrainRetry").addEventListener("click", () => {
    if (tState.currentItem) loadCard(tState.currentItem);
  });
  document.getElementById("btnTrainNext").addEventListener("click", () => nextCard());
  document.getElementById("btnTrainFlip").addEventListener("click", () => board.flip());

  gradeRowEl.querySelectorAll("[data-grade]").forEach(btn => {
    btn.addEventListener("click", () => submitGrade(btn.dataset.grade));
  });

  return {
    board,
    dueCountTotal,
    setMode,
    startFromNode,
    startPositionById,
    isCardFinished() {
      return Boolean(tState.finished);
    },
    currentFen() {
      return board.game?.fen?.() || "";
    },
    activate() {
      renderHeatmap();
      if (!tState.currentItem) {
        const queue = buildQueueForMode();
        loadCard(queue[0] || null);
      } else {
        renderPcQueue();
      }
    },
    refresh() {
      renderHeatmap();
      if (ctx.state.activeTab === "train") {
        if (!tState.currentItem) {
          const queue = buildQueueForMode();
          loadCard(queue[0] || null);
        } else {
          renderPcQueue();
        }
      }
    }
  };
}
