#!/usr/bin/env node
/*
 * Command-line bridge from the motion engine (player/motion.js) to the
 * Python tools. It prints JSON to stdout; all pose math stays in motion.js.
 *
 *   node player/motion_cli.js poses [NAME ...]
 *       Contact sheet data for base poses (all when no name is given).
 *   node player/motion_cli.js motion ID [--side SIDE] [--mode MODE]
 *       Contact sheet data for one move as a workout step on SIDE (both,
 *       alternating, side_a, side_b) in MODE: keyframes and in-between frames.
 *       A generated motion (the ride generator) takes --ride JSON (a step's
 *       ride object) for one crank turn, and --then JSON as well for the
 *       frames around a change from the first ride to the second.
 *   node player/motion_cli.js keyframes ID [--side SIDE]
 *       The pose the engine really produces for each keyframe, after it
 *       corrects the bone lengths and rests the figure on the floor.
 *   node player/motion_cli.js transition ID_A ID_B
 *       Contact sheet data for the blend from the end of move A into move B,
 *       exactly as the player plays it.
 *   node player/motion_cli.js check
 *       Pose measurements for every base pose and motion file, for
 *       scripts/validate_motions.py.
 *
 * Every command takes --library PATH (a library file like data/exercises.json,
 * or a directory of move cards, schema/mobility_move.schema.json) and
 * --motions DIR (the motion files that go with it). The defaults are
 * data/exercises.json and data/motions. The base poses are always
 * data/motions/base_poses.json.
 *
 * Sheet data: { title, subtitle, rows: [{label}], columns: [{label, key,
 * cells: [drawList per row]}] } where a drawList is motion.drawList().
 */
"use strict";
const fs = require("fs");
const path = require("path");
const M = require("./motion.js");

const ROOT = path.resolve(__dirname, "..");
const MOTIONS_DIR = path.join(ROOT, "data", "motions");
const BASE_POSES_FILE = path.join(MOTIONS_DIR, "base_poses.json");
const LIBRARY_FILE = path.join(ROOT, "data", "exercises.json");
const CARD_SCHEMA_FILE = path.join(ROOT, "schema", "mobility_move.schema.json");

// A move sheet shows every keyframe, and between two keyframes enough
// in-between frames that no gap is longer than this share of the sheet's
// time span (at least one in-between frame per gap).
const SHEET_STEP_SHARE = 1 / 12;
// A hold or pulse sheet has no keyframes to show; it shows this many frames
// over one breath or pulse (twice as many when it alternates sides).
const STILL_FRAMES = 4;
const TRANSITION_FRAMES = 10;
// Gap the workout generator leaves for a change of body position (see
// POSITION_CHANGE_S in scripts/compose_workout.py).
const POSITION_CHANGE_S = 5;
// Points in each half of a cycle compared when checking whether the second
// half mirrors the first.
const HALF_MIRROR_SAMPLES = 8;

const readJson = (file) => JSON.parse(fs.readFileSync(file, "utf8"));
const basePoses = () => readJson(BASE_POSES_FILE).poses;

/*
 * Library loading: the one place in JavaScript where a move card becomes the
 * library entry the commands read. The Python twin is scripts/move_library.py;
 * keep the two in step. Returns
 *   moves:       {id: entry}, entries with id, name, position, end_position ...
 *   motionFiles: {id: path}, every motion file in the motions folder (by file
 *                name), plus the file each card uses through animation.motion
 *   problems:    {id: [message]}, cards that cannot be used (left out above)
 */
function loadLibrary(libraryPath = LIBRARY_FILE, motionsDir = MOTIONS_DIR) {
  if (!fs.existsSync(libraryPath)) throw new Error(`library not found: ${libraryPath}`);
  if (!fs.existsSync(motionsDir) || !fs.statSync(motionsDir).isDirectory()) {
    throw new Error(`motions directory not found: ${motionsDir}`);
  }
  const own = motionFilesIn(motionsDir);
  if (!fs.statSync(libraryPath).isDirectory()) {
    const moves = Object.fromEntries(libraryEntries(readJson(libraryPath)).map((move) => [move.id, move]));
    return { moves, motionFiles: own, problems: {} };
  }
  const { cards, problems } = readCards(libraryPath);
  const motionFiles = Object.assign({}, own);
  const reusing = Object.keys(cards).filter((id) => ["library", "mobility"].includes(cards[id].animation.motion));
  // Conflicts first, so that a card reusing a conflicting card fails too.
  for (const id of reusing) {
    if (own[id]) {
      problems[id] = [`card ${id}.json: it has its own motion file ${id}.json and also uses another move's ` +
        `motion (animation.motion ${cards[id].animation.motion}); keep one`];
    }
  }
  for (const id of reusing) {
    if (problems[id]) continue;
    try {
      motionFiles[id] = reusedMotion(id, cards, own, problems, []);
    } catch (error) {
      problems[id] = [`card ${id}.json: ${error.message}`];
    }
  }
  for (const id of Object.keys(problems)) delete motionFiles[id];
  const moves = {};
  for (const [id, card] of Object.entries(cards)) if (!problems[id]) moves[id] = cardEntry(card);
  return { moves, motionFiles, problems };
}

/*
 * The moves of a library file: a list of moves (data/exercises.json), or an
 * exercise catalogue { exercises: [...] } such as
 * data/sources/sugarwod-catalyst/exercises.json, whose entries have an id, a
 * name and `unilateral` but no body position or usage; they are read as
 * moves done in reps, in no known position.
 */
function libraryEntries(document) {
  if (Array.isArray(document)) return document;
  return document.exercises.map((e) => Object.assign({ position: null, end_position: null }, e, {
    usage: entryUsage(e),
  }));
}

// A silver record (data/silver/exercises.json) is read as done in its
// default mode: hold stays hold, every other mode counts as reps.
function entryUsage(e) {
  if (e.usage && e.usage.modes) return e.usage;
  if (e.default_mode) return { modes: { [e.default_mode === "hold" ? "hold" : "reps"]: 1 } };
  return { modes: { reps: 1 } };
}

// The commands need usage.modes; a card names the one mode the move is
// normally done in.
function cardEntry(card) {
  return Object.assign({}, card, { usage: { modes: { [card.mode]: 1 } } });
}

function motionFilesIn(dir) {
  const files = {};
  for (const name of fs.readdirSync(dir).sort()) {
    if (name.endsWith(".json") && name !== path.basename(BASE_POSES_FILE)) {
      files[name.slice(0, -".json".length)] = path.join(dir, name);
    }
  }
  return files;
}

function readCards(dir) {
  const schema = readJson(CARD_SCHEMA_FILE);
  const cards = {};
  const problems = {};
  for (const name of fs.readdirSync(dir).filter((n) => n.endsWith(".json")).sort()) {
    const id = name.slice(0, -".json".length);
    let card;
    try {
      card = readJson(path.join(dir, name));
    } catch (error) {
      problems[id] = [`card ${name} is not valid JSON: ${error.message}`];
      continue;
    }
    const errors = schemaErrors(card, schema, schema).map((e) => `card ${name}: ${e}`);
    if (!errors.length && card.id !== id) errors.push(`card ${name}: id ${card.id} does not match the file name`);
    if (errors.length) problems[id] = errors;
    else cards[id] = card;
  }
  return { cards, problems };
}

// The motion file a card uses, following animation.motion.
function reusedMotion(id, cards, own, problems, seen) {
  if (problems[id]) throw new Error(`it uses the motion of ${id}, whose card has errors`);
  const card = cards[id];
  if (!card) throw new Error(`it uses the motion of ${id}, which has no card`);
  const source = card.animation.motion;
  const sameAs = card.same_as;
  if (source === "library") {
    if (sameAs.library_id === null) throw new Error(`${id}: animation.motion is library but same_as.library_id is null`);
    const file = path.join(MOTIONS_DIR, `${sameAs.library_id}.json`);
    if (!fs.existsSync(file)) {
      throw new Error(`${id}: library move ${sameAs.library_id} has no motion file (${sameAs.library_id}.json)`);
    }
    return file;
  }
  if (source === "mobility") {
    const target = sameAs.mobility_id;
    if (target === null) throw new Error(`${id}: animation.motion is mobility but same_as.mobility_id is null`);
    if (seen.includes(target) || target === id) {
      throw new Error(`${id}: motion reuse goes round in a circle: ${seen.concat(id, target).join(" -> ")}`);
    }
    return reusedMotion(target, cards, own, problems, seen.concat(id));
  }
  if (source === "own" && own[id]) return own[id];
  throw new Error(`it uses the motion of ${id}, which has none`);
}

/*
 * A small JSON Schema check, enough for schema/mobility_move.schema.json:
 * type, enum, required, properties, additionalProperties false, items,
 * minItems, maxItems, uniqueItems, minLength, maxLength, pattern, minimum,
 * maximum, exclusiveMinimum and local $ref. scripts/move_library.py checks
 * cards with the full jsonschema library; this keeps node from drawing a
 * card that would fail there. Messages are "path: problem".
 */
function schemaErrors(value, rule, root, where = "(root)") {
  if (rule.$ref) return schemaErrors(value, refTarget(root, rule.$ref), root, where);
  const errors = [];
  const types = rule.type === undefined ? null : [].concat(rule.type);
  if (types && !types.some((type) => isType(value, type))) return [`${where}: ${JSON.stringify(value)} is not of type ${types.join(" or ")}`];
  if (rule.enum && !rule.enum.some((option) => option === value)) {
    return [`${where}: ${JSON.stringify(value)} is not one of ${JSON.stringify(rule.enum)}`];
  }
  if (typeof value === "string") {
    if (rule.minLength !== undefined && value.length < rule.minLength) errors.push(`${where}: shorter than ${rule.minLength} characters`);
    if (rule.maxLength !== undefined && value.length > rule.maxLength) errors.push(`${where}: longer than ${rule.maxLength} characters`);
    if (rule.pattern && !new RegExp(rule.pattern, "u").test(value)) errors.push(`${where}: does not match ${rule.pattern}`);
  }
  if (typeof value === "number") {
    if (rule.minimum !== undefined && value < rule.minimum) errors.push(`${where}: less than ${rule.minimum}`);
    if (rule.maximum !== undefined && value > rule.maximum) errors.push(`${where}: more than ${rule.maximum}`);
    if (rule.exclusiveMinimum !== undefined && value <= rule.exclusiveMinimum) errors.push(`${where}: not more than ${rule.exclusiveMinimum}`);
  }
  if (Array.isArray(value)) {
    if (rule.minItems !== undefined && value.length < rule.minItems) errors.push(`${where}: fewer than ${rule.minItems} items`);
    if (rule.maxItems !== undefined && value.length > rule.maxItems) errors.push(`${where}: more than ${rule.maxItems} items`);
    if (rule.uniqueItems && new Set(value.map((v) => JSON.stringify(v))).size !== value.length) errors.push(`${where}: has repeated items`);
    if (rule.items) value.forEach((item, i) => errors.push(...schemaErrors(item, rule.items, root, `${where === "(root)" ? "" : `${where}/`}${i}`)));
  }
  if (isType(value, "object")) {
    for (const key of rule.required || []) if (!(key in value)) errors.push(`${where}: '${key}' is a required property`);
    for (const [key, item] of Object.entries(value)) {
      const child = `${where === "(root)" ? "" : `${where}/`}${key}`;
      if (rule.properties && rule.properties[key]) errors.push(...schemaErrors(item, rule.properties[key], root, child));
      else if (rule.additionalProperties === false) errors.push(`${where}: additional property '${key}' is not allowed`);
    }
  }
  return errors;
}

function refTarget(root, ref) {
  return ref.replace(/^#\//, "").split("/").reduce((node, key) => node[key], root);
}

function isType(value, type) {
  if (type === "null") return value === null;
  if (type === "array") return Array.isArray(value);
  if (type === "object") return value !== null && typeof value === "object" && !Array.isArray(value);
  if (type === "integer") return Number.isInteger(value);
  return typeof value === type;
}

// The library chosen on the command line (main sets it).
let LIB = null;

function move(id) {
  if (LIB.problems[id]) throw new Error(LIB.problems[id].join("; "));
  return LIB.moves[id];
}

function motionFile(id) {
  if (LIB.problems[id]) throw new Error(LIB.problems[id].join("; "));
  if (!LIB.motionFiles[id]) throw new Error(`no motion file for ${id}`);
  return LIB.motionFiles[id];
}

// The rows of every sheet: the pure side and front views without pitch
// (so floor contact is exact on the floor line), then the view the player
// uses for this move.
function viewRows(playerYaw, playerLabel) {
  return [
    { label: "side", yaw: M.PREVIEW_VIEWS.side, pitch: 0 },
    { label: "front", yaw: M.PREVIEW_VIEWS.front, pitch: 0 },
    { label: `player (${playerLabel})`, yaw: playerYaw, pitch: M.CAMERA_PITCH, player: true },
  ];
}

// One sheet column. `playerYaw` replaces the player row's yaw when the
// camera moves during the sheet (transitions).
function column(label, key, pose, rows, playerYaw = null, scene = null) {
  return {
    label, key,
    cells: rows.map((row) => M.drawList(pose, row.player && playerYaw !== null ? playerYaw : row.yaw, row.pitch, scene)),
  };
}

const round2 = (x) => Math.round(x * 100) / 100;

function posesSheet(names) {
  const poses = basePoses();
  const chosen = names.length ? names : Object.keys(poses);
  for (const name of chosen) if (!poses[name]) throw new Error(`unknown base pose "${name}"`);
  const rows = viewRows(M.CAMERA_YAW.three_quarter, "three_quarter");
  return {
    title: "Base poses",
    subtitle: chosen.length === 1 ? poses[chosen[0]].description : `${chosen.length} poses`,
    rows,
    columns: chosen.map((name) => column(name, false, M.basePose(name, poses), rows)),
  };
}

// Times (seconds) to show for a clip: every keyframe, with in-between
// frames in every gap. A cycle that wraps leaves out the end of its span,
// which is the same moment as its start.
function sheetTimes(clip, wraps) {
  const span = clip.spanS;
  if (!clip.keyTimes.length) return evenTimes(span, clip.alternates ? 2 * STILL_FRAMES : STILL_FRAMES);
  const keys = [...new Set(clip.keyTimes.map(round3))].sort((a, b) => a - b);
  const stops = wraps ? keys.concat(span) : keys;
  const times = [];
  for (let i = 0; i < stops.length; i += 1) {
    if (i < keys.length) times.push(keys[i]);
    if (i + 1 < stops.length) {
      const gap = stops[i + 1] - stops[i];
      const count = Math.max(1, Math.ceil(gap / (span * SHEET_STEP_SHARE)) - 1);
      for (let k = 1; k <= count; k += 1) times.push(round3(stops[i] + (gap * k) / (count + 1)));
    }
  }
  return times;
}

function evenTimes(span, count) {
  return Array.from({ length: count }, (_, i) => round3((span * i) / count));
}

// The mode a sheet shows when none is asked for: the file's own playback.
function defaultMode(motion) {
  return motion.loop === "once" ? "flow" : motion.loop === "hold" ? "hold" : "reps";
}

function motionSheet(id, side, mode, rideJson = null, thenJson = null) {
  const motion = readJson(motionFile(id));
  const entry = move(id);
  if (motion.generator) return generatedSheet(id, motion, entry, rideJson, thenJson);
  const poses = basePoses();
  const clip = M.createClip(motion, poses, { mode: mode || defaultMode(motion), side });
  const yaw = M.cameraYaw(clip, { position: entry ? entry.position : null });
  const rows = viewRows(yaw, clip.camera);
  const keyTimes = new Set(clip.keyTimes.map(round3));
  const wraps = clip.playback === "loop" && (clip.alternates || motion.loop === "cycle");
  const shown = clip.alternates ? "alternating, left then right (mirror image)"
    : clip.mirrored ? "side_b (mirror image of the file)" : side;
  return {
    title: `${entry ? entry.name : id}  (${id})`,
    subtitle: `file sides ${clip.content}; step side ${shown}; ${clip.playback} playback, loop ${motion.loop}, ` +
      `sheet spans ${round2(clip.spanS)} s. ${motion.note || ""}`,
    rows,
    columns: sheetTimes(clip, wraps).map((t) => {
      const key = keyTimes.has(t);
      return column(`t ${round2(t)} s` + (key ? "  key" : ""), key, clip.poseAt(t), rows, null, clip.sceneAt(t));
    }),
  };
}

// Frames shown over one crank turn of a ride sheet, and around a change of
// ride: from CHANGE_BEFORE_S before the change to CHANGE_AFTER_S after it.
const RIDE_TURN_FRAMES = 8;
const CHANGE_AT_S = 4;
const CHANGE_BEFORE_S = 0.5;
const CHANGE_AFTER_S = 2.5;
const CHANGE_STEP_S = 0.25;

const parseRide = (text, what) => {
  if (text === null || text === undefined) return null;
  try {
    return JSON.parse(text);
  } catch (error) {
    throw new Error(`${what} is not valid JSON: ${error.message}`);
  }
};

function rideWords(ride) {
  const r = M.Ride.rideOf(ride);
  return `${r.position}, ${r.type}, ${r.effort}, ${M.Ride.targetRpm(r)} rpm`;
}

/*
 * Sheet of a generated motion (the ride generator, player/ride.js). With
 * --ride JSON (a ride object, schema of a workout step's `ride`; fields left
 * out take the default) it shows one crank turn of that ride; with --then
 * JSON as well it shows the frames around the change from the first ride
 * to the second, as two consecutive workout steps play it.
 */
function generatedSheet(id, motion, entry, rideJson, thenJson) {
  const ride = parseRide(rideJson, "--ride");
  const then = parseRide(thenJson, "--then");
  const yaw = M.CAMERA_YAW[motion.camera || "side"];
  const rows = viewRows(yaw, motion.camera || "side");
  const title = `${entry ? entry.name : id}  (${id}, generated: ${motion.generator})`;
  const geometry = M.RIDER.geometry;
  const facts = `saddle top ${round2(geometry.saddleTop)} m, crank ${geometry.crankM} m.`;
  if (!then) {
    const clip = M.createClip(motion, basePoses(), { ride });
    const turn = clip.spanS;
    return {
      title,
      subtitle: `${rideWords(ride)}: one crank turn in ${round2(turn)} s (right pedal angle, 0 = top). ${facts}`,
      rows,
      columns: evenTimes(turn, RIDE_TURN_FRAMES).map((t, i) => column(
        `crank ${Math.round((360 * i) / RIDE_TURN_FRAMES)} deg`, i === 0, clip.poseAt(t), rows, null, clip.sceneAt(t))),
    };
  }
  const track = M.Ride.createTrack().add(0, ride).add(CHANGE_AT_S, then);
  const clip = M.createClip(motion, basePoses(), { ride, track, startS: 0 });
  const columns = [];
  for (let t = CHANGE_AT_S - CHANGE_BEFORE_S; t <= CHANGE_AT_S + CHANGE_AFTER_S + 1e-9; t += CHANGE_STEP_S) {
    const state = clip.stateAt(t);
    const label = `${t < CHANGE_AT_S ? "" : "+"}${round2(t - CHANGE_AT_S)} s ${Math.round(state.rpm)} rpm`;
    columns.push(column(label, Math.abs(t - CHANGE_AT_S) < 1e-9, clip.poseAt(t), rows, null, clip.sceneAt(t)));
  }
  return {
    title,
    subtitle: `Change from ${rideWords(ride)} to ${rideWords(then)} at 0 s: the cadence ramps over ` +
      `${M.Ride.CADENCE_RAMP_S} s, the position and posture blend over ${M.Ride.POSTURE_BLEND_S} s. ${facts}`,
    rows,
    columns,
  };
}

// The pose the engine produces for each keyframe, rounded to millimetres:
// bones at their fixed lengths and the figure resting on the floor. For
// side_b and right it is the mirror image, as the player shows it.
function keyframePoses(id, side) {
  const motion = readJson(motionFile(id));
  if (motion.generator) throw new Error(`${id} is generated (${motion.generator}), it has no keyframes`);
  const poses = basePoses();
  const mirrored = motion.sides !== "none" && (side === "side_b" || side === "right");
  const world = M.buildWorld(motion.props);
  return {
    id,
    side: mirrored ? `${side} (mirror image)` : side,
    keyframes: motion.keyframes.map((keyframe, index) => {
      const pose = M.placePose(M.resolveKeyframe(keyframe, poses), keyframe.airborne || 0, world, M.keyframeContacts(keyframe, poses));
      const shown = mirrored ? M.mirrorPose(pose) : pose;
      return {
        index, t: keyframe.t, base: keyframe.base,
        joints: Object.fromEntries(M.JOINTS.map((j) => [j, shown[j].map(round3)])),
      };
    }),
  };
}

// The side a step plays in a transition preview: a file with one side
// plays side_a, and a transition from such a move into itself shows the
// switch to side_b; files with both sides play alternating.
function previewSide(motion) {
  return { none: "both", one: "side_a", both: "alternating" }[motion.sides];
}

function transitionSheet(idA, idB) {
  const lib = { [idA]: move(idA), [idB]: move(idB) };
  for (const id of [idA, idB]) if (!lib[id]) throw new Error(`unknown exercise id ${id}`);
  const motions = { [idA]: readJson(motionFile(idA)), [idB]: readJson(motionFile(idB)) };
  const sideA = previewSide(motions[idA]);
  const sideB = idA === idB && sideA === "side_a" ? "side_b" : previewSide(motions[idB]);
  const lengthA = Math.max(motions[idA].cycle_s, 1);
  const gap = lib[idA].end_position === lib[idB].position ? 0 : POSITION_CHANGE_S;
  const stepA = {
    exercise_id: idA, side: sideA, mode: defaultMode(motions[idA]), position: lib[idA].position, start_s: 0, end_s: lengthA,
  };
  const stepB = {
    exercise_id: idB, side: sideB, mode: defaultMode(motions[idB]), position: lib[idB].position,
    start_s: lengthA + gap, end_s: lengthA + gap + 10,
  };
  const timeline = M.createTimeline({ steps: [stepA, stepB], total_s: stepB.end_s }, motions, basePoses());
  const into = timeline.entries[1];
  const seconds = into.transition ? into.transition.seconds : 0;
  const rows = viewRows(timeline.entries[0].yaw, "eases with the move");
  const columns = [];
  for (let i = 0; i <= TRANSITION_FRAMES; i += 1) {
    const t = lengthA + (seconds * i) / TRANSITION_FRAMES;
    const frame = timeline.frameAt(t);
    const label = `+${round2(t - lengthA)} s`;
    columns.push(column(label, i === 0 || i === TRANSITION_FRAMES, frame.pose, rows, frame.yaw, frame.scene));
  }
  return {
    title: `Transition ${idA} (${sideA}) -> ${idB} (${sideB})`,
    subtitle: `${round2(seconds)} s blend, heading of B ${into.heading} deg, ${gap ? `${gap} s position-change gap` : "no gap"}.`,
    rows,
    columns,
  };
}

// Measurements for the validator, per keyframe of every file.
function check() {
  const poses = basePoses();
  const report = { base_poses: {}, motions: {} };
  for (const [name, base] of Object.entries(poses)) {
    report.base_poses[name] = measure(base.joints, base.contacts || []);
  }
  for (const id of Object.keys(LIB.motionFiles).sort()) {
    let motion;
    try {
      motion = readJson(motionFile(id));
    } catch (error) {
      report.motions[id] = { error: `not valid JSON: ${error.message}` };
      continue;
    }
    if (motion.generator) {
      try {
        report.motions[id] = measureGenerated(motion);
      } catch (error) {
        report.motions[id] = { error: error.message };
      }
      continue;
    }
    try {
      const world = M.buildWorld(motion.props);
      report.motions[id] = Object.assign({
        keyframes: motion.keyframes.map((keyframe) =>
          measure(M.resolveKeyframe(keyframe, poses), M.keyframeContacts(keyframe, poses), keyframe.airborne || 0, motion.props)),
      }, measureSides(motion, poses), motion.props ? measurePath(motion, poses, world) : {});
    } catch (error) {
      report.motions[id] = { error: error.message };
    }
  }
  return report;
}

// Cadences (rpm) and frames per crank turn sampled for a generated ride.
const RIDE_CHECK_RPM = [40, 80, 130];
const RIDE_CHECK_FRAMES = 24;
const RIDE_CHANGE_FRAMES = 40;

/*
 * Measurements of the ride generator for the validator, over every
 * position, effort and type at RIDE_CHECK_RPM, and over the change between
 * seated and standing for every effort and type:
 *   bone_error_m:  the largest difference of a bone from its fixed length;
 *   foot_miss_m:   the largest distance of an ankle from its place on the pedal;
 *   hand_miss_m:   the largest distance of a hand from the handlebar;
 *   knee_bend_deg: { min, max }, how far the knees bend (0 = straight);
 *   knee_backward_deg: the lowest signed bend (kneeBends above; below 0
 *     bends backward);
 *   lowest_m:      the lowest body surface above the floor.
 */
function measureGenerated(motion) {
  if (motion.generator !== "ride") throw new Error(`unknown generator ${motion.generator}`);
  const R = M.Ride, rider = M.RIDER;
  const out = { generator: motion.generator, samples: 0, bone_error_m: 0, foot_miss_m: 0, hand_miss_m: 0,
    knee_bend_deg: { min: Infinity, max: -Infinity }, knee_backward_deg: Infinity, lowest_m: Infinity };
  const toBar = (hand, side) => {
    const a = rider.barPoint(0, side), b = rider.barPoint(1, side);
    const ab = sub(b, a);
    const t = clamp(dot(sub(hand, a), ab) / dot(ab, ab), 0, 1);
    return Math.hypot(...sub(hand, a.map((v, i) => v + ab[i] * t)));
  };
  const look = (state) => {
    const pose = rider.pose(state);
    out.samples += 1;
    for (const [joint, parent, len] of M.BONES) {
      out.bone_error_m = Math.max(out.bone_error_m, Math.abs(Math.hypot(...sub(pose[joint], pose[parent])) - len));
    }
    for (const [side, name] of [[1, "r"], [-1, "l"]]) {
      out.foot_miss_m = Math.max(out.foot_miss_m, Math.hypot(...sub(pose[`ankle_${name}`], rider.ankleTarget(state.crank, state.standing, side))));
      out.hand_miss_m = Math.max(out.hand_miss_m, toBar(pose[`hand_${name}`], side));
      const thigh = unit(sub(pose[`knee_${name}`], pose[`hip_${name}`]));
      const shin = unit(sub(pose[`ankle_${name}`], pose[`knee_${name}`]));
      const bend = (Math.acos(clamp(dot(thigh, shin), -1, 1)) * 180) / Math.PI;
      out.knee_bend_deg.min = Math.min(out.knee_bend_deg.min, bend);
      out.knee_bend_deg.max = Math.max(out.knee_bend_deg.max, bend);
    }
    const signed = kneeBends(pose);
    out.knee_backward_deg = Math.min(out.knee_backward_deg, signed.left, signed.right);
    out.lowest_m = Math.min(out.lowest_m, M.floorClearance(pose));
  };
  const rides = [];
  for (const position of ["seated", "standing"]) {
    for (const effort of R.EFFORTS) for (const type of R.RIDE_TYPES) rides.push({ position, effort, type });
  }
  for (const ride of rides) {
    for (const rpm of RIDE_CHECK_RPM) {
      const track = R.singleTrack(Object.assign({ cadence_rpm: [rpm, rpm] }, ride));
      for (let i = 0; i < RIDE_CHECK_FRAMES; i += 1) look(track.stateAt(R.POSTURE_BLEND_S + ((60 / rpm) * i) / RIDE_CHECK_FRAMES));
    }
    const other = Object.assign({}, ride, { position: ride.position === "seated" ? "standing" : "seated", cadence_rpm: [60, 60] });
    const track = R.createTrack().add(0, Object.assign({ cadence_rpm: [100, 100] }, ride)).add(2, other);
    for (let i = 0; i <= RIDE_CHANGE_FRAMES; i += 1) look(track.stateAt(2 + (3 * i) / RIDE_CHANGE_FRAMES));
  }
  for (const key of ["bone_error_m", "foot_miss_m", "hand_miss_m", "knee_backward_deg", "lowest_m"]) out[key] = round3(out[key]);
  out.bone_error_m = Number(out.bone_error_m.toFixed(6));
  out.knee_bend_deg = { min: round3(out.knee_bend_deg.min), max: round3(out.knee_bend_deg.max) };
  return out;
}

// Facts the validator compares with the file's `sides`:
//   keyframe_asymmetry_m: per keyframe, how far the pose is from its own
//     mirror image (0 for a symmetric pose);
//   half_mirror_m: for a cycle, how far the second half of the cycle is from
//     the mirror image of the first half (small when the file holds a left
//     and a right side);
//   half_seam_m: for a cycle, the distance between the poses at t = 0 and
//     t = 0.5, where a file with both sides is split for one-sided steps.
// Distances are averages over the joints, in metres.
function measureSides(motion, poses) {
  const keyframe_asymmetry_m = motion.keyframes.map((keyframe) => {
    const pose = M.normalizePose(M.resolveKeyframe(keyframe, poses), keyframe.airborne || 0);
    return round3(M.meanJointDistance(pose, M.mirrorPose(pose)));
  });
  if (motion.loop !== "cycle" || motion.keyframes.length < 2) return { keyframe_asymmetry_m };
  const asWritten = M.createClip(Object.assign({}, motion, { sides: "none" }), poses, { mode: "reps" });
  const at = (share) => asWritten.poseAt(share * motion.cycle_s);
  const samples = evenTimes(0.5, HALF_MIRROR_SAMPLES);
  const half_mirror_m = samples.reduce((sum, u) =>
    sum + M.meanJointDistance(at(u), M.mirrorPose(at(u + 0.5))), 0) / samples.length;
  return { keyframe_asymmetry_m, half_mirror_m: round3(half_mirror_m), half_seam_m: round3(M.meanJointDistance(at(0), at(0.5))) };
}

/*
 * How far each knee bends, in degrees: positive when it bends the natural
 * way, negative when it bends backward (hyperextends). The validator fails a
 * knee below KNEE_BACKWARD_LIMIT_DEG.
 *
 * The figure has no thigh twist, so the direction the knee may bend is not
 * known exactly. It is the hinge of a knee whose hip only bends and opens:
 * the shin may bend toward t x r (t the thigh, r the axis from the left hip
 * to the right hip). That is backward along the mat for a thigh in the plane
 * across the hip axis (standing, lunges, all fours). But a hip also turns
 * the thigh about its own length, and the more the thigh points out along
 * the hip axis, the farther that turn can swing the hinge. A thigh near the
 * hip axis can carry the shin anywhere: back toward the feet (fire hydrant,
 * where t x r even flips over once the knee rises above the hip), behind the
 * body (the back leg of 90/90) or forward (a front leg turned out with the
 * hips). So the shin may turn away from t x r by a quarter turn plus
 * KNEE_TWIST_PER_DEG times alpha, the angle of the thigh out of the plane
 * across the hip axis; a thigh within 30 degrees of the hip axis is never
 * judged.
 *
 * In that plane (alpha 0) the result equals the engine's kneeBends(), so a
 * knee that truly bends backward in a standing, kneeling, lunging or
 * all-fours leg is caught exactly as before. Away from it the result is
 * never lower than the engine's; the check only stops misreading thighs that
 * point out sideways (fire hydrant, figure four, a hip rolled up).
 */
const KNEE_TWIST_PER_DEG = 1.5;
function kneeBends(pose) {
  const axis = unit(sub(pose.hip_r, pose.hip_l)) || [0, 0, 1];
  const bend = (hip, knee, ankle) => {
    const thigh = unit(sub(pose[knee], pose[hip]));
    const shin = unit(sub(pose[ankle], pose[knee]));
    const back = unit(cross(thigh, axis));
    if (!thigh || !shin || !back) return 0;
    const across = sub(shin, scale(thigh, dot(shin, thigh)));
    const amount = Math.hypot(...across);
    if (amount < 1e-9) return 0;
    const turn = Math.acos(clamp(dot(across, back) / amount, -1, 1));
    const outOfPlane = Math.asin(clamp(Math.abs(dot(thigh, axis)), 0, 1));
    return round3((Math.asin(clamp(amount * Math.cos(Math.max(0, turn - KNEE_TWIST_PER_DEG * outOfPlane)), -1, 1)) * 180) / Math.PI);
  };
  return { left: bend("hip_l", "knee_l", "ankle_l"), right: bend("hip_r", "knee_r", "ankle_r") };
}

const sub = (a, b) => a.map((v, i) => v - b[i]);
const scale = (a, k) => a.map((v) => v * k);
const dot = (a, b) => a.reduce((sum, v, i) => sum + v * b[i], 0);
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));
// The unit vector along a, or null for a vector of (almost) no length.
const unit = (a) => {
  const n = Math.hypot(...a);
  return n < 1e-9 ? null : scale(a, 1 / n);
};

function measure(raw, contacts, lift = 0, props = undefined) {
  const world = M.buildWorld(props);
  const pose = M.placePose(raw, lift, world, contacts);
  const clearances = M.jointClearances(pose);
  const out = {
    bone_errors: M.boneLengthErrors(raw)
      .map((e) => ({ joint: e.joint, parent: e.parent, authored: round3(e.authored), expected: e.expected, share: round3(e.share) })),
    knee_bend_deg: kneeBends(pose),
    lowest_m: round3(M.floorClearance(pose, world)),
  };
  if (props === undefined) {
    out.contacts = Object.fromEntries(contacts.map((joint) => [joint, round3(clearances[joint])]));
    return out;
  }
  // A file with props: how far each contact is from where it says the joint
  // is, how deep a joint is behind a wall, and the contacts used.
  out.contacts_used = contacts;
  out.contact_miss_m = Object.fromEntries(contacts.map((c) => [c, contactMiss(pose, c, world)]));
  out.wall_depth_m = round3(wallDepth(pose, world));
  return out;
}

/*
 * How far a contact is from true, in metres (null when it names no static
 * prop). Floor: the joint's surface height above the floor. A box, bench,
 * step or parallel bar: the distance from the joint's surface to the top,
 * counting how far the joint is outside the top seen from above. A bar or
 * rings: the distance from the joint centre to the grip. A wall: the gap
 * between the joint's surface and the wall.
 */
function contactMiss(pose, contact, world) {
  const { joint, prop } = M.parseContact(contact);
  const p = pose[joint];
  const r = M.CONTACT_RADIUS[joint];
  if (!prop) return round3(Math.abs(p[1] - r));
  if (!world || !world.props[prop]) return null;
  const tops = world.surfaces.filter((s) => s.id === prop);
  if (tops.length) {
    return round3(Math.min(...tops.map((s) => {
      const outX = Math.max(s.x0 - p[0], 0, p[0] - s.x1);
      const outZ = Math.max(s.z0 - p[2], 0, p[2] - s.z1);
      return Math.hypot(outX, outZ, p[1] - r - s.top);
    })));
  }
  if (world.grips[prop]) return round3(Math.hypot(...sub(M.gripPoint(world.grips[prop], p), p)));
  const wall = world.walls[prop];
  return round3(Math.abs((p[0] - wall.x) * wall.sign - r));
}

// How far the deepest joint surface is behind a wall (0 when none is).
function wallDepth(pose, world) {
  let depth = 0;
  for (const wall of Object.values(world ? world.walls : {})) {
    for (const joint of M.JOINTS) depth = Math.max(depth, M.CONTACT_RADIUS[joint] - (pose[joint][0] - wall.x) * wall.sign);
  }
  return depth;
}

// Frames between keyframes checked per span of a file with props.
const PATH_SAMPLES = 48;

/*
 * For a file with props: the largest miss, between two keyframes, of a
 * prop contact that both keyframes share (a hand that stays on the bar, a
 * foot that stays on the box), with the contact and the cycle position:
 *   path_miss: { contact, miss_m, t } or null.
 */
function measurePath(motion, poses, world) {
  if (motion.keyframes.length < 2 || motion.loop === "hold") return { path_miss: null };
  const asWritten = M.createClip(Object.assign({}, motion, { sides: "none" }), poses, { mode: "reps" });
  const keys = motion.keyframes;
  let worst = null;
  for (let i = 0; i < PATH_SAMPLES; i += 1) {
    const s = i / PATH_SAMPLES;
    let k = 0;
    while (k + 1 < keys.length && keys[k + 1].t <= s) k += 1;
    if (k === keys.length - 1 && motion.loop !== "cycle") continue;
    const next = keys[(k + 1) % keys.length];
    const shared = M.keyframeContacts(keys[k], poses).filter((c) => c.includes("@")
      && M.keyframeContacts(next, poses).includes(c));
    if (!shared.length) continue;
    const seconds = motion.loop === "pingpong" ? (s * motion.cycle_s) / 2 : s * motion.cycle_s;
    const pose = asWritten.poseAt(seconds);
    for (const c of shared) {
      const miss = contactMiss(pose, c, world);
      if (miss !== null && (!worst || miss > worst.miss_m)) worst = { contact: c, miss_m: miss, t: round3(s) };
    }
  }
  return { path_miss: worst };
}

const round3 = (x) => Math.round(x * 1000) / 1000;

function option(args, name, fallback) {
  const i = args.indexOf(name);
  if (i < 0) return fallback;
  const value = args[i + 1];
  args.splice(i, 2);
  return value;
}

function main(argv) {
  const [command, ...args] = argv;
  const libraryPath = option(args, "--library", null);
  const motionsDir = option(args, "--motions", null);
  LIB = loadLibrary(libraryPath ? path.resolve(libraryPath) : undefined, motionsDir ? path.resolve(motionsDir) : undefined);
  let result;
  if (command === "poses") result = posesSheet(args);
  else if (command === "motion") {
    const side = option(args, "--side", "side_a");
    const mode = option(args, "--mode", null);
    const ride = option(args, "--ride", null);
    const then = option(args, "--then", null);
    result = motionSheet(args[0], side, mode, ride, then);
  } else if (command === "keyframes") {
    const side = option(args, "--side", "side_a");
    result = keyframePoses(args[0], side);
  } else if (command === "transition") result = transitionSheet(args[0], args[1]);
  else if (command === "check") result = check();
  else {
    process.stderr.write("usage: motion_cli.js poses|motion|keyframes|transition|check ...\n");
    return 2;
  }
  process.stdout.write(JSON.stringify(result));
  return 0;
}

if (require.main === module) {
  try {
    process.exitCode = main(process.argv.slice(2));
  } catch (error) {
    process.stderr.write(`${error.message}\n`);
    process.exitCode = 1;
  }
}

module.exports = { loadLibrary, schemaErrors, kneeBends };
