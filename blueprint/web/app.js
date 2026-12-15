(() => {
  "use strict";

  const STORAGE_PROFILE_KEY = "fond_blueprint_profile";
  const LEGACY_VOTER_KEY = "fond_blueprint_voter";
  const AVATAR_PALETTE = [
    "#c2522d",
    "#1f6f54",
    "#2563eb",
    "#7c3aed",
    "#b45309",
    "#be185d",
    "#0f766e",
    "#4338ca",
  ];
  const VALID_TABS = ["meals", "today", "train", "kitchen"];
  const WEEKDAY_NAMES = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
  const SHORT_DAYS = {
    monday: "Mon",
    tuesday: "Tue",
    wednesday: "Wed",
    thursday: "Thu",
    friday: "Fri",
    saturday: "Sat",
    sunday: "Sun",
  };
  const MEAL_LABELS = {
    breakfast: "Breakfast",
    lunch: "Lunch",
    dinner: "Dinner",
    snack: "Snack",
  };

  const state = {
    activeTab: "meals",
    activeProfileId: loadStoredProfileId(),
    profiles: [],
    availablePrograms: [],
    blueprint: null,
    ballot: null,
    program: null,
    recipes: null,
    pantry: null,
    selectedTrainDay: null,
    kitchenSubtab: "recipes",
    recipeQuery: "",
    recipeChip: "all",
    cravingQuery: "",
    cravingResults: null,
    pantryIntakeText: "",
    pantryIntakeStorage: "",
    pantryPreview: null,
    sheet: null,
    swapSearch: "",
    flexNote: "",
    profileDeleteArmedId: null,
    loading: {},
    redraftArmed: false,
  };

  function loadStoredProfileId() {
    try {
      const saved = localStorage.getItem(STORAGE_PROFILE_KEY) || localStorage.getItem(LEGACY_VOTER_KEY);
      if (saved && saved.trim()) {
        const clean = saved.trim();
        return clean === "wife" ? "partner" : clean;
      }
    } catch (_) {}
    return "brendan";
  }

  function saveStoredProfileId(id) {
    try {
      localStorage.setItem(STORAGE_PROFILE_KEY, id);
    } catch (_) {}
  }

  function withProfileParam(url, profileId = state.activeProfileId) {
    if (!profileId) return url;
    const sep = url.includes("?") ? "&" : "?";
    return `${url}${sep}profile=${encodeURIComponent(profileId)}`;
  }

  /* ============================================================
     UTILITIES & API
     ============================================================ */

  function esc(val) {
    if (val === null || val === undefined) return "";
    return String(val)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function fmtInt(val, fallback = "—") {
    if (val === null || val === undefined || Number.isNaN(Number(val))) return fallback;
    return Math.round(Number(val)).toLocaleString("en-US");
  }

  function fmtNum(val, digits = 1, fallback = "—") {
    if (val === null || val === undefined || Number.isNaN(Number(val))) return fallback;
    const n = Number(val);
    const fixed = Number(n.toFixed(digits));
    return String(fixed);
  }

  function fmtDateShort(iso) {
    if (!iso) return "";
    const parts = String(iso).split("-").map(Number);
    if (parts.length !== 3) return String(iso);
    const d = new Date(parts[0], parts[1] - 1, parts[2]);
    return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
  }

  function fmtWeekRange(startIso, endIso) {
    if (!startIso) return "This Week";
    const s = fmtDateShort(startIso);
    const e = endIso ? fmtDateShort(endIso) : "";
    return e ? `${s} – ${e}` : s;
  }

  function cap(s) {
    if (!s) return "";
    return String(s).charAt(0).toUpperCase() + String(s).slice(1);
  }

  function pct(val, target) {
    if (!target || target <= 0) return 0;
    return Math.max(0, Math.min(100, Math.round((Number(val || 0) / Number(target)) * 100)));
  }

  function isApprovedVote(v) {
    return v === true || v === "keep" || v === "approved" || v === "yes" || v === "ok";
  }

  function getWeekdayFromIso(iso) {
    if (!iso) return WEEKDAY_NAMES[new Date().getDay()];
    const parts = String(iso).split("-").map(Number);
    if (parts.length !== 3) return WEEKDAY_NAMES[new Date().getDay()];
    return WEEKDAY_NAMES[new Date(parts[0], parts[1] - 1, parts[2]).getDay()];
  }

  function showToast(message, isError = false) {
    const region = document.getElementById("toast-region");
    if (!region) return;
    const el = document.createElement("div");
    el.className = `toast${isError ? " is-error" : ""}`;
    el.textContent = message;
    region.appendChild(el);
    setTimeout(() => {
      el.style.opacity = "0";
      el.style.transform = "translateY(6px)";
      el.style.transition = "opacity 180ms ease, transform 180ms ease";
      setTimeout(() => el.remove(), 200);
    }, isError ? 3600 : 2400);
  }

  function setGlobalBanner(message, retryFn) {
    const banner = document.getElementById("global-banner");
    if (!banner) return;
    if (!message) {
      banner.hidden = true;
      banner.innerHTML = "";
      return;
    }
    banner.hidden = false;
    banner.innerHTML = `
      <span>${esc(message)}</span>
      <button type="button" class="btn btn-soft" id="banner-retry-btn" style="min-height:36px;padding:0 12px;">Retry</button>
    `;
    const btn = document.getElementById("banner-retry-btn");
    if (btn && retryFn) {
      btn.addEventListener("click", () => {
        setGlobalBanner("");
    if (window.scrollY > 0) {
      window.scrollTo({ top: 0, behavior: "instant" });
    }
        retryFn();
      });
    }
  }

  async function api(method, url, body) {
    const opts = {
      method,
      headers: { Accept: "application/json" },
    };
    if (state.activeProfileId) {
      opts.headers["X-Fond-Profile"] = state.activeProfileId;
    }
    if (body !== undefined) {
      opts.headers["Content-Type"] = "application/json";
      opts.body = JSON.stringify(body);
    }
    const res = await fetch(url, opts);
    const text = await res.text();
    let data = null;
    if (text) {
      try {
        data = JSON.parse(text);
      } catch (_) {
        data = { raw: text };
      }
    }
    if (!res.ok) {
      const msg = (data && (data.error || data.detail || data.message)) || `Request failed (${res.status})`;
      throw new Error(msg);
    }
    return data;
  }

  function normalizeRecipesResponse(res) {
    if (Array.isArray(res)) return res;
    if (res && Array.isArray(res.recipes)) return res.recipes;
    return [];
  }

  function getMembers() {
    if (Array.isArray(state.profiles) && state.profiles.length) {
      return state.profiles.map((p, idx) => ({
        id: p.id,
        name: p.name || cap(p.id),
        initials: p.initials || memberShortInitial(p),
        avatar_color: p.avatar_color || AVATAR_PALETTE[idx % AVATAR_PALETTE.length],
        portion: (p.nutrition && p.nutrition.portion) || 1,
        role: p.role || "member",
      }));
    }
    const raw = (state.ballot && state.ballot.members) || (state.blueprint && state.blueprint.members);
    if (Array.isArray(raw) && raw.length) {
      return raw.map((m, idx) => ({
        id: m.id || String(m.name || "").toLowerCase(),
        name: m.name || cap(m.id || "Member"),
        initials: m.initials || memberShortInitial(m),
        avatar_color: m.avatar_color || AVATAR_PALETTE[idx % AVATAR_PALETTE.length],
        portion: m.portion || 1,
        role: m.role || "member",
      }));
    }
    return [
      { id: "brendan", name: "Brendan", initials: "B", avatar_color: "#c2522d", portion: 1.25, role: "owner" },
      { id: "partner", name: "Partner", initials: "P", avatar_color: "#1f6f54", portion: 0.85, role: "member" },
    ];
  }

  function getActiveProfile() {
    const list = state.profiles || [];
    const found = list.find((p) => p.id === state.activeProfileId);
    if (found) return found;
    if (state.blueprint && state.blueprint.profile && state.blueprint.profile.id === state.activeProfileId) {
      return state.blueprint.profile;
    }
    return list[0] || null;
  }

  function memberShortInitial(member) {
    if (member && member.initials) return String(member.initials).slice(0, 2).toUpperCase();
    const name = (member && member.name) || "";
    const parts = name.trim().split(/\s+/).filter(Boolean);
    if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
    return parts[0] ? parts[0][0].toUpperCase() : "?";
  }

  function ensureValidActiveProfile() {
    const members = getMembers();
    if (!members.length) return;
    if (!members.some((m) => m.id === state.activeProfileId)) {
      state.activeProfileId = members[0].id;
      saveStoredProfileId(state.activeProfileId);
    }
  }

  function syncProfilePillUI() {
    ensureValidActiveProfile();
    const members = getMembers();
    const active = members.find((m) => m.id === state.activeProfileId) || members[0];
    const avatarEl = document.getElementById("profile-pill-avatar");
    const nameEl = document.getElementById("profile-pill-name");
    if (avatarEl && active) {
      avatarEl.textContent = memberShortInitial(active);
      avatarEl.style.background = active.avatar_color || "#c2522d";
    }
    if (nameEl && active) {
      nameEl.textContent = active.name;
    }
  }

  function syncTopbarDayPill() {
    const el = document.getElementById("topbar-day-pill");
    if (!el) return;
    const bp = state.blueprint;
    if (bp && bp.day_number) {
      const total = (bp.config && bp.config.duration_days) || (bp.day_number + (bp.days_remaining || 0)) || 90;
      el.textContent = `Day ${bp.day_number} / ${total}`;
    } else {
      el.textContent = "Blueprint";
    }
  }

  /* ============================================================
     DATA LOADERS
     ============================================================ */

  async function loadProfiles(silent = false) {
    try {
      const res = await api("GET", "/api/profiles");
      if (res && Array.isArray(res.profiles)) {
        state.profiles = res.profiles;
      }
      if (res && Array.isArray(res.programs)) {
        state.availablePrograms = res.programs;
      }
      ensureValidActiveProfile();
      syncProfilePillUI();
      return res;
    } catch (err) {
      if (!silent) {
        showToast(`Could not load profiles: ${err.message}`, true);
      }
      return null;
    }
  }

  async function loadBlueprint(silent = false) {
    try {
      const data = await api("GET", withProfileParam("/api/blueprint"));
      state.blueprint = data;
      if (data && Array.isArray(data.profiles) && data.profiles.length) {
        state.profiles = data.profiles;
      }
      syncTopbarDayPill();
      syncProfilePillUI();
      if (state.activeTab === "today") renderToday();
      return data;
    } catch (err) {
      if (!silent) {
        setGlobalBanner(`Could not load Blueprint status: ${err.message}`, () => loadBlueprint());
      }
      return null;
    }
  }

  async function loadBallot() {
    try {
      const data = await api("GET", "/api/ballot");
      state.ballot = data;
      syncProfilePillUI();
      renderMeals();
      return data;
    } catch (err) {
      setGlobalBanner(`Could not load weekly ballot: ${err.message}`, () => loadBallot());
      const root = document.getElementById("meals-root");
      if (root && !state.ballot) {
        root.innerHTML = `<div class="card empty-state">Unable to load this week's ballot. Check that the Blueprint server is running and try again.</div>`;
      }
      return null;
    }
  }

  async function loadProgram() {
    try {
      const data = await api("GET", withProfileParam("/api/program"));
      state.program = data;
      if (data && Array.isArray(data.available_programs) && data.available_programs.length) {
        state.availablePrograms = data.available_programs;
      }
      if (!state.selectedTrainDay && data && Array.isArray(data.days) && data.days.length) {
        const todayWd = getWeekdayFromIso(state.blueprint && state.blueprint.today);
        const match = data.days.find((d) => String(d.weekday || "").toLowerCase() === todayWd);
        state.selectedTrainDay = match ? match.weekday : data.days[0].weekday;
      }
      renderTrain();
      return data;
    } catch (err) {
      setGlobalBanner(`Could not load training program: ${err.message}`, () => loadProgram());
      const root = document.getElementById("train-root");
      if (root && !state.program) {
        root.innerHTML = `<div class="card empty-state">Unable to load training program.</div>`;
      }
      return null;
    }
  }

  async function switchActiveProfile(profileId, opts = {}) {
    if (!profileId) return;
    state.activeProfileId = profileId;
    saveStoredProfileId(profileId);
    state.selectedTrainDay = null;
    syncProfilePillUI();
    if (!opts.keepSheet) closeSheet();

    const active = getMembers().find((m) => m.id === profileId);
    if (!opts.silent) {
      showToast(`Switched to ${active ? active.name : profileId}`);
    }

    // Refresh profile-scoped data in parallel
    const tasks = [loadBlueprint(true)];
    if (state.activeTab === "train" || state.program) {
      tasks.push(loadProgram());
    }
    if (state.activeTab === "meals" && state.ballot) {
      renderMeals();
    }
    await Promise.all(tasks);
    if (state.activeTab === "today") renderToday();
    if (state.activeTab === "meals" && state.ballot) renderMeals();
  }

  async function loadRecipes(force = false) {
    if (state.recipes && !force) return state.recipes;
    try {
      const res = await api("GET", "/api/recipes");
      state.recipes = normalizeRecipesResponse(res);
      if (state.activeTab === "kitchen") renderKitchen();
      return state.recipes;
    } catch (err) {
      showToast(`Recipes failed to load: ${err.message}`, true);
      return [];
    }
  }

  async function loadPantry(force = false) {
    if (state.pantry && !force) return state.pantry;
    try {
      const res = await api("GET", "/api/pantry");
      state.pantry = res;
      if (state.activeTab === "kitchen") renderKitchen();
      return res;
    } catch (err) {
      showToast(`Pantry failed to load: ${err.message}`, true);
      return null;
    }
  }

  /* ============================================================
     TAB SWITCHING
     ============================================================ */

  function switchTab(tab, opts = {}) {
    if (!VALID_TABS.includes(tab)) tab = "meals";
    state.activeTab = tab;

    if (!opts.skipHash && window.location.hash !== `#${tab}`) {
      try {
        history.replaceState(null, "", `#${tab}`);
      } catch (_) {}
    }

    document.querySelectorAll("[data-tab]").forEach((btn) => {
      const active = btn.dataset.tab === tab;
      btn.classList.toggle("is-active", active);
      if (active) btn.setAttribute("aria-current", "page");
      else btn.removeAttribute("aria-current");
    });

    VALID_TABS.forEach((t) => {
      const panel = document.getElementById(`panel-${t}`);
      if (panel) panel.hidden = t !== tab;
    });

    setGlobalBanner("");
    if (window.scrollY > 0) {
      window.scrollTo({ top: 0, behavior: "instant" });
    }

    if (tab === "meals") {
      if (state.ballot) renderMeals();
      else loadBallot();
    } else if (tab === "today") {
      if (state.blueprint) renderToday();
      loadBlueprint();
    } else if (tab === "train") {
      if (state.program) renderTrain();
      else loadProgram();
    } else if (tab === "kitchen") {
      renderKitchen();
      if (!state.recipes) loadRecipes();
      if (!state.pantry) loadPantry();
    }
  }

  /* ============================================================
     TAB 1: MEALS (WEEKLY BALLOT)
     ============================================================ */

  function getMealMacrosForVoter(meal, voterId) {
    if (meal.member_nutrition && meal.member_nutrition[voterId]) {
      return meal.member_nutrition[voterId];
    }
    const per = meal.per_serving || {};
    const mult = meal.portions && meal.portions[voterId] !== undefined ? Number(meal.portions[voterId]) : 1;
    if (per.kcal === undefined && per.protein === undefined) return null;
    return {
      kcal: Math.round(Number(per.kcal || 0) * mult),
      protein: Math.round(Number(per.protein || 0) * mult),
      carbs: Math.round(Number(per.carbs || 0) * mult),
      fat: Math.round(Number(per.fat || 0) * mult),
    };
  }

  function renderMeals() {
    const root = document.getElementById("meals-root");
    if (!root) return;
    const b = state.ballot;
    if (!b) return;

    const members = getMembers();
    const voter = state.activeProfileId;
    const isFinal = b.status === "finalized";
    const groceryList = Array.isArray(b.grocery_preview) ? b.grocery_preview : [];
    const uncheckedGrocery = groceryList.filter((g) => !g.checked).length;
    const warnings = Array.isArray(b.warnings) ? b.warnings : [];
    const weekly = b.weekly || {};
    const weeklyMembers = weekly.members || {};
    const flexUsed = Number(weekly.flex_used || 0);
    const flexAllowed = Number(weekly.flex_allowed || 2);

    const macroTilesHtml = members
      .map((m) => {
        const stats = weeklyMembers[m.id] || {};
        const isActive = m.id === voter;
        const kcalPct = pct(stats.avg_kcal, stats.target_kcal);
        const proPct = pct(stats.avg_protein, stats.target_protein);
        return `
          <div class="macro-tile${isActive ? " is-active-voter" : ""}">
            <div class="macro-tile-head">
              <span class="macro-tile-name" style="display:inline-flex;align-items:center;gap:6px;">
                <span class="member-dot" style="background:${esc(m.avatar_color || "#c2522d")};" aria-hidden="true"></span>
                ${esc(m.name)}
              </span>
              ${isActive ? `<span class="badge badge-accent">Viewing</span>` : `<span class="muted-sm">Avg / day</span>`}
            </div>
            <div class="macro-pair">
              <div>
                <div class="macro-stat-label">Calories</div>
                <div class="macro-stat-val num">${fmtInt(stats.avg_kcal)} <small>/ ${fmtInt(stats.target_kcal)}</small></div>
                <div class="progress-track"><div class="progress-fill is-accent" style="width:${kcalPct}%"></div></div>
              </div>
              <div>
                <div class="macro-stat-label">Protein</div>
                <div class="macro-stat-val num">${fmtInt(stats.avg_protein)}g <small>/ ${fmtInt(stats.target_protein)}g</small></div>
                <div class="progress-track"><div class="progress-fill" style="width:${proPct}%"></div></div>
              </div>
            </div>
          </div>
        `;
      })
      .join("");

    const flexDotsHtml = Array.from({ length: Math.max(flexAllowed, flexUsed, 2) }, (_, idx) => {
      const used = idx < flexUsed;
      return `<span class="flex-dot${used ? " is-used" : ""}" aria-hidden="true"></span>`;
    }).join("");

    const flexTileHtml = `
      <div class="macro-tile">
        <div class="macro-tile-head">
          <span class="macro-tile-name">80/20 Flex</span>
          <span class="badge ${flexUsed > flexAllowed ? "badge-danger" : "badge-amber"} num">${flexUsed} / ${flexAllowed}</span>
        </div>
        <div class="muted-sm">Date nights &amp; dining out</div>
        <div class="flex-dots" aria-label="${flexUsed} of ${flexAllowed} flex meals used">${flexDotsHtml}</div>
      </div>
    `;

    // Craving matches & pinned cravings
    const cravings = Array.isArray(b.cravings) ? b.cravings : [];
    const slotOptions = [];
    (b.days || []).forEach((d) => {
      (d.meals || []).forEach((m) => {
        if (m.meal === "dinner" || m.meal === "lunch") {
          slotOptions.push({
            value: `${d.date}|${m.meal}`,
            label: `${SHORT_DAYS[String(d.weekday || "").toLowerCase()] || cap(d.weekday)} ${MEAL_LABELS[m.meal] || cap(m.meal)} (${m.title || m.recipe || "Slot"})`,
            isDinner: m.meal === "dinner",
            isFlex: Boolean(m.flex || m.out),
          });
        }
      });
    });
    const defaultSlot = (slotOptions.find((s) => s.isDinner && !s.isFlex) || slotOptions[0] || {}).value || "";

    const cravingResultsHtml =
      state.cravingResults && state.cravingResults.length
        ? `<div class="craving-results">
            ${state.cravingResults
              .slice(0, 5)
              .map(
                (r) => `
              <div class="craving-match">
                <div class="craving-match-top">
                  <div>
                    <div class="craving-match-title">${esc(r.name || r.title || r.id)}</div>
                    <div class="muted-sm num">
                      ${r.kcal ? `${fmtInt(r.kcal)} kcal` : ""}${r.protein || r.protein_g ? ` · ${fmtInt(r.protein || r.protein_g)}g P` : ""}${r.minutes ? ` · ${fmtInt(r.minutes)}m` : ""}${r.cuisine ? ` · ${esc(r.cuisine)}` : ""}
                    </div>
                  </div>
                  <button type="button" class="btn btn-soft" data-open-recipe="${esc(r.id)}" style="min-height:38px;padding:0 10px;font-size:13px;">View</button>
                </div>
                ${
                  slotOptions.length
                    ? `<div class="craving-match-controls">
                        <select class="select" data-craving-slot="${esc(r.id)}" aria-label="Choose meal slot for ${esc(r.name || r.id)}">
                          ${slotOptions
                            .map(
                              (opt) =>
                                `<option value="${esc(opt.value)}"${opt.value === defaultSlot ? " selected" : ""}>${esc(opt.label)}</option>`
                            )
                            .join("")}
                        </select>
                        <button type="button" class="btn btn-primary" data-apply-craving="${esc(r.id)}">Drop In</button>
                      </div>`
                    : ""
                }
              </div>
            `
              )
              .join("")}
          </div>`
        : state.cravingResults && state.cravingResults.length === 0
        ? `<div class="advice-banner" style="margin-top:10px;">No exact recipe match yet — pinned to this week's cravings for <strong>/chef</strong>.</div>`
        : "";

    const pinnedCravingsHtml = cravings.length
      ? `<div class="craving-pins">
          ${cravings
            .slice(-6)
            .map((c) => `<span class="badge">${esc(cap(c.member || ""))}: ${esc(c.text)}</span>`)
            .join("")}
        </div>`
      : "";

    // Day cards
    const daysHtml = (b.days || [])
      .map((day) => {
        const wdLower = String(day.weekday || "").toLowerCase();
        const isTraining = day.day_type === "training";
        const dayTot = (day.totals && day.totals[voter]) || {};
        const dayKcalPct = pct(dayTot.kcal, dayTot.target_kcal);
        const workout = day.workout || null;

        const mealsHtml = (day.meals || [])
          .map((m) => {
            const slotLabel = MEAL_LABELS[m.meal] || cap(m.meal);
            const title = m.title || m.out || m.recipe || "Planned meal";
            const macros = getMealMacrosForVoter(m, voter);
            const votes = m.votes || {};
            const myApproved = isApprovedVote(votes[voter]);

            const voterPillsHtml = members
              .map((mem) => {
                const ok = isApprovedVote(votes[mem.id]);
                const styleAttr = ok
                  ? ` style="border-color:${esc(mem.avatar_color || "#1f6f54")};"`
                  : "";
                return `<span class="vote-pill${ok ? " is-approved" : ""}"${styleAttr} title="${esc(mem.name)}: ${ok ? "Approved" : "Pending"}"><span class="member-dot" style="background:${esc(mem.avatar_color || "#c2522d")};width:6px;height:6px;margin-right:3px;" aria-hidden="true"></span>${esc(memberShortInitial(mem))} ${ok ? "✓" : "·"}</span>`;
              })
              .join("");

            const badges = [];
            if (m.flex || m.kind === "out" || m.out) {
              badges.push(`<span class="badge badge-amber">Flex / Out</span>`);
            } else if (m.leftovers || m.kind === "leftovers") {
              badges.push(`<span class="badge">Leftovers</span>`);
            } else if (m.autopilot) {
              badges.push(`<span class="badge badge-pine">Autopilot</span>`);
            }
            if (m.minutes && !m.leftovers && m.kind !== "out") {
              badges.push(`<span class="badge num">Cook ${fmtInt(m.minutes)}m</span>`);
            }
            if (m.cuisine) {
              badges.push(`<span class="badge">${esc(cap(m.cuisine))}</span>`);
            }
            if (macros && (macros.kcal || macros.protein)) {
              badges.push(`<span class="badge num">${fmtInt(macros.kcal)} kcal · ${fmtInt(macros.protein)}g P</span>`);
            }

            return `
              <div class="meal-row">
                <div class="meal-top">
                  <div>
                    <div class="meal-slot-label">${esc(slotLabel)}</div>
                    <h4 class="meal-title">${esc(title)}</h4>
                  </div>
                  <div class="meal-votes">${voterPillsHtml}</div>
                </div>
                ${badges.length ? `<div class="meal-meta-row">${badges.join("")}</div>` : ""}
                ${m.why ? `<p class="meal-why">${esc(m.why)}</p>` : ""}
                <div class="meal-actions">
                  <button type="button" class="btn ${myApproved ? "btn-kept" : "btn-soft"}" data-vote-keep data-date="${esc(day.date)}" data-meal="${esc(m.meal)}">
                    ${myApproved ? "✓ Kept" : "Keep"}
                  </button>
                  <button type="button" class="btn" data-open-swap data-date="${esc(day.date)}" data-meal="${esc(m.meal)}">
                    Swap
                  </button>
                  ${
                    m.recipe
                      ? `<button type="button" class="btn btn-soft" data-open-recipe="${esc(m.recipe)}">Recipe</button>`
                      : ""
                  }
                </div>
              </div>
            `;
          })
          .join("");

        return `
          <article class="card day-card">
            <header class="day-card-head">
              <div class="day-card-head-top">
                <div class="day-title-group">
                  <span class="day-weekday">${esc(cap(day.weekday || day.label || ""))}</span>
                  <span class="day-date num">${esc(fmtDateShort(day.date))}</span>
                </div>
                <div class="day-badges">
                  <span class="badge ${isTraining ? "badge-pine" : ""}">${isTraining ? "Lift Day · Higher Carbs" : "Rest / Zone 2"}</span>
                  ${
                    workout && workout.title
                      ? `<button type="button" class="day-workout-link" data-jump-train="${esc(wdLower)}">${esc(workout.title)}</button>`
                      : ""
                  }
                </div>
              </div>
              ${
                dayTot.kcal !== undefined || dayTot.protein !== undefined
                  ? `<div class="day-macro-bar num">
                      <span><strong>${fmtInt(dayTot.kcal)}</strong> / ${fmtInt(dayTot.target_kcal)} kcal · <strong>${fmtInt(dayTot.protein)}g</strong> / ${fmtInt(dayTot.target_protein)}g P</span>
                      <div class="day-macro-progress"><div class="progress-track"><div class="progress-fill" style="width:${dayKcalPct}%"></div></div></div>
                    </div>`
                  : ""
              }
            </header>
            <div class="meal-list">${mealsHtml}</div>
          </article>
        `;
      })
      .join("");

    root.innerHTML = `
      <div class="stack">
        <section class="card">
          <div class="week-head">
            <div>
              <p class="kicker">Weekly Household Ballot</p>
              <h1 class="section-title num">${esc(fmtWeekRange(b.start, b.end))}</h1>
              <div class="week-head-meta">
                <span class="badge ${isFinal ? "badge-pine" : "badge-amber"}">${isFinal ? "Finalized" : "Draft"}</span>
                ${b.shop ? `<span class="badge num">Shop ${esc(fmtDateShort(b.shop))}</span>` : ""}
                ${
                  warnings.length
                    ? `<button type="button" class="badge badge-amber" id="open-warnings-btn" style="cursor:pointer;">${warnings.length} Note${warnings.length === 1 ? "" : "s"}</button>`
                    : ""
                }
              </div>
            </div>
          </div>

          <div class="macro-grid">
            ${macroTilesHtml}
            ${flexTileHtml}
          </div>

          <div class="action-strip">
            <button type="button" class="btn ${isFinal ? "btn-pine" : "btn-primary"}" id="btn-finalize-week">
              ${isFinal ? "Rebuild Week" : "Finalize & Build Week"}
            </button>
            <button type="button" class="btn" id="btn-grocery-sheet">
              <span>Grocery List (<span class="num">${uncheckedGrocery}</span>)</span>
            </button>
            <button type="button" class="btn btn-soft" id="btn-calendar-sheet">Calendar (.ics)</button>
            <button type="button" class="btn ${state.redraftArmed ? "btn-danger-soft" : "btn-soft"}" id="btn-redraft-week">
              ${state.redraftArmed ? "Tap Again to Re-draft" : "Re-draft"}
            </button>
          </div>
        </section>

        <section class="card card-tight">
          <p class="kicker">Craving Bar</p>
          <form id="craving-form" class="craving-form">
            <label for="craving-input" class="sr-only">Craving something this week?</label>
            <input
              id="craving-input"
              class="input"
              type="text"
              placeholder="Craving something this week? (tacos, salmon, pad thai…)"
              value="${esc(state.cravingQuery)}"
              autocomplete="off"
            >
            <button type="submit" class="btn btn-ink">Find</button>
          </form>
          ${cravingResultsHtml}
          ${pinnedCravingsHtml}
        </section>

        ${daysHtml || `<div class="card empty-state">No days in this ballot yet. Tap Re-draft to generate the week.</div>`}
      </div>
    `;
  }

  async function handleKeepVote(date, meal) {
    if (!state.ballot) return;
    try {
      const updated = await api("POST", `/api/ballot/${encodeURIComponent(state.ballot.start)}/vote`, {
        date,
        meal,
        member: state.activeProfileId,
        action: "keep",
      });
      state.ballot = updated.ballot || updated;
      renderMeals();
      showToast("Vote saved");
    } catch (err) {
      showToast(err.message, true);
    }
  }

  async function handleBallotVote(payload, successMsg) {
    if (!state.ballot) return;
    try {
      const updated = await api("POST", `/api/ballot/${encodeURIComponent(state.ballot.start)}/vote`, {
        member: state.activeProfileId,
        ...payload,
      });
      state.ballot = updated.ballot || updated;
      closeSheet();
      renderMeals();
      showToast(successMsg || "Meal updated");
    } catch (err) {
      showToast(err.message, true);
    }
  }

  async function handleFinalizeBallot(btn) {
    if (!state.ballot) return;
    if (btn) btn.disabled = true;
    try {
      const res = await api("POST", `/api/ballot/${encodeURIComponent(state.ballot.start)}/finalize`, {});
      if (res && res.ballot) state.ballot = res.ballot;
      else await loadBallot();
      renderMeals();
      showToast("Week finalized — grocery list & calendar updated");
    } catch (err) {
      showToast(err.message, true);
    } finally {
      if (btn) btn.disabled = false;
    }
  }

  async function handleRedraftBallot(btn) {
    if (!state.redraftArmed) {
      state.redraftArmed = true;
      renderMeals();
      setTimeout(() => {
        if (state.redraftArmed) {
          state.redraftArmed = false;
          if (state.activeTab === "meals") renderMeals();
        }
      }, 4500);
      return;
    }
    state.redraftArmed = false;
    if (btn) btn.disabled = true;
    try {
      const payload = { force: true };
      if (state.ballot && state.ballot.start) payload.start = state.ballot.start;
      const res = await api("POST", "/api/ballot/draft", payload);
      state.ballot = res.ballot || res;
      state.cravingResults = null;
      renderMeals();
      showToast("Fresh weekly draft generated");
    } catch (err) {
      showToast(err.message, true);
    } finally {
      if (btn) btn.disabled = false;
    }
  }

  async function handleCravingSearch(text) {
    if (!state.ballot) return;
    const clean = text.trim();
    state.cravingQuery = clean;
    if (!clean) {
      state.cravingResults = null;
      renderMeals();
      return;
    }
    try {
      const res = await api("POST", `/api/ballot/${encodeURIComponent(state.ballot.start)}/craving`, {
        member: state.activeProfileId,
        text: clean,
      });
      if (res && res.ballot) state.ballot = res.ballot;
      state.cravingResults = Array.isArray(res && res.matches) ? res.matches : [];
      renderMeals();
    } catch (err) {
      showToast(err.message, true);
    }
  }

  async function handleApplyCraving(recipeId) {
    if (!state.ballot) return;
    const sel = document.querySelector(`[data-craving-slot="${CSS.escape(recipeId)}"]`);
    if (!sel || !sel.value) return;
    const [date, meal] = sel.value.split("|");
    try {
      const res = await api("POST", `/api/ballot/${encodeURIComponent(state.ballot.start)}/craving`, {
        member: state.activeProfileId,
        text: state.cravingQuery || recipeId,
        date,
        meal,
        apply_recipe_id: recipeId,
      });
      if (res && res.ballot) state.ballot = res.ballot;
      state.cravingResults = null;
      state.cravingQuery = "";
      renderMeals();
      showToast("Craving added to the week");
    } catch (err) {
      showToast(err.message, true);
    }
  }

  /* ============================================================
     TAB 2: TODAY (90-DAY BLUEPRINT COCKPIT)
     ============================================================ */

  function renderWeightSparkline(history) {
    const pts = (history || [])
      .filter((h) => h && h.weight_lb !== null && h.weight_lb !== undefined && !Number.isNaN(Number(h.weight_lb)))
      .map((h) => ({ date: h.date, w: Number(h.weight_lb) }));

    if (pts.length === 0) {
      return `<div class="empty-state" style="padding:18px 8px;">Log your morning weight above to start your 7-day rolling trend.</div>`;
    }

    const W = 420;
    const H = 112;
    const padX = 14;
    const padY = 18;

    const weights = pts.map((p) => p.w);
    const minW = Math.min(...weights);
    const maxW = Math.max(...weights);
    const span = Math.max(maxW - minW, 1.5);
    const lo = minW - span * 0.15;
    const hi = maxW + span * 0.15;

    const coords = pts.map((p, i) => {
      const x = pts.length === 1 ? W / 2 : padX + (i / (pts.length - 1)) * (W - padX * 2);
      const y = H - padY - ((p.w - lo) / (hi - lo)) * (H - padY * 2);
      return { x: Number(x.toFixed(1)), y: Number(y.toFixed(1)), ...p };
    });

    const polyline = coords.map((c) => `${c.x},${c.y}`).join(" ");
    const areaPath =
      coords.length > 1
        ? `M ${coords[0].x},${H - padY + 6} L ${coords.map((c) => `${c.x},${c.y}`).join(" L ")} L ${coords[coords.length - 1].x},${H - padY + 6} Z`
        : "";
    const last = coords[coords.length - 1];

    return `
      <svg class="sparkline-svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="Recent body weight trend">
        <line x1="${padX}" y1="${padY}" x2="${W - padX}" y2="${padY}" stroke="rgba(28,25,23,0.08)" stroke-dasharray="3 4" />
        <line x1="${padX}" y1="${H - padY}" x2="${W - padX}" y2="${H - padY}" stroke="rgba(28,25,23,0.08)" stroke-dasharray="3 4" />
        ${areaPath ? `<path d="${areaPath}" fill="rgba(31,111,84,0.09)" />` : ""}
        ${coords.length > 1 ? `<polyline fill="none" stroke="#1f6f54" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" points="${polyline}" />` : ""}
        ${coords
          .map(
            (c, i) =>
              `<circle cx="${c.x}" cy="${c.y}" r="${i === coords.length - 1 ? 4.5 : 2.5}" fill="${i === coords.length - 1 ? "#c2522d" : "#1f6f54"}" />`
          )
          .join("")}
      </svg>
      <div style="display:flex;justify-content:space-between;font-size:12px;color:var(--ink-muted);margin-top:4px;" class="num">
        <span>${esc(fmtDateShort(pts[0].date))} · ${fmtNum(pts[0].w, 1)} lb</span>
        <span>Range ${fmtNum(minW, 1)}–${fmtNum(maxW, 1)} lb</span>
        <span>${esc(fmtDateShort(last.date))} · ${fmtNum(last.w, 1)} lb</span>
      </div>
    `;
  }

  function formatCutAlert(alert) {
    if (typeof alert === "string") return alert;
    if (!alert || typeof alert !== "object") return "";
    const name = alert.name || alert.exercise_name || alert.exercise_id || "Lift";
    const msg = alert.message || alert.cue || (alert.drop_pct ? `down ${alert.drop_pct}% vs baseline` : "regression detected");
    return `${name}: ${msg}`;
  }

  function renderToday() {
    const root = document.getElementById("today-root");
    if (!root) return;
    const bp = state.blueprint;
    if (!bp) return;

    const checkin = bp.today_checkin || {};
    const score = bp.today_score || { completed: 0, total: 5, pillars: [] };
    const trend = bp.weight_trend || {};
    const workout = bp.today_workout || null;
    const alerts = Array.isArray(bp.cut_safety_alerts) ? bp.cut_safety_alerts : [];
    const totalDays = (bp.config && bp.config.duration_days) || (bp.day_number + (bp.days_remaining || 0)) || 90;
    const progressPct = Math.max(0, Math.min(100, Number(bp.progress_pct || 0)));

    const trendHistory =
      Array.isArray(trend.history) && trend.history.length
        ? trend.history
        : (bp.recent_checkins || [])
            .filter((c) => c && c.weight_lb != null)
            .slice()
            .reverse();

    const statusLower = String(trend.status || "collecting").toLowerCase();
    let statusBadgeClass = "";
    let statusLabel = cap(statusLower.replace(/_/g, " "));
    let adviceClass = "";
    if (statusLower.includes("track") || statusLower === "good" || statusLower === "ok") {
      statusBadgeClass = "badge-pine";
      adviceClass = "is-pine";
      statusLabel = "On Track";
    } else if (statusLower.includes("stall") || statusLower.includes("slow")) {
      statusBadgeClass = "badge-amber";
      adviceClass = "is-amber";
      statusLabel = "Stalled";
    } else if (statusLower.includes("fast")) {
      statusBadgeClass = "badge-amber";
      adviceClass = "is-amber";
      statusLabel = "Too Fast";
    } else if (statusLower.includes("collect")) {
      statusLabel = "Collecting";
    }

    const deltaSign = Number(trend.weekly_delta_lb || 0) > 0 ? "+" : "";
    const deltaText =
      trend.weekly_delta_lb !== null && trend.weekly_delta_lb !== undefined
        ? `${deltaSign}${fmtNum(trend.weekly_delta_lb, 1)} lb (${deltaSign}${fmtNum(trend.weekly_delta_pct, 2)}%)`
        : "—";

    const pillarsHtml = (score.pillars || [])
      .map(
        (p) => `
        <div class="pillar-item${p.done ? " is-done" : ""}">
          <div class="pillar-left">
            <span class="pillar-check" aria-hidden="true">${p.done ? "✓" : ""}</span>
            <div>
              <div class="pillar-label">${esc(p.label)}</div>
              ${p.target ? `<div class="pillar-target">${esc(p.target)}</div>` : ""}
            </div>
          </div>
          <div class="pillar-val num">${esc(p.value || (p.done ? "Done" : "—"))}</div>
        </div>
      `
      )
      .join("");

    const alertsHtml = alerts.length
      ? `
        <section class="card alert-card span-full">
          <p class="kicker" style="color:var(--danger);">Cut-Safety Strength Alert</p>
          <h2 class="card-title" style="margin-top:2px;">&gt;10% lift drop detected — protect muscle mass</h2>
          <ul class="alert-list">
            ${alerts.map((a) => `<li>${esc(formatCutAlert(a))}</li>`).join("")}
          </ul>
        </section>
      `
      : "";

    const activeProf = bp.profile || getActiveProfile();
    const profName = (activeProf && activeProf.name) || "Blueprint";
    const profPhase = (bp.config && bp.config.phase) ? cap(bp.config.phase) : "";
    const creatineG = (bp.config && bp.config.goals && bp.config.goals.creatine_g != null) ? bp.config.goals.creatine_g : 5;

    root.innerHTML = `
      <div class="today-grid">
        <section class="card span-full">
          <div class="hero-top">
            <div>
              <p class="kicker">${esc(profName)}${profPhase ? ` · ${esc(profPhase)}` : ""} · ${esc(fmtDateShort(bp.today))}</p>
              <h1 class="day-counter num">Day ${fmtInt(bp.day_number, "1")} <span class="muted" style="font-weight:500;font-size:18px;">of ${fmtInt(totalDays, "90")}</span></h1>
              <div class="week-head-meta">
                <span class="badge num">${fmtInt(bp.days_remaining, "0")} days left</span>
                ${
                  workout && workout.title
                    ? `<button type="button" class="day-workout-link" data-jump-train="${esc(String(workout.weekday || "").toLowerCase())}">Today: ${esc(workout.title)}${workout.minutes ? ` (${fmtInt(workout.minutes)}m)` : ""}</button>`
                    : ""
                }
              </div>
            </div>
            <div class="score-pill num">
              <span class="score-pill-num">${fmtInt(score.completed, "0")} / ${fmtInt(score.total, "5")}</span>
              <span class="score-pill-sub">Pillars</span>
            </div>
          </div>

          <div class="progress-track" style="margin-top:14px;">
            <div class="progress-fill" style="width:${progressPct}%"></div>
          </div>

          <div class="pillar-list">${pillarsHtml}</div>
        </section>

        ${alertsHtml}

        <section class="card">
          <p class="kicker">Daily Check-In</p>
          <h2 class="card-title" style="margin-top:2px;">Log Today's Numbers</h2>
          <form id="checkin-form">
            <div class="checkin-inputs">
              <div class="field">
                <label for="ci-weight">Morning Weight (lb)</label>
                <input id="ci-weight" name="weight_lb" class="input num" type="number" step="0.1" inputmode="decimal" placeholder="185.0" value="${checkin.weight_lb != null ? esc(checkin.weight_lb) : ""}">
              </div>
              <div class="field">
                <label for="ci-sleep">Sleep (hours)</label>
                <input id="ci-sleep" name="sleep_hours" class="input num" type="number" step="0.25" min="0" max="24" inputmode="decimal" placeholder="7.5" value="${checkin.sleep_hours != null ? esc(checkin.sleep_hours) : ""}">
              </div>
              <div class="field field-full">
                <label for="ci-steps">Steps</label>
                <div class="steps-row">
                  <input id="ci-steps" name="steps" class="input num" type="number" step="100" min="0" inputmode="numeric" placeholder="9000" value="${checkin.steps != null ? esc(checkin.steps) : ""}">
                  <button type="button" class="btn btn-soft num" id="btn-steps-plus2k">+2k</button>
                </div>
              </div>
            </div>

            <div class="toggle-pills">
              <button type="button" class="toggle-pill${checkin.creatine ? " is-on" : ""}" data-ci-toggle="creatine" aria-pressed="${checkin.creatine ? "true" : "false"}">
                ${checkin.creatine ? "✓" : "○"} Creatine ${esc(creatineG)}g
              </button>
              <button type="button" class="toggle-pill${checkin.workout_done ? " is-on" : ""}" data-ci-toggle="workout_done" aria-pressed="${checkin.workout_done ? "true" : "false"}">
                ${checkin.workout_done ? "✓" : "○"} Workout Done
              </button>
              <button type="button" class="toggle-pill${checkin.zone2_done ? " is-on" : ""}" data-ci-toggle="zone2_done" aria-pressed="${checkin.zone2_done ? "true" : "false"}">
                ${checkin.zone2_done ? "✓" : "○"} Zone 2
              </button>
            </div>

            <div class="field" style="margin-top:12px;">
              <label for="ci-notes">Notes (optional)</label>
              <input id="ci-notes" name="notes" class="input" type="text" placeholder="Energy, hunger, soreness…" value="${esc(checkin.notes || "")}">
            </div>

            <button type="submit" class="btn btn-primary btn-block" id="btn-save-checkin" style="margin-top:12px;">Save Check-In</button>
          </form>
        </section>

        <section class="card">
          <div class="week-head">
            <div>
              <p class="kicker">Auto-Recalibration</p>
              <h2 class="card-title" style="margin-top:2px;">Weight Trend</h2>
            </div>
            <span class="badge ${statusBadgeClass}">${esc(statusLabel)}</span>
          </div>

          <div class="sparkline-wrap">
            ${renderWeightSparkline(trendHistory)}
          </div>

          <div class="trend-stats num">
            <div class="trend-stat">
              <div class="trend-stat-label">7d Avg</div>
              <div class="trend-stat-val">${trend.avg_7d_lb != null ? `${fmtNum(trend.avg_7d_lb, 1)} lb` : "—"}</div>
            </div>
            <div class="trend-stat">
              <div class="trend-stat-label">Prior 7d</div>
              <div class="trend-stat-val">${trend.prev_7d_lb != null ? `${fmtNum(trend.prev_7d_lb, 1)} lb` : "—"}</div>
            </div>
            <div class="trend-stat">
              <div class="trend-stat-label">Weekly Δ</div>
              <div class="trend-stat-val" style="font-size:14px;">${esc(deltaText)}</div>
            </div>
          </div>

          ${
            trend.advice
              ? `<div class="advice-banner ${adviceClass}">${esc(trend.advice)}</div>`
              : ""
          }
        </section>
      </div>
    `;
  }

  async function handleSaveCheckin(form) {
    const btn = document.getElementById("btn-save-checkin");
    if (btn) btn.disabled = true;

    const payload = {
      profile_id: state.activeProfileId,
      date: (state.blueprint && state.blueprint.today) || undefined,
      creatine: form.querySelector('[data-ci-toggle="creatine"]')?.classList.contains("is-on") || false,
      workout_done: form.querySelector('[data-ci-toggle="workout_done"]')?.classList.contains("is-on") || false,
      zone2_done: form.querySelector('[data-ci-toggle="zone2_done"]')?.classList.contains("is-on") || false,
      notes: (form.querySelector("#ci-notes")?.value || "").trim(),
    };

    const wRaw = form.querySelector("#ci-weight")?.value.trim();
    if (wRaw !== "" && !Number.isNaN(Number(wRaw))) payload.weight_lb = Number(wRaw);

    const sRaw = form.querySelector("#ci-steps")?.value.trim();
    if (sRaw !== "" && !Number.isNaN(Number(sRaw))) payload.steps = Math.round(Number(sRaw));

    const slRaw = form.querySelector("#ci-sleep")?.value.trim();
    if (slRaw !== "" && !Number.isNaN(Number(slRaw))) payload.sleep_hours = Number(slRaw);

    try {
      const res = await api("POST", withProfileParam("/api/checkins"), payload);
      state.blueprint = (res && res.blueprint) || res;
      syncTopbarDayPill();
      renderToday();
      showToast("Check-in saved");
    } catch (err) {
      showToast(err.message, true);
    } finally {
      if (btn) btn.disabled = false;
    }
  }

  /* ============================================================
     TAB 3: TRAIN (4-DAY PROGRESSIVE OVERLOAD + PELOTON)
     ============================================================ */

  function buildPrefillReps(ex) {
    const prog = ex.progression || {};
    const sets = Number(ex.sets || prog.target_sets || 3);
    if (Array.isArray(prog.recommended_reps) && prog.recommended_reps.length) {
      return prog.recommended_reps.join(",");
    }
    if (typeof prog.recommended_reps === "string" && prog.recommended_reps.trim()) {
      return prog.recommended_reps.trim();
    }
    const repVal = Number(prog.recommended_reps || ex.rep_min || 10);
    return Array.from({ length: Math.max(1, sets) }, () => repVal).join(",");
  }

  function formatLastReps(lastReps) {
    if (Array.isArray(lastReps) && lastReps.length) return lastReps.join(", ");
    if (typeof lastReps === "string" && lastReps.trim()) return lastReps.trim();
    return "";
  }

  function renderTrain() {
    const root = document.getElementById("train-root");
    if (!root) return;
    const prog = state.program;
    if (!prog) return;

    const days = Array.isArray(prog.days) ? prog.days : [];
    const alerts = Array.isArray(prog.cut_safety_alerts) ? prog.cut_safety_alerts : [];

    let selected = days.find((d) => String(d.weekday).toLowerCase() === String(state.selectedTrainDay || "").toLowerCase());
    if (!selected && days.length) {
      selected = days[0];
      state.selectedTrainDay = selected.weekday;
    }

    const stripHtml = days
      .map((d) => {
        const wd = String(d.weekday || "").toLowerCase();
        const isSelected = selected && String(selected.weekday).toLowerCase() === wd;
        const kindLower = String(d.kind || "").toLowerCase();
        const isStrength = kindLower.includes("strength") || kindLower.includes("lift") || (d.exercises && d.exercises.length > 0);
        const isZone2 = kindLower.includes("zone") || kindLower.includes("cardio") || kindLower.includes("ride");
        const shortLabel = isStrength
          ? (d.title || "").replace(/strength/i, "").trim().slice(0, 8) || "Lift"
          : isZone2
          ? "Zone 2"
          : "Rest";
        return `
          <button type="button" class="day-pill${isSelected ? " is-selected" : ""}" data-train-day="${esc(wd)}">
            <span class="day-pill-wd">${esc(SHORT_DAYS[wd] || cap(wd).slice(0, 3))}</span>
            <span class="day-pill-short">${esc(shortLabel)}</span>
            <span class="day-pill-dot${isStrength ? " is-strength" : isZone2 ? " is-zone2" : ""}" aria-hidden="true"></span>
          </button>
        `;
      })
      .join("");

    const alertsHtml = alerts.length
      ? `
        <section class="card alert-card">
          <p class="kicker" style="color:var(--danger);">Cut-Safety Alerts</p>
          <ul class="alert-list">
            ${alerts.map((a) => `<li>${esc(formatCutAlert(a))}</li>`).join("")}
          </ul>
        </section>
      `
      : "";

    let dayContentHtml = "";
    if (selected) {
      const fallbackPlayer = selected.day_id
        ? `/player/${encodeURIComponent(selected.day_id)}.html?profile=${encodeURIComponent(state.activeProfileId)}&program=${encodeURIComponent(prog.program_id || "")}`
        : "";
      const playerUrl = selected.player_url || fallbackPlayer;
      const pelotonUrl = selected.peloton_url || (playerUrl ? `${playerUrl}${playerUrl.includes("?") ? "&" : "?"}mode=peloton` : "");
      const exercises = Array.isArray(selected.exercises) ? selected.exercises : [];

      const headerCard = `
        <section class="card">
          <div class="week-head">
            <div>
              <p class="kicker">${esc(prog.name || "Training Program")} · ${esc(cap(selected.weekday))}</p>
              <h1 class="section-title">${esc(selected.title || "Training Day")}</h1>
            </div>
            <div class="day-badges">
              ${selected.minutes ? `<span class="badge num">${fmtInt(selected.minutes)} min</span>` : ""}
              ${selected.optional ? `<span class="badge">Optional</span>` : ""}
            </div>
          </div>

          ${
            playerUrl
              ? `<div class="train-actions">
                  <a class="btn btn-pine" href="${esc(playerUrl)}" target="_blank" rel="noopener">Open Follow-Along Player</a>
                  <a class="btn btn-ink" href="${esc(pelotonUrl)}" target="_blank" rel="noopener">Peloton Screen Mode</a>
                </div>`
              : ""
          }
        </section>
      `;

      const exerciseCards = exercises.length
        ? exercises
            .map((ex) => {
              const p = ex.progression || {};
              const status = String(p.status || "new").toLowerCase();
              let badgeClass = "";
              let badgeText = "New";
              if (status === "ready_to_increase") {
                badgeClass = "badge-amber";
                const inc = p.increment_lb ? `+${fmtNum(p.increment_lb, 1)} lb` : "Bump";
                badgeText = `Ready to ${inc}`;
              } else if (status === "building") {
                badgeClass = "badge-pine";
                badgeText = "Building";
              } else if (status === "regression_alert") {
                badgeClass = "badge-danger";
                badgeText = "Cut Alert";
              }

              const lastRepsText = formatLastReps(p.last_reps);
              const lastLine =
                p.last_weight_lb != null || lastRepsText
                  ? `Last: ${p.last_weight_lb != null ? `${fmtNum(p.last_weight_lb, 1)} lb` : "BW"}${lastRepsText ? ` · ${lastRepsText}` : ""}${p.last_date ? ` (${fmtDateShort(p.last_date)})` : ""}`
                  : "No sessions logged yet";

              const prefillWeight =
                p.recommended_weight_lb != null
                  ? p.recommended_weight_lb
                  : p.last_weight_lb != null
                  ? p.last_weight_lb
                  : "";
              const prefillReps = buildPrefillReps(ex);

              return `
                <article class="card exercise-card">
                  <div class="exercise-head">
                    <div>
                      <h3 class="exercise-name">${esc(ex.name || ex.id)}</h3>
                      <div class="exercise-presc num">
                        ${fmtInt(ex.sets || p.target_sets || 3)} sets × ${fmtInt(ex.rep_min || 8)}–${fmtInt(ex.rep_max || 12)} reps · ${esc(lastLine)}
                      </div>
                    </div>
                    <span class="badge ${badgeClass}">${esc(badgeText)}</span>
                  </div>
                  ${p.cue ? `<p class="exercise-cue">${esc(p.cue)}</p>` : ""}
                  <form class="lift-form" data-lift-form="${esc(ex.id)}">
                    <div class="field">
                      <label for="w-${esc(ex.id)}">Weight (lb)</label>
                      <input id="w-${esc(ex.id)}" name="weight_lb" class="input num" type="number" step="0.5" min="0" inputmode="decimal" value="${esc(prefillWeight)}" required>
                    </div>
                    <div class="field">
                      <label for="r-${esc(ex.id)}">Reps per set</label>
                      <input id="r-${esc(ex.id)}" name="reps" class="input num" type="text" placeholder="10,10,10,10" value="${esc(prefillReps)}" required>
                    </div>
                    <button type="submit" class="btn btn-primary">Log Set</button>
                  </form>
                </article>
              `;
            })
            .join("")
        : `
          <section class="card">
            <h3 class="card-title">${String(selected.kind || "").toLowerCase().includes("zone") ? "Zone 2 Aerobic Conditioning" : "Active Recovery & Steps"}</h3>
            <p class="muted" style="margin:6px 0 0;">
              ${
                String(selected.kind || "").toLowerCase().includes("zone")
                  ? "Hold conversational Zone 2 pace (60–70% max HR, nose-breathing test) on Peloton or incline walk. Log Zone 2 on the Today tab when done."
                  : "Rest day — hit 8–10k steps, stay on protein target, and sleep 7–9 hours to lock in strength gains."
              }
            </p>
          </section>
        `;

      dayContentHtml = headerCard + exerciseCards;
    }

    root.innerHTML = `
      <div class="stack">
        <div class="day-strip" role="tablist" aria-label="Training week">${stripHtml}</div>
        ${alertsHtml}
        ${dayContentHtml || `<div class="card empty-state">No training schedule loaded.</div>`}
      </div>
    `;
  }

  async function handleLogLift(form) {
    const exerciseId = form.dataset.liftForm;
    const weightRaw = form.querySelector('input[name="weight_lb"]')?.value.trim();
    const repsRaw = form.querySelector('input[name="reps"]')?.value.trim();
    const submitBtn = form.querySelector('button[type="submit"]');

    const weight = Number(weightRaw);
    if (Number.isNaN(weight) || weight < 0) {
      showToast("Enter a valid weight (0 or higher)", true);
      return;
    }
    const parsedReps = (repsRaw || "")
      .split(/[\s,]+/)
      .map((s) => s.trim())
      .filter(Boolean)
      .map(Number);
    if (!parsedReps.length || parsedReps.some((n) => !Number.isInteger(n) || n <= 0)) {
      showToast("Enter comma-separated positive reps (e.g. 10,10,10,10)", true);
      return;
    }

    if (submitBtn) submitBtn.disabled = true;
    try {
      const res = await api("POST", withProfileParam("/api/lifts"), {
        profile_id: state.activeProfileId,
        exercise_id: exerciseId,
        weight_lb: weight,
        reps: parsedReps.join(","),
      });
      if (res && res.program) state.program = res.program;
      else await loadProgram();
      renderTrain();
      showToast("Lift logged — overload updated");
    } catch (err) {
      showToast(err.message, true);
    } finally {
      if (submitBtn) submitBtn.disabled = false;
    }
  }

  /* ============================================================
     TAB 4: KITCHEN (RECIPES & PANTRY)
     ============================================================ */

  function filterRecipes(list) {
    const q = state.recipeQuery.trim().toLowerCase();
    const chip = state.recipeChip;
    return (list || []).filter((r) => {
      if (q) {
        const hay = [r.name, r.cuisine, r.protein_type, ...(r.meals || [])].filter(Boolean).join(" ").toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (chip === "high_protein" && Number(r.protein || 0) < 45) return false;
      if (chip === "quick" && Number(r.minutes || 999) > 25) return false;
      if (chip === "dinner" && !(r.meals || []).includes("dinner")) return false;
      if (chip === "lunch" && !(r.meals || []).includes("lunch")) return false;
      if (chip === "breakfast" && !(r.meals || []).includes("breakfast")) return false;
      if (chip === "autopilot" && !r.is_autopilot) return false;
      return true;
    });
  }

  function renderRecipeGridMarkup(recipes) {
    const filtered = filterRecipes(recipes);
    if (state.recipes === null) {
      return `<div class="card empty-state">Loading recipe library…</div>`;
    }
    if (!filtered.length) {
      return `<div class="card empty-state">No recipes match "${esc(state.recipeQuery)}".</div>`;
    }
    return `<div class="recipe-grid">
      ${filtered
        .map((r) => {
          const pShare = r.pantry_share != null ? Math.round(Number(r.pantry_share) * (Number(r.pantry_share) <= 1 ? 100 : 1)) : null;
          return `
            <button type="button" class="card recipe-card" data-open-recipe="${esc(r.id)}">
              <div class="recipe-card-top">
                <span class="recipe-card-name">${esc(r.name)}</span>
                ${r.is_autopilot ? `<span class="badge badge-pine">Autopilot</span>` : ""}
              </div>
              <div class="meal-meta-row num">
                <span class="badge badge-accent">${fmtInt(r.protein)}g P</span>
                <span class="badge">${fmtInt(r.kcal)} kcal</span>
                ${r.minutes ? `<span class="badge">${fmtInt(r.minutes)}m</span>` : ""}
                ${r.cuisine ? `<span class="badge">${esc(cap(r.cuisine))}</span>` : ""}
                ${pShare !== null ? `<span class="badge badge-pine">${pShare}% in house</span>` : ""}
                ${r.rating ? `<span class="badge">★ ${fmtNum(r.rating, 1)}</span>` : ""}
              </div>
            </button>
          `;
        })
        .join("")}
    </div>`;
  }

  function renderKitchen() {
    const root = document.getElementById("kitchen-root");
    if (!root) return;

    const recipes = state.recipes || [];
    const pantry = state.pantry || { lots: [], out: [], summary: { total: 0, expiring_soon: 0 } };
    const expiringCount = Number((pantry.summary && pantry.summary.expiring_soon) || 0);
    const isRecipes = state.kitchenSubtab === "recipes";

    const chips = [
      { id: "all", label: "All" },
      { id: "high_protein", label: "High Protein 45g+" },
      { id: "quick", label: "Quick ≤25m" },
      { id: "dinner", label: "Dinner" },
      { id: "lunch", label: "Lunch" },
      { id: "breakfast", label: "Breakfast" },
      { id: "autopilot", label: "Autopilot" },
    ];

    let bodyHtml = "";
    if (isRecipes) {
      bodyHtml = `
        <div class="card card-tight stack-sm">
          <label for="recipe-search-input" class="sr-only">Search recipes</label>
          <input id="recipe-search-input" class="input" type="search" placeholder="Search ${recipes.length || 38} recipes by name, protein, or cuisine…" value="${esc(state.recipeQuery)}">
          <div class="chip-row" role="group" aria-label="Recipe filters">
            ${chips
              .map(
                (c) =>
                  `<button type="button" class="chip${state.recipeChip === c.id ? " is-active" : ""}" data-recipe-chip="${esc(c.id)}">${esc(c.label)}</button>`
              )
              .join("")}
          </div>
        </div>

        <div id="recipe-grid-wrap">${renderRecipeGridMarkup(recipes)}</div>
      `;
    } else {
      const lots = Array.isArray(pantry.lots) ? pantry.lots : [];
      const outItems = Array.isArray(pantry.out) ? pantry.out : [];
      const expiringLots = lots.filter((l) => {
        const st = String(l.status || "").toLowerCase();
        return st.includes("expir") || st.includes("soon") || st.includes("urgent") || st.includes("today");
      });
      const otherLots = lots.filter((l) => !expiringLots.includes(l));

      const previewHtml = state.pantryPreview
        ? `
          <div class="intake-preview">
            <div style="font-weight:700;color:var(--pine);">Preview (${(state.pantryPreview.entries || []).length} items detected)</div>
            <ul class="intake-preview-list">
              ${(state.pantryPreview.entries || [])
                .map((e) => {
                  if (typeof e === "string") return `<li>${esc(e)}</li>`;
                  const label = e.name || e.item || e.raw || JSON.stringify(e);
                  const qty = e.amount_text || e.amount || "";
                  const store = e.storage ? ` · ${e.storage}` : "";
                  return `<li><strong>${esc(label)}</strong>${qty ? ` (${esc(qty)})` : ""}${esc(store)}</li>`;
                })
                .join("")}
            </ul>
            <div style="display:flex;gap:8px;flex-wrap:wrap;">
              <button type="button" class="btn btn-pine" id="btn-pantry-apply">Apply to Pantry</button>
              <button type="button" class="btn btn-soft" id="btn-pantry-clear-preview">Clear</button>
            </div>
          </div>
        `
        : "";

      const renderLotRow = (l, highlight = false) => `
        <div class="pantry-lot-row">
          <div>
            <div style="font-weight:650;">${esc(l.name || l.item)}</div>
            <div class="muted-sm num">${esc(l.amount_text || "")}${l.storage ? ` · ${esc(cap(l.storage))}` : ""}</div>
          </div>
          <div class="day-badges">
            ${l.use_by ? `<span class="badge ${highlight ? "badge-amber" : ""} num">Use by ${esc(fmtDateShort(l.use_by))}</span>` : ""}
          </div>
        </div>
      `;

      bodyHtml = `
        <div class="pantry-summary num">
          <div class="pantry-stat">
            <div class="trend-stat-label">In House</div>
            <div class="trend-stat-val">${fmtInt((pantry.summary && pantry.summary.total) ?? lots.length)}</div>
          </div>
          <div class="pantry-stat">
            <div class="trend-stat-label">Use Soon</div>
            <div class="trend-stat-val" style="color:${expiringCount > 0 ? "var(--amber)" : "inherit"}">${fmtInt(expiringCount)}</div>
          </div>
          <div class="pantry-stat">
            <div class="trend-stat-label">Out Staples</div>
            <div class="trend-stat-val">${fmtInt(outItems.length)}</div>
          </div>
        </div>

        <section class="card">
          <p class="kicker">Quick Add</p>
          <h2 class="card-title" style="margin-top:2px;">Paste Shopping List or Pantry Items</h2>
          <form id="pantry-intake-form" class="stack-sm" style="margin-top:10px;">
            <label for="pantry-intake-text" class="sr-only">Items to add</label>
            <textarea id="pantry-intake-text" class="textarea" placeholder="e.g. chicken breast 2 lb, greek yogurt 32 oz, spinach 5 oz, jasmine rice">${esc(state.pantryIntakeText)}</textarea>
            <div style="display:flex;gap:8px;flex-wrap:wrap;">
              <select id="pantry-intake-storage" class="select" style="flex:1 1 130px;" aria-label="Storage location">
                <option value=""${state.pantryIntakeStorage === "" ? " selected" : ""}>Storage: Auto</option>
                <option value="fridge"${state.pantryIntakeStorage === "fridge" ? " selected" : ""}>Fridge</option>
                <option value="freezer"${state.pantryIntakeStorage === "freezer" ? " selected" : ""}>Freezer</option>
                <option value="pantry"${state.pantryIntakeStorage === "pantry" ? " selected" : ""}>Pantry</option>
              </select>
              <button type="submit" class="btn btn-ink" id="btn-pantry-preview" style="flex:1 1 140px;">Preview Items</button>
            </div>
          </form>
          ${previewHtml}
        </section>

        ${
          expiringLots.length
            ? `<section class="card" style="border-color:var(--amber-border);">
                <p class="kicker" style="color:var(--amber);">Priority — Use Soon</p>
                <div style="margin-top:10px;">${expiringLots.map((l) => renderLotRow(l, true)).join("")}</div>
              </section>`
            : ""
        }

        <section class="card">
          <p class="kicker">Pantry Inventory</p>
          <div style="margin-top:10px;">
            ${
              otherLots.length
                ? otherLots.map((l) => renderLotRow(l, false)).join("")
                : lots.length
                ? `<div class="muted-sm">All current lots are listed in Use Soon above.</div>`
                : `<div class="empty-state">No lots logged in the pantry yet.</div>`
            }
          </div>
        </section>

        ${
          outItems.length
            ? `<section class="card">
                <p class="kicker">Marked Out of Stock</p>
                <div class="meal-meta-row" style="margin-top:10px;">
                  ${outItems.map((o) => `<span class="badge">${esc(typeof o === "string" ? o : o.name || o.item)}</span>`).join("")}
                </div>
              </section>`
            : ""
        }
      `;
    }

    root.innerHTML = `
      <div class="stack">
        <div class="segmented" role="tablist" aria-label="Kitchen sections">
          <button type="button" class="seg-btn${isRecipes ? " is-active" : ""}" data-kitchen-sub="recipes" aria-selected="${isRecipes}">
            <span>Recipes (<span class="num">${recipes.length || 38}</span>)</span>
          </button>
          <button type="button" class="seg-btn${!isRecipes ? " is-active" : ""}" data-kitchen-sub="pantry" aria-selected="${!isRecipes}">
            Pantry ${expiringCount > 0 ? `<span class="badge badge-amber num">${expiringCount} soon</span>` : ""}
          </button>
        </div>
        ${bodyHtml}
      </div>
    `;
  }

  async function handlePantryIntake(apply) {
    const text = state.pantryIntakeText.trim();
    if (!text) {
      showToast("Paste at least one food item first", true);
      return;
    }
    const payload = { text, apply: Boolean(apply) };
    if (state.pantryIntakeStorage) payload.storage = state.pantryIntakeStorage;

    try {
      const res = await api("POST", "/api/pantry/intake", payload);
      if (apply) {
        state.pantryPreview = null;
        state.pantryIntakeText = "";
        if (res && res.pantry) state.pantry = res.pantry;
        else await loadPantry(true);
        renderKitchen();
        showToast("Added to pantry");
      } else {
        state.pantryPreview = res;
        renderKitchen();
      }
    } catch (err) {
      showToast(err.message, true);
    }
  }

  /* ============================================================
     BOTTOM SHEETS (SWAP, RECIPE DETAIL, GROCERY, CALENDAR, WARNINGS)
     ============================================================ */

  function openSheet(kicker, title, bodyHtml, type) {
    state.sheet = { type };
    const backdrop = document.getElementById("sheet-backdrop");
    const kickerEl = document.getElementById("sheet-kicker");
    const titleEl = document.getElementById("sheet-title");
    const bodyEl = document.getElementById("sheet-body");

    if (kicker) {
      kickerEl.textContent = kicker;
      kickerEl.hidden = false;
    } else {
      kickerEl.hidden = true;
    }
    titleEl.textContent = title;
    bodyEl.innerHTML = bodyHtml;
    backdrop.hidden = false;
    document.body.classList.add("sheet-open");
  }

  function closeSheet() {
    const backdrop = document.getElementById("sheet-backdrop");
    if (backdrop) backdrop.hidden = true;
    document.body.classList.remove("sheet-open");
    state.sheet = null;
  }

  async function openSwapSheet(date, mealSlot) {
    if (!state.ballot) return;
    const day = (state.ballot.days || []).find((d) => d.date === date);
    const slot = day && (day.meals || []).find((m) => m.meal === mealSlot);
    if (!day || !slot) return;

    state.swapSearch = "";
    state.flexNote = slot.out || "";
    renderSwapSheetContent(day, slot);

    if (!state.recipes) {
      await loadRecipes();
      if (state.sheet && state.sheet.type === "swap") {
        renderSwapSheetContent(day, slot);
      }
    }
  }

  function renderSwapSheetContent(day, slot) {
    const alts = Array.isArray(slot.alternatives) ? slot.alternatives : [];
    const q = state.swapSearch.trim().toLowerCase();
    const allRecipes = state.recipes || [];
    const searchMatches = q
      ? allRecipes
          .filter((r) => [r.name, r.cuisine, r.protein_type].filter(Boolean).join(" ").toLowerCase().includes(q))
          .slice(0, 12)
      : [];

    const renderOption = (r, isAlt) => {
      const pShare = r.pantry_share != null ? Math.round(Number(r.pantry_share) * (Number(r.pantry_share) <= 1 ? 100 : 1)) : null;
      const proteinVal = r.protein_g ?? r.protein;
      return `
        <button type="button" class="swap-option" data-commit-swap="${esc(r.id)}" data-date="${esc(day.date)}" data-meal="${esc(slot.meal)}">
          <div class="swap-option-top">
            <span class="swap-option-name">${esc(r.name || r.id)}</span>
            ${r.minutes ? `<span class="badge num">${fmtInt(r.minutes)}m</span>` : ""}
          </div>
          <div class="meal-meta-row num">
            ${proteinVal != null ? `<span class="badge badge-accent">${fmtInt(proteinVal)}g P</span>` : ""}
            ${r.kcal != null ? `<span class="badge">${fmtInt(r.kcal)} kcal</span>` : ""}
            ${r.cuisine ? `<span class="badge">${esc(cap(r.cuisine))}</span>` : ""}
            ${pShare !== null ? `<span class="badge badge-pine">${pShare}% in house</span>` : ""}
          </div>
          ${isAlt && r.why ? `<div class="muted-sm">${esc(r.why)}</div>` : ""}
        </button>
      `;
    };

    const html = `
      <div class="stack-sm">
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          <input id="swap-flex-input" class="input" type="text" placeholder="Flex / date night note (optional)" value="${esc(state.flexNote)}" style="flex:1 1 180px;">
          <button type="button" class="btn btn-soft" data-commit-flex data-date="${esc(day.date)}" data-meal="${esc(slot.meal)}" style="border-color:var(--amber-border);color:var(--amber);background:var(--amber-soft);">Make Flex / Out</button>
        </div>
        <button type="button" class="btn btn-soft btn-block" data-commit-leftovers data-date="${esc(day.date)}" data-meal="${esc(slot.meal)}">Use Leftovers Instead</button>
      </div>

      <div class="field">
        <label for="swap-search-input">Search all recipes</label>
        <input id="swap-search-input" class="input" type="search" placeholder="Filter by dish, protein, or cuisine…" value="${esc(state.swapSearch)}">
      </div>

      <div class="stack-sm" id="swap-options-list">
        ${
          q
            ? searchMatches.length
              ? `<p class="kicker">Matching Recipes (${searchMatches.length})</p>${searchMatches.map((r) => renderOption(r, false)).join("")}`
              : `<div class="empty-state">No recipes match "${esc(q)}".</div>`
            : alts.length
            ? `<p class="kicker">Top Ranked Swaps for This Slot</p>${alts.map((r) => renderOption(r, true)).join("")}`
            : allRecipes.length
            ? `<p class="kicker">All Recipes</p>${allRecipes.slice(0, 12).map((r) => renderOption(r, false)).join("")}`
            : `<div class="empty-state">Loading recipe options…</div>`
        }
      </div>
    `;

    openSheet(
      `${cap(day.weekday)} · ${MEAL_LABELS[slot.meal] || cap(slot.meal)}`,
      `Swap ${slot.title || slot.recipe || "Meal"}`,
      html,
      "swap"
    );

    const searchInput = document.getElementById("swap-search-input");
    if (searchInput) {
      searchInput.addEventListener("input", (e) => {
        state.swapSearch = e.target.value;
        const listEl = document.getElementById("swap-options-list");
        if (!listEl) return;
        const term = state.swapSearch.trim().toLowerCase();
        const matches = term
          ? (state.recipes || [])
              .filter((r) => [r.name, r.cuisine, r.protein_type].filter(Boolean).join(" ").toLowerCase().includes(term))
              .slice(0, 15)
          : [];
        listEl.innerHTML = term
          ? matches.length
            ? `<p class="kicker">Matching Recipes (${matches.length})</p>${matches.map((r) => renderOption(r, false)).join("")}`
            : `<div class="empty-state">No recipes match "${esc(term)}".</div>`
          : alts.length
          ? `<p class="kicker">Top Ranked Swaps for This Slot</p>${alts.map((r) => renderOption(r, true)).join("")}`
          : `<p class="kicker">All Recipes</p>${(state.recipes || []).slice(0, 12).map((r) => renderOption(r, false)).join("")}`;
      });
    }
    const flexInput = document.getElementById("swap-flex-input");
    if (flexInput) {
      flexInput.addEventListener("input", (e) => {
        state.flexNote = e.target.value;
      });
    }
  }

  async function openRecipeSheet(recipeId) {
    let list = state.recipes;
    if (!list) {
      openSheet("Recipe", "Loading…", `<div class="empty-state">Fetching recipe details…</div>`, "recipe");
      list = await loadRecipes();
    }
    const r = (list || []).find((x) => x.id === recipeId);
    if (!r) {
      openSheet("Recipe", recipeId, `<div class="empty-state">Recipe details not found in library.</div>`, "recipe");
      return;
    }

    const ingredients = Array.isArray(r.ingredients) ? r.ingredients : [];
    const steps = Array.isArray(r.steps) ? r.steps : [];

    const slotOptions = [];
    if (state.ballot && Array.isArray(state.ballot.days)) {
      state.ballot.days.forEach((d) => {
        (d.meals || []).forEach((m) => {
          slotOptions.push({
            value: `${d.date}|${m.meal}`,
            label: `${SHORT_DAYS[String(d.weekday || "").toLowerCase()] || cap(d.weekday)} · ${MEAL_LABELS[m.meal] || cap(m.meal)} (${m.title || m.recipe || ""})`,
          });
        });
      });
    }

    const html = `
      <div class="meal-meta-row num">
        ${r.minutes ? `<span class="badge">${fmtInt(r.minutes)} min</span>` : ""}
        ${r.cuisine ? `<span class="badge">${esc(cap(r.cuisine))}</span>` : ""}
        ${r.protein_type ? `<span class="badge">${esc(cap(r.protein_type))}</span>` : ""}
        ${r.is_autopilot ? `<span class="badge badge-pine">Autopilot</span>` : ""}
      </div>

      <div class="recipe-macro-strip num">
        <div class="recipe-macro-cell"><strong>${fmtInt(r.kcal)}</strong><span>kcal</span></div>
        <div class="recipe-macro-cell"><strong>${fmtInt(r.protein)}g</strong><span>protein</span></div>
        <div class="recipe-macro-cell"><strong>${fmtInt(r.carbs)}g</strong><span>carbs</span></div>
        <div class="recipe-macro-cell"><strong>${fmtInt(r.fat)}g</strong><span>fat</span></div>
        <div class="recipe-macro-cell"><strong>${fmtInt(r.fiber)}g</strong><span>fiber</span></div>
      </div>

      ${
        slotOptions.length
          ? `<div class="card card-tight" style="background:var(--surface-subtle);box-shadow:none;">
              <p class="kicker">Add to This Week's Ballot</p>
              <div class="craving-match-controls" style="margin-top:8px;">
                <select id="recipe-add-slot" class="select" aria-label="Choose ballot slot">
                  ${slotOptions.map((o) => `<option value="${esc(o.value)}">${esc(o.label)}</option>`).join("")}
                </select>
                <button type="button" class="btn btn-primary" data-recipe-add-ballot="${esc(r.id)}">Add to Slot</button>
              </div>
            </div>`
          : ""
      }

      ${
        ingredients.length
          ? `<div>
              <p class="kicker">Ingredients (per base recipe)</p>
              <ul class="recipe-list">
                ${ingredients
                  .map((ing) => {
                    if (typeof ing === "string") return `<li>${esc(ing)}</li>`;
                    const name = ing.name || ing.item || "";
                    const amt = ing.amount_text || (ing.amount != null ? `${ing.amount} ${ing.unit || ""}`.trim() : "");
                    return `<li>${amt ? `<strong class="num">${esc(amt)}</strong> ` : ""}${esc(name)}</li>`;
                  })
                  .join("")}
              </ul>
            </div>`
          : ""
      }

      ${
        steps.length
          ? `<div>
              <p class="kicker">Steps</p>
              <ol class="recipe-list">
                ${steps.map((s) => `<li>${esc(typeof s === "string" ? s : s.text || "")}</li>`).join("")}
              </ol>
            </div>`
          : ""
      }
    `;

    openSheet("Recipe", r.name || r.id, html, "recipe");
  }

  function openGrocerySheet() {
    if (!state.ballot) return;
    const items = Array.isArray(state.ballot.grocery_preview) ? state.ballot.grocery_preview : [];
    const total = items.length;
    const checkedCount = items.filter((i) => i.checked).length;

    const bySection = new Map();
    items.forEach((item) => {
      const sec = item.section || "other";
      if (!bySection.has(sec)) bySection.set(sec, []);
      bySection.get(sec).push(item);
    });

    const sectionsHtml =
      total === 0
        ? `<div class="empty-state">Everything for this week is already in the house!</div>`
        : Array.from(bySection.entries())
            .map(([sec, rows]) => {
              const title = sec.replace(/[-_]/g, " ");
              return `
                <div>
                  <div class="grocery-section-title">${esc(title)}</div>
                  <div class="stack-sm">
                    ${rows
                      .map((g) => {
                        const key = g.item || g.name || g.text;
                        return `
                          <label class="grocery-row${g.checked ? " is-checked" : ""}">
                            <input type="checkbox" class="grocery-checkbox" data-grocery-item="${esc(key)}" ${g.checked ? "checked" : ""}>
                            <span class="grocery-text">${esc(g.text || g.name || g.item)}</span>
                          </label>
                        `;
                      })
                      .join("")}
                  </div>
                </div>
              `;
            })
            .join("");

    const html = `
      <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;">
        <span class="muted-sm num"><strong style="color:var(--ink);">${checkedCount}</strong> of ${total} checked off</span>
        <button type="button" class="btn btn-soft" id="btn-copy-grocery" style="min-height:38px;">Copy Remaining</button>
      </div>
      ${sectionsHtml}
    `;

    openSheet(fmtWeekRange(state.ballot.start, state.ballot.end), "Grocery List", html, "grocery");
  }

  async function handleGroceryToggle(itemKey, checked) {
    if (!state.ballot) return;
    try {
      const res = await api("POST", `/api/ballot/${encodeURIComponent(state.ballot.start)}/grocery-check`, {
        item: itemKey,
        checked: Boolean(checked),
      });
      if (res && res.ballot) state.ballot = res.ballot;
      else {
        const entry = (state.ballot.grocery_preview || []).find((g) => (g.item || g.name || g.text) === itemKey);
        if (entry) entry.checked = Boolean(checked);
      }
      renderMeals();
      if (state.sheet && state.sheet.type === "grocery") openGrocerySheet();
    } catch (err) {
      showToast(err.message, true);
    }
  }

  function openCalendarSheet() {
    const calPath = (state.blueprint && state.blueprint.calendar_url) || "/calendar.ics";
    const fullUrl = new URL(calPath, window.location.origin).toString();
    const webcalUrl = fullUrl.replace(/^https?:/, "webcal:");

    const html = `
      <p class="muted" style="margin:0;">
        Subscribe once in Apple Calendar or Google Calendar over Tailnet — workouts, dinners, thaw reminders, and shopping trips stay in sync automatically.
      </p>
      <div class="field">
        <label for="cal-url-input">Live Subscription URL</label>
        <input id="cal-url-input" class="input" type="text" readonly value="${esc(fullUrl)}">
      </div>
      <div class="stack-sm">
        <button type="button" class="btn btn-primary btn-block" id="btn-copy-cal-url" data-copy-url="${esc(fullUrl)}">Copy Subscribe URL</button>
        <a class="btn btn-pine btn-block" href="${esc(webcalUrl)}">Open in Apple Calendar</a>
        <a class="btn btn-soft btn-block" href="${esc(calPath)}" download="fond-blueprint.ics">Download .ics File</a>
      </div>
    `;
    openSheet("Household Calendar", "Subscribe or Download", html, "calendar");
  }

  function openWarningsSheet() {
    const warnings = (state.ballot && state.ballot.warnings) || [];
    const html = warnings.length
      ? `<div class="stack-sm">
          ${warnings
            .map(
              (w) => `
            <div class="advice-banner is-amber" style="margin-top:0;">
              <strong>${esc(w.where || w.rule || "Note")}:</strong> ${esc(w.message || String(w))}
            </div>
          `
            )
            .join("")}
        </div>`
      : `<div class="empty-state">No warnings for this week.</div>`;
    openSheet("Plan Checks", "Ballot Notes", html, "warnings");
  }

  function _programNameById(progId) {
    const match = (state.availablePrograms || []).find((p) => p.id === progId);
    return (match && match.name) || progId || "Default Program";
  }

  async function openProfileSheet() {
    state.profileDeleteArmedId = null;
    if (!state.profiles.length || !state.availablePrograms.length) {
      await loadProfiles(true);
    }
    const profiles = state.profiles || [];
    const rowsHtml = profiles
      .map((p) => {
        const isActive = p.id === state.activeProfileId;
        const nut = p.nutrition || {};
        const targets = nut.targets || {};
        const fit = p.fitness || {};
        const needsSetup = p.setup_complete === false;
        return `
          <div class="profile-row${isActive ? " is-active" : ""}">
            <button type="button" class="profile-row-main" data-switch-profile="${esc(p.id)}">
              <span class="profile-avatar profile-avatar-lg" style="background:${esc(p.avatar_color || "#c2522d")};">${esc(memberShortInitial(p))}</span>
              <span class="profile-row-copy">
                <span class="profile-row-name">
                  ${esc(p.name)}
                  ${isActive ? `<span class="badge badge-accent">Active</span>` : ""}
                  ${needsSetup ? `<span class="badge badge-amber">Set Up</span>` : ""}
                </span>
                <span class="profile-row-meta num">
                  ${fmtInt(targets.kcal)} kcal · ${fmtInt(targets.protein)}g P · ${esc(_programNameById(fit.program_id))}
                </span>
              </span>
            </button>
            <button type="button" class="btn btn-soft" data-edit-profile="${esc(p.id)}" style="min-height:38px;padding:0 12px;font-size:13px;">Edit</button>
          </div>
        `;
      })
      .join("");

    const html = `
      <p class="muted-sm" style="margin:0;">
        Switch profiles to view your own 90-day check-ins, workouts, and calorie targets. Weekly meals and groceries stay shared across the household.
      </p>
      <div class="profile-list">${rowsHtml}</div>
      <button type="button" class="btn btn-primary btn-block" id="btn-add-profile">+ Add Household Member</button>
    `;
    openSheet("Household", "Profile & Household", html, "profiles");
  }

  async function openProfileEditorSheet(profileId = null) {
    state.profileDeleteArmedId = null;
    if (!state.availablePrograms.length) {
      await loadProfiles(true);
    }
    const isNew = !profileId;
    const existing = isNew ? null : (state.profiles || []).find((p) => p.id === profileId);
    const programs = state.availablePrograms.length
      ? state.availablePrograms
      : [
          { id: "shred-upper-lower-4day", name: "4-Day Upper/Lower Progressive Overload + Zone 2" },
          { id: "pilates-sculpt-peloton-4day", name: "4-Day Pilates, Sculpt & Peloton" },
        ];

    const nut = (existing && existing.nutrition) || {};
    const baseT = nut.targets || {};
    const trainT = nut.training_day_targets || {};
    const restT = nut.rest_day_targets || {};
    const bpSec = (existing && existing.blueprint) || {};
    const fitSec = (existing && existing.fitness) || {};

    const selectedColor =
      (existing && existing.avatar_color) ||
      AVATAR_PALETTE[(state.profiles || []).length % AVATAR_PALETTE.length];
    const selectedProgram = fitSec.program_id || (isNew ? "pilates-sculpt-peloton-4day" : programs[0].id);
    const selectedPhase = bpSec.phase || "cut";
    const canDelete = !isNew && (state.profiles || []).length > 1;

    const swatchesHtml = AVATAR_PALETTE.map(
      (hex) => `
        <button
          type="button"
          class="color-swatch${hex.toLowerCase() === String(selectedColor).toLowerCase() ? " is-selected" : ""}"
          data-color-swatch="${esc(hex)}"
          style="background:${esc(hex)};"
          aria-label="Color ${esc(hex)}"
          aria-pressed="${hex.toLowerCase() === String(selectedColor).toLowerCase() ? "true" : "false"}"
        ></button>
      `
    ).join("");

    const html = `
      <form id="profile-editor-form" data-profile-id="${esc(profileId || "")}" class="stack-sm">
        <input type="hidden" name="avatar_color" id="pf-color" value="${esc(selectedColor)}">

        <div class="field">
          <label for="pf-name">Name</label>
          <input id="pf-name" name="name" class="input" type="text" required placeholder="e.g. Sarah" value="${esc(existing ? existing.name : "")}">
        </div>

        <div class="field">
          <label>Avatar Color</label>
          <div class="color-swatch-row">${swatchesHtml}</div>
        </div>

        <div class="field">
          <label for="pf-program">Workout Program</label>
          <select id="pf-program" name="program_id" class="select">
            ${programs
              .map(
                (prog) =>
                  `<option value="${esc(prog.id)}"${prog.id === selectedProgram ? " selected" : ""}>${esc(prog.name)}</option>`
              )
              .join("")}
          </select>
        </div>

        <div class="form-grid-2">
          <div class="field">
            <label for="pf-phase">Goal Phase</label>
            <select id="pf-phase" name="phase" class="select">
              ${["cut", "recomp", "maintain", "bulk"]
                .map((ph) => `<option value="${ph}"${ph === selectedPhase ? " selected" : ""}>${cap(ph)}</option>`)
                .join("")}
            </select>
          </div>
          <div class="field">
            <label for="pf-portion">Meal Portion (×)</label>
            <input id="pf-portion" name="portion" class="input num" type="number" step="0.05" min="0.25" max="3" value="${esc(nut.portion ?? 1.0)}">
          </div>
        </div>

        <div class="form-grid-2">
          <div class="field">
            <label for="pf-train-kcal">Training Day kcal</label>
            <input id="pf-train-kcal" name="training_kcal" class="input num" type="number" step="25" min="1000" max="6000" value="${esc(trainT.kcal ?? baseT.kcal ?? 2000)}">
          </div>
          <div class="field">
            <label for="pf-rest-kcal">Rest Day kcal</label>
            <input id="pf-rest-kcal" name="rest_kcal" class="input num" type="number" step="25" min="1000" max="6000" value="${esc(restT.kcal ?? baseT.kcal ?? 1800)}">
          </div>
        </div>

        <div class="form-grid-2">
          <div class="field">
            <label for="pf-protein">Daily Protein (g)</label>
            <input id="pf-protein" name="protein" class="input num" type="number" step="5" min="40" max="350" value="${esc(baseT.protein ?? 140)}">
          </div>
          <div class="field">
            <label for="pf-steps">Daily Steps Goal</label>
            <input id="pf-steps" name="steps_daily" class="input num" type="number" step="500" min="2000" max="30000" value="${esc(bpSec.steps_daily ?? 8000)}">
          </div>
        </div>

        <div class="field">
          <label for="pf-avoid">Foods to Avoid (comma-separated, e.g. pork, shellfish)</label>
          <input id="pf-avoid" name="avoid" class="input" type="text" placeholder="pork" value="${esc((nut.avoid || []).join(", "))}">
        </div>

        <div class="field">
          <label for="pf-allergies">Allergies (comma-separated, e.g. peanuts, dairy)</label>
          <input id="pf-allergies" name="allergies" class="input" type="text" placeholder="None" value="${esc((nut.allergies || []).join(", "))}">
        </div>

        <div style="display:flex;gap:8px;margin-top:6px;">
          <button type="button" class="btn btn-soft" id="btn-profile-back" style="flex:0 0 auto;">Back</button>
          <button type="submit" class="btn btn-primary" id="btn-profile-save" style="flex:1;">${isNew ? "Create Profile" : "Save Profile"}</button>
        </div>

        ${
          canDelete
            ? `<button type="button" class="btn btn-danger-soft btn-block" id="btn-profile-delete" data-delete-profile="${esc(profileId)}" style="margin-top:6px;">Remove ${esc(existing.name)} from Household</button>`
            : ""
        }
      </form>
    `;

    openSheet(
      isNew ? "New Member" : "Edit Profile",
      isNew ? "Add Household Member" : `Edit ${existing ? existing.name : profileId}`,
      html,
      "profile-editor"
    );
  }

  async function handleProfileFormSubmit(form) {
    const saveBtn = document.getElementById("btn-profile-save");
    if (saveBtn) saveBtn.disabled = true;

    const existingId = (form.dataset.profileId || "").trim();
    const fd = new FormData(form);
    const name = String(fd.get("name") || "").trim();
    if (!name) {
      showToast("Name is required", true);
      if (saveBtn) saveBtn.disabled = false;
      return;
    }

    const trainKcal = Number(fd.get("training_kcal"));
    const restKcal = Number(fd.get("rest_kcal"));
    const protein = Number(fd.get("protein"));
    const avgKcal = Math.round((trainKcal + restKcal) / 2);

    const payload = {
      name,
      avatar_color: String(fd.get("avatar_color") || AVATAR_PALETTE[0]),
      program_id: String(fd.get("program_id") || ""),
      phase: String(fd.get("phase") || "cut"),
      portion: Number(fd.get("portion") || 1),
      kcal: avgKcal,
      protein,
      training_kcal: trainKcal,
      rest_kcal: restKcal,
      steps_daily: Number(fd.get("steps_daily") || 8000),
      avoid: String(fd.get("avoid") || ""),
      allergies: String(fd.get("allergies") || ""),
      setup_complete: true,
    };

    try {
      const url = existingId
        ? `/api/profiles/${encodeURIComponent(existingId)}`
        : "/api/profiles";
      const method = existingId ? "PATCH" : "POST";
      const res = await api(method, url, payload);
      if (res && Array.isArray(res.profiles)) {
        state.profiles = res.profiles;
      }
      const targetId = (res && res.profile && res.profile.id) || existingId || state.activeProfileId;
      state.activeProfileId = targetId;
      saveStoredProfileId(targetId);
      syncProfilePillUI();
      closeSheet();
      showToast(existingId ? "Profile updated" : `Added ${name}`);

      state.selectedTrainDay = null;
      await Promise.all([loadBlueprint(true), loadBallot(), state.program ? loadProgram() : Promise.resolve()]);
      if (state.activeTab === "today") renderToday();
      if (state.activeTab === "train") loadProgram();
    } catch (err) {
      showToast(err.message, true);
    } finally {
      if (saveBtn) saveBtn.disabled = false;
    }
  }

  async function handleDeleteProfile(profileId, btn) {
    if (state.profileDeleteArmedId !== profileId) {
      state.profileDeleteArmedId = profileId;
      if (btn) btn.textContent = "Tap Again to Confirm Removal";
      return;
    }
    state.profileDeleteArmedId = null;
    if (btn) btn.disabled = true;
    try {
      const res = await api("DELETE", `/api/profiles/${encodeURIComponent(profileId)}`);
      if (res && Array.isArray(res.profiles)) {
        state.profiles = res.profiles;
      }
      ensureValidActiveProfile();
      syncProfilePillUI();
      closeSheet();
      showToast("Profile removed");
      await Promise.all([loadBlueprint(true), loadBallot(), state.program ? loadProgram() : Promise.resolve()]);
      if (state.activeTab === "today") renderToday();
    } catch (err) {
      showToast(err.message, true);
    } finally {
      if (btn) btn.disabled = false;
    }
  }

  async function copyText(text, okMsg) {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
      } else {
        const ta = document.createElement("textarea");
        ta.value = text;
        ta.style.position = "fixed";
        ta.style.opacity = "0";
        document.body.appendChild(ta);
        ta.select();
        document.execCommand("copy");
        ta.remove();
      }
      showToast(okMsg || "Copied");
    } catch (_) {
      showToast("Copy failed — select and copy manually", true);
    }
  }

  /* ============================================================
     EVENT DELEGATION
     ============================================================ */

  function bindEvents() {
    // Tab navigation (desktop & mobile)
    document.addEventListener("click", (e) => {
      const tabBtn = e.target.closest("[data-tab]");
      if (tabBtn) {
        switchTab(tabBtn.dataset.tab);
        return;
      }

      const profilePillBtn = e.target.closest("#profile-pill-btn");
      if (profilePillBtn) {
        openProfileSheet();
        return;
      }

      const switchProfBtn = e.target.closest("[data-switch-profile]");
      if (switchProfBtn) {
        switchActiveProfile(switchProfBtn.dataset.switchProfile);
        return;
      }

      const editProfBtn = e.target.closest("[data-edit-profile]");
      if (editProfBtn) {
        openProfileEditorSheet(editProfBtn.dataset.editProfile);
        return;
      }

      if (e.target.id === "btn-add-profile") {
        openProfileEditorSheet(null);
        return;
      }

      if (e.target.id === "btn-profile-back") {
        openProfileSheet();
        return;
      }

      const swatchBtn = e.target.closest("[data-color-swatch]");
      if (swatchBtn) {
        const hex = swatchBtn.dataset.colorSwatch;
        const hidden = document.getElementById("pf-color");
        if (hidden) hidden.value = hex;
        document.querySelectorAll("[data-color-swatch]").forEach((el) => {
          const sel = el.dataset.colorSwatch === hex;
          el.classList.toggle("is-selected", sel);
          el.setAttribute("aria-pressed", sel ? "true" : "false");
        });
        return;
      }

      const deleteProfBtn = e.target.closest("[data-delete-profile]");
      if (deleteProfBtn) {
        handleDeleteProfile(deleteProfBtn.dataset.deleteProfile, deleteProfBtn);
        return;
      }

      const keepBtn = e.target.closest("[data-vote-keep]");
      if (keepBtn) {
        handleKeepVote(keepBtn.dataset.date, keepBtn.dataset.meal);
        return;
      }

      const swapBtn = e.target.closest("[data-open-swap]");
      if (swapBtn) {
        openSwapSheet(swapBtn.dataset.date, swapBtn.dataset.meal);
        return;
      }

      const recipeBtn = e.target.closest("[data-open-recipe]");
      if (recipeBtn) {
        openRecipeSheet(recipeBtn.dataset.openRecipe);
        return;
      }

      const commitSwap = e.target.closest("[data-commit-swap]");
      if (commitSwap) {
        handleBallotVote(
          {
            date: commitSwap.dataset.date,
            meal: commitSwap.dataset.meal,
            action: "swap",
            recipe: commitSwap.dataset.commitSwap,
          },
          "Swapped meal"
        );
        return;
      }

      const commitFlex = e.target.closest("[data-commit-flex]");
      if (commitFlex) {
        handleBallotVote(
          {
            date: commitFlex.dataset.date,
            meal: commitFlex.dataset.meal,
            action: "flex",
            out: state.flexNote.trim() || "Flex / Date night",
          },
          "Marked as Flex / Out"
        );
        return;
      }

      const commitLeftovers = e.target.closest("[data-commit-leftovers]");
      if (commitLeftovers) {
        handleBallotVote(
          {
            date: commitLeftovers.dataset.date,
            meal: commitLeftovers.dataset.meal,
            action: "leftovers",
            leftovers: true,
          },
          "Switched to leftovers"
        );
        return;
      }

      const applyCraving = e.target.closest("[data-apply-craving]");
      if (applyCraving) {
        handleApplyCraving(applyCraving.dataset.applyCraving);
        return;
      }

      const addRecipeBallot = e.target.closest("[data-recipe-add-ballot]");
      if (addRecipeBallot) {
        const sel = document.getElementById("recipe-add-slot");
        if (sel && sel.value) {
          const [date, meal] = sel.value.split("|");
          handleBallotVote(
            { date, meal, action: "swap", recipe: addRecipeBallot.dataset.recipeAddBallot },
            "Added recipe to ballot"
          );
        }
        return;
      }

      const jumpTrain = e.target.closest("[data-jump-train]");
      if (jumpTrain) {
        state.selectedTrainDay = jumpTrain.dataset.jumpTrain;
        switchTab("train");
        return;
      }

      const trainDayBtn = e.target.closest("[data-train-day]");
      if (trainDayBtn) {
        state.selectedTrainDay = trainDayBtn.dataset.trainDay;
        renderTrain();
        return;
      }

      const ciToggle = e.target.closest("[data-ci-toggle]");
      if (ciToggle) {
        const on = !ciToggle.classList.contains("is-on");
        ciToggle.classList.toggle("is-on", on);
        ciToggle.setAttribute("aria-pressed", on ? "true" : "false");
        const label = ciToggle.textContent.replace(/^[✓○]\s*/, "");
        ciToggle.textContent = `${on ? "✓" : "○"} ${label}`;
        return;
      }

      if (e.target.id === "btn-steps-plus2k") {
        const inp = document.getElementById("ci-steps");
        if (inp) {
          const cur = Number(inp.value || 0);
          inp.value = String((Number.isNaN(cur) ? 0 : cur) + 2000);
        }
        return;
      }

      if (e.target.id === "btn-finalize-week") {
        handleFinalizeBallot(e.target);
        return;
      }

      if (e.target.id === "btn-redraft-week") {
        handleRedraftBallot(e.target);
        return;
      }

      if (e.target.id === "btn-grocery-sheet") {
        openGrocerySheet();
        return;
      }

      if (e.target.id === "btn-calendar-sheet") {
        openCalendarSheet();
        return;
      }

      if (e.target.id === "open-warnings-btn") {
        openWarningsSheet();
        return;
      }

      if (e.target.id === "btn-copy-cal-url") {
        copyText(e.target.dataset.copyUrl, "Calendar URL copied");
        return;
      }

      if (e.target.id === "btn-copy-grocery") {
        const remaining = ((state.ballot && state.ballot.grocery_preview) || [])
          .filter((g) => !g.checked)
          .map((g) => `- ${g.text || g.name || g.item}`);
        if (!remaining.length) {
          showToast("All items are checked off");
        } else {
          copyText(remaining.join("\n"), `Copied ${remaining.length} items`);
        }
        return;
      }

      const kitchenSub = e.target.closest("[data-kitchen-sub]");
      if (kitchenSub) {
        state.kitchenSubtab = kitchenSub.dataset.kitchenSub;
        renderKitchen();
        if (state.kitchenSubtab === "pantry" && !state.pantry) loadPantry();
        if (state.kitchenSubtab === "recipes" && !state.recipes) loadRecipes();
        return;
      }

      const chipBtn = e.target.closest("[data-recipe-chip]");
      if (chipBtn) {
        state.recipeChip = chipBtn.dataset.recipeChip;
        renderKitchen();
        return;
      }

      if (e.target.id === "btn-pantry-apply") {
        handlePantryIntake(true);
        return;
      }

      if (e.target.id === "btn-pantry-clear-preview") {
        state.pantryPreview = null;
        renderKitchen();
        return;
      }

      if (e.target.closest("#sheet-close") || e.target.id === "sheet-backdrop") {
        closeSheet();
      }
    });

    // Inputs & Checkboxes
    document.addEventListener("input", (e) => {
      if (e.target.id === "recipe-search-input") {
        state.recipeQuery = e.target.value;
        const wrap = document.getElementById("recipe-grid-wrap");
        if (wrap) {
          wrap.innerHTML = renderRecipeGridMarkup(state.recipes || []);
        } else {
          renderKitchen();
        }
      } else if (e.target.id === "pantry-intake-text") {
        state.pantryIntakeText = e.target.value;
      }
    });

    document.addEventListener("change", (e) => {
      if (e.target.matches("[data-grocery-item]")) {
        handleGroceryToggle(e.target.dataset.groceryItem, e.target.checked);
      } else if (e.target.id === "pantry-intake-storage") {
        state.pantryIntakeStorage = e.target.value;
      }
    });

    // Form submissions
    document.addEventListener("submit", (e) => {
      if (e.target.id === "craving-form") {
        e.preventDefault();
        const inp = document.getElementById("craving-input");
        handleCravingSearch(inp ? inp.value : "");
      } else if (e.target.id === "checkin-form") {
        e.preventDefault();
        handleSaveCheckin(e.target);
      } else if (e.target.matches("[data-lift-form]")) {
        e.preventDefault();
        handleLogLift(e.target);
      } else if (e.target.id === "pantry-intake-form") {
        e.preventDefault();
        handlePantryIntake(false);
      } else if (e.target.id === "profile-editor-form") {
        e.preventDefault();
        handleProfileFormSubmit(e.target);
      }
    });

    // Escape closes modal
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && state.sheet) {
        closeSheet();
      }
    });

    // Hash change
    window.addEventListener("hashchange", () => {
      const hashTab = window.location.hash.replace(/^#/, "");
      if (VALID_TABS.includes(hashTab) && hashTab !== state.activeTab) {
        switchTab(hashTab, { skipHash: true });
      }
    });
  }

  /* ============================================================
     BOOT
     ============================================================ */

  async function init() {
    bindEvents();
    const hashTab = window.location.hash.replace(/^#/, "");
    const initialTab = VALID_TABS.includes(hashTab) ? hashTab : "meals";
    await loadProfiles(true);
    switchTab(initialTab, { skipHash: true });

    // Always fetch blueprint in background so topbar Day X/90 & calendar URL are live immediately
    loadBlueprint(true);
    if (initialTab !== "meals") {
      loadBallot();
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
