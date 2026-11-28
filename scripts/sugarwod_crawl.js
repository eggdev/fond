// Pull every scheduled workout of every track of your gym from SugarWOD.
//
// SugarWOD has no login a script can use (the session cookie is hidden from
// scripts and the login form has a robot check). So this file runs inside the
// browser, in a tab that is already signed in.
//
// How to use it:
//   1. Sign in at https://app.sugarwod.com and open Workouts > Calendar.
//   2. Open the browser console, paste this whole file and press Enter.
//   3. Wait for "sugarwod crawl finished". The browser then saves one file,
//      sugarwod-raw.json.
//   4. Move that file to data/sources/sugarwod-catalyst/raw/sugarwod-raw.json
//      and build the source again:
//        python3 -I scripts/build_sugarwod_source.py
//
// It only reads. It asks for one week of one track at a time, four requests
// at once, with a short pause between requests. It does not read results,
// comments or anything about other members.

(async () => {
    const FIRST_WEEK = new Date(Date.UTC(2013, 0, 7)); // a Monday
    const WEEKS_AHEAD = 30;

    const csrfSource = performance
        .getEntriesByType("resource")
        .map((e) => e.name)
        .find((n) => n.includes("_csrf="));
    if (!csrfSource) {
        throw new Error("Open the workout calendar first, then run this again.");
    }
    const csrf = new URL(csrfSource).searchParams.get("_csrf");

    const get = async (path) => {
        const url = path + (path.includes("?") ? "&" : "?") + "_csrf=" + csrf;
        for (let attempt = 0; attempt < 4; attempt++) {
            try {
                const r = await fetch(url, {
                    credentials: "include",
                    headers: { "x-requested-with": "XMLHttpRequest", accept: "application/json" },
                });
                if (r.status === 200) {
                    return { path, status: 200, fetchedAt: new Date().toISOString(), response: await r.json() };
                }
                if (attempt === 3) {
                    return { path, status: r.status, text: (await r.text()).slice(0, 300) };
                }
            } catch (e) {
                if (attempt === 3) return { path, status: -1, text: String(e) };
            }
            await new Promise((done) => setTimeout(done, 1500 * (attempt + 1)));
        }
    };

    const aux = {};
    const auxPaths = {
        tracks: "/api/affiliates/tracks",
        movements: "/public/api/v1/movements/",
        barbelllifts: "/api/affiliates/barbelllifts",
        resulttypes: "/api/resulttypes",
        scorecalctypes: "/api/score-calc-types",
        sortTypes: "/api/scoreboard-sort-types",
    };
    for (const [name, path] of Object.entries(auxPaths)) aux[name] = await get(path);
    const tracks = aux.tracks.response.data;

    const weeks = [];
    const day = new Date(FIRST_WEEK);
    const last = new Date(Date.now() + WEEKS_AHEAD * 7 * 86400000);
    while (day <= last) {
        weeks.push(day.toISOString().slice(0, 10).replace(/-/g, ""));
        day.setUTCDate(day.getUTCDate() + 7);
    }

    const jobs = [];
    for (const track of tracks) for (const week of weeks) jobs.push({ track, week });

    const state = (window.__sugarwodCrawl = {
        startedAt: new Date().toISOString(),
        firstWeek: weeks[0],
        lastWeek: weeks[weeks.length - 1],
        weeksPerTrack: weeks.length,
        requests: jobs.length,
        done: 0,
        emptyWeeks: 0,
        refused: [], // tracks this account may not read, one entry per track
        errors: [], // requests that failed for any other reason
        aux,
        weeks: [],
    });
    const refusedByTrack = {};

    let next = 0;
    const worker = async () => {
        while (next < jobs.length) {
            const { track, week } = jobs[next++];
            const path =
                "/api/workouts?week=" + week + "&track=" + encodeURIComponent(track.key) + "&trackId=" + track.id;
            const r = await get(path);
            const ok = r.status === 200 && r.response && r.response.success === true && Array.isArray(r.response.data);
            const body = ok ? "" : r.text || JSON.stringify(r.response).slice(0, 300);
            if (!ok && body.includes("No access to this track")) {
                if (!refusedByTrack[track.id]) {
                    refusedByTrack[track.id] = { trackId: track.id, status: r.status, body, weeks: 0 };
                    state.refused.push(refusedByTrack[track.id]);
                }
                refusedByTrack[track.id].weeks++;
            } else if (!ok) {
                state.errors.push({ trackId: track.id, trackKey: track.key, week, status: r.status, body });
            } else if (r.response.data.length === 0) {
                state.emptyWeeks++;
            } else {
                state.weeks.push({
                    trackId: track.id,
                    trackKey: track.key,
                    week,
                    path: r.path,
                    fetchedAt: r.fetchedAt,
                    response: r.response,
                });
            }
            state.done++;
            if (state.done % 500 === 0) console.log("sugarwod crawl", state.done, "of", jobs.length);
            await new Promise((done) => setTimeout(done, 80));
        }
    };
    await Promise.all([worker(), worker(), worker(), worker()]);
    state.finishedAt = new Date().toISOString();

    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob([JSON.stringify(state)], { type: "application/json" }));
    link.download = "sugarwod-raw.json";
    document.body.appendChild(link);
    link.click();
    console.log("sugarwod crawl finished:", state.weeks.length, "weeks with workouts,", state.errors.length, "errors");
})();
