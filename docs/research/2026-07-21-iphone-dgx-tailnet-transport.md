# iPhone → DGX Spark private transport over Tailscale

Research only — no implementation. Scope: the network path between the Fond iOS app
and a DGX Spark box acting as a private meal-photo inference backend, reachable only
over a Tailscale tailnet (no public ingress). Model/runtime choice and ARM64
compatibility are out of scope (covered elsewhere); this covers transport, identity,
and the network-layer threat model only.

All claims are sourced from official Tailscale (`tailscale.com/docs`) and Apple
(`developer.apple.com`) documentation, fetched 2026-07-21/22 (page "last validated"
dates noted per source). Anything not directly stated by a source is marked
`[INFERENCE]`.

## 1. Executive summary

**Recommended topology:** keep the existing App Attest–verified request/response
contract (`MealAnalysisV1`, `requestId` replay guard, 4 MiB decode cap) exactly as it
is today, but move where it terminates: run the verification/validation gateway
*on or next to* the DGX Spark box, expose it to the tailnet with **`tailscale
serve`** (Option B), and bind both the gateway and the inference runtime to
`127.0.0.1` only, never advertising the raw model-serving port on the tailnet. This
gets automatic, ATS-compliant HTTPS with zero `Info.plist` exceptions, tailnet-scoped
identity headers as defense-in-depth, and no code changes to the client's transport
layer beyond a new `baseURL`. A `tsnet`-embedded gateway with its own node identity
(Option C) is documented as a valid, stronger-isolation upgrade path — worth adopting
if the DGX box ever hosts other tailnet-exposed services — but is not required to
close the threat model for a single-purpose, single-user endpoint.

**Explicitly do not use:** Tailscale Funnel (public internet exposure — defeats the
"fully private" goal) and plain "Direct HTTP" to the bare Tailscale IP (fails iOS App
Transport Security by default, no identity headers, no cert-based server
authentication).

```mermaid
flowchart LR
    subgraph iPhone [Fond iOS app]
        AC[AnalyzerClient / App Attest]
    end
    subgraph Tailnet [Tailnet — WireGuard mesh]
        direction LR
        AC -- "HTTPS, tailnet DNS cert\nTailscale-User-* headers" --> Serve
    end
    subgraph DGXBox [DGX Spark]
        Serve["tailscale serve\n(TLS terminate, localhost-only proxy)"] --> GW["Gateway (App Attest verify,\nrequestId replay guard,\nMealAnalysisV1 validation)\n127.0.0.1:PORT"]
        GW --> Model["Inference runtime\n127.0.0.1:PORT (never on tailnet)"]
    end
```

## 2. Threat model

**Assets:** the DGX inference endpoint and its compute; the JPEG meal photo and
`mode`/`hints`/`requestId` in transit; the `MealAnalysisV1` response; the App Attest
key material and attestation state already implemented client-side
(`Fond/Analyzer/AppAttestClient.swift`) and server-side
(`MealAnalyzer/src/InstallationSecurity.ts`, `appAttest.ts`).

**Trust boundary:** the tailnet itself is the perimeter — no public ingress is
in scope for this design (Funnel is explicitly excluded, see §4.1). Everything
inside the tailnet is mutually authenticated at the WireGuard layer; the question
this research answers is what *additional* boundary sits between "any node on my
tailnet" and "the inference backend."

**Actors / threats considered:**
- A non-owner device that joins the same Tailscale account in the future (e.g. a
  shared device, or account compromise) — mitigated by grants/ACLs (§5) and
  App Attest (§9), not by tailnet membership alone.
- A modified or rehosted build of the Fond app (jailbroken device, extracted API
  logic) attempting to call the DGX endpoint directly — mitigated by App Attest,
  which the tailnet cannot substitute for (§9).
- A compromised or overly-broad DGX host exposing more than the inference endpoint
  — mitigated by binding the model runtime to loopback only and, optionally, giving
  the gateway a separate `tsnet` identity so ACLs never need to name the DGX host's
  own tag (§4.3).
- Node key / device key expiry silently breaking connectivity for an unattended
  DGX box — mitigated by disabling key expiry on that node specifically (§7),
  not tailnet-wide.
- Traffic analysis / relay operators (DERP) — Tailscale's own data plane is
  WireGuard end-to-end encrypted whether the connection is direct or relayed; DERP
  servers "never access your unencrypted data; they only handle WireGuard packets
  that are already encrypted." [Source: https://tailscale.com/docs/concepts/tailscale-encryption]
- Local network eavesdropping when iPhone and DGX are on the same Wi-Fi — moot,
  because Tailscale traffic rides the WireGuard/`utun` interface regardless of
  physical proximity, not the plain LAN path (see §6.2).

**Out of scope for this transport-only research:** payload content policy (the app
already excludes health/weight/goals/history — a client-side contract this document
does not touch), model/runtime security on the DGX box itself, and ARM64 packaging.

## 3. Option comparison

| | A. Direct HTTP to Tailscale IP | B. `tailscale serve` HTTPS | C. Reverse-proxy/API service (`tsnet`-embedded gateway) |
|---|---|---|---|
| TLS / cert | None by default (or self-managed) | Automatic, publicly-trusted Let's Encrypt cert on `device.tailnet.ts.net` [Source: enabling-https] | Same as B, or self-issued via `tailscale.LocalClient.GetCertificate` inside the Go binary [Source: enabling-https] |
| iOS ATS impact | Requires `NSExceptionDomains` (or `NSAllowsArbitraryLoads`) since ATS "requires that all HTTP connections... use HTTPS" [Source: developer.apple.com/.../NSAppTransportSecurity] | None — ordinary HTTPS URL, no `Info.plist` changes | None |
| Identity beyond tailnet membership | None (IP/allowlist only) | `Tailscale-User-Login` / `-Name` / `-Profile-Pic` headers, populated only for Serve traffic on a localhost-bound backend [Source: tailscale-serve] | Full `WhoIs()` / app-capability lookup via `tsnet` or LocalAPI — can key authorization on custom grant capabilities, not just headers [Source: tsnet, grants-app-capabilities] |
| Network identity isolation | Shares DGX host's node identity | Shares DGX host's node identity | Can run as its own tailnet node, decoupling ACL/grant scope from the DGX host [Source: tsnet] |
| Bandwidth limits | None documented | None documented (Funnel's "non-configurable bandwidth limits" are explicitly Funnel-only) [Source: tailscale-funnel] | None documented |
| Operational cost | Lowest | Low — one CLI command + HTTPS toggle | Higher — a small Go (or other tsnet-capable) service to write and run |
| DNS name constraint | Bare `100.x.x.x` or `device` MagicDNS name | Fixed to `device-name.tailnet-name.ts.net` [Source: tailscale-serve] | Same, but the node/hostname is chosen independently of the DGX host |

**Verdict:** A is rejected outright (ATS friction, no cert-based server auth, no
identity signal). B is the minimum viable, spec-satisfying choice. C is B plus an
optional, well-documented hardening step; recommend adopting it only if/when the DGX
box needs to host more than this one endpoint.

## 4. Tailscale side: MagicDNS, certs, and Serve mechanics

### 4.1 MagicDNS and HTTPS certificates
MagicDNS gives every tailnet device a fully-qualified name of the form
`machine-name.tailnet-name.ts.net`, auto-registered and usable without a separate
nameserver on client v1.20+. [Source: https://tailscale.com/docs/features/magicdns]
Enabling HTTPS (Admin console → DNS → HTTPS Certificates) lets any device run
`tailscale cert` (or, for Serve, do it implicitly) to get a real Let's Encrypt cert
scoped to that tailnet DNS name via DNS-01 challenge; the cert and its private key
never leave the device or transit Tailscale's control plane. [Source:
https://tailscale.com/docs/how-to/set-up-https-certificates] One documented
trade-off: enabling HTTPS publishes the device's machine name (not its contents or
access) to the public Certificate Transparency log — rename the DGX machine to
something non-identifying before enabling HTTPS if that matters.
[Source: same, "Machine names in the public ledger"]

### 4.2 `tailscale serve`
`tailscale serve <port>` proxies a local service to the rest of the tailnet at
`https://device.tailnet.ts.net`, requires HTTPS to be enabled first (and will
interactively prompt to enable it), and is **tailnet-only by construction** — it is
a distinct feature from Funnel, which is the one that reaches the public internet.
[Source: https://tailscale.com/docs/features/tailscale-serve] Serve is gated by the
same ACL/grant rules as any other tailnet traffic. [Source: same] Best practice,
stated explicitly by Tailscale: bind the backend to `127.0.0.1` only, because Serve
strips any client-supplied `Tailscale-User-*` header before adding its own, but only
protects against spoofing *if the backend is unreachable by any other path* — a
backend also listening on a routable interface can be hit directly by any tailnet
peer with forged headers. [Source: same, "Identity headers" note]

### 4.3 Tailscale Services (newer, GA as of client v1.86+) and `tsnet`
Tailscale Services (Admin console → Services) let you publish a named,
MagicDNS-addressed service backed by one or more tagged hosts, decoupled from any
one device — relevant if the inference backend ever needs to fail over or scale
across more than one box, but the host advertising a Service endpoint must use a
**tag-based identity**, not a user identity. [Source:
https://tailscale.com/docs/features/tailscale-services] For a single DGX box this is
unnecessary complexity today; it's the natural next step if a second box is added.

`tsnet` is a Go library that embeds a full Tailscale node — with its own hostname,
IP, and identity, independent of the host machine's own `tailscaled` — directly
inside an application binary, using a userspace WireGuard stack (no `/dev/net/tun`
required). It's explicitly designed for exactly this pattern: "run multiple
services on the same device with different IP addresses, access control rules, and
even user identities." [Source: https://tailscale.com/docs/features/tsnet] A
`tsnet`-based gateway can call `LocalClient().WhoIs()` (or use `tailscale whois`,
or LocalAPI) to read the calling peer's identity and any granted **app
capabilities** — free-form JSON authorization payloads defined per-grant in the
tailnet policy file, e.g. `"tailscale.com/cap/..."`-style custom capabilities like
`"com.fond/cap/meal-analyzer": [{"role":"client"}]` — which the gateway code
interprets itself; Tailscale's policy engine only validates that the value is valid
JSON. [Source: https://tailscale.com/docs/features/access-control/grants/grants-app-capabilities]
This is strictly more expressive than Serve's fixed identity-header set and is the
mechanism to reach for if authorization needs to key on something beyond
"which Tailscale login made this request."

### 4.4 ACLs and grants
Tailscale's tailnet policy file supports two overlapping mechanisms: legacy `acls`
(source/destination/port only, network layer) and `grants` (source/destination
plus network-layer `ip` capabilities *and* application-layer `app` capabilities in
one rule; Tailscale recommends grants for new work). [Source:
https://tailscale.com/docs/features/access-control/acls,
https://tailscale.com/docs/features/access-control/grants] Both are deny-by-default
once any `acls`/`grants` section exists; with no policy at all, Tailscale defaults
to allow-all between devices — so a from-scratch tailnet must add an explicit policy
before relying on this as a security boundary. [Source: acls doc, "deny-by-default"
warning] A minimal grant restricting the iPhone to the DGX gateway's port, nothing
else:

```json
{
  "tagOwners": { "tag:fond-gateway": [] },
  "grants": [
    {
      "src": ["your-account@example.com"],
      "dst": ["tag:fond-gateway"],
      "ip": ["tcp:443"]
    }
  ]
}
```

If a `tsnet`-embedded gateway (Option C) is used, tag it (`tag:fond-gateway`) and
never grant any `dst` rule naming the DGX host's own identity — that keeps the raw
model-serving port unreachable from any ACL path, not just unbound.

## 5. iOS networking specifics

### 5.1 How traffic actually reaches the tailnet from an iOS app
The Tailscale iOS app installs a system-wide Personal VPN configuration (`iOS 15.0+`,
via the standard VPN-profile consent flow) [Source:
https://tailscale.com/docs/install/ios] — Apple's `NEVPNManager`/Network Extension
APIs are how any app, including Tailscale's, creates such a configuration.
[Source: https://developer.apple.com/documentation/networkextension/nevpnmanager]
Practically: **Fond's own network requests only reach the DGX box while the
Tailscale iOS app's VPN is active and connected** — this is a whole-device tunnel;
Fond does not (and cannot, as a separate normal App Store app) piggyback on the
system Tailscale app's tunnel or embed its own without either (a) shipping its own
Network Extension (which would compete with, not cooperate with, the user's
existing Tailscale VPN — iOS runs one active Personal VPN at a time) or (b) using
`tsnet` inside the Fond app itself. `tsnet` uses a **userspace** WireGuard stack and
does not require the `/dev/net/tun` device or a Network Extension entitlement — it
was designed for constrained environments precisely because of this
[Source: https://tailscale.com/docs/concepts/userspace-networking,
https://tailscale.com/docs/features/tsnet]. Tailscale's own docs and examples for
`tsnet` are Go-server-oriented (CLI daemons, HTTP servers); embedding it in an iOS
Swift app would require cross-compiling the Go package for `ios/arm64` and bridging
it into Swift (e.g. via `gomobile` or a C-shim static library) — **not covered or
endorsed by any official Tailscale iOS documentation found**, so this is `[INFERENCE]`
regarding feasibility, and out of scope to recommend as primary architecture. The
supported pattern remains: user has the Tailscale iOS app installed and connected;
Fond's `URLSession` calls just work once that VPN is up, same as any other app.

### 5.2 Local Network Privacy does not apply
This is a load-bearing, easy-to-miss fact: Apple's Local Network Privacy (the
`NSLocalNetworkUsageDescription` prompt, iOS 14+) is scoped to interfaces it defines
as local — **"Such interfaces include Wi-Fi and Ethernet, but not cellular (WWAN)
or VPN."** [Source:
https://developer.apple.com/documentation/technotes/tn3179-understanding-local-network-privacy,
"Local network operations"] Because Tailscale routes all its traffic over its VPN
`utun` interface (100.64.0.0/10 tailnet addresses or MagicDNS names resolving into
that range), **outgoing requests to the DGX box never trigger the Local Network
alert or require the `NSBonjourServices`/multicast entitlement dance**, even when
the iPhone and DGX Spark happen to be on the same physical Wi-Fi. This holds
regardless of which of the three transport options is used. No Info.plist changes
are needed for this reason under any option.

### 5.3 App Transport Security
ATS "requires that all HTTP connections made with [`URLSession`]... use HTTPS" by
default and blocks anything that doesn't meet TLS minimums. [Source:
https://developer.apple.com/documentation/BundleResources/Information-Property-List/NSAppTransportSecurity]
`AnalyzerClient`/`AppAttestClient` already use `URLSession` (`URLSessionAppAttestTransport`,
`Fond/Analyzer/AppAttestClient.swift:504-510`). Option B/C's `https://device.tailnet.ts.net`
URL satisfies ATS with zero configuration, because the cert is issued by a
publicly-trusted CA (Let's Encrypt) — this is precisely why enabling HTTPS on the
tailnet ("Enabling HTTPS" doc, §4.1) matters even though WireGuard already encrypts
the traffic: ATS evaluates the URL scheme and cert chain, not the underlying tunnel.
Option A would require an `NSExceptionDomains` entry (with
`NSExceptionAllowsInsecureHTTPLoads` or a self-signed-cert `NSExceptionMinimumTLSVersion`
carve-out) or global `NSAllowsArbitraryLoads`, both of which Apple documents as
reducing app security and which App Review can flag. [Source: NSAppTransportSecurity
doc, "Always look for ways to improve server security before adding ATS exceptions"]

### 5.4 Recommended client networking pattern
Apple's own guidance for exactly this "URL may be behind a VPN that isn't up yet"
situation: prefer `URLSession` (already in use) and enable
`URLSessionConfiguration.waitsForConnectivity`, or otherwise implement retry logic,
because a request issued the instant the VPN state is in flux can fail fast instead
of waiting. [Source: https://developer.apple.com/documentation/technotes/tn3179-understanding-local-network-privacy,
"use an API that supports waiting for connectivity... or `URLSession` with
`waitsForConnectivity` enabled" — this note is specifically about the Local Network
alert race, but the same iOS TN3151 networking guidance names `URLSession` +
connect-by-name (i.e. hit the MagicDNS hostname, not a hardcoded IP) as the
platform-preferred pattern for exactly this "path may not be up yet" behavior, and
notes that a raw-IP / two-step resolve-then-connect approach "doesn't support
on-demand connections, such as VPN On Demand" and is "incompatible with VPN On
Demand." [Source: https://developer.apple.com/documentation/technotes/tn3151-choosing-the-right-networking-api,
"Connect by name"] Concretely: always target the `https://device.tailnet.ts.net`
MagicDNS hostname, never a bare `100.x.x.x` literal, both for ATS/cert-name matching
and to stay compatible with Tailscale's own use of on-demand VPN activation on iOS.

## 6. Auth beyond membership

Tailnet membership (a node existing on the tailnet, passing WireGuard's mutual
node-key auth) answers "is this device authorized to reach the network," not "is
this specific request from the legitimate Fond app, on behalf of the legitimate
user, unmodified." Three complementary layers, none of which substitute for the
others:

1. **Grants/ACLs** (§4.4) — coarse, network-layer: which devices/users may open a
   TCP connection to the gateway's port at all.
2. **Serve identity headers** or **`tsnet`/LocalAPI `WhoIs()` + app capabilities**
   (§4.2, §4.3) — per-request Tailscale login identity, added by the tailnet
   infrastructure itself and unforgeable by a peer if the backend is
   loopback-only. Useful for coarse per-user authorization or audit trails, but this
   identifies the tailnet account, not app authenticity — a jailbroken device
   logged into the legitimate account still gets a legitimate-looking
   `Tailscale-User-Login` header.
3. **App Attest** (§9) — the only layer that authenticates *the app binary and its
   execution environment*, independent of network path. This is unchanged by the
   choice of transport and remains necessary.

## 7. Device key expiry

Node keys expire tailnet-wide on a configurable interval, default **180 days**, and
once expired, "connections to/from the given endpoint will stop working." [Source:
https://tailscale.com/docs/features/access-control/key-expiry] For an unattended DGX
box this is an availability risk (silent outage until someone re-authenticates
locally at the console — `tailscale up --force-reauth` cannot safely be run over a
now-broken SSH-over-Tailscale session). [Source: same, "Renewing keys for an expired
device" warning] Tailscale's documented mitigation: **disable key expiry
specifically on the DGX node** from Admin console → Machines (available on all
plans, including Personal). [Source: same, "Disabling key expiry"] Tagged devices
get this disabled by default on first tag+auth, which is one more reason to run the
gateway/DGX node as a tagged device rather than under a personal user login — key
expiry is off by default for `tag:*` identities. [Source:
https://tailscale.com/docs/features/tags, "Key expiry"] The iPhone itself should
keep normal key expiry (180-day reauth is a reasonable prompt cadence for a personal
device); iOS surfaces reauth via a push notification. [Source:
https://tailscale.com/docs/install/ios]

## 8. Logs

- **Client operational logs** (connection attempts, IPN state) are local-only on
  iOS — retrievable via a connected Mac's Console app or a sysdiagnose, not
  centrally queryable. [Source: https://tailscale.com/docs/features/logging]
- **Configuration audit logs** (who changed the ACL/grants, approved a device,
  disabled key expiry, etc.) are free on all plans, retained 90 days, browsable in
  Admin console → Logs or via API (`logs:configuration:read` scope). [Source:
  https://tailscale.com/docs/features/logging/audit-logging] These log
  *administrative* actions, not data-plane traffic.
- **Network flow logs** (which devices talked to which, connection metadata,
  streamable to a SIEM) are **Premium/Enterprise plan only**, not available on the
  free Personal plan. [Source: https://tailscale.com/docs/pricing (plan comparison),
  https://tailscale.com/docs/features/logging, "Network flow logs"] For a personal
  homelab tailnet on the free plan, this means Tailscale itself provides no
  centralized record of "the iPhone connected to the DGX gateway at 14:02" — any
  such audit trail has to come from the gateway/App Attest verification service's
  own application logs, which Fond already writes today (the
  `InstallationSecurity.ts` request-replay table, response fingerprinting).
- Content of the request/response (the photo, the JSON) never appears in any
  Tailscale log — flow logs are metadata-only even on paid plans; audit logs cover
  configuration changes only. [Source: logging overview doc]

## 9. Offline behavior

- **Connection type fallback:** Tailscale always starts a new connection through a
  DERP relay while negotiating a direct path, then upgrades to direct (peer-to-peer
  UDP) when NAT traversal succeeds, and falls back to relay (DERP, or a
  self-hosted Peer Relay) if it can't. [Source:
  https://tailscale.com/docs/reference/connection-types] This is transparent to the
  app — a slower relayed connection still completes the HTTPS request, just with
  higher latency; nothing in Fond's retry/backoff logic needs to change for this.
- **VPN not connected at all:** if the user hasn't opened/enabled the Tailscale iOS
  app's VPN, the `https://device.tailnet.ts.net` hostname won't resolve (MagicDNS is
  only reachable through the tailnet) and the request fails outright — this is
  indistinguishable, from Fond's perspective, from "no network," and should route
  into the same offline/retry queue path `PendingAnalysisQueue` already implements
  for network failures. No Tailscale-specific error surface exists to detect
  "VPN installed but disconnected" from inside a normal (non-`tsnet`) app.
  `[INFERENCE]` — not stated by any fetched doc, but follows from §5.1: without
  `tsnet` embedding, Fond has no API into Tailscale's connection state.
- **DERP-only worst case:** even fully relayed, Tailscale connections remain
  end-to-end WireGuard-encrypted; DERP is a blind TCP relay for already-encrypted
  packets. [Source: tailscale-encryption doc, §2 above]

## 10. Request bounds

Existing app-layer bound (`MAX_DECODED_IMAGE_BYTES = 4 * 1024 * 1024` in
`MealAnalyzer/src/contracts.ts`) is unaffected by transport choice — none of the
three options impose an additional Tailscale-side payload limit. The one documented
bandwidth constraint in the whole feature set is specific to **Funnel** ("Traffic
sent over a Funnel is subject to non-configurable bandwidth limits" [Source:
https://tailscale.com/docs/features/tailscale-funnel, "Requirements and
limitations"]), which is out of scope since Funnel is explicitly excluded from this
private-only design. Serve and plain tailnet traffic carry no such limit in any
fetched documentation.

## 11. App Attest necessity

Unchanged conclusion regardless of transport: **App Attest remains necessary.**
Tailscale answers "is this device on my private network," which is a *device/account*
level assertion; App Attest answers "is this specific request coming from an
unmodified instance of this app, running in an environment Apple attests to,"
including protection against a compromised or rehosted binary running *on a device
that is legitimately on the tailnet* (e.g. the owner's own jailbroken phone, or an
extracted/reverse-engineered client reusing tailnet credentials). Apple's own
model requires the server to independently verify the attestation object against
Apple's App Attest root CA and to track a monotonically increasing per-key assertion
counter to detect replay/cloning. [Source:
https://developer.apple.com/documentation/devicecheck/validating-apps-that-connect-to-your-server]
This verification is exactly what `MealAnalyzer/src/InstallationSecurity.ts` and
`appAttest.ts` already implement server-side, and what should move unmodified onto
whatever runs as the gateway in front of the DGX box (§1) — the tailnet's job is to
make that gateway *reachable only* to authorized devices; App Attest's job is to
make sure the thing calling it is really Fond.

## 12. Concrete configuration steps

1. **Tailnet policy file:** add a `tag:fond-gateway` (or `tag:dgx-spark` if not
   splitting identities) to `tagOwners`, and a `grants` rule scoping
   `src: [your-account]`, `dst: [tag:fond-gateway]`, `ip: ["tcp:443"]`. Remove/avoid
   any default allow-all if one exists.
2. **DNS page:** enable MagicDNS (default-on for tailnets created after 2022-10-20)
   and enable HTTPS Certificates; optionally rename the DGX machine first if its
   current name is sensitive (it becomes public in the CT log once HTTPS is on).
3. **On the DGX box:** bind the gateway process and the inference runtime to
   `127.0.0.1` only. Run `tailscale serve --bg <gateway-port>` (or, if using
   Tailscale Services, `tailscale serve --service=svc:fond-gateway --https=443
   127.0.0.1:<port>`) to publish `https://<name>.<tailnet>.ts.net`.
4. **Disable key expiry** on the DGX node (Admin console → Machines → ⋯ → Disable
   Key Expiry), or ensure it's tagged (tags default key expiry off).
5. **iPhone:** install/keep the Tailscale iOS app connected; point Fond's
   `AnalyzerClient`/`AppAttestClient` `baseURL` at the MagicDNS hostname from step 3
   (never a raw `100.x.x.x` literal — see §5.4), no `Info.plist` ATS changes needed.
6. **Optional hardening (Option C):** replace the plain `tailscale serve` proxy
   with a `tsnet`-embedded Go gateway carrying its own tag/identity, so the DGX
   host's own node never appears as a `dst` in any grant and `WhoIs()`/app
   capabilities can drive authorization beyond the static Serve header set.

## 13. Unresolved decisions

- **Serve vs. Tailscale Services vs. `tsnet`-embedded gateway (B vs. C) as the v1
  choice.** Serve is simplest and fully satisfies the threat model for a single-box,
  single-user setup today; the `tsnet` path buys stronger network-identity isolation
  and programmatic app-capability authorization but adds a real software component
  to build and operate. Needs a decision on whether that isolation is worth building
  now vs. deferred until/unless the DGX box grows a second exposed service.
- **Tailnet plan tier.** Personal (free) covers everything load-bearing here
  (grants, tags, MagicDNS, HTTPS, key-expiry control, config audit logs, Tailnet
  Lock) but **not** network flow logs or log streaming (Premium+). Decide whether
  the lack of Tailscale-native data-plane audit logging is acceptable given the
  gateway's own App Attest/request logs already cover it, or whether Premium is
  worth paying for solely for flow logs.
- **Tailnet Lock.** Available on Personal and Enterprise plans (not Standard/Premium
  per the tailnet-lock doc's plan note), and would let the phone (as a signing node)
  cryptographically approve the DGX node joining, removing reliance on trusting
  Tailscale's control plane for node admission. [Source:
  https://tailscale.com/docs/features/tailnet-lock] Not evaluated here for
  UX cost (requires a signing device to be available for any future node changes) —
  worth a follow-up decision given this is a single-owner, high-trust setup where
  the operational overhead may or may not be justified.
- **`tsnet` on iOS feasibility.** Whether Fond itself should ever embed `tsnet`
  (bypassing the requirement for the user to separately run the Tailscale iOS app)
  is unresolved and unsupported by any official doc found — flagged as a future
  research spike, not a current recommendation, per §5.1.
- **Device approval.** Enabling tailnet-wide device approval (Admin console) would
  require manual admin sign-off before any new device — including a future second
  iPhone or a replacement DGX box — can join; worth deciding given the account is
  single-owner and may not need this friction versus its security benefit.
- **Retry/backoff signaling when the VPN itself is down** (§9) — Fond has no way to
  distinguish "Tailscale VPN not connected" from "generic network failure" without
  `tsnet` or shelling out to the Tailscale CLI (not available in an iOS app
  sandbox); decide whether a generic offline-queue retry is sufficient UX or whether
  a Tailscale-specific hint ("open the Tailscale app") is worth surfacing, and if so,
  how it would be detected.

## Sources consulted

- Tailscale Serve — https://tailscale.com/docs/features/tailscale-serve
- Tailscale Funnel — https://tailscale.com/docs/features/tailscale-funnel
- MagicDNS — https://tailscale.com/docs/features/magicdns
- Enabling HTTPS — https://tailscale.com/docs/how-to/set-up-https-certificates
- ACLs — https://tailscale.com/docs/features/access-control/acls
- Grants — https://tailscale.com/docs/features/access-control/grants
- Grants: app capabilities — https://tailscale.com/docs/features/access-control/grants/grants-app-capabilities
- Key expiry — https://tailscale.com/docs/features/access-control/key-expiry
- Auth keys — https://tailscale.com/docs/features/access-control/auth-keys
- Tags — https://tailscale.com/docs/features/tags
- Device approval — https://tailscale.com/docs/features/access-control/device-management/device-approval
- Tailnet Lock — https://tailscale.com/docs/features/tailnet-lock
- Tailscale encryption — https://tailscale.com/docs/concepts/tailscale-encryption
- Connection types (direct/DERP/peer-relay) — https://tailscale.com/docs/reference/connection-types
- Firewall ports / NAT traversal — https://tailscale.com/docs/reference/faq/firewall-ports
- Userspace networking — https://tailscale.com/docs/concepts/userspace-networking
- `tsnet` — https://tailscale.com/docs/features/tsnet
- Tailscale Services — https://tailscale.com/docs/features/tailscale-services
- Logging overview — https://tailscale.com/docs/features/logging
- Configuration audit logging — https://tailscale.com/docs/features/logging/audit-logging
- Install on iOS — https://tailscale.com/docs/install/ios
- Pricing / plan comparison — https://tailscale.com/pricing
- Apple: Establishing your app's integrity (App Attest, client) — https://developer.apple.com/documentation/devicecheck/establishing-your-app-s-integrity
- Apple: Validating apps that connect to your server (App Attest, server) — https://developer.apple.com/documentation/devicecheck/validating-apps-that-connect-to-your-server
- Apple: TN3179 Understanding local network privacy — https://developer.apple.com/documentation/technotes/tn3179-understanding-local-network-privacy
- Apple: TN3151 Choosing the right networking API — https://developer.apple.com/documentation/technotes/tn3151-choosing-the-right-networking-api
- Apple: NEVPNManager — https://developer.apple.com/documentation/networkextension/nevpnmanager
- Apple: NSAppTransportSecurity — https://developer.apple.com/documentation/BundleResources/Information-Property-List/NSAppTransportSecurity

## Repo context referenced

- `Fond/Analyzer/AppAttestClient.swift` — existing App Attest client, `URLSession`-based transport, `baseURL`-relative requests.
- `Fond/Analyzer/AnalyzerClient.swift` — `analyze(requestID:mode:imageData:hints:)` contract.
- `Fond/Database/Analyzer/PendingAnalysisQueue.swift` — offline retry/backoff queue this design should route VPN-down failures through.
- `MealAnalyzer/src/contracts.ts` — `MAX_DECODED_IMAGE_BYTES = 4 MiB`, `MealAnalysisV1` schema, `requestId` format.
- `MealAnalyzer/src/InstallationSecurity.ts`, `appAttest.ts` — server-side App Attest verification and `requestId` replay guard; this is the logic that should move to run in front of the DGX box.
