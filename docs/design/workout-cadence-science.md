# Workout Cadence and Sequencing Science

Fond orders daily workouts across cycling, strength, core, and mobility. The goal is steady strength and aerobic progress without local or autonomic overreaching.

## Evidence base

1. **Concurrent training interference and cycling vs. lifting.** Wilson et al. (2012), Schumann et al. (2022, 43 studies), Robineau et al. (2016), and Murlasits et al. (2018):
   - Cycling is concentric-dominant and causes little eccentric muscle damage. Easy Zone 2 rides (`peloton_ride` with `zone2_base`) pair safely with strength days.
   - Explosive power and peak force drop when heavy lower strength and hard intervals sit back-to-back. Separate them by at least 48 hours.
   - Same-day concurrent sessions work best with strength first and at least 3 to 6 hours before cycling.
2. **Muscle-group recovery windows (48 to 72 hours) and 2x/week frequency.** Schoenfeld et al. (2016, 2019):
   - Muscle protein synthesis stays elevated for roughly 24 to 48 hours after resistance training. Training each muscle group twice weekly spaced 48 to 72 hours apart reduces junk volume.
   - Upper-body lifting (`upper_push_pull`) and low-impact core (`pilates_core`) spare the legs. They serve as recovery bridges between lower strength and hard rides.
3. **Polarized 80/20 endurance distribution.** Seiler (2010), Stöggl & Sperlich (2014):
   - Keep roughly 80% of endurance work in Zone 1 to 2 (below the first lactate turnpoint). Put the remaining 20% in Zone 4 to 5, such as 4x4 min VO2max intervals at 90 to 95% HRmax.
   - High-intensity Zone 4 to 5 work creates heavy cardiovascular and autonomic strain. Space hard intervals 48 to 72 hours from other hard or leg-heavy days.
4. **HRV and RHR daily autoregulation.** Kiviniemi et al. (2007), Düking et al. (2021):
   - Morning HRV and resting HR deviations against a 7-day baseline trigger Amber or Red readiness downgrades. This preserves vagal tone and avoids junk intensity on fatigued days.
5. **Active deloads instead of complete cessation.** Bell et al. (2023), Coleman et al. (2023/2024), Rogerson et al. (2024):
   - A full week off erodes maximal lower-body strength. Lowering volume and intensity while keeping frequency steady clears fatigue and supports supercompensation.
   - After 5 straight non-recovery training days, a Zone 1 `flow_mobility` session sheds fatigue while keeping the habit streak alive.

## Rules encoded in the scheduler

Implemented in [recent-load.ts](../../packages/workout/types/recent-load.ts) and [heart-rate-scheduler.ts](../../packages/workout/types/heart-rate-scheduler.ts):

| Rule                                     | Window                      | Enforcement                                                                                                               |
| ---------------------------------------- | --------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| Chronological normalization              | Always                      | Sorts history oldest to newest by `date` then `completedAt`, even when older clients send descending lists.               |
| Rolling 7-day budget                     | `0-7` calendar days         | Counts weekly Zone 2, Zone 4 to 5 hard cardio, and strength strictly inside the 7 days before `targetDate`.               |
| Heavy lower and hard interval separation | `>= 48 hours` (`>= 2` days) | Blocks `lower_strength`, `posterior_conditioning`, and Z4 to Z5 `vo2_4x4` within 48h of heavy legs or hard intervals.     |
| Consecutive leg-loading guard            | `>= 2` leg days             | After 2 leg days (for example, bike rides then legs), routes to `upper_push_pull`, `pilates_core`, or `flow_mobility`.    |
| Upper-body recovery buffer               | `>= 48 hours` (`>= 2` days) | Prevents back-to-back `upper_push_pull` days, routing to `pilates_core`, `lower_strength` when fresh, or `flow_mobility`. |
| Active recovery deload                   | `>= 5` straight days        | After 5 straight non-recovery days, inserts Zone 1 `flow_mobility` to clear fatigue while preserving the streak.          |
| Rest-day clearance                       | Calendar delta              | Real rest days reset trailing counters and advance recovery timers so 72h-rested legs are fresh again.                    |
| Scheduled weekly rest days               | User weekday schedule       | Unscheduled weekdays route to Zone 1 active recovery while scaling weekly targets to scheduled frequency.                 |
| Amber volume and HR scaling              | `maxIntensity <= 2`         | Caps hard rides to Zone 2 base, drops strength sets and rounds by one, and extends rest to 75s for Zone 2 HR recovery.    |
| Apple Health external workouts           | 14-day HealthKit window     | Imports non-Fond cycling, running, HIIT, and strength workouts plus HRV, RHR, and sleep into the 80/20 and recovery plan. |

## Reference weekly microcycles

### Hybrid 5-day cadence (default: 2 strength, 2 Zone 2, 1 VO2max, 1 mobility or core)

- **Day 1:** `lower_strength` (Z2 rest ceiling)
- **Day 2:** `peloton_ride` (`zone2_base`, Z2 flush with low eccentric damage)
- **Day 3:** `upper_push_pull` (48h leg recovery bridge)
- **Day 4:** `peloton_ride` (`vo2_4x4`, Z4 to Z5, spaced at least 48h after lower strength)
- **Day 5:** `pilates_core` or `peloton_ride` (`zone2_base`)
- **Day 6:** `flow_mobility` (Z1 active recovery deload) or Rest
- **Day 7:** Rest

### Strength-first 4-day cadence (Upper / Lower with aerobic base)

- **Day 1:** `lower_strength`
- **Day 2:** `upper_push_pull`
- **Day 3:** `peloton_ride` (`zone2_base`) or `flow_mobility`
- **Day 4:** `lower_strength` (72h after Day 1)
- **Day 5:** `upper_push_pull` (72h after Day 2)
- **Days 6 to 7:** `peloton_ride` (`zone2_base`), `pilates_core`, or Rest

### Cardio-first 5-day cadence (80/20 polarized cycling with maintenance strength)

- **Day 1:** `peloton_ride` (`zone2_base`)
- **Day 2:** `upper_push_pull` or `pilates_core`
- **Day 3:** `peloton_ride` (`vo2_4x4`, Z4 to Z5)
- **Day 4:** `flow_mobility` or `peloton_ride` (`recovery`, Z1)
- **Day 5:** `peloton_ride` (`zone2_base`)
- **Day 6:** `lower_strength` (spaced at least 48h after VO2max)
- **Day 7:** Rest
