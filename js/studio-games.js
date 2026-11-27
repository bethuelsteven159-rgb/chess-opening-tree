import { InteractiveBoard } from "./interactive-board.js";
import { playSound } from "./sound.js";
import { createChessGame, moveTextMatches } from "./board-tools.js";
import {
  findDeepestOpeningMatch,
  gameSubtitle,
  gameTitle,
  parsePgnBundle,
  tagsFromCommaText,
  tagsToCommaText
} from "./chess-brain-utils.js";

export function createGamesController(ctx) {
  const boardEl = document.getElementById("gamesBoard");
  const segGamesBtn = document.getElementById("segGamesMode");
  const segPositionsBtn = document.getElementById("segPositionsMode");
  const gamesSubPane = document.getElementById("gamesSubPane");
  const positionsSubPane = document.getElementById("positionsSubPane");
  const stripEl = document.getElementById("gameMoveStrip");
  const quickNoteIn = document.getElementById("gameQuickNote");
  const chipMistake = document.getElementById("chipGameMistake");
  const chipCritical = document.getElementById("chipGameCritical");
  const chipAddTree = document.getElementById("chipGameAddTree");
  const chipDetails = document.getElementById("chipGameDetails");
  const matchInfoEl = document.getElementById("gameTreeMatchInfo");
  const pcGameListEl = document.getElementById("pcGameList");
  const posSummaryTitleEl = document.getElementById("positionSummaryTitle");
  const posListBoxEl = document.getElementById("positionsListBox");
  const pgnFileInput = document.getElementById("pgnFileInput");

  const gState = {
    subMode: "games", // "games" | "positions"
    gameId: null,
    ply: 0,
    exploring: false,
    positionId: null
  };

  const board = new InteractiveBoard(boardEl, {
    interactive: true,
    coords: true,
    onMove: (from, to, promotion) => {
      // Allow free sideline exploration right on the replay board!
      const m = board.game?.move({ from, to, promotion });
      if (!m) return;
      gState.exploring = true;
      board.render(board.game, { from: m.from, to: m.to });
      playSound(m.captured ? "capture" : "move");
      if (gState.subMode === "games") {
        matchInfoEl.textContent = `Exploring sideline (${m.san}) — tap any game move to snap back.`;
      }
    }
  });

  function currentGame() {
    return ctx.state.games.find(g => g.id === gState.gameId) || ctx.state.games[0] || null;
  }

  function currentAnnotations(gameId = gState.gameId) {
    return ctx.state.annotations
      .filter(a => a.game_id === gameId)
      .sort((l, r) => l.ply - r.ply);
  }

  function currentAnnotation() {
    if (!gState.ply) return null;
    return currentAnnotations().find(a => a.ply === gState.ply) || null;
  }

  function currentPosition() {
    return ctx.state.positions.find(p => p.id === gState.positionId) || ctx.state.positions[0] || null;
  }

  function ensureSelections() {
    if (!gState.gameId || !ctx.state.games.some(g => g.id === gState.gameId)) {
      gState.gameId = ctx.state.games[0]?.id || null;
      gState.ply = 0;
    }
    if (!gState.positionId || !ctx.state.positions.some(p => p.id === gState.positionId)) {
      gState.positionId = ctx.state.positions[0]?.id || null;
    }
  }

  function syncBoardToGame() {
    const gameRow = currentGame();
    gState.exploring = false;
    const chess = createChessGame("w");

    if (!gameRow) {
      board.render(chess, null);
      return;
    }

    const anns = currentAnnotations(gameRow.id);
    gState.ply = Math.max(0, Math.min(gState.ply, anns.length));
    const ann = gState.ply > 0 ? anns[gState.ply - 1] : null;

    if (ann?.fen_after) {
      try { chess.load(ann.fen_after); } catch {}
    } else {
      for (let i = 0; i < gState.ply; i += 1) {
        try { chess.move(anns[i].san, { sloppy: true }); } catch {}
      }
    }

    board.render(
      chess,
      ann ? { from: ann.from_square, to: ann.to_square } : null
    );
  }

  function syncBoardToPosition() {
    const pos = currentPosition();
    const chess = createChessGame("w");
    if (pos?.fen) {
      try { chess.load(pos.fen); } catch {}
      board.setOrientation(pos.side_to_move === "b" || chess.turn() === "b" ? "b" : "w");
    }
    board.render(chess, null);
  }

  function renderGamesMode() {
    const gameRow = currentGame();
    segGamesBtn.textContent = `Games (${ctx.state.games.length})`;
    segPositionsBtn.textContent = `Positions (${ctx.state.positions.length})`;

    if (!gameRow) {
      stripEl.innerHTML = `<span class="mc-strip-empty">No games yet — tap + PGN to import one.</span>`;
      quickNoteIn.value = "";
      quickNoteIn.disabled = true;
      chipMistake.disabled = true;
      chipCritical.disabled = true;
      chipAddTree.disabled = true;
      chipDetails.disabled = true;
      matchInfoEl.textContent = "";
      if (pcGameListEl) pcGameListEl.innerHTML = "";
      syncBoardToGame();
      return;
    }

    const anns = currentAnnotations(gameRow.id);
    gState.ply = Math.max(0, Math.min(gState.ply, anns.length));
    syncBoardToGame();

    stripEl.innerHTML = "";
    if (!anns.length) {
      stripEl.innerHTML = `<span class="mc-strip-empty">No moves in this PGN.</span>`;
    } else {
      anns.forEach((a, idx) => {
        if (idx % 2 === 0) {
          const num = document.createElement("span");
          num.className = "mc-mv-num";
          num.textContent = `${Math.floor(idx / 2) + 1}.`;
          stripEl.appendChild(num);
        }
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = `mc-mv-btn${a.ply === gState.ply ? " is-current" : ""}`;
        const suffix = `${a.mistake_flag ? "?" : ""}${a.is_critical ? "!" : ""}`;
        btn.textContent = `${a.san}${suffix}`;
        if (a.human_comment_after || a.human_comment_before) {
          const dot = document.createElement("i");
          dot.className = "mc-mv-dot";
          btn.appendChild(dot);
        }
        btn.addEventListener("click", () => {
          gState.ply = a.ply;
          playSound("move");
          render();
        });
        stripEl.appendChild(btn);
      });

      const curEl = stripEl.querySelector(".is-current");
      if (curEl) {
        stripEl.scrollLeft = curEl.offsetLeft - stripEl.clientWidth / 2 + curEl.clientWidth / 2;
      }
    }

    const ann = currentAnnotation();
    const hasMove = Boolean(ann);
    quickNoteIn.disabled = !hasMove;
    chipMistake.disabled = !hasMove;
    chipCritical.disabled = !hasMove;
    chipAddTree.disabled = !hasMove;
    chipDetails.disabled = false;

    quickNoteIn.value = ann ? (ann.human_comment_after || ann.human_comment_before || "") : "";
    chipMistake.classList.toggle("is-on", Boolean(ann?.mistake_flag));
    chipCritical.classList.toggle("is-on", Boolean(ann?.is_critical));

    const matchNode = anns.length ? findDeepestOpeningMatch(ctx.state.nodes, anns, gState.ply || anns.length) : null;
    if (matchNode) {
      matchInfoEl.textContent = `In repertoire through ${matchNode.move}${matchNode.title ? ` (${matchNode.title})` : ""}`;
    } else {
      matchInfoEl.textContent = `${gameTitle(gameRow)}${gameSubtitle(gameRow) ? ` • ${gameSubtitle(gameRow)}` : ""}`;
    }

    if (pcGameListEl) {
      pcGameListEl.innerHTML = ctx.state.games.map(g => `
        <button type="button" class="mc-tree-node${g.id === gameRow.id ? " is-current" : ""}" data-game-id="${ctx.escapeHtml(g.id)}">
          <span style="font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${ctx.escapeHtml(gameTitle(g))}</span>
          <span class="mc-tree-badges" style="color:var(--muted)">${ctx.escapeHtml(g.result || "")}</span>
        </button>
      `).join("");
      pcGameListEl.querySelectorAll("[data-game-id]").forEach(btn => {
        btn.addEventListener("click", () => {
          gState.gameId = btn.dataset.gameId;
          gState.ply = 0;
          const picked = currentGame();
          if (picked) board.setOrientation(picked.user_color === "black" ? "b" : "w");
          render();
        });
      });
    }
  }

  function renderPositionsMode() {
    segGamesBtn.textContent = `Games (${ctx.state.games.length})`;
    segPositionsBtn.textContent = `Positions (${ctx.state.positions.length})`;
    const pos = currentPosition();
    syncBoardToPosition();

    if (!pos) {
      posSummaryTitleEl.textContent = "No saved positions yet.";
      posListBoxEl.innerHTML = `<div style="padding:12px;color:var(--muted);font-size:13px">Extract positions from your games or save any board position here.</div>`;
      return;
    }

    posSummaryTitleEl.innerHTML = `<b>${ctx.escapeHtml(pos.title || "Untitled position")}</b> <span style="color:var(--muted);font-weight:500">• ${ctx.escapeHtml(pos.position_type || "position")}</span>`;

    posListBoxEl.innerHTML = ctx.state.positions.map(p => `
      <button type="button" class="mc-list-item" style="width:100%;text-align:left;${p.id === pos.id ? "outline:2px solid var(--accent)" : ""}" data-pos-id="${ctx.escapeHtml(p.id)}">
        <div class="mc-list-item-main">
          <div class="mc-list-item-title">${ctx.escapeHtml(p.title || "Untitled position")}</div>
          <div class="mc-list-item-sub">${ctx.escapeHtml([p.position_type, p.best_human_move ? `Best: ${p.best_human_move}` : "", p.short_question || p.lesson].filter(Boolean).join(" • "))}</div>
        </div>
      </button>
    `).join("");

    posListBoxEl.querySelectorAll("[data-pos-id]").forEach(btn => {
      btn.addEventListener("click", () => {
        gState.positionId = btn.dataset.posId;
        render();
      });
    });
  }

  function render() {
    ensureSelections();
    const isGames = gState.subMode === "games";
    segGamesBtn.classList.toggle("is-active", isGames);
    segPositionsBtn.classList.toggle("is-active", !isGames);
    gamesSubPane.style.display = isGames ? "flex" : "none";
    positionsSubPane.style.display = isGames ? "none" : "flex";

    if (isGames) renderGamesMode();
    else renderPositionsMode();
    ctx.updateContextTitle();
  }

  async function saveAnnotationPatch(patch) {
    const ann = currentAnnotation();
    if (!ann) return;
    const updated = window.OpeningDB.normalizeGameAnnotation({
      ...ann,
      ...patch,
      updated_at: new Date().toISOString()
    });
    const idx = ctx.state.annotations.findIndex(a => a.id === updated.id);
    if (idx >= 0) ctx.state.annotations[idx] = updated;
    ctx.saveCollection("Annotation", () => window.OpeningDB.upsertGameAnnotation(updated));
    render();
  }

  function addCurrentMoveToRepertoire() {
    const gameRow = currentGame();
    if (!gameRow || !gState.ply) return;
    const anns = currentAnnotations(gameRow.id).slice(0, gState.ply);
    if (!anns.length) return;

    let parentId = null;
    let addedCount = 0;
    let lastNode = null;

    for (const a of anns) {
      const children = ctx.state.nodes.filter(n => (n.parent_id || null) === parentId);
      const existing = children.find(n => moveTextMatches(a.san, n.move));
      if (existing) {
        parentId = existing.id;
        lastNode = existing;
      } else {
        const moveNo = a.move_number || Math.floor((a.ply + 1) / 2);
        const color = a.ply % 2 === 1 ? "w" : "b";
        const created = window.OpeningDB.normalizeNode({
          id: crypto.randomUUID(),
          parent_id: parentId,
          move: ctx.formatStoredMove(moveNo, color, a.san),
          explanation: a.ply === gState.ply ? (a.human_comment_after || "") : ""
        });
        ctx.state.nodes.push(created);
        parentId = created.id;
        lastNode = created;
        addedCount += 1;
      }
    }

    if (addedCount > 0) {
      ctx.saveNodes();
      ctx.toast(`Added ${addedCount} move${addedCount === 1 ? "" : "s"} to your repertoire`);
    } else {
      ctx.toast("Already in your repertoire — jumping to Build");
    }

    if (lastNode) {
      ctx.selectBuildNode(lastNode.id);
      if (addedCount === 0) ctx.navigate("build");
    }
    render();
  }

  function openGameDetailsSheet() {
    const gameRow = currentGame();
    const ann = currentAnnotation();
    if (!gameRow) return;

    ctx.openSheet(ann ? `Move ${ann.move_number}${ann.ply % 2 === 1 ? "." : "..."} ${ann.san}` : gameTitle(gameRow), body => {
      if (ann) {
        body.innerHTML = `
          <label class="mc-field">
            <span class="mc-label">What I thought before playing</span>
            <input id="gdBefore" class="mc-input" value="${ctx.escapeHtml(ann.human_comment_before)}" />
          </label>
          <label class="mc-field">
            <span class="mc-label">What I learned after</span>
            <textarea id="gdAfter" class="mc-textarea">${ctx.escapeHtml(ann.human_comment_after)}</textarea>
          </label>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px">
            <label class="mc-field">
              <span class="mc-label">Candidate moves</span>
              <input id="gdCand" class="mc-input" placeholder="Nf3, Bc4..." value="${ctx.escapeHtml(tagsToCommaText(ann.candidate_moves))}" />
            </label>
            <label class="mc-field">
              <span class="mc-label">Expected reply</span>
              <input id="gdExp" class="mc-input" value="${ctx.escapeHtml(ann.expected_reply)}" />
            </label>
          </div>
          <div style="display:flex;flex-wrap:wrap;gap:8px;padding-top:4px">
            <button id="gdExtractPos" class="mc-btn is-small" type="button">&#128204; Save position</button>
            <button id="gdExtractRep" class="mc-btn is-small" type="button">&#128295; Make repair card</button>
            <button id="gdDeleteGame" class="mc-btn is-small is-danger" type="button" style="margin-left:auto">Delete game</button>
          </div>
          <div style="display:flex;justify-content:flex-end;gap:8px">
            <button id="gdSaveBtn" class="mc-btn is-primary" type="button">Save details</button>
          </div>
        `;

        body.querySelector("#gdSaveBtn").addEventListener("click", () => {
          saveAnnotationPatch({
            human_comment_before: body.querySelector("#gdBefore").value.trim(),
            human_comment_after: body.querySelector("#gdAfter").value.trim(),
            candidate_moves: tagsFromCommaText(body.querySelector("#gdCand").value),
            expected_reply: body.querySelector("#gdExp").value.trim(),
            lesson_flag: Boolean(body.querySelector("#gdAfter").value.trim())
          });
          ctx.closeSheet();
          ctx.toast("Move note saved");
        });

        body.querySelector("#gdExtractPos").addEventListener("click", () => {
          const pos = window.OpeningDB.normalizePosition({
            id: crypto.randomUUID(),
            fen: ann.fen_before || board.game?.fen() || "",
            side_to_move: ann.ply % 2 === 1 ? "w" : "b",
            move_number: ann.move_number,
            source_type: "game",
            source_id: gameRow.id,
            linked_game_id: gameRow.id,
            title: `${gameTitle(gameRow)} • Move ${ann.move_number}`,
            short_question: "What is the best move or plan here?",
            best_human_move: ann.mistake_flag ? "" : ann.san,
            lesson: body.querySelector("#gdAfter").value.trim() || ann.human_comment_after
          });
          ctx.state.positions.unshift(pos);
          ctx.saveCollection("Positions", () => window.OpeningDB.upsertPosition(pos));
          ctx.closeSheet();
          ctx.toast("Position saved to vault");
          ctx.refreshBadges();
        });

        body.querySelector("#gdExtractRep").addEventListener("click", () => {
          const rep = window.OpeningDB.normalizeRepairItem({
            id: crypto.randomUUID(),
            linked_game_id: gameRow.id,
            linked_annotation_id: ann.id,
            mistake: `${ann.move_number}${ann.ply % 2 === 1 ? "." : "..."} ${ann.san} in ${gameTitle(gameRow)}`,
            lesson: body.querySelector("#gdAfter").value.trim() || ann.human_comment_after || "Review critical decision",
            repair: body.querySelector("#gdAfter").value.trim() || ann.human_comment_after || "Check tactical responses first",
            repair_action: body.querySelector("#gdAfter").value.trim() || ann.human_comment_after
          });
          ctx.state.repairs.unshift(rep);
          ctx.saveCollection("Repairs", () => window.OpeningDB.upsertRepairItem(rep));
          ctx.closeSheet();
          ctx.toast("Repair card created");
          ctx.refreshBadges();
        });
      } else {
        body.innerHTML = `
          <p style="margin:0;color:var(--muted)">${ctx.escapeHtml(gameSubtitle(gameRow) || "Imported game")}</p>
          <div style="display:flex;justify-content:flex-end">
            <button id="gdDeleteGame" class="mc-btn is-danger" type="button">Delete game</button>
          </div>
        `;
      }

      body.querySelector("#gdDeleteGame")?.addEventListener("click", async () => {
        const removeId = gameRow.id;
        ctx.state.games = ctx.state.games.filter(g => g.id !== removeId);
        ctx.state.annotations = ctx.state.annotations.filter(a => a.game_id !== removeId);
        gState.gameId = ctx.state.games[0]?.id || null;
        gState.ply = 0;
        ctx.closeSheet();
        ctx.saveCollection("Games", () => window.OpeningDB.deleteGame(removeId));
        ctx.toast("Game deleted");
        render();
      });
    });
  }

  function openGamePickerSheet() {
    if (gState.subMode === "positions") {
      ctx.openSheet("Saved positions", body => {
        if (!ctx.state.positions.length) {
          body.innerHTML = `<p style="margin:0;color:var(--muted)">No saved positions yet.</p>`;
          return;
        }
        ctx.state.positions.forEach(p => {
          const item = document.createElement("button");
          item.type = "button";
          item.className = "mc-list-item";
          item.style.width = "100%";
          item.style.textAlign = "left";
          item.innerHTML = `
            <div class="mc-list-item-main">
              <div class="mc-list-item-title">${ctx.escapeHtml(p.title || "Untitled position")}</div>
              <div class="mc-list-item-sub">${ctx.escapeHtml(p.position_type || "position")}</div>
            </div>
          `;
          item.addEventListener("click", () => {
            gState.positionId = p.id;
            ctx.closeSheet();
            render();
          });
          body.appendChild(item);
        });
      });
      return;
    }

    ctx.openSheet("Your games", body => {
      if (!ctx.state.games.length) {
        body.innerHTML = `<p style="margin:0;color:var(--muted)">No games imported yet.</p>`;
        return;
      }
      ctx.state.games.forEach(g => {
        const item = document.createElement("button");
        item.type = "button";
        item.className = "mc-list-item";
        item.style.width = "100%";
        item.style.textAlign = "left";
        item.innerHTML = `
          <div class="mc-list-item-main">
            <div class="mc-list-item-title">${ctx.escapeHtml(gameTitle(g))}</div>
            <div class="mc-list-item-sub">${ctx.escapeHtml(gameSubtitle(g) || g.user_color)}</div>
          </div>
          <span style="font-size:12px;color:var(--accent);font-weight:700">${g.id === gState.gameId ? "Open" : ""}</span>
        `;
        item.addEventListener("click", () => {
          gState.gameId = g.id;
          gState.ply = 0;
          board.setOrientation(g.user_color === "black" ? "b" : "w");
          ctx.closeSheet();
          render();
        });
        body.appendChild(item);
      });
    });
  }

  function openImportPgnSheet() {
    ctx.openSheet("Import PGN game", body => {
      body.innerHTML = `
        <div style="display:flex;gap:8px;align-items:center;justify-content:space-between">
          <div class="mc-segmented">
            <button id="impWhiteBtn" class="mc-seg-btn is-active" type="button">I played White</button>
            <button id="impBlackBtn" class="mc-seg-btn" type="button">I played Black</button>
          </div>
          <button id="impChooseFileBtn" class="mc-btn is-small" type="button">Load .pgn file</button>
        </div>
        <label class="mc-field">
          <span class="mc-label">Paste PGN</span>
          <textarea id="impPgnText" class="mc-textarea" style="min-height:130px;font-family:var(--font-mono);font-size:12.5px" placeholder="1. e4 e5 2. Nf3 Nc6 3. Bc4 ..."></textarea>
        </label>
        <div style="display:flex;justify-content:flex-end;gap:8px">
          <button id="impSubmitBtn" class="mc-btn is-primary" type="button">Import game</button>
        </div>
      `;

      let userColor = "white";
      const wBtn = body.querySelector("#impWhiteBtn");
      const bBtn = body.querySelector("#impBlackBtn");
      wBtn.addEventListener("click", () => { userColor = "white"; wBtn.classList.add("is-active"); bBtn.classList.remove("is-active"); });
      bBtn.addEventListener("click", () => { userColor = "black"; bBtn.classList.add("is-active"); wBtn.classList.remove("is-active"); });

      body.querySelector("#impChooseFileBtn").addEventListener("click", () => {
        pgnFileInput.onchange = async ev => {
          const file = ev.target.files?.[0];
          if (!file) return;
          body.querySelector("#impPgnText").value = await file.text();
          pgnFileInput.value = "";
        };
        pgnFileInput.click();
      });

      body.querySelector("#impSubmitBtn").addEventListener("click", async () => {
        try {
          const raw = body.querySelector("#impPgnText").value.trim();
          const parsed = parsePgnBundle(raw);
          const gameId = crypto.randomUUID();
          const h = parsed.headers || {};

          const newGame = window.OpeningDB.normalizeGame({
            id: gameId,
            event: h.Event && h.Event !== "?" ? h.Event : "",
            site: h.Site && h.Site !== "?" ? h.Site : "",
            date: h.Date && !h.Date.includes("?") ? h.Date : new Date().toISOString().slice(0, 10),
            white_player: h.White || "White",
            black_player: h.Black || "Black",
            result: h.Result || "*",
            opening_name: h.Opening || "",
            eco: h.ECO || "",
            user_color: userColor,
            pgn: parsed.rawPgn,
            final_fen: parsed.finalFen
          });

          const newAnns = parsed.annotations.map(a =>
            window.OpeningDB.normalizeGameAnnotation({ ...a, game_id: gameId })
          );

          ctx.state.games.unshift(newGame);
          ctx.state.annotations.push(...newAnns);
          gState.subMode = "games";
          gState.gameId = gameId;
          gState.ply = 0;
          board.setOrientation(userColor === "black" ? "b" : "w");
          ctx.closeSheet();

          ctx.saveCollection("Game", async () => {
            await window.OpeningDB.upsertGame(newGame);
            await window.OpeningDB.saveAllGameAnnotations(ctx.state.annotations, { allowEmpty: true });
          });

          ctx.toast(`Imported ${gameTitle(newGame)} (${newAnns.length} moves)`);
          ctx.refreshBadges();
          render();
        } catch (err) {
          ctx.toast(err.message || "Could not parse PGN");
        }
      });
    });
  }

  function openPositionLessonSheet(pos, isNew = false) {
    if (!pos) return;
    ctx.openSheet(isNew ? "Save position" : "Position lesson", body => {
      body.innerHTML = `
        <label class="mc-field">
          <span class="mc-label">Title</span>
          <input id="plTitle" class="mc-input" value="${ctx.escapeHtml(pos.title)}" placeholder="e.g. Greco f7 sacrifice" />
        </label>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px">
          <label class="mc-field">
            <span class="mc-label">Best move (SAN, optional)</span>
            <input id="plBestMove" class="mc-input" value="${ctx.escapeHtml(pos.best_human_move)}" placeholder="e.g. Bd5" />
          </label>
          <label class="mc-field">
            <span class="mc-label">Prompt question</span>
            <input id="plQuestion" class="mc-input" value="${ctx.escapeHtml(pos.short_question)}" placeholder="Find the key move" />
          </label>
        </div>
        <label class="mc-field">
          <span class="mc-label">Key idea / lesson</span>
          <textarea id="plLesson" class="mc-textarea">${ctx.escapeHtml(pos.lesson || pos.correct_idea)}</textarea>
        </label>
        <div style="display:flex;justify-content:flex-end;gap:8px">
          <button id="plSaveBtn" class="mc-btn is-primary" type="button">Save position</button>
        </div>
      `;
      body.querySelector("#plSaveBtn").addEventListener("click", () => {
        const updated = window.OpeningDB.normalizePosition({
          ...pos,
          title: body.querySelector("#plTitle").value.trim() || "Saved position",
          best_human_move: body.querySelector("#plBestMove").value.trim(),
          short_question: body.querySelector("#plQuestion").value.trim(),
          lesson: body.querySelector("#plLesson").value.trim(),
          correct_idea: body.querySelector("#plLesson").value.trim(),
          updated_at: new Date().toISOString()
        });
        const idx = ctx.state.positions.findIndex(p => p.id === updated.id);
        if (idx >= 0) ctx.state.positions[idx] = updated;
        else ctx.state.positions.unshift(updated);
        gState.positionId = updated.id;
        ctx.closeSheet();
        ctx.saveCollection("Positions", () => window.OpeningDB.upsertPosition(updated));
        ctx.toast("Position saved");
        ctx.refreshBadges();
        render();
      });
    });
  }

  // Bind UI events
  segGamesBtn.addEventListener("click", () => { gState.subMode = "games"; render(); });
  segPositionsBtn.addEventListener("click", () => { gState.subMode = "positions"; render(); });
  document.getElementById("btnGamePicker").addEventListener("click", openGamePickerSheet);
  document.getElementById("btnImportPgn").addEventListener("click", openImportPgnSheet);

  document.getElementById("btnGameStart").addEventListener("click", () => {
    if (gState.subMode !== "games") return;
    gState.ply = 0;
    render();
  });
  document.getElementById("btnGamePrev").addEventListener("click", () => {
    if (gState.subMode !== "games") return;
    gState.ply = Math.max(0, gState.ply - 1);
    render();
  });
  document.getElementById("btnGameNext").addEventListener("click", () => {
    if (gState.subMode !== "games") return;
    const max = currentAnnotations().length;
    if (gState.ply < max) {
      gState.ply += 1;
      playSound("move");
      render();
    }
  });
  document.getElementById("btnGameEnd").addEventListener("click", () => {
    if (gState.subMode !== "games") return;
    gState.ply = currentAnnotations().length;
    render();
  });
  document.getElementById("btnGameFlip").addEventListener("click", () => board.flip());

  document.getElementById("btnSaveQuickNote").addEventListener("click", () => {
    if (!currentAnnotation()) return;
    saveAnnotationPatch({
      human_comment_after: quickNoteIn.value.trim(),
      lesson_flag: Boolean(quickNoteIn.value.trim())
    });
    ctx.toast("Note saved");
  });
  quickNoteIn.addEventListener("keydown", e => {
    if (e.key === "Enter") {
      e.preventDefault();
      document.getElementById("btnSaveQuickNote").click();
    }
  });

  chipMistake.addEventListener("click", () => {
    const ann = currentAnnotation();
    if (!ann) return;
    saveAnnotationPatch({ mistake_flag: !ann.mistake_flag });
  });

  chipCritical.addEventListener("click", () => {
    const ann = currentAnnotation();
    if (!ann) return;
    saveAnnotationPatch({ is_critical: !ann.is_critical });
  });

  chipAddTree.addEventListener("click", addCurrentMoveToRepertoire);
  chipDetails.addEventListener("click", openGameDetailsSheet);

  document.getElementById("btnPosLesson").addEventListener("click", () => {
    openPositionLessonSheet(currentPosition(), false);
  });
  document.getElementById("btnPosTrain").addEventListener("click", () => {
    const pos = currentPosition();
    if (!pos) return;
    ctx.navigate("train", { positionId: pos.id });
  });
  document.getElementById("btnPosNew").addEventListener("click", () => {
    const fen = board.game?.fen() || "";
    const draft = window.OpeningDB.normalizePosition({
      id: crypto.randomUUID(),
      fen,
      side_to_move: board.game?.turn?.() === "b" ? "b" : "w",
      title: "",
      position_type: "middlegame"
    });
    openPositionLessonSheet(draft, true);
  });
  document.getElementById("btnPosDelete").addEventListener("click", () => {
    const pos = currentPosition();
    if (!pos) return;
    const removed = pos;
    ctx.state.positions = ctx.state.positions.filter(p => p.id !== removed.id);
    gState.positionId = ctx.state.positions[0]?.id || null;
    ctx.saveCollection("Positions", () => window.OpeningDB.deletePosition(removed.id));
    render();
    ctx.toast(`Deleted position`, () => {
      ctx.state.positions.unshift(removed);
      gState.positionId = removed.id;
      ctx.saveCollection("Positions", () => window.OpeningDB.upsertPosition(removed));
      render();
    });
  });

  return {
    board,
    setSubMode(mode, id = null) {
      gState.subMode = mode === "positions" ? "positions" : "games";
      if (id && gState.subMode === "positions") gState.positionId = id;
      if (id && gState.subMode === "games") { gState.gameId = id; gState.ply = 0; }
      render();
    },
    currentTitle() {
      if (gState.subMode === "positions") {
        return currentPosition()?.title || "Saved Positions";
      }
      const g = currentGame();
      return g ? gameTitle(g) : "Games";
    },
    openPicker: openGamePickerSheet,
    handleKey(e) {
      if (gState.subMode !== "games") return false;
      if (e.key === "ArrowLeft") { document.getElementById("btnGamePrev").click(); return true; }
      if (e.key === "ArrowRight") { document.getElementById("btnGameNext").click(); return true; }
      if (e.key === "Home") { document.getElementById("btnGameStart").click(); return true; }
      if (e.key === "End") { document.getElementById("btnGameEnd").click(); return true; }
      if (e.key === "f" || e.key === "F") { board.flip(); return true; }
      return false;
    },
    activate() {
      render();
    },
    refresh() {
      if (ctx.state.activeTab === "games") render();
    }
  };
}
