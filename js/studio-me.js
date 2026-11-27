export function createMeController(ctx) {
  const accordionsEl = document.getElementById("meAccordions");
  const statMovesEl = document.getElementById("meStatMoves");
  const statDueEl = document.getElementById("meStatDue");
  const statGamesEl = document.getElementById("meStatGames");
  const statStreakEl = document.getElementById("meStatStreak");
  const openKeys = new Set();

  function updateStats(dueCount = 0) {
    if (statMovesEl) statMovesEl.textContent = String(ctx.state.nodes.length);
    if (statDueEl) statDueEl.textContent = String(dueCount);
    if (statGamesEl) statGamesEl.textContent = String(ctx.state.games.length);
    if (statStreakEl) statStreakEl.textContent = `${ctx.getStreakDays()}d`;
  }

  function openQuickCaptureSheet(defaultType = "idea") {
    ctx.openSheet("Quick capture", body => {
      body.innerHTML = `
        <div class="mc-segmented" role="tablist">
          <button class="mc-seg-btn" type="button" data-cap="idea">Idea</button>
          <button class="mc-seg-btn" type="button" data-cap="goal">Goal</button>
          <button class="mc-seg-btn" type="button" data-cap="reminder">Reminder</button>
          <button class="mc-seg-btn" type="button" data-cap="card">Mindset</button>
          <button class="mc-seg-btn" type="button" data-cap="book">Book</button>
          <button class="mc-seg-btn" type="button" data-cap="event">Event</button>
        </div>
        <div id="capFields" style="display:flex;flex-direction:column;gap:10px"></div>
        <div style="display:flex;justify-content:flex-end;gap:8px">
          <button id="capSaveBtn" class="mc-btn is-primary" type="button">Save</button>
        </div>
      `;

      let kind = defaultType;
      const fieldsEl = body.querySelector("#capFields");

      function renderCapFields() {
        body.querySelectorAll("[data-cap]").forEach(b => b.classList.toggle("is-active", b.dataset.cap === kind));
        if (kind === "goal") {
          fieldsEl.innerHTML = `
            <label class="mc-field"><span class="mc-label">Goal</span><input id="cTitle" class="mc-input" placeholder="e.g. Reach 1800 Rapid" /></label>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px">
              <label class="mc-field"><span class="mc-label">Target date</span><input id="cDate" type="date" class="mc-input" /></label>
              <label class="mc-field"><span class="mc-label">Progress %</span><input id="cPct" type="number" min="0" max="100" value="0" class="mc-input" /></label>
            </div>
            <label class="mc-field"><span class="mc-label">Why / notes</span><textarea id="cBody" class="mc-textarea"></textarea></label>
          `;
        } else if (kind === "reminder") {
          fieldsEl.innerHTML = `
            <label class="mc-field"><span class="mc-label">Reminder</span><input id="cTitle" class="mc-input" placeholder="e.g. Drill Italian lines before club night" /></label>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px">
              <label class="mc-field"><span class="mc-label">Due date</span><input id="cDate" type="date" class="mc-input" value="${new Date().toISOString().slice(0, 10)}" /></label>
              <label class="mc-field"><span class="mc-label">Repeat</span>
                <select id="cRepeat" class="mc-select"><option value="none">Once</option><option value="daily">Daily</option><option value="weekly">Weekly</option></select>
              </label>
            </div>
          `;
        } else if (kind === "book") {
          fieldsEl.innerHTML = `
            <label class="mc-field"><span class="mc-label">Book or course</span><input id="cTitle" class="mc-input" placeholder="e.g. Silman's Complete Endgame Course" /></label>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px">
              <label class="mc-field"><span class="mc-label">Author</span><input id="cAuthor" class="mc-input" /></label>
              <label class="mc-field"><span class="mc-label">Total pages</span><input id="cPages" type="number" min="1" class="mc-input" /></label>
            </div>
          `;
        } else if (kind === "event") {
          fieldsEl.innerHTML = `
            <label class="mc-field"><span class="mc-label">Tournament / event</span><input id="cTitle" class="mc-input" placeholder="e.g. Weekend Open" /></label>
            <label class="mc-field"><span class="mc-label">Date</span><input id="cDate" type="date" class="mc-input" /></label>
            <label class="mc-field"><span class="mc-label">Focus / notes</span><textarea id="cBody" class="mc-textarea"></textarea></label>
          `;
        } else {
          fieldsEl.innerHTML = `
            <label class="mc-field"><span class="mc-label">Title</span><input id="cTitle" class="mc-input" placeholder="${kind === "card" ? "e.g. Sit on your hands in critical positions" : "Quick chess thought..."}" /></label>
            <label class="mc-field"><span class="mc-label">Details</span><textarea id="cBody" class="mc-textarea"></textarea></label>
          `;
        }
      }

      body.querySelectorAll("[data-cap]").forEach(btn => {
        btn.addEventListener("click", () => {
          kind = btn.dataset.cap;
          renderCapFields();
        });
      });

      renderCapFields();

      body.querySelector("#capSaveBtn").addEventListener("click", () => {
        const title = body.querySelector("#cTitle")?.value.trim() || "";
        if (!title) return;

        if (kind === "goal") {
          const item = window.OpeningDB.normalizeGoal({
            id: crypto.randomUUID(),
            title,
            target_date: body.querySelector("#cDate")?.value || "",
            manual_progress_percent: Number(body.querySelector("#cPct")?.value || 0),
            description: body.querySelector("#cBody")?.value.trim() || "",
            status: "active"
          });
          ctx.state.goals.unshift(item);
          openKeys.add("goals");
          ctx.saveCollection("Goals", () => window.OpeningDB.upsertGoal(item));
        } else if (kind === "reminder") {
          const item = window.OpeningDB.normalizeAppReminder({
            id: crypto.randomUUID(),
            title,
            due_date: body.querySelector("#cDate")?.value || "",
            repeat_rule: body.querySelector("#cRepeat")?.value || "none",
            status: "active"
          });
          ctx.state.reminders.unshift(item);
          openKeys.add("reminders");
          ctx.saveCollection("Reminders", () => window.OpeningDB.upsertAppReminder(item));
        } else if (kind === "card") {
          const item = window.OpeningDB.normalizeSupportCard({
            id: crypto.randomUUID(),
            title,
            body: body.querySelector("#cBody")?.value.trim() || "",
            card_type: "principle",
            pinned: true
          });
          ctx.state.supportCards.unshift(item);
          openKeys.add("cards");
          ctx.saveCollection("Cards", () => window.OpeningDB.upsertSupportCard(item));
        } else if (kind === "book") {
          const item = window.OpeningDB.normalizeBook({
            id: crypto.randomUUID(),
            title,
            author: body.querySelector("#cAuthor")?.value.trim() || "",
            total_pages: body.querySelector("#cPages")?.value || null,
            current_page: 0,
            status: "currently_reading"
          });
          ctx.state.books.unshift(item);
          openKeys.add("books");
          ctx.saveCollection("Books", () => window.OpeningDB.upsertBook(item));
        } else if (kind === "event") {
          const item = window.OpeningDB.normalizeTournamentNote({
            id: crypto.randomUUID(),
            event_name: title,
            event_date: body.querySelector("#cDate")?.value || "",
            pre_event_goal: body.querySelector("#cBody")?.value.trim() || "",
            status: "planned"
          });
          ctx.state.tournamentNotes.unshift(item);
          openKeys.add("events");
          ctx.saveCollection("Events", () => window.OpeningDB.upsertTournamentNote(item));
        } else {
          const item = window.OpeningDB.normalizeQuickIdea({
            id: crypto.randomUUID(),
            title,
            body: body.querySelector("#cBody")?.value.trim() || "",
            status: "inbox"
          });
          ctx.state.quickIdeas.unshift(item);
          openKeys.add("ideas");
          ctx.saveCollection("Ideas", () => window.OpeningDB.upsertQuickIdea(item));
        }

        ctx.closeSheet();
        ctx.toast("Saved");
        ctx.refreshBadges();
        render();
      });
    });
  }

  function render() {
    if (!accordionsEl) return;

    const activeGoals = ctx.state.goals.filter(g => g.status !== "abandoned");
    const activeReminders = ctx.state.reminders.filter(r => r.status !== "archived");
    const activeCards = ctx.state.supportCards.filter(c => c.status !== "archived");
    const activeIdeas = ctx.state.quickIdeas.filter(i => i.status !== "archived");

    const sections = [
      {
        key: "goals",
        icon: "&#127919;",
        label: "Goals",
        capType: "goal",
        count: activeGoals.length,
        renderItems: container => {
          activeGoals.forEach(g => {
            const pct = g.manual_progress_percent ?? 0;
            const row = document.createElement("div");
            row.className = "mc-list-item";
            row.innerHTML = `
              <div class="mc-list-item-main">
                <div class="mc-list-item-title">${ctx.escapeHtml(g.title)}</div>
                <div class="mc-list-item-sub">${g.status === "achieved" ? "Achieved" : `${pct}%`}${g.target_date ? ` • ${ctx.escapeHtml(g.target_date)}` : ""}</div>
              </div>
              <div style="display:flex;gap:6px">
                ${g.status !== "achieved" ? `<button class="mc-btn is-small" type="button" data-goal-done="${ctx.escapeHtml(g.id)}">&#10003;</button>` : ""}
                <button class="mc-btn is-small is-danger" type="button" data-goal-del="${ctx.escapeHtml(g.id)}">&#10005;</button>
              </div>
            `;
            container.appendChild(row);
          });
        }
      },
      {
        key: "reminders",
        icon: "&#9200;",
        label: "Reminders",
        capType: "reminder",
        count: activeReminders.filter(r => r.status !== "done").length,
        renderItems: container => {
          activeReminders.forEach(r => {
            const row = document.createElement("div");
            row.className = "mc-list-item";
            row.innerHTML = `
              <div class="mc-list-item-main">
                <div class="mc-list-item-title" style="${r.status === "done" ? "text-decoration:line-through;opacity:.6" : ""}">${ctx.escapeHtml(r.title)}</div>
                <div class="mc-list-item-sub">${ctx.escapeHtml(r.due_date || "No date")}${r.repeat_rule !== "none" ? ` • ${r.repeat_rule}` : ""}</div>
              </div>
              <div style="display:flex;gap:6px">
                ${r.status !== "done" ? `<button class="mc-btn is-small" type="button" data-rem-done="${ctx.escapeHtml(r.id)}">Done</button>` : ""}
                <button class="mc-btn is-small is-danger" type="button" data-rem-del="${ctx.escapeHtml(r.id)}">&#10005;</button>
              </div>
            `;
            container.appendChild(row);
          });
        }
      },
      {
        key: "cards",
        icon: "&#127183;",
        label: "Mindset & Study Cards",
        capType: "card",
        count: activeCards.length,
        renderItems: container => {
          activeCards.forEach(c => {
            const row = document.createElement("button");
            row.type = "button";
            row.className = "mc-list-item";
            row.style.width = "100%";
            row.style.textAlign = "left";
            row.innerHTML = `
              <div class="mc-list-item-main">
                <div class="mc-list-item-title">${c.pinned ? "&#9733; " : ""}${ctx.escapeHtml(c.title)}</div>
                <div class="mc-list-item-sub">${ctx.escapeHtml(c.body || c.card_type)}</div>
              </div>
            `;
            row.addEventListener("click", () => {
              ctx.openSheet(c.title, body => {
                body.innerHTML = `
                  <p style="margin:0;white-space:pre-wrap;line-height:1.6">${ctx.escapeHtml(c.body || "No extra notes.")}</p>
                  <div style="display:flex;justify-content:flex-end;gap:8px">
                    <button id="scDelBtn" class="mc-btn is-small is-danger" type="button">Delete</button>
                  </div>
                `;
                body.querySelector("#scDelBtn").addEventListener("click", () => {
                  ctx.state.supportCards = ctx.state.supportCards.filter(x => x.id !== c.id);
                  ctx.closeSheet();
                  ctx.saveCollection("Cards", () => window.OpeningDB.deleteSupportCard(c.id));
                  render();
                });
              });
            });
            container.appendChild(row);
          });
        }
      },
      {
        key: "books",
        icon: "&#128218;",
        label: "Books & Courses",
        capType: "book",
        count: ctx.state.books.length,
        renderItems: container => {
          ctx.state.books.forEach(b => {
            const prog = b.total_pages ? `${b.current_page || 0} / ${b.total_pages}p` : b.status;
            const row = document.createElement("div");
            row.className = "mc-list-item";
            row.innerHTML = `
              <div class="mc-list-item-main">
                <div class="mc-list-item-title">${ctx.escapeHtml(b.title)}</div>
                <div class="mc-list-item-sub">${ctx.escapeHtml([b.author, prog].filter(Boolean).join(" • "))}</div>
              </div>
              <div style="display:flex;gap:6px">
                ${b.total_pages ? `<button class="mc-btn is-small" type="button" data-book-bump="${ctx.escapeHtml(b.id)}">+5p</button>` : ""}
                <button class="mc-btn is-small is-danger" type="button" data-book-del="${ctx.escapeHtml(b.id)}">&#10005;</button>
              </div>
            `;
            container.appendChild(row);
          });
        }
      },
      {
        key: "events",
        icon: "&#127942;",
        label: "Tournaments",
        capType: "event",
        count: ctx.state.tournamentNotes.length,
        renderItems: container => {
          ctx.state.tournamentNotes.forEach(ev => {
            const row = document.createElement("div");
            row.className = "mc-list-item";
            row.innerHTML = `
              <div class="mc-list-item-main">
                <div class="mc-list-item-title">${ctx.escapeHtml(ev.event_name || "Event")}</div>
                <div class="mc-list-item-sub">${ctx.escapeHtml([ev.event_date, ev.pre_event_goal].filter(Boolean).join(" • "))}</div>
              </div>
              <button class="mc-btn is-small is-danger" type="button" data-ev-del="${ctx.escapeHtml(ev.id)}">&#10005;</button>
            `;
            container.appendChild(row);
          });
        }
      },
      {
        key: "ideas",
        icon: "&#128161;",
        label: "Quick Ideas",
        capType: "idea",
        count: activeIdeas.length,
        renderItems: container => {
          activeIdeas.forEach(idea => {
            const row = document.createElement("div");
            row.className = "mc-list-item";
            row.innerHTML = `
              <div class="mc-list-item-main">
                <div class="mc-list-item-title">${ctx.escapeHtml(idea.title)}</div>
                <div class="mc-list-item-sub">${ctx.escapeHtml(idea.body || "")}</div>
              </div>
              <button class="mc-btn is-small is-danger" type="button" data-idea-del="${ctx.escapeHtml(idea.id)}">&#10005;</button>
            `;
            container.appendChild(row);
          });
        }
      },
      {
        key: "mistakes",
        icon: "&#9888;",
        label: "Mistake Patterns",
        capType: null,
        count: ctx.state.mistakes.length,
        renderItems: container => {
          ctx.state.mistakes.forEach(m => {
            const row = document.createElement("button");
            row.type = "button";
            row.className = "mc-list-item";
            row.style.width = "100%";
            row.style.textAlign = "left";
            row.innerHTML = `
              <div class="mc-list-item-main">
                <div class="mc-list-item-title">${ctx.escapeHtml(m.title || m.what_i_played || "Mistake")}</div>
                <div class="mc-list-item-sub">${ctx.escapeHtml([m.category, m.correct_thinking_rule || m.why_it_happened].filter(Boolean).join(" • "))}</div>
              </div>
            `;
            row.addEventListener("click", () => {
              ctx.openSheet(m.title || "Mistake pattern", body => {
                body.innerHTML = `
                  <p style="margin:0"><b>Played:</b> ${ctx.escapeHtml(m.what_i_played || "—")}</p>
                  <p style="margin:0"><b>Missed:</b> ${ctx.escapeHtml(m.what_i_missed || "—")}</p>
                  <p style="margin:0"><b>Rule:</b> ${ctx.escapeHtml(m.correct_thinking_rule || m.why_it_happened || "—")}</p>
                `;
              });
            });
            container.appendChild(row);
          });
        }
      }
    ];

    accordionsEl.innerHTML = "";
    sections.forEach(sec => {
      const card = document.createElement("div");
      card.className = `mc-section-card${openKeys.has(sec.key) ? " is-open" : ""}`;

      const head = document.createElement("button");
      head.type = "button";
      head.className = "mc-section-head";
      head.innerHTML = `
        <span>${sec.icon}&nbsp; ${ctx.escapeHtml(sec.label)}</span>
        <span class="mc-section-meta">
          <span>${sec.count}</span>
          <span>${openKeys.has(sec.key) ? "&#9652;" : "&#9662;"}</span>
        </span>
      `;
      head.addEventListener("click", () => {
        if (openKeys.has(sec.key)) openKeys.delete(sec.key);
        else openKeys.add(sec.key);
        render();
      });

      const body = document.createElement("div");
      body.className = "mc-section-body";
      sec.renderItems(body);

      if (!body.children.length) {
        const empty = document.createElement("div");
        empty.style.cssText = "font-size:13px;color:var(--muted);padding:6px 2px";
        empty.textContent = "Nothing here yet.";
        body.appendChild(empty);
      }

      if (sec.capType) {
        const addBtn = document.createElement("button");
        addBtn.type = "button";
        addBtn.className = "mc-btn is-small";
        addBtn.style.alignSelf = "flex-start";
        addBtn.textContent = `+ Add ${sec.label.toLowerCase().replace(/s$/, "")}`;
        addBtn.addEventListener("click", () => openQuickCaptureSheet(sec.capType));
        body.appendChild(addBtn);
      }

      card.append(head, body);
      accordionsEl.appendChild(card);
    });

    // Wire inline quick actions
    accordionsEl.querySelectorAll("[data-goal-done]").forEach(btn => {
      btn.addEventListener("click", () => {
        const g = ctx.state.goals.find(x => x.id === btn.dataset.goalDone);
        if (!g) return;
        g.status = "achieved";
        g.manual_progress_percent = 100;
        ctx.saveCollection("Goals", () => window.OpeningDB.upsertGoal(g));
        render();
      });
    });
    accordionsEl.querySelectorAll("[data-goal-del]").forEach(btn => {
      btn.addEventListener("click", () => {
        const id = btn.dataset.goalDel;
        ctx.state.goals = ctx.state.goals.filter(x => x.id !== id);
        ctx.saveCollection("Goals", () => window.OpeningDB.deleteGoal(id));
        render();
      });
    });
    accordionsEl.querySelectorAll("[data-rem-done]").forEach(btn => {
      btn.addEventListener("click", () => {
        const r = ctx.state.reminders.find(x => x.id === btn.dataset.remDone);
        if (!r) return;
        r.status = "done";
        ctx.saveCollection("Reminders", () => window.OpeningDB.upsertAppReminder(r));
        ctx.refreshBadges();
        render();
      });
    });
    accordionsEl.querySelectorAll("[data-rem-del]").forEach(btn => {
      btn.addEventListener("click", () => {
        const id = btn.dataset.remDel;
        ctx.state.reminders = ctx.state.reminders.filter(x => x.id !== id);
        ctx.saveCollection("Reminders", () => window.OpeningDB.deleteAppReminder(id));
        ctx.refreshBadges();
        render();
      });
    });
    accordionsEl.querySelectorAll("[data-book-bump]").forEach(btn => {
      btn.addEventListener("click", () => {
        const b = ctx.state.books.find(x => x.id === btn.dataset.bookBump);
        if (!b) return;
        b.current_page = Math.min(b.total_pages || 9999, (b.current_page || 0) + 5);
        ctx.saveCollection("Books", () => window.OpeningDB.upsertBook(b));
        render();
      });
    });
    accordionsEl.querySelectorAll("[data-book-del]").forEach(btn => {
      btn.addEventListener("click", () => {
        const id = btn.dataset.bookDel;
        ctx.state.books = ctx.state.books.filter(x => x.id !== id);
        ctx.saveCollection("Books", () => window.OpeningDB.deleteBook(id));
        render();
      });
    });
    accordionsEl.querySelectorAll("[data-ev-del]").forEach(btn => {
      btn.addEventListener("click", () => {
        const id = btn.dataset.evDel;
        ctx.state.tournamentNotes = ctx.state.tournamentNotes.filter(x => x.id !== id);
        ctx.saveCollection("Events", () => window.OpeningDB.deleteTournamentNote(id));
        render();
      });
    });
    accordionsEl.querySelectorAll("[data-idea-del]").forEach(btn => {
      btn.addEventListener("click", () => {
        const id = btn.dataset.ideaDel;
        ctx.state.quickIdeas = ctx.state.quickIdeas.filter(x => x.id !== id);
        ctx.saveCollection("Ideas", () => window.OpeningDB.deleteQuickIdea(id));
        render();
      });
    });
  }

  document.getElementById("btnMeQuickCapture")?.addEventListener("click", () => openQuickCaptureSheet("idea"));

  return {
    updateStats,
    openSection(key) {
      if (key) openKeys.add(key);
      render();
    },
    activate() {
      render();
    },
    refresh() {
      if (ctx.state.activeTab === "me") render();
    }
  };
}
