/*
 * Follow-along workout player: the page.
 *
 * The workout state lives in FondSession (player/session.js), the figure is
 * drawn by FondFigure (player/figure.js) with the pose math of FondMotion
 * (player/motion.js). This file builds the screen, shows the session's state
 * and turns taps, drags and keys into session actions. One page, one session,
 * two layouts: a phone layout and a wide layout, chosen by width in
 * player.css. scripts/build_player.py inlines all of it into one HTML file.
 */
(function () {
  "use strict";

  const M = globalThis.FondMotion;
  const { createSession, isRepStep } = globalThis.FondSession;
  const Figure = globalThis.FondFigure;

  // --- Design values --------------------------------------------------------
  // The chosen values; see docs/decisions/2026-11-13-workout-screen.md.
  const DESIGN = {
    sheetPeekPx: 204,                               // resting height of the sheet (plus the safe area)
    sheetSettleMs: 420,                             // sheet settling open or closed
    sheetEase: "cubic-bezier(0.32, 0.72, 0, 1)",
    flickPxPerMs: 0.3,                              // release speed that snaps the sheet open or closed
    nameChangeMs: 240,                              // move name changing by itself; a tap or key is instant
    figureWorldWidthM: 2.0,                         // world width across a phone screen
    leadInS: 5,                                     // get ready before the first step
    catchUpMs: 600,                                 // figure blend after a jump to another step
  };

  // A released sheet never takes less than this, however fast the flick.
  const SHEET_MIN_SETTLE_MS = 160;
  // A press that moves less than this is a tap, not a drag.
  const DRAG_START_PX = 4;
  // Only the end of a drag sets the release speed, so a drag that stops
  // before the release settles by position instead of counting as a flick.
  const RELEASE_SPEED_WINDOW_MS = 100;
  // How much of a drag past either end of the sheet's travel is followed.
  const OVERDRAG_RESISTANCE = 0.25;
  // Space between the open sheet and the top of the screen (under the safe area).
  const SHEET_TOP_GAP_PX = 10;
  // Height of the top bar below the safe area; the figure is framed below it.
  const TOP_BAR_PX = 64;
  // Where a move's range of motion is centred in the free space (0 top, 1 bottom).
  const FIGURE_ANCHOR = 0.55;
  // Wide layout: the world window of the first player, so the figure has the
  // same size as before. A laptop stage is framed by its width; a stage short
  // for its width (a phone held sideways) is framed by its height, and 2.16m
  // of height keeps a jump or raised arms inside it. It is just under what a
  // 1728x1000 stage shows, so laptop stages stay framed by their width.
  const WIDE_VIEW = { viewWidthM: 2.5, viewHeightM: 2.16, region: { top: 0.06, bottom: 0.9, anchor: FIGURE_ANCHOR } };
  // The open overview on a wide screen slides in from the right edge.
  const WIDE_PANEL_OFFSET = "calc(100% + 32px)";
  // Leave the current move this far below the top when the overview opens,
  // so the move before it is still in view.
  const OVERVIEW_SCROLL_OFFSET_PX = 96;
  // Frame time is capped, so a stalled frame does not skip a step.
  const MAX_FRAME_S = 0.5;
  const VOICE_STORAGE_KEY = "fond-player-voice";

  const PHASE_LABEL = { warmup: "Warm-up", main: "Main", cooldown: "Cool-down" };
  // Side words for a move without a motion file: which side comes first is
  // not known, so left and right are not named.
  const PLAIN_SIDE_LABEL = {
    both: "", alternating: "Alternating sides", side_a: "First side", side_b: "Second side",
    left: "Left side", right: "Right side",
  };
  const THUMB_ICON = {
    rest: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 8v4l2.5 2.5"/><circle cx="12" cy="12" r="8"/></svg>',
    none: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="5.5" r="2"/><path d="M12 8v7M8 11h8M12 15l-3 5M12 15l3 5"/></svg>',
    check: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>',
  };

  const data = JSON.parse(document.getElementById("workout-data").textContent);
  const workout = data.workout;
  const timeline = M.createTimeline(workout, data.motions, data.basePoses);
  const session = createSession(workout, { leadInS: DESIGN.leadInS });
  const $ = (id) => document.getElementById(id);
  const all = (selector) => [...document.querySelectorAll(selector)];
  const player = $("player");
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

  // --- Words for the steps --------------------------------------------------

  function clock(seconds) {
    const s = Math.max(0, Math.ceil(seconds - 1e-6));
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
  }

  function clockUp(seconds) {
    const s = Math.max(0, Math.floor(seconds));
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
  }

  function minutes(seconds) {
    const m = Math.round(seconds / 60);
    return m < 1 ? "Under 1 min" : `${m} min`;
  }

  /*
   * What the person works on this step and which side colour it gets. A
   * motion shows a one-sided move on the figure's left side and the engine
   * mirrors it for the right side (see schema/motion.schema.json). In a side
   * position "left" means lying on the left side, so the label names the side
   * the person lies on; elsewhere it names the working limb.
   */
  function sideOf(entry) {
    const { step, clip } = entry;
    if (!clip || isNeutral(step)) return { text: PLAIN_SIDE_LABEL[step.side] || "", key: null };
    if (clip.content === "none" || clip.alternates) {
      // A held two-sided pose has no side to name, even when the move's
      // repetition cycle alternates (Standing Forward Fold held still).
      const noSide = step.side === "both" && (clip.content === "none" || step.mode === "hold");
      return { text: noSide ? "" : "Alternating sides", key: null };
    }
    const side = clip.mirrored ? "right" : "left";
    if (step.position === "side_lying") return { text: `Lying on your ${side} side`, key: side };
    if (step.position === "side_plank") return { text: `On your ${side} side`, key: side };
    return { text: `${side[0].toUpperCase()}${side.slice(1)} ${clip.limb}`, key: side };
  }

  // A move drawn in a neutral pose (scripts/build_player.py): it has no
  // animation of its own, so the page also shows its description.
  function isNeutral(step) {
    return Boolean((data.moves[step.exercise_id] || {}).neutral) && !step.rest;
  }

  // The target of a step in words: "12 reps", "10 pulses", "0:30", or "Reps"
  // when a rep step has no count. A step's own amount wins ("400 m").
  function measureText(step) {
    if (step.amount && !step.rest) return step.amount;
    if (!isRepStep(step)) return clock(step.end_s - step.start_s);
    const unit = step.mode === "pulse" ? "pulses" : "reps";
    if (step.reps == null) return unit[0].toUpperCase() + unit.slice(1);
    return `${step.reps} ${step.reps === 1 ? unit.slice(0, -1) : unit}`;
  }

  // Rounds are counted per section when the steps have sections (a session
  // plan's blocks), else over the whole workout.
  const rounds = Math.max(0, ...workout.steps.map((s) => s.round || 0));
  const sectionRounds = new Map();
  for (const s of workout.steps) {
    if (s.section) sectionRounds.set(s.section, Math.max(sectionRounds.get(s.section) || 0, s.round || 0));
  }
  const views = timeline.entries.map((entry) => {
    const step = entry.step;
    const side = sideOf(entry);
    const ofRounds = step.section ? sectionRounds.get(step.section) : rounds;
    const neutral = isNeutral(step);
    return {
      name: step.name,
      sideLabel: side.text,
      sideKey: side.key,
      measure: measureText(step),
      load: step.load || "",
      rest: Boolean(step.rest),
      phaseLabel: step.section || PHASE_LABEL[step.phase] || step.phase,
      roundLabel: step.round ? `Round ${step.round} of ${ofRounds}` : "",
      cue: (data.moves[step.exercise_id] || {}).cue || "",
      cues: step.cues || null,
      description: step.description,
      hasMotion: Boolean(entry.clip) && !neutral,
      neutral,
    };
  });

  // The planned seconds from the start of step i to the start of the next
  // one (its "get into position" and its work; in a clock block, the rest of
  // the block's time goes to its last step).
  function spanOf(i) {
    const end = i + 1 < session.plan.length ? session.plan[i + 1].offsetS : session.totalS;
    return end - (i === 0 ? 0 : session.plan[i].offsetS);
  }

  function workoutTitle() {
    if (workout.title) return workout.title;
    const focus = workout.request ? workout.request.focus : [];
    if (!focus.length) return "Full-body workout";
    const words = focus.map((f) => f.replace(/_/g, " "));
    const list = words.length > 1 ? `${words.slice(0, -1).join(", ")} and ${words[words.length - 1]}` : words[0];
    return `${list[0].toUpperCase()}${list.slice(1)} workout`;
  }

  const pacingWords = workout.pacing === "continuous" ? "plays straight through" : "self-paced";
  const detailLine = (v) => [v.measure, v.sideLabel, v.load].filter(Boolean).join(" · ");
  const withSide = (v) => (v.sideLabel ? `${v.name} · ${v.sideLabel}` : v.name);

  // --- Progress line: one segment per round, else per run of one position --

  const segments = [];
  workout.steps.forEach((step, i) => {
    let key = step.round ? `${step.phase}|round${step.round}` : `${step.phase}|${step.position}`;
    if (step.section) key = `${step.section}|${key}`;
    const plan = session.plan[i];
    const last = segments[segments.length - 1];
    const seconds = spanOf(i);
    if (last && last.key === key) last.durationS += seconds;
    else segments.push({ key, startS: i === 0 ? 0 : plan.offsetS, durationS: seconds });
  });
  for (const segment of segments) {
    const el = document.createElement("span");
    el.className = "segment";
    el.style.flexGrow = String(Math.max(1, segment.durationS));
    el.innerHTML = '<span class="segment-fill"></span>';
    $("progress").append(el);
    segment.fill = el.firstChild;
  }

  // --- Figure ---------------------------------------------------------------

  const figure = Figure.create($("figure"), session, timeline, {
    viewWidthM: DESIGN.figureWorldWidthM,
    catchUpMs: DESIGN.catchUpMs,
    orbit: true,
    onMode: (mode, index) => {
      const view = views[index];
      const text = mode === "none" || (mode === "motion" && view.neutral);
      $("fallback").hidden = !text || view.rest;
      $("fallback").dataset.neutral = String(mode === "motion" && view.neutral);
      $("fallback-text").textContent = text ? view.description : "";
    },
  });
  let nowFigure = null; // the live figure of the current move in the overview

  // --- Layout and geometry ----------------------------------------------------

  const safeProbe = document.createElement("div");
  safeProbe.style.cssText = "position:absolute;visibility:hidden;pointer-events:none;height:var(--safe-top);width:var(--safe-bottom)";
  player.append(safeProbe);

  let wide = false;
  let geometry = { travel: 0 };

  function measureGeometry() {
    wide = getComputedStyle(document.documentElement).getPropertyValue("--layout").trim() === "wide";
    const h = player.clientHeight;
    const safeTop = safeProbe.offsetHeight;
    const peek = DESIGN.sheetPeekPx + safeProbe.offsetWidth;
    const full = h - safeTop - SHEET_TOP_GAP_PX;
    geometry = { travel: Math.max(0, full - peek) };
    player.style.setProperty("--peek", wide ? "0px" : `${peek}px`);
    player.style.setProperty("--sheet-full", `${full}px`);
    if (wide) {
      figure.set(WIDE_VIEW);
    } else {
      const top = safeTop + TOP_BAR_PX;
      figure.set({
        viewWidthM: DESIGN.figureWorldWidthM,
        viewHeightM: WIDE_VIEW.viewHeightM,
        region: { top: top / h, bottom: (h - peek - 8) / h, anchor: FIGURE_ANCHOR },
      });
    }
    setOpen(open ? 1 : 0, false);
    fitColumn();
  }

  // A short wide screen cannot always hold every line of the column. The cue
  // gives way first: the overview's opened move still shows it.
  function fitColumn() {
    const cue = $("cue"), peek = $("peek");
    cue.hidden = false;
    if (wide && peek.scrollHeight > peek.clientHeight) cue.hidden = true;
  }

  // --- The sheet (phone) and the overview panel (wide) -----------------------

  let open = false;
  let openAmount = 0;
  const clamp01 = (v) => Math.min(1, Math.max(0, v));

  // p: 0 closed, 1 open. Every layer that moves with it shares one duration
  // and curve. Only transform and opacity change. Returns the duration used.
  function setOpen(p, animate, durationMs = DESIGN.sheetSettleMs) {
    openAmount = p;
    const ms = animate && !reduceMotion.matches ? durationMs : 0;
    const timing = `${ms}ms ${DESIGN.sheetEase}`;
    const sheet = $("sheet"), overview = $("overview"), scrim = $("scrim"), peek = $("peek");
    sheet.style.transition = overview.style.transition = `transform ${timing}, opacity ${timing}`;
    scrim.style.transition = peek.style.transition = `opacity ${timing}`;
    if (wide) {
      sheet.style.transform = "";
      overview.style.transform = `translateX(calc((1 - ${p}) * ${WIDE_PANEL_OFFSET}))`;
      overview.style.opacity = "1";
      peek.style.opacity = "";
    } else {
      sheet.style.transform = `translate3d(0, ${(1 - p) * geometry.travel}px, 0)`;
      overview.style.transform = "";
      overview.style.opacity = String(clamp01((p - 0.25) / 0.75));
      peek.style.opacity = String(clamp01(1 - p * 2));
    }
    scrim.style.opacity = String(p);
    scrim.style.pointerEvents = p > 0.01 ? "auto" : "none";
    return ms;
  }

  // Where the sheet is on screen as an open amount. While it settles this
  // differs from openAmount, which is where it is going.
  function shownOpenAmount() {
    if (wide || !geometry.travel) return openAmount;
    const y = new DOMMatrixReadOnly(getComputedStyle($("sheet")).transform).m42;
    return 1 - y / geometry.travel;
  }

  function setOpenState(next, { animate = true, durationMs, moveFocus = true } = {}) {
    const was = open;
    open = next;
    player.dataset.open = String(open);
    all('[data-action="overview"]').forEach((b) => b.setAttribute("aria-expanded", String(open)));
    $("overview").inert = !open;
    for (const id of ["peek", "top", "stage"]) $(id).inert = open;
    const sheet = $("sheet");
    if (open) {
      sheet.setAttribute("role", "dialog");
      sheet.setAttribute("aria-modal", "true");
      sheet.setAttribute("aria-label", "Overview");
    } else {
      sheet.removeAttribute("role");
      sheet.removeAttribute("aria-modal");
      sheet.setAttribute("aria-label", "Current move");
    }
    if (open) prepareOverview();
    const ms = setOpen(open ? 1 : 0, animate, durationMs);
    if (!open) releaseOverview(ms);
    if (moveFocus && was !== open) {
      const target = open ? document.querySelector('[data-action="close"]')
        : all('[data-action="overview"]').find((b) => b.offsetParent !== null);
      if (target) target.focus({ preventScroll: true });
    }
  }

  // Dragging (phone): from the handle and the resting sheet, or from the
  // overview header when open. The list itself scrolls.
  let drag = null;

  function onPointerDown(event) {
    if (wide || event.button !== 0) return;
    const target = event.target;
    if (target.closest("button") || target.closest(".overview-list")) return;
    if (!target.closest(".grab, .peek, .overview-head")) return;
    // A sheet grabbed while it settles stops under the finger.
    const p0 = shownOpenAmount();
    if (Math.abs(p0 - openAmount) > 0.001) setOpen(p0, false);
    drag = { id: event.pointerId, target, y0: event.clientY, p0, moved: false, samples: [{ y: event.clientY, t: event.timeStamp }] };
    $("sheet").setPointerCapture(event.pointerId);
  }

  function onPointerMove(event) {
    if (!drag || event.pointerId !== drag.id) return;
    const dy = event.clientY - drag.y0;
    if (!drag.moved && Math.abs(dy) < DRAG_START_PX) return;
    if (!drag.moved) prepareOverview(); // what the drag brings into view is already right
    drag.moved = true;
    drag.samples.push({ y: event.clientY, t: event.timeStamp });
    if (drag.samples.length > 6) drag.samples.shift();
    let p = drag.p0 - dy / Math.max(1, geometry.travel);
    if (p > 1) p = 1 + (p - 1) * OVERDRAG_RESISTANCE;
    if (p < 0) p *= OVERDRAG_RESISTANCE;
    setOpen(p, false);
  }

  function onPointerUp(event) {
    if (!drag || event.pointerId !== drag.id) return;
    const done = drag;
    drag = null;
    if (!done.moved) {
      // A tap on the handle toggles; a tap anywhere on the resting sheet
      // opens. (Pointer capture retargets the release, so use where it began.)
      if (done.target.closest(".grab") || (!open && done.target.closest(".peek"))) setOpenState(!open);
      else if (openAmount !== (open ? 1 : 0)) setOpen(open ? 1 : 0, true); // let a held sheet settle on
      return;
    }
    // A cancelled pointer has no useful position; its last move stands in.
    const end = event.type === "pointerup" ? { y: event.clientY, t: event.timeStamp } : done.samples[done.samples.length - 1];
    const first = done.samples.find((s) => end.t - s.t <= RELEASE_SPEED_WINDOW_MS) || end;
    const velocity = (end.y - first.y) / Math.max(1, end.t - first.t); // px per ms, downward positive
    let target = openAmount > 0.5;
    if (velocity < -DESIGN.flickPxPerMs) target = true;
    else if (velocity > DESIGN.flickPxPerMs) target = false;
    // Carry the release speed: cover the rest of the way at that speed, capped.
    const remaining = Math.abs((target ? 1 : 0) - openAmount) * geometry.travel;
    const ms = Math.abs(velocity) > 0.05
      ? Math.min(DESIGN.sheetSettleMs, Math.max(SHEET_MIN_SETTLE_MS, remaining / Math.abs(velocity)))
      : DESIGN.sheetSettleMs;
    setOpenState(target, { durationMs: ms, moveFocus: false });
  }

  // --- Overview list ------------------------------------------------------------

  const rows = [];
  let thumbsDrawn = false;
  const now = document.createElement("div");
  now.className = "now";
  now.innerHTML = `
    <div class="now-figure"><canvas aria-hidden="true"></canvas><p class="now-none" hidden>No animation for this move yet</p></div>
    <div class="now-text">
      <p class="label now-label num"></p>
      <p class="now-name"></p>
      <p class="now-sub"></p>
      <p class="now-cue"></p>
    </div>`;
  const nowEl = {
    canvas: now.querySelector("canvas"), none: now.querySelector(".now-none"), label: now.querySelector(".now-label"),
    name: now.querySelector(".now-name"), sub: now.querySelector(".now-sub"), cue: now.querySelector(".now-cue"),
  };

  function buildOverview() {
    $("overview-sub").textContent = `${workout.steps.length} moves · ${minutes(session.totalS)} · ${pacingWords}`;
    const groups = [];
    workout.steps.forEach((step, i) => {
      let group = groups[groups.length - 1];
      const key = step.section ? `${step.phase}|${step.section}` : step.phase;
      if (!group || group.key !== key) {
        group = { key, indexes: [], seconds: 0 };
        groups.push(group);
      }
      group.indexes.push(i);
      group.seconds += spanOf(i);
    });
    const list = $("overview-list");
    for (const group of groups) {
      const section = document.createElement("section");
      section.innerHTML = '<h3 class="label group-head"><span></span><span class="num"></span></h3><ol class="items"></ol>';
      section.querySelector("h3 span").textContent = views[group.indexes[0]].phaseLabel;
      section.querySelector("h3 .num").textContent = minutes(group.seconds);
      const ol = section.querySelector("ol");
      let round = null;
      for (const i of group.indexes) {
        const view = views[i];
        const step = workout.steps[i];
        if (step.round && step.round !== round) {
          round = step.round;
          const head = document.createElement("li");
          head.className = "round-head";
          head.textContent = view.roundLabel;
          ol.append(head);
        }
        const kind = view.rest ? "rest" : view.hasMotion ? "motion" : "none";
        const li = document.createElement("li");
        li.className = "item";
        li.innerHTML = `
          <button type="button" class="item-btn">
            <span class="thumb" data-kind="${kind}">${kind === "motion" ? '<canvas aria-hidden="true"></canvas>' : THUMB_ICON[kind]}</span>
            <span class="item-text"><span class="item-name"></span><span class="item-sub"></span></span>
            <span class="item-mark">${THUMB_ICON.check}</span>
          </button>`;
        li.querySelector(".item-name").textContent = view.name;
        li.querySelector(".item-sub").textContent = detailLine(view);
        const button = li.querySelector("button");
        button.setAttribute("aria-label", `Go to move ${i + 1}: ${view.name}, ${detailLine(view)}`);
        button.addEventListener("click", () => {
          session.jumpTo(i);
          setOpenState(false);
        });
        ol.append(li);
        rows[i] = { li, canvas: li.querySelector("canvas") };
      }
      list.append(section);
    }
  }

  function drawThumbs() {
    rows.forEach((row, i) => { if (row.canvas) Figure.drawStill(row.canvas, timeline, i); });
    thumbsDrawn = true;
  }

  let markedIndex = -1;
  function markOverview(state) {
    const moving = markedIndex !== state.index || !now.isConnected;
    // Measured before the rows change, which already moves the opened move.
    const before = moving && overviewReady && now.isConnected ? now.getBoundingClientRect() : null;
    const finished = state.status === "finished";
    rows.forEach((row, i) => {
      row.li.dataset.state = finished || i < state.index ? "past" : i === state.index ? "current" : "next";
    });
    if (!moving) return;
    markedIndex = state.index;
    const list = $("overview-list");
    rows[state.index].li.append(now);
    const view = views[state.index];
    nowEl.name.textContent = view.name;
    nowEl.sub.textContent = detailLine(view);
    nowEl.cue.textContent = view.cues ? [view.description, ...view.cues].join("\n") : view.cue || view.description;
    // The opened move moves down a row. If it was in view, scroll with it so
    // it stays where the reader saw it; if they had scrolled away, leave them.
    if (before) {
      const box = list.getBoundingClientRect();
      if (before.bottom > box.top && before.top < box.bottom) list.scrollTop += now.getBoundingClientRect().top - before.top;
    }
  }

  /*
   * The overview is made ready (current move marked, thumbnails drawn, live
   * figure running, list scrolled to the current move) as soon as any of it
   * can show, at the start of a drag too. It is released only after the
   * sheet has settled closed, and a re-open before then keeps it as it is.
   */
  let overviewReady = false;
  let releaseTimer = 0;

  function prepareOverview() {
    clearTimeout(releaseTimer);
    if (overviewReady) return;
    const state = session.state;
    markOverview(state);
    overviewReady = true;
    if (!thumbsDrawn) drawThumbs();
    nowFigure = Figure.create(nowEl.canvas, session, timeline, {
      viewWidthM: 2.3,
      catchUpMs: DESIGN.catchUpMs,
      orbit: true,
      region: { top: 0.08, bottom: 0.88, anchor: FIGURE_ANCHOR },
      onMode: (mode, index) => { nowEl.none.hidden = !((mode === "none" || views[index].neutral) && !views[index].rest); },
    });
    const list = $("overview-list");
    const li = rows[state.index].li;
    list.scrollTop = Math.max(0, li.offsetTop - OVERVIEW_SCROLL_OFFSET_PX);
    // Keep the opened move clear of the sticky group heading, and on a short
    // screen scroll on until all of it shows, as far as its top stays clear.
    const head = li.closest("section").querySelector(".group-head").getBoundingClientRect();
    const card = now.getBoundingClientRect(), box = list.getBoundingClientRect();
    list.scrollTop += Math.min(Math.max(0, card.bottom - box.bottom), card.top - head.bottom);
  }

  function releaseOverview(afterMs) {
    clearTimeout(releaseTimer);
    releaseTimer = setTimeout(() => {
      overviewReady = false;
      if (nowFigure) { nowFigure.destroy(); nowFigure = null; }
    }, afterMs);
  }

  // --- Showing the state ----------------------------------------------------------

  const setText = (el, text) => { if (el.textContent !== text) el.textContent = text; };
  let shownIndex = -1;

  function sheetWords(state) {
    if (state.status === "ready") return { meta: `${workout.steps.length} moves · ${pacingWords}`, name: workoutTitle(), side: null };
    if (state.status === "finished") return { meta: "Workout complete", name: workoutTitle(), side: null };
    const view = views[state.index];
    const parts = [];
    if (state.status === "position") parts.push(state.index === 0 ? "Get ready" : "Get into position");
    else if (view.rest) parts.push("Rest");
    if (view.sideLabel) parts.push(view.sideLabel);
    if (view.load) parts.push(view.load);
    if (!parts.length && workout.steps[state.index].section) {
      parts.push(view.roundLabel ? `${view.phaseLabel} · ${view.roundLabel}` : view.phaseLabel);
    }
    if (!parts.length) parts.push(view.roundLabel || view.phaseLabel);
    return { meta: parts.join(" · "), name: view.name, side: view.sideKey };
  }

  function animateIn(elements) {
    if (reduceMotion.matches) return;
    for (const el of elements) {
      el.animate(
        [{ opacity: 0, transform: "translateY(6px)" }, { opacity: 1, transform: "translateY(0)" }],
        { duration: DESIGN.nameChangeMs, easing: "cubic-bezier(0.23, 1, 0.32, 1)" },
      );
    }
  }

  // Everything that changes only when the status, the step or pause changes.
  function showChange(state, change) {
    const view = views[state.index];
    const status = state.status;
    const words = sheetWords(state);
    const running = status !== "ready" && status !== "finished";
    setText($("meta"), words.meta);
    setText($("name"), words.name);
    $("swatch").hidden = !words.side;
    if (words.side) $("swatch").dataset.side = words.side;
    player.dataset.status = status;
    player.dataset.paused = String(state.paused);
    player.dataset.rest = String(running && view.rest);

    $("start").hidden = status !== "ready";
    $("again").hidden = status !== "finished";
    $("done").hidden = status !== "waiting";
    const rowNext = document.querySelector(".row-next");
    rowNext.hidden = !(status === "position" || status === "active");
    rowNext.setAttribute("aria-label", status === "position" ? "Start this move now" : state.next ? "Next move" : "Finish workout");
    const toggleLabel = status === "ready" ? "Start" : status === "finished" ? "Start again" : state.paused ? "Resume" : "Pause";
    all('[data-action="toggle"]').forEach((b) => b.setAttribute("aria-label", toggleLabel));

    $("paused").hidden = !state.paused;
    setText($("paused-label"), state.pauseReason === "hidden" ? "Paused while you were away" : "Paused");
    // In a clock block the block's list says what comes next.
    $("restnote").hidden = !(running && view.rest && state.next) || Boolean(workout.steps[state.index].clock);
    if (state.next) setText($("restnote-name"), withSide(views[state.index + 1]));
    setText($("cue"), running && !view.rest ? view.cue : "");

    if (status === "ready") setText($("upnext"), `First: ${views[0].name}`);
    else if (status === "finished") setText($("upnext"), `${workout.steps.length} moves done`);
    else setText($("upnext"), state.next ? `Next: ${withSide(views[state.index + 1])}` : "Last move");

    const indexChanged = state.index !== shownIndex;
    // Only a change the clock makes animates; a tap or a key is instant.
    if (indexChanged && (change === "advance" || change === "complete") && status !== "finished") {
      animateIn([$("meta").parentNode, $("name")]);
    }
    if (indexChanged && running) {
      const text = [view.name, view.sideLabel, view.measure].concat(rideWords(workout.steps[state.index])).filter(Boolean).join(". ");
      setText($("announce"), text);
      speak(text);
    } else if (status === "finished" && change !== "restart") {
      setText($("announce"), "Workout complete");
      speak("Workout complete.");
    }
    showBlockList(state);
    fitColumn();
    shownIndex = state.index;
    if (now.isConnected) markOverview(state);
    updateWakeLock();
  }

  // A ride segment's targets as spoken words: "60 to 70 R P M",
  // "Resistance 45 to 50". The screen shows them in the step's load text.
  function rideWords(step) {
    const ride = step.ride;
    if (!ride || step.rest) return [];
    const range = (pair) => (pair[0] === pair[1] ? `${pair[0]}` : `${pair[0]} to ${pair[1]}`);
    const words = [];
    if (Array.isArray(ride.cadence_rpm) && ride.cadence_rpm.length === 2) words.push(`${range(ride.cadence_rpm)} R P M`);
    if (Array.isArray(ride.resistance) && ride.resistance.length === 2) words.push(`Resistance ${range(ride.resistance)}`);
    return words;
  }

  /*
   * A clock block (amrap, for time, emom): the list of the block's exercises
   * and amounts, with the current one marked, over the figure. It shows only
   * while a step of such a block runs.
   */
  function blockTitle(clockInfo) {
    if (clockInfo.kind === "amrap") return `AMRAP ${clock(clockInfo.length_s)}`;
    if (clockInfo.kind === "for_time") return clockInfo.cap_s ? `For time · cap ${clock(clockInfo.cap_s)}` : "For time";
    return `Every ${clock(clockInfo.length_s)} · ${clockInfo.intervals} intervals`;
  }

  let shownList = null;
  function showBlockList(state) {
    const step = workout.steps[state.index];
    const info = step && step.clock;
    const running = state.status !== "ready" && state.status !== "finished";
    const box = $("blocklist");
    box.hidden = !(info && info.list && running);
    if (box.hidden) { shownList = null; return; }
    const key = `${info.id}|${info.list.join("|")}`;
    if (shownList !== key) {
      shownList = key;
      setText($("blocklist-title"), blockTitle(info));
      const ol = $("blocklist-items");
      ol.replaceChildren(...info.list.map((line) => {
        const li = document.createElement("li");
        li.textContent = line;
        return li;
      }));
    }
    [...$("blocklist-items").children].forEach((li, i) => {
      li.dataset.current = String(!step.rest && i === info.at);
    });
  }

  // The words under the measure while a clock block runs.
  function groupWords(state) {
    const g = state.group;
    if (g.kind === "amrap") return `${clock(g.left)} left · round ${g.round}`;
    if (g.kind === "for_time") return g.cap ? `${clockUp(g.elapsed)} of ${clock(g.cap)} cap` : `${clockUp(g.elapsed)} so far`;
    const unit = g.length === 60 ? "minute" : "interval";
    return `${clock(g.left)} left · ${unit} ${g.interval} of ${g.intervals}`;
  }

  // Everything that changes every frame: clocks and progress.
  function showFrame(state) {
    const view = views[state.index];
    let measure, sub;
    switch (state.status) {
      case "ready": measure = minutes(state.workoutTotal); sub = ""; break;
      case "finished": measure = clockUp(state.actualElapsed); sub = "Total time"; break;
      case "position": measure = clock(state.positionLeft); sub = "Starts in"; break;
      case "waiting":
        measure = view.measure;
        sub = state.group ? groupWords(state) : `${clockUp(state.stepElapsed)} so far`;
        break;
      default:
        if (state.group && view.rest) { measure = clock(state.stepLeft); sub = "Rest until the next interval"; }
        else if (isRepStep(state.step) || (state.step.amount && state.step.mode !== "hold" && state.step.mode !== "work_time")) {
          measure = view.measure; sub = `${clock(state.stepLeft)} left`;
        } else {
          measure = clock(state.stepLeft);
          sub = view.rest ? "Rest" : state.step.mode === "flow" ? "Flow" : state.step.mode === "work_time" ? "Keep moving" : "Hold";
        }
    }
    setText($("measure"), measure);
    setText($("measure-sub"), sub);
    $("bar-fill").style.transform = `scaleX(${state.status === "active" ? state.stepProgress : 0})`;
    setText($("count"), state.status === "ready" ? `${workout.steps.length} moves`
      : state.status === "finished" ? "Done" : `Move ${state.index + 1} of ${workout.steps.length}`);
    setText($("time-left"), `${clock(state.workoutLeft)} left`);
    for (const segment of segments) {
      segment.fill.style.transform = `scaleX(${clamp01((state.workoutElapsed - segment.startS) / segment.durationS)})`;
    }
    $("progress").setAttribute("aria-valuenow", String(Math.round(state.workoutProgress * 100)));
    if (overviewReady) {
      let label;
      if (state.status === "ready") label = "Starts here";
      else if (state.status === "finished") label = "Last move";
      else if (state.status === "position") label = `Get into position · ${clock(state.positionLeft)}`;
      else if (state.status === "waiting") label = `Now · ${clockUp(state.stepElapsed)} so far`;
      else label = `Now · ${clock(state.stepLeft)} left`;
      setText(nowEl.label, state.paused ? `${label} · paused` : label);
    }
  }

  // --- Spoken move names (off by default) -------------------------------------------

  let voiceOn = false;
  try { voiceOn = localStorage.getItem(VOICE_STORAGE_KEY) === "on"; } catch { /* storage blocked */ }

  function setVoice(on) {
    voiceOn = on && "speechSynthesis" in window;
    all(".voice").forEach((b) => b.setAttribute("aria-checked", String(voiceOn)));
    try { localStorage.setItem(VOICE_STORAGE_KEY, voiceOn ? "on" : "off"); } catch { /* storage blocked */ }
    if (!voiceOn && "speechSynthesis" in window) window.speechSynthesis.cancel();
  }

  function speak(text) {
    if (!voiceOn || session.state.paused) return;
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(new SpeechSynthesisUtterance(text));
  }

  /*
   * --- A hidden page pauses; a running workout keeps the screen on ---------
   *
   * When the page is hidden (the screen locks, the person switches tab or
   * app), the browser stops drawing frames, so the clock could not keep
   * running honestly anyway. The workout pauses visibly instead: the person
   * comes back to the paused state, sees why it stopped ("Paused while you
   * were away") and resumes on purpose. It never resumes by itself.
   *
   * To make that rare, the page asks the browser to keep the screen awake
   * while a workout runs (not before the start, not while paused, not after
   * the end). The Screen Wake Lock API exists only in secure contexts, so it
   * is missing when the file is opened from disk; then, and whenever the
   * browser refuses, the page goes on without it. The browser releases the
   * lock by itself when the page is hidden.
   */
  let wakeLock = null;
  let wakeLockPending = false;

  function wantWakeLock() {
    const state = session.state;
    return !state.paused && state.status !== "ready" && state.status !== "finished"
      && document.visibilityState === "visible";
  }

  function updateWakeLock() {
    const want = wantWakeLock();
    if (want && !wakeLock && !wakeLockPending && navigator.wakeLock) {
      wakeLockPending = true;
      navigator.wakeLock.request("screen").then((lock) => {
        wakeLock = lock;
        lock.addEventListener("release", () => { if (wakeLock === lock) wakeLock = null; });
        if (!wantWakeLock()) releaseWakeLock(); // the state changed while asking
      }, () => { /* refused (battery saver, permissions): run without it */ })
        .finally(() => { wakeLockPending = false; });
    } else if (!want && wakeLock) {
      releaseWakeLock();
    }
  }

  function releaseWakeLock() {
    const lock = wakeLock;
    wakeLock = null;
    if (lock) lock.release().catch(() => { /* already released */ });
  }

  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") session.pause("hidden");
    updateWakeLock();
  });

  // --- Actions, keys and the frame loop -------------------------------------------------

  const actions = {
    toggle: () => session.toggle(),
    start: () => session.start(),
    resume: () => session.resume(),
    complete: () => session.complete(),
    next: () => session.next(),
    previous: () => session.previous(),
    again: () => { session.restart(); session.start(); },
    overview: () => setOpenState(!open),
    close: () => setOpenState(false),
  };

  player.addEventListener("click", (event) => {
    const button = event.target.closest("[data-action]");
    if (button && actions[button.dataset.action]) actions[button.dataset.action]();
    else if (event.target.closest(".voice")) setVoice(!voiceOn);
  });
  $("scrim").addEventListener("click", () => setOpenState(false));
  const sheet = $("sheet");
  sheet.addEventListener("pointerdown", onPointerDown);
  sheet.addEventListener("pointermove", onPointerMove);
  sheet.addEventListener("pointerup", onPointerUp);
  sheet.addEventListener("pointercancel", onPointerUp);

  const KEYS = { Space: "toggle", ArrowRight: "next", ArrowLeft: "previous", KeyD: "complete" };
  document.addEventListener("keydown", (event) => {
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    if (/^(INPUT|TEXTAREA|SELECT)$/.test(event.target.tagName)) return;
    if (event.key === "Escape" && open) { event.preventDefault(); setOpenState(false); return; }
    // While the overview is open, keys belong to the list.
    const action = !open && KEYS[event.code];
    if (!action) return;
    event.preventDefault();
    actions[action]();
  });
  // A focused button would also "click" on Space; the keydown already acted.
  document.addEventListener("keyup", (event) => {
    if (event.code === "Space" && !open && event.target instanceof HTMLButtonElement) event.preventDefault();
  });

  let lastFrame = null;
  function frame(nowMs) {
    const dt = lastFrame === null ? 0 : Math.min(MAX_FRAME_S, (nowMs - lastFrame) / 1000);
    lastFrame = nowMs;
    session.tick(dt);
    figure.draw(dt);
    if (nowFigure) nowFigure.draw(dt);
    showFrame(session.state);
    requestAnimationFrame(frame);
  }

  function onSchemeChange() {
    if (thumbsDrawn) drawThumbs();
  }

  function init() {
    buildOverview();
    setVoice(voiceOn);
    session.subscribe(showChange);
    measureGeometry();
    setOpenState(false, { animate: false, moveFocus: false });
    showChange(session.state, "init");
    showFrame(session.state);
    new ResizeObserver(measureGeometry).observe(player);
    window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", onSchemeChange);
    requestAnimationFrame(frame);
  }

  // A small handle for automated checks and the browser console. advance()
  // moves the workout clock on, so a check can reach the end in a moment.
  window.fondPlayer = { session, advance: (seconds) => session.tick(seconds) };

  init();
})();
