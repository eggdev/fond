/*
 * Fond workout session: the state of a workout that a person follows.
 *
 * It knows the steps, their times and the workout's pacing model, and moves
 * through them. It has no DOM access and no clock of its own: the page calls
 * tick(seconds) once per animation frame, and the tests call it directly. It
 * exports through `module.exports` under node and `globalThis.FondSession` in
 * a browser, like player/motion.js.
 *
 * Statuses:
 *   ready     before the start; nothing runs.
 *   position  "get into position" before a step: a countdown that moves on
 *             by itself. It runs before the first step, and before every step
 *             that starts later than the previous step ends. A continuous
 *             workout from the generator has no such steps: the change of
 *             position is part of the step.
 *   active    the step runs on its clock and moves on by itself when the
 *             clock reaches zero.
 *   waiting   a rep step of a self-paced workout: the clock counts up and the
 *             session waits until complete() is called.
 *   finished  after the last step.
 * `paused` is a separate flag, so the status underneath stays known.
 *
 * Pacing (the workout's "pacing" field, see schema/workout.schema.json):
 *   continuous  every step is "active": the workout never stops by itself.
 *   self_paced  rep steps (mode reps or pulse) are "waiting"; holds, flows
 *               and rests are "active".
 * A step may override this with its own "pace": "timed" (active) or "waits"
 * (waiting). A session plan mixes the two (scripts/plan_to_workout.py).
 *
 * Clock blocks (optional "clock" on consecutive steps with the same id): the
 * steps of one group share a block clock that starts when the group is
 * entered from outside it and runs while its steps run.
 *   amrap     the clock counts down from length_s. Done on the last step goes
 *             back to the first step of the group (the next round). When the
 *             clock reaches zero the session goes to the step after the group.
 *   emom      one group per interval: the clock counts down from length_s (the
 *             interval). A rest step in the group lasts until the clock ends.
 *   for_time  the clock counts up. The group ends after its last step, or when
 *             the clock reaches cap_s.
 * In the planned workout time a group takes length_s, whatever the steps in it.
 * Without "pace" and "clock" fields everything works as before.
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.FondSession = factory();
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  const PACINGS = new Set(["continuous", "self_paced"]);
  const REP_MODES = new Set(["reps", "pulse"]);
  // "Get into position" before the first step: time to put the phone down
  // and step onto the mat.
  const DEFAULT_LEAD_IN_S = 5;
  // previous() restarts the current step when its work has run longer than
  // this; a quick second press goes on to the step before.
  const PREVIOUS_RESTARTS_AFTER_S = 3;

  // A rest is a timed hold even if its mode were reps.
  function isRepStep(step) {
    return REP_MODES.has(step.mode) && !step.rest;
  }

  const CLOCK_KINDS = new Set(["amrap", "emom", "for_time"]);
  const PACES = new Set(["timed", "waits"]);

  // Does the step wait for "done"? Its own pace wins over the workout's pacing.
  function stepWaits(workout, step) {
    if (step.pace !== undefined) return step.pace === "waits";
    return workout.pacing === "self_paced" && isRepStep(step);
  }

  /*
   * The clock groups by id: { id, kind, first, last, lengthS, capS, fileStart,
   * workStartS }. A group's steps must follow each other.
   */
  function clockGroups(workout) {
    const groups = new Map();
    workout.steps.forEach((step, index) => {
      if (step.pace !== undefined && !PACES.has(step.pace)) {
        throw new Error(`step ${index + 1}: pace must be timed or waits, not ${JSON.stringify(step.pace)}`);
      }
      if (!step.clock) return;
      const c = step.clock;
      if (!CLOCK_KINDS.has(c.kind)) throw new Error(`step ${index + 1}: unknown clock kind ${JSON.stringify(c.kind)}`);
      if (!(c.length_s > 0)) throw new Error(`step ${index + 1}: a clock needs length_s above 0`);
      const g = groups.get(c.id);
      if (!g) {
        groups.set(c.id, { id: c.id, kind: c.kind, first: index, last: index, lengthS: c.length_s,
          capS: c.cap_s == null ? null : c.cap_s, interval: c.interval || null, intervals: c.intervals || null,
          fileStart: step.start_s, workStartS: 0 });
      } else if (g.last !== index - 1) {
        throw new Error(`step ${index + 1}: the steps of clock ${c.id} must follow each other`);
      } else g.last = index;
    });
    return groups;
  }

  /*
   * Seconds for each step: positionS ("get into position" before it),
   * durationS (its clock; for a waiting step only an estimate) and where it
   * sits in the planned workout time. The planned time starts when the first
   * step's work starts, so the lead-in is not part of the total and the times
   * match the workout file (workStartS equals start_s). Inside a clock group
   * there is no "get into position", and the group takes its length_s.
   */
  function planSteps(workout, leadInS, groups) {
    let offset = -leadInS;
    let prevEnd = null;
    const plan = workout.steps.map((step, index) => {
      const prev = workout.steps[index - 1];
      const g = step.clock ? groups.get(step.clock.id) : null;
      const inGroup = Boolean(g && prev && prev.clock && prev.clock.id === step.clock.id);
      const positionS = !prev ? leadInS : inGroup ? 0 : Math.max(0, step.start_s - prevEnd);
      const durationS = step.end_s - step.start_s;
      let workStartS;
      if (inGroup) workStartS = g.workStartS + (step.start_s - g.fileStart);
      else {
        workStartS = offset + positionS;
        if (g) g.workStartS = workStartS;
      }
      const item = {
        index,
        positionS,
        durationS,
        waits: stepWaits(workout, step),
        offsetS: inGroup ? workStartS : offset,
        workStartS,
        group: g ? g.id : null,
      };
      if (g) { offset = g.workStartS + g.lengthS; prevEnd = g.fileStart + g.lengthS; }
      else { offset = workStartS + durationS; prevEnd = step.end_s; }
      return item;
    });
    return { plan, totalS: offset };
  }

  function createSession(workout, { leadInS = DEFAULT_LEAD_IN_S } = {}) {
    if (!PACINGS.has(workout.pacing)) {
      throw new Error(`workout pacing must be one of ${[...PACINGS].join(", ")}, not ${JSON.stringify(workout.pacing)}`);
    }
    if (!workout.steps.length) throw new Error("a workout needs at least one step");
    const groups = clockGroups(workout);
    const { plan, totalS } = planSteps(workout, leadInS, groups);
    const listeners = new Set();

    let status = "ready";
    let paused = false;
    let pauseReason = null;
    let index = 0;
    let phaseT = 0;   // seconds into the current "position" or work phase
    let actualS = 0;  // seconds the workout has really run (pauses excluded)
    let groupId = null; // the clock group of the current step (null outside)
    let groupT = 0;     // seconds on the group's clock
    let groupRound = 1; // round of an amrap group

    const workStatus = (i) => (plan[i].waits ? "waiting" : "active");
    const isRunning = () => status === "position" || status === "active" || status === "waiting";
    const groupOf = (i) => (plan[i].group === null ? null : groups.get(plan[i].group));
    // When the current group's clock ends: its length (amrap, emom) or its cap (for time).
    const groupEnd = (g) => (g.kind === "for_time" ? (g.capS === null ? Infinity : g.capS) : g.lengthS);
    // A rest step in an amrap or emom group lasts until the group's clock ends.
    const fills = (i) => Boolean(workout.steps[i].rest) && groupOf(i) !== null && groupOf(i).kind !== "for_time";

    function enter(i) {
      const fromOutside = plan[i].group === null || plan[i].group !== groupId;
      index = i;
      phaseT = 0;
      if (fromOutside) { groupId = plan[i].group; groupT = 0; groupRound = 1; }
      status = plan[i].positionS > 0 && fromOutside ? "position" : workStatus(i);
    }

    function finish() { status = "finished"; phaseT = 0; }

    function advance() {
      const g = groupOf(index);
      if (g && g.kind === "amrap" && index === g.last) { groupRound += 1; enter(g.first); return; }
      if (index + 1 < plan.length) enter(index + 1);
      else finish();
    }

    // The group's clock has run out: go on to the step after the group.
    function leaveGroup() {
      const g = groupOf(index);
      if (g.last + 1 < plan.length) enter(g.last + 1);
      else finish();
    }

    function plannedElapsed() {
      const p = plan[index];
      if (status === "ready") return 0;
      if (status === "finished") return totalS;
      if (status === "position") return Math.max(0, p.offsetS + phaseT);
      const g = groupOf(index);
      if (g) return g.workStartS + Math.min(groupT, g.lengthS);
      // A waiting step counts only up to its estimate, so "time left" never
      // runs backwards and never goes below the rest of the plan.
      return p.workStartS + Math.min(phaseT, p.durationS);
    }

    function groupState() {
      const g = groupOf(index);
      if (!g || status === "ready" || status === "finished") return null;
      const end = groupEnd(g);
      return {
        id: g.id, kind: g.kind, elapsed: groupT, length: g.lengthS, cap: g.capS,
        left: end === Infinity ? null : Math.max(0, end - groupT),
        round: groupRound, interval: g.interval, intervals: g.intervals,
        first: g.first, last: g.last,
      };
    }

    function snapshot() {
      const p = plan[index];
      const inWork = status === "active" || status === "waiting";
      const elapsed = plannedElapsed();
      let stepLeft = null;
      let stepProgress = status === "finished" ? 1 : 0;
      if (status === "active" && fills(index)) {
        stepLeft = Math.max(0, groupEnd(groupOf(index)) - groupT);
        stepProgress = phaseT + stepLeft > 0 ? phaseT / (phaseT + stepLeft) : 1;
      } else if (status === "active") {
        stepLeft = Math.max(0, p.durationS - phaseT);
        stepProgress = Math.min(1, phaseT / p.durationS);
      } else if (status === "position" || status === "ready") stepLeft = p.durationS;
      else if (status === "finished") stepLeft = 0;
      return {
        status,
        paused,
        pauseReason,
        index,
        step: workout.steps[index],
        next: workout.steps[index + 1] || null,
        pacing: workout.pacing,
        phaseElapsed: phaseT,
        positionLeft: status === "position" ? Math.max(0, p.positionS - phaseT) : null,
        stepElapsed: inWork ? phaseT : 0,
        stepLeft,
        stepProgress,
        group: groupState(),
        workoutTotal: totalS,
        workoutElapsed: elapsed,
        workoutLeft: Math.max(0, totalS - elapsed),
        workoutProgress: totalS > 0 ? elapsed / totalS : 0,
        actualElapsed: actualS,
      };
    }

    function emit(change) {
      const state = snapshot();
      for (const fn of listeners) fn(state, change);
    }

    // Move the clock on by `seconds`. One call may cross several steps (a
    // long frame, or a test); listeners hear one "advance" for the call.
    function tick(seconds) {
      if (!isRunning() || paused || !(seconds > 0)) return;
      let left = seconds;
      let changed = false;
      actualS += seconds;
      while (left > 0 && isRunning()) {
        const g = status === "position" ? null : groupOf(index);
        const groupLeft = g ? groupEnd(g) - groupT : Infinity;
        let stepLeft;
        if (status === "position") stepLeft = plan[index].positionS - phaseT;
        else if (status === "waiting" || fills(index)) stepLeft = Infinity;
        else stepLeft = plan[index].durationS - phaseT;
        const until = Math.min(stepLeft, groupLeft);
        if (left < until) {
          phaseT += left;
          if (g) groupT += left;
          break;
        }
        left -= Math.max(0, until);
        phaseT += Math.max(0, until);
        if (g) groupT += Math.max(0, until);
        changed = true;
        if (groupLeft <= stepLeft) leaveGroup();
        else if (status === "position") { phaseT = 0; status = workStatus(index); }
        else advance();
      }
      if (changed) emit("advance");
    }

    const api = {
      pacing: workout.pacing,
      steps: workout.steps,
      plan,
      totalS,
      get state() { return snapshot(); },
      // fn(state, change) after every change. change is one of start,
      // advance, complete, next, previous, jump, restart, pause, resume.
      subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); },
      tick,

      start() {
        if (status !== "ready") return;
        enter(0); paused = false; actualS = 0; emit("start");
      },
      // reason: "person" when they asked, "hidden" when the page was hidden.
      pause(reason = "person") {
        if (!isRunning() || paused) return;
        paused = true; pauseReason = reason; emit("pause");
      },
      resume() {
        if (!paused) return;
        paused = false; pauseReason = null; emit("resume");
      },
      // The one main action: start, pause or resume, or start again at the end.
      toggle() {
        if (status === "ready") api.start();
        else if (status === "finished") { api.restart(); api.start(); }
        else if (paused) api.resume();
        else api.pause();
      },
      // The person has done the reps of a waiting step.
      complete() {
        if (status !== "waiting") return;
        advance(); emit("complete");
      },
      // Skip "get into position", or go on to the next step (from the last
      // step: finish). Keeps the paused flag.
      next() {
        if (status === "finished") return;
        if (status === "ready") { enter(0); status = workStatus(0); }
        else if (status === "position") { phaseT = 0; status = workStatus(index); }
        else advance();
        emit("next");
      },
      // Restart the current step, or go to the previous one. Keeps the paused flag.
      previous() {
        if (status === "ready") return;
        if (status === "finished") enter(plan.length - 1);
        else if ((status === "active" || status === "waiting") && phaseT > PREVIOUS_RESTARTS_AFTER_S) phaseT = 0;
        else enter(Math.max(0, index - 1));
        emit("previous");
      },
      // Go to a step (to its "get into position" when it has one) and play.
      // From ready, this starts the workout at that step.
      jumpTo(i) {
        if (!Number.isInteger(i) || i < 0 || i >= plan.length) return;
        if (status === "ready") actualS = 0;
        enter(i); paused = false; pauseReason = null; emit("jump");
      },
      restart() {
        status = "ready"; paused = false; pauseReason = null; index = 0; phaseT = 0; actualS = 0;
        groupId = null; groupT = 0; groupRound = 1;
        emit("restart");
      },
    };
    return api;
  }

  return { createSession, isRepStep, stepWaits, DEFAULT_LEAD_IN_S, PREVIOUS_RESTARTS_AFTER_S };
});
