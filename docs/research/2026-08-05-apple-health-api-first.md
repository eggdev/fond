# Apple Health ingestion constraints for API-first Fond

**Date:** 2026-08-05
**Status:** Research resolution
**Question:** What constraints govern a minimal native client that sends Apple Health observations to a self-hosted Fond API?

## Resolution

Fond cannot implement Apple Health ingestion as a server-only connector. The documented access path is a signed native app using `HKHealthStore` against a HealthKit store on a supported Apple device. Fond therefore needs a small native bridge even while the rest of the product is API/CLI-first.

That bridge should be read-only at first, request only the data types that Fond currently consumes, turn HealthKit changes and deletions into a durable local outbox, and idempotently upload them to Fond. Its contract is **eventually consistent**, not real-time: HealthKit delivery, protected-data access, iOS background execution, network reachability, and a self-hosted server can all delay synchronization. Missing data must mean “not currently readable or not present,” never “the user denied this type” or zero.

The existing code contains useful query and normalization work, but it is not yet a background-capable API bridge. In particular, the current target lacks the background-delivery entitlement and registration, has no durable upload outbox, does not account for limited-history authorization, and can leave workout-energy rows behind after their source workout is deleted.

## Documented constraints

This section contains facts stated by current Apple documentation or agreements. Design conclusions drawn from them are kept in the following section.

### Native execution and device boundary

- HealthKit is accessed through an `HKHealthStore` after the app enables the HealthKit capability, checks `isHealthDataAvailable()`, and requests authorization. Apple says to call the availability check before other HealthKit APIs; unsupported or managed/restricted devices return HealthKit errors. [Setting up HealthKit](https://developer.apple.com/documentation/healthkit/setting-up-healthkit)
- iPhone, Apple Watch, visionOS, and iPadOS 17 or later each have a HealthKit store. HealthKit automatically synchronizes data between those stores. Older iPadOS and macOS can link HealthKit but do not have a store, and `isHealthDataAvailable()` returns false there. [About the HealthKit framework](https://developer.apple.com/documentation/healthkit/about-the-healthkit-framework)
- HealthKit data is protected while the device is locked. A background read can fail because the encrypted database is inaccessible, even though background delivery woke the app. [Protecting user privacy](https://developer.apple.com/documentation/healthkit/protecting-user-privacy), [`errorDatabaseInaccessible`](https://developer.apple.com/documentation/healthkit/hkerror/errordatabaseinaccessible)
- HealthKit samples can be added or deleted outside Fond, including by the user and other apps, so a client must reconcile both. [HealthKit overview](https://developer.apple.com/documentation/healthkit), [`HKDeletedObject`](https://developer.apple.com/documentation/healthkit/hkdeletedobject)

### Entitlements, purpose strings, and authorization

- The target needs the base `com.apple.developer.healthkit` entitlement. To receive observer-query notifications in the background on current iOS versions, it also needs `com.apple.developer.healthkit.background-delivery`; that entitlement defaults to false. [Configuring HealthKit access](https://developer.apple.com/documentation/xcode/configuring-healthkit-access), [HealthKit background-delivery entitlement](https://developer.apple.com/documentation/bundleresources/entitlements/com.apple.developer.healthkit.background-delivery)
- A read-only bridge needs an accurate `NSHealthShareUsageDescription`. `NSHealthUpdateUsageDescription` is also required if Fond later writes samples. Requesting authorization without the required usage description can crash. [Protecting user privacy](https://developer.apple.com/documentation/healthkit/protecting-user-privacy)
- Authorization is per data type. A person can grant or deny individual types, revoke access later, and now can grant either full history or only a recent time window. Apple recommends requesting types when they become relevant rather than asking for everything at once. [Authorizing access to health data](https://developer.apple.com/documentation/healthkit/authorizing-access-to-health-data)
- HealthKit deliberately does not reveal whether read access was denied. A denied read looks like an empty result. `authorizationStatus(for:)` reports permission to **save**, not read. A limited history window is the exception that can be identified positively with `getEarliestAuthorizedSampleDate(for:)`; absence from that result can mean full access or no read access. [Authorizing access to health data](https://developer.apple.com/documentation/healthkit/authorizing-access-to-health-data), [`HKAuthorizationStatus`](https://developer.apple.com/documentation/healthkit/hkauthorizationstatus)
- The system owns the HealthKit permission sheet and the Health app/Settings own permission management. Apple’s interface guidance says the app should explain the purpose in context and should not reproduce the system privacy-management UI. [HealthKit human-interface guidance](https://developer.apple.com/design/human-interface-guidelines/healthkit)
- Standard activity, body, sleep, and workout types use the base HealthKit entitlement. Clinical records require an additional capability and configuration and may be rejected if enabled without a real use. They are not needed for the proposed first bridge. [HealthKit capabilities entitlement](https://developer.apple.com/documentation/bundleresources/entitlements/com.apple.developer.healthkit.access), [Setting up HealthKit](https://developer.apple.com/documentation/healthkit/setting-up-healthkit)

### Initial Fond data-type envelope

The types already used by Fond form a reasonable initial allowlist. They are not an all-or-nothing authorization bundle; each remains independently optional.

| Fond concept | HealthKit representation | Ingestion constraint |
| --- | --- | --- |
| Body mass, body-fat percentage, BMI, lean body mass, height | `HKQuantitySample` | Preserve the sample UUID and original interval; normalize into a declared canonical unit without discarding the original type. |
| Basal energy, active energy, step count | Cumulative `HKQuantitySample` | These are summable quantities, but raw samples from overlapping sources must not be naively summed as a daily total. HealthKit statistics merge sources by default. |
| Sleep | `HKCategorySample` with `HKCategoryValueSleepAnalysis` | In-bed and sleep-stage intervals can overlap. Use the typed sleep values, including `allAsleepValues`, rather than raw integers, and preserve the stage. |
| Workout | `HKWorkout` plus associated statistics/samples | Preserve activity type, interval, duration, and available workout statistics. Workout energy is a component derived from the source workout, not a separate independently anchored HealthKit object. |
| Date of birth and biological sex | Characteristic data read directly from `HKHealthStore` | Characteristics are not timestamped `HKSample` changes and cannot use the sample/anchor stream. Treat them as a refreshable profile snapshot, not an observation ledger. |

Apple defines sample subclasses, fixed data-type identifiers, source/device metadata, UUIDs, and intervals; characteristic values use direct store methods. [Data types](https://developer.apple.com/documentation/healthkit/data-types), [About the HealthKit framework](https://developer.apple.com/documentation/healthkit/about-the-healthkit-framework)

For cumulative quantities, Apple documents that energy and step counts have cumulative aggregation style, while `HKStatistics` merges matching sources by default unless the caller separates them. [Cumulative quantities](https://developer.apple.com/documentation/healthkit/hkquantityaggregationstyle/cumulative), [`HKStatistics`](https://developer.apple.com/documentation/healthkit/hkstatistics)

For sleep, Apple documents overlapping in-bed and stage samples and supplies `allAsleepValues` for the sleep states. [`HKCategoryValueSleepAnalysis`](https://developer.apple.com/documentation/healthkit/hkcategoryvaluesleepanalysis), [`allAsleepValues`](https://developer.apple.com/documentation/healthkit/hkcategoryvaluesleepanalysis/allasleepvalues)

For workouts, Apple exposes activity type and quantity statistics through `statistics(for:)`; the older total-energy properties are deprecated. [`HKWorkout`](https://developer.apple.com/documentation/healthkit/hkworkout)

Every retrieved sample can carry a HealthKit UUID, source revision, source bundle, generating device, metadata, start date, and end date. The time-zone metadata key is especially relevant to sleep and may be absent. [About the HealthKit framework](https://developer.apple.com/documentation/healthkit/about-the-healthkit-framework), [`HKMetadataKeyTimeZone`](https://developer.apple.com/documentation/healthkit/hkmetadatakeytimezone)

### Incremental synchronization and background delivery

- An `HKAnchoredObjectQuery` returns added samples, deleted-object UUIDs, and a new opaque anchor. Reusing the anchor limits the next result to later additions and deletions. [`HKAnchoredObjectQuery`](https://developer.apple.com/documentation/healthkit/hkanchoredobjectquery)
- Deleted objects are temporary. Apple says an observer query registered for background delivery is required to guarantee notification of deletions; after notification, an anchored query retrieves their UUIDs. [`HKDeletedObject`](https://developer.apple.com/documentation/healthkit/hkdeletedobject)
- An `HKObserverQuery` notification says only that something changed; it carries no changed samples. The app must run another query, such as an anchored query, to obtain them. [Executing observer queries](https://developer.apple.com/documentation/healthkit/executing-observer-queries)
- Foreground observer queries are not sufficient for background synchronization. The app must execute observers early during launch and call `enableBackgroundDelivery(for:frequency:)` for each supported type. Background delivery wakes the app at **most** at the requested cadence; some types impose a slower maximum, including an hourly maximum for step count on iOS. [Executing observer queries](https://developer.apple.com/documentation/healthkit/executing-observer-queries), [`enableBackgroundDelivery`](https://developer.apple.com/documentation/healthkit/hkhealthstore/enablebackgrounddelivery%28for%3Afrequency%3Awithcompletion%3A%29)
- The observer completion handler must be called after the app has processed the notification. Apple documents increasing backoff when it is not called and stopping deliveries after repeated failures. [`enableBackgroundDelivery`](https://developer.apple.com/documentation/healthkit/hkhealthstore/enablebackgrounddelivery%28for%3Afrequency%3Awithcompletion%3A%29)
- Background delivery is not supported for every object class; in particular, correlation types are excluded. It is supported for the quantity, category, and workout types in Fond’s initial envelope. [`enableBackgroundDelivery`](https://developer.apple.com/documentation/healthkit/hkhealthstore/enablebackgrounddelivery%28for%3Afrequency%3Awithcompletion%3A%29)

### Transport to a self-hosted API

- App Transport Security applies to `URLSession` and requires secure connections by default. Broad or insecure ATS exceptions weaken protection and some require justification during App Review. [Preventing insecure network connections](https://developer.apple.com/documentation/security/preventing-insecure-network-connections)
- Direct unicast connections to a host on the local network are covered by local-network privacy and should declare `NSLocalNetworkUsageDescription`. Bonjour discovery also requires the relevant service declarations. If the first local-network access happens while an iOS app is in the background, the operation is denied without showing the permission alert; the bridge must establish this permission from a foreground flow. [`NSLocalNetworkUsageDescription`](https://developer.apple.com/documentation/bundleresources/information-property-list/nslocalnetworkusagedescription), [TN3179: Understanding local network privacy](https://developer.apple.com/documentation/technotes/tn3179-understanding-local-network-privacy)
- A background `URLSession` performs transfers out of process and can continue while the app is suspended. When the app exits, background uploads must be file-backed rather than created from in-memory `Data` or a stream. The system schedules and rate-limits background transfers. [Downloading files in the background](https://developer.apple.com/documentation/foundation/downloading-files-in-the-background)

### Testing

- Apple explicitly says HealthKit background delivery is not supported in Simulator and must be tested on a physical device. [Executing observer queries](https://developer.apple.com/documentation/healthkit/executing-observer-queries)
- Simulator does not reproduce every hardware/device behavior; Apple directs developers to verify device-specific behavior on physical hardware. [Running on simulated or physical devices](https://developer.apple.com/documentation/xcode/running-your-app-on-simulated-or-physical-devices)
- Clinical-record sample accounts exist in Simulator, but that is specific to clinical-record testing and does not remove the physical-device requirement for Fond’s background path. [Accessing sample data in Simulator](https://developer.apple.com/documentation/healthkit/accessing-sample-data-in-the-simulator)

### Privacy, server processing, and distribution

- Apple’s current Developer Program License Agreement permits HealthKit use only for health, motion, or fitness services. It prohibits providing HealthKit information to a third party without prior express user consent, and then only for permitted health/fitness services; it also requires clear disclosure of how the information is used. [Apple Developer Program License Agreement, §3.3.3(H)](https://developer.apple.com/support/terms/apple-developer-program-license-agreement/)
- App Review requires disclosure of the specific health data collected, forbids HealthKit data use for advertising, marketing, or use-based data mining, and forbids storing personal health information in iCloud. The broader privacy rule now also requires explicit permission before sharing personal data with third-party AI. [App Review Guidelines, §§5.1.2–5.1.3](https://developer.apple.com/app-store/review/guidelines/)
- App Store submission requires a privacy policy and accurate App Privacy disclosures. Apple defines collection around off-device transmission that lets the developer or third-party partners access retained data. A managed or developer-accessible Fond service clearly fits that definition; a deployment wholly controlled by the user needs a fact-specific App Privacy answer, while still requiring accurate in-app disclosure. [App privacy details](https://developer.apple.com/app-store/app-privacy-details/), [Manage app privacy](https://developer.apple.com/help/app-store-connect/manage-app-information/manage-app-privacy/)
- HealthKit use must be evident in the app’s UI and marketing. App Review also requires adequate app utility and access to account-based features and backend services during review. A personal build may instead be installed from Xcode, and Apple points small friend/family distribution toward development or Ad Hoc distribution. [HealthKit human-interface guidance](https://developer.apple.com/design/human-interface-guidelines/healthkit), [App Review Guidelines, §§4.2 and “Before You Submit”](https://developer.apple.com/app-store/review/guidelines/)

## Architectural implications for Fond

The points below are reasoned implications, not direct Apple quotations.

### 1. Keep a native bridge, but keep product logic on the API side

There is no documented server-side HealthKit interface. The stable boundary should therefore be:

```text
HealthKit store -> native adapter -> durable device outbox -> Fond ingestion API
                                                    <- per-item acknowledgement
```

The native target should own only Apple-specific responsibilities: authorization, availability, query anchors, HealthKit-to-wire conversion, secure credential storage, upload retries, and minimal authorization/sync/diagnostic UI. Postgres should own the accepted health ledger and Effect domain services should own validation, aggregation, recommendations, and policy.

Each household member must authorize from their own Apple context and authenticate the bridge as their own Fond member. Household administration must not imply access to another adult’s HealthKit data.

### 2. Separate the HealthKit checkpoint from the server checkpoint

An opaque `HKQueryAnchor` is device/app state, not a portable API cursor. Keep one local anchor per HealthKit sample type. In the same local transaction:

1. Convert added/deleted HealthKit objects into an outbox batch.
2. Persist that batch.
3. Persist the next HealthKit anchor.
4. Call the observer completion handler.

Network delivery and server acknowledgement happen afterward. This avoids holding HealthKit’s completion handler open while a home server is unreachable and avoids losing changes after advancing an anchor. A locked-device error should leave the anchor unchanged and retry after unlock/foreground activation.

### 3. Make API ingestion idempotent and correction-aware

An observation identity should include the member, HealthKit sample UUID, and component key. The component key matters because one workout can produce multiple Fond facts, such as duration and workout energy. The bridge installation belongs in ingestion provenance, not the logical identity: reinstalling Fond or syncing the same HealthKit object through another authorized Apple device must not duplicate the member’s observation. A deletion must identify the **source HealthKit UUID** so Postgres can supersede every component derived from that source object.

The wire record should preserve at least:

- HealthKit type identifier and source sample UUID
- component/category/subtype
- start and end instants
- canonical value and unit, with an explicit normalization version
- source bundle and useful source-revision provenance
- optional, minimized device provenance
- recorded time-zone metadata when available, plus the bridge’s time zone at ingestion
- device-captured time and API-ingested time

The API should acknowledge accepted, duplicate, and rejected items separately. Retrying a batch must be safe, and corrections/deletions should supersede history rather than erase audit evidence.

### 4. Treat absence, partial access, and staleness as first-class states

Fond cannot reliably label a missing type “denied.” API projections need states such as `observed`, `no-readable-data`, `limited-history`, `temporarily-inaccessible`, and `stale-since`, without inventing a permission decision Apple intentionally hides. Recommendations must carry completeness windows and must not interpret absence as zero activity, zero sleep, or zero weight.

The bridge should query `getEarliestAuthorizedSampleDate(for:)` and bound initial history per type when Apple reports a limited window. Fond’s existing 56-day lookback may remain a product policy, but it is not an Apple authorization guarantee.

### 5. Preserve raw evidence, but do not naively aggregate it

Raw samples and deletions are valuable for provenance and correction. However, step and energy samples from multiple sources can overlap, sleep intervals deliberately overlap, and workouts contain associated measurements. The server needs explicit deterministic aggregation rules. If Fond requires totals that exactly mirror HealthKit’s source-merging behavior, the bridge may also need to send versioned `HKStatistics` snapshots; raw source samples alone do not document Apple’s source-priority choices.

Avoid uploading every arbitrary HealthKit metadata or device field. Create an allowlist and collect only what Fond needs for provenance and reconciliation. This is both data minimization and insulation from provider-specific fields.

### 6. Assume delayed upload

Background delivery is a wake-up hint, not a real-time feed, and an at-home API may be unreachable away from home. Persist compact JSON batch files with an explicitly chosen iOS data-protection class compatible with the required background transfer, use a background `URLSession` where useful, retry on foreground/network availability, and expose last HealthKit read, last successful API acknowledgement, pending item count, and actionable errors in the minimal client.

Use HTTPS with a trust configuration iOS can validate. A private DNS/VPN path to the home service is a cleaner production target than a blanket ATS exception. If the bridge directly reaches LAN hosts, it also needs a clear local-network permission message and must continue to queue data when permission or reachability is absent.

### 7. Treat off-device export as a distinct consent

The HealthKit sheet authorizes the app to read selected types; it should not be treated as sufficient explanation of persistent server storage. Before the first upload, the bridge should clearly identify the destination Fond instance, who controls and can access it, the selected data classes, retention/deletion behavior, and whether any model—including a local DGX or a remote provider—will process the data. A developer-managed service or remote third-party AI requires the applicable explicit disclosure and permission. A user’s own Fond/DGX deployment is a different trust relationship, but it should still be described plainly rather than inferred from HealthKit authorization.

For pre-production, development signing or TestFlight is appropriate. A public App Store bridge that is little more than a background conduit may face minimum-functionality review. The long-lived native shell should therefore provide genuine user utility through authorization, capture, sync status, privacy controls, and diagnostics while becoming Fond’s eventual native surface. App Review will also need a reachable demo Fond instance or a fully featured demo mode.

## Existing repository evidence

The existing Swift code is evidence, not a compatibility constraint.

### Worth carrying forward conceptually

- `Fond/Health/HealthKitClient.swift` already checks availability, requests read-only authorization, maps the initial type envelope, converts to canonical units, uses anchored queries, returns deletion UUIDs, archives anchors, and records source/sample identity.
- `Fond/Health/HealthSyncService.swift` and `Fond/Stores/HealthStore.swift` transactionally apply a batch and its next anchor, recover from an invalid anchor, and use a bounded initial history import.
- `FondTests/Health/HealthSyncServiceTests.swift` establishes a fake client seam and tests authorization, incremental query orchestration, invalid-anchor recovery, and mapping coverage.
- `project.yml` contains `NSHealthShareUsageDescription`; `Fond/Resources/Fond.entitlements` contains the base HealthKit entitlement.

### Gaps or hazards to address in the replacement

- Neither `project.yml` nor `Fond.entitlements` enables `com.apple.developer.healthkit.background-delivery`, and no code calls `enableBackgroundDelivery`. Current observers are registered during foreground activation only.
- `HealthKitClient.observeChanges` calls the observer completion handler immediately via `defer`, before the asynchronous refresh it triggers has durably processed the change. That is not a safe boundary for a background bridge.
- There is no durable network outbox, server receipt state, or idempotent API ingestion contract.
- The current authorization path does not query limited-history start dates and cannot express limited access separately from empty data.
- Sleep conversion hard-codes raw values `[1, 3, 4, 5]` and discards stage information; the replacement should use the typed sleep enumeration and preserve stage/time-zone evidence.
- A workout creates a derived `workoutEnergy` row with a derived UUID, while deletion handling deletes only the raw UUID under the `.workout` metric. Deleting the HealthKit workout can therefore leave its derived energy row orphaned.
- `localDay` is calculated from the bridge’s current calendar rather than the sample’s recorded time-zone metadata. The API should preserve timestamps and time-zone evidence and derive reporting days under explicit policy.
- The synthesized `sourceDevice` string can include local and UDI device identifiers. A server contract should replace this with a minimized, documented provenance shape rather than forwarding all available identifiers.
- `NSAllowsLocalNetworking` is present, but `NSLocalNetworkUsageDescription` is not. A direct self-hosted LAN connection needs the privacy declaration and must be tested on device.
- Normal CI uses fakes and pure conversions, which should continue, but there is no physical-device suite proving authorization variations, locked-device retry, background additions/deletions, source overlap, outbox crash recovery, and upload acknowledgement.

## Required test layers for the future implementation

1. **Pure Swift tests:** wire conversion, units, sleep stages, workout components, time-zone handling, metadata allowlist, deletion expansion, and idempotency keys.
2. **Native persistence tests:** atomically persist outbox plus anchor; crash between each boundary; never advance an anchor without durable change records.
3. **Effect/API contract tests:** valid/invalid batches, tenant/member isolation, duplicates, partial batch rejection, correction/deletion semantics, provenance, and audit history.
4. **Postgres integration tests:** replay batches, reordered deliveries, cross-installation/reinstall deduplication within one member, UUID isolation across members, component deletion, and aggregate recomputation.
5. **Physical-device acceptance tests:** first authorization, partial type selection, limited history, revocation, device locked during delivery, foreground recovery, background additions and deletions, app update adding a type, server offline/online transitions, and local-network denial.
6. **Distribution checks:** signed entitlements in archive, purpose strings, privacy policy/App Privacy declarations, App Review demo connectivity, and no unexpected third-party SDK data flow.

Simulator and fake-based suites should remain the fast CI foundation; physical-device tests are a required release gate for background behavior, not a replacement for deterministic tests.

## Decision inputs this research settles

- Fond requires a native Apple bridge; an API-only backend is insufficient.
- The first bridge can remain read-only and use only standard HealthKit types.
- Synchronization must be an anchored, deletion-aware, durable-outbox protocol with idempotent API ingestion.
- Background synchronization is best-effort and must tolerate locked devices, delayed delivery, and an unreachable home server.
- Missing HealthKit data cannot be interpreted as denial or zero.
- Server export needs explicit disclosure/consent, secure transport, privacy metadata, and a minimized data contract.
- Deterministic unit/API tests can cover most behavior, but physical-device background tests are mandatory.
- The native shell is not a preservation of the existing UI; it is required platform infrastructure and the seed of a future client.
