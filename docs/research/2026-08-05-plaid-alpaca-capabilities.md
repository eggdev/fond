# Plaid and Alpaca capabilities and safety controls

Reviewed: 2026-08-05

## Question

Using current primary Plaid and Alpaca documentation, what account, transaction, investment, holdings, webhook, OAuth/token, paper-trading, live-trading, order, permission, rate-limit, sandbox, compliance, and risk-control capabilities and constraints shape Fond's financial and investment connectors?

## Resolution

Fond should treat Plaid and Alpaca as two different capability classes:

- **Plaid is a read-side financial-data connector.** Initialize only `transactions` and, where needed, `investments`; sync mutable provider facts into Fond; and do not enable Plaid Auth, Transfer, Payment Initiation, processor tokens, or any money-movement route in this connector.
- **Alpaca is initially two connectors, not one:** a read-only portfolio connector and a separately enabled execution connector. Start with direct Trading API credentials for the owner's self-hosted account, add Alpaca Connect OAuth for other Alpaca users later, use paper execution before live execution, and keep Broker API/funding outside the initial boundary.
- **Provider authorization is necessary but insufficient for safety.** Plaid product consent limits data access, and Alpaca OAuth can omit write scopes, but Alpaca's `trading` scope is broad: it authorizes placing, canceling, and modifying orders. Fond therefore needs its own capability grants, approval records, deterministic pre-trade policy, idempotency, reconciliation, audit log, and kill switch before it ever requests live-trading authority.

The provider facts supporting that answer, and the resulting constraints, follow. Statements labelled **Fond inference** are architectural conclusions rather than provider guarantees.

## Plaid: documented capabilities and constraints

### Accounts and balances

An Item represents one login/connection at a financial institution and can contain several accounts. `/accounts/get` returns active accounts associated with an Item, including account identity/type/subtype and cached balances. Plaid says the cached balance generally updates about daily when a regularly updating product such as Transactions or Investments is active; real-time balance requires the paid `/accounts/balance/get` (or another eligible product endpoint). New accounts are not silently added: `NEW_ACCOUNTS_AVAILABLE` tells the app that an account exists, and the user must authorize it through Link update mode. [Plaid Accounts API](https://plaid.com/docs/api/accounts/)

**Fond inference:** store Institution, Item, and Account as separate provider identities. Record the provider's update time and never describe `/accounts/get` balances as real time. Account selection is user consent, not merely a discovery operation.

### Depository and credit transactions

Plaid Transactions covers depository accounts such as checking/savings, credit cards, and some loan accounts. It can return up to 24 months of history with date, amount, merchant, category, location, and other fields. Plaid recommends cursor-based `/transactions/sync` for new integrations. Each cursor fetch can contain `added`, `modified`, and `removed` records; all three must be applied. Plaid usually checks institutions one or more times per day, with institution-dependent timing. On-demand `/transactions/refresh` is an optional, separately enabled and billed add-on. [Transactions overview](https://plaid.com/docs/transactions/) [Transactions API](https://plaid.com/docs/api/products/transactions/)

Transactions are not immutable. A pending transaction becomes a removed pending record plus a newly added posted record, sometimes linked through `pending_transaction_id`; amounts and descriptions can change, and even posted transactions can later be modified or removed. Plaid explicitly requires consumers to apply the complete sync delta. [Transaction states](https://plaid.com/docs/transactions/transactions-data/)

**Fond inference:** keep raw provider observations and a reconciliation history. Upsert by provider Item/account/transaction identity, represent pending-to-posted linkage, and preserve categorization corrections. A transaction webhook is a prompt to pull the authoritative delta, not the financial event itself.

### Investments and holdings

Plaid Investments supports user-authorized investment accounts in the United States and Canada. `/investments/holdings/get` returns accounts, securities, holdings, quantities, institution price/value, cost basis, and tax lots where the institution supplies them. `/investments/transactions/get` has a securities-specific schema and provides up to 24 months of investment activity. Investment cash-flow signs differ from ordinary Transactions: for example, a sale/inflow is negative and a purchase/outflow is positive. [Investments overview](https://plaid.com/docs/investments/) [Investments API](https://plaid.com/docs/api/products/investments/)

Plaid normally checks investment data overnight after market hours. `HOLDINGS: DEFAULT_UPDATE` signals detected holding quantity/price changes; `INVESTMENTS_TRANSACTIONS: DEFAULT_UPDATE` signals new or canceled activity; and `HISTORICAL_UPDATE` signals initialization readiness. `/investments/refresh` is an optional add-on. [Investments overview](https://plaid.com/docs/investments/)

**Fond inference:** Plaid Investments is suitable for consolidated analysis, budgeting, and outside-account visibility, but not for intraday trading decisions. Preserve nullable/unknown cost basis and tax-lot fields rather than manufacturing values. Alpaca remains the execution account's fresher operational source; reconciliation must tolerate timing and valuation differences between the two providers.

### Link, institution OAuth, and tokens

The normal flow is server-created `link_token` -> client-hosted Link -> temporary `public_token` -> server-side `/item/public_token/exchange` -> persistent Item `access_token`. The access token authorizes product calls only when used with Fond's Plaid client ID and secret. [Link overview](https://plaid.com/docs/link/) [Items API](https://plaid.com/docs/api/items/)

Plaid requires OAuth support for integrations connecting to financial institutions in the US, EU, and UK; many large US institutions and all EU/UK institutions require it. The user authenticates at the institution and grants data permissions. Missing product/account consent produces errors such as `ACCESS_NOT_GRANTED`; update mode is the documented path for requesting a later product/account permission or repairing an unhealthy connection. [Plaid OAuth guide](https://plaid.com/docs/link/oauth/)

Plaid access tokens do not expire by default. They must stay server-side in persistent secure storage, may be rotated with `/item/access_token/invalidate`, and become invalid when `/item/remove` disconnects the Item. Plaid's launch checklist says access tokens and Item IDs must never be exposed client-side and recommends deleting unused Items. [Items API](https://plaid.com/docs/api/items/) [Plaid launch checklist](https://plaid.com/docs/launch-checklist/)

**Fond inference:** encrypt access tokens with a deployment-managed key, bind each token to one member and household-owned connection record, redact tokens from logs/traces/errors, and expose explicit rotate/disconnect operations. The self-hosted UI/CLI receives only Fond connection IDs and short-lived Link material, never Plaid credentials or access tokens.

### Webhooks

Transactions uses `SYNC_UPDATES_AVAILABLE` to tell the client to resume `/transactions/sync`. Investments and Items have their own update, error, consent-expiration, revocation, and new-account events. Plaid retries failed webhooks for up to 24 hours, warns that events may be duplicate or out of order, and recommends a fast receiver that persists work before processing. If the retry window is missed, the consumer must recover by polling because all webhook data is also obtainable from the APIs. [Plaid webhooks](https://plaid.com/docs/api/webhooks/) [Transactions webhooks](https://plaid.com/docs/transactions/webhooks/)

Plaid signs outgoing webhooks in `Plaid-Verification`. Verification requires enforcing ES256, fetching the indicated JWK, checking the signature and a maximum age of five minutes, and comparing the signed SHA-256 value with the exact raw request body. Plaid describes verification as optional; **Fond should make it mandatory**. [Plaid webhook verification](https://plaid.com/docs/api/webhooks/webhook-verification/)

**Fond inference:** use a durable, idempotent webhook inbox. A verified webhook only schedules a provider pull; it never directly mutates derived budgets or recommendations. Key webhook jobs by provider event/body hash and make cursor processing transactionally update the cursor and imported facts.

### Sandbox and rate limits

Plaid Sandbox supports Link and API functionality, unlimited test Items, programmable data/scenarios, `/sandbox/public_token/create` for CI without automating Link, and `/sandbox/item/fire_webhook`. Plaid cautions that Sandbox does not represent the full complexity of institution-specific production data and recommends a live-data Trial before launch. [Plaid Sandbox](https://plaid.com/docs/sandbox/)

Relevant published production defaults as of the review date include:

| Endpoint | Per Item | Per client |
| --- | ---: | ---: |
| `/accounts/get` | 15/minute | 15,000/minute |
| `/accounts/balance/get` | 5/minute, 30/hour | 1,200/minute |
| `/transactions/sync` | 50/minute | 2,500/minute; only 500/minute with an empty cursor |
| `/transactions/refresh` | 2/minute, 120/hour, 2,880/day | 100/minute, 18,000/hour, 432,000/day |
| `/investments/holdings/get` | 15/minute | 2,000/minute |
| `/investments/transactions/get` | 30/minute | 20,000/minute |
| `/investments/refresh` | 1/minute, 10/hour, 20/day | 100/minute, 6,000/hour, 144,000/day |

Plaid says this table is not exhaustive, individual limits may differ, and limits may change. [Plaid rate-limit reference](https://plaid.com/docs/errors/rate-limit-exceeded/)

**Fond inference:** webhook/cursor-driven ingestion, bounded concurrency per Item, the maximum useful page size, exponential backoff with jitter, and configurable provider budgets are required. Manual refresh must be rate-limited and visibly distinguish cached from refreshed data.

### Plaid permission and compliance boundary

Production/OAuth access can require a complete app/company profile, Plaid agreement, and security questionnaire. Plaid's launch checklist says to initialize only intended products, provide required notice/consent, support revocation/update-mode flows, and remove Items on disconnect. [Plaid OAuth guide](https://plaid.com/docs/link/oauth/) [Plaid launch checklist](https://plaid.com/docs/launch-checklist/)

Transactions and Investments are data products; Plaid exposes Auth, Transfer, Payment Initiation, and processor capabilities separately. **Fond inference:** a connector that is configured only for Transactions/Investments and whose adapter allowlists only their read/sync/Item-management endpoints cannot initiate bank movement. Do not request Auth, account/routing data, processor tokens, Transfer, or Payment Initiation as a convenience. Treat adding any of them as a new security and compliance decision, not a flag on the existing connector.

## Alpaca: documented capabilities and constraints

### Choose the correct Alpaca product

Alpaca distinguishes:

- **Trading API:** an individual Alpaca customer or personal trading app accesses its own Alpaca account.
- **Connect API/OAuth:** a third-party application connects to accounts that users already hold at Alpaca.
- **Broker API:** a business creates brokerage accounts and supplies account-opening, funding, and trading experiences to its own end users. Alpaca names broker-dealers and RIAs among Broker API use cases. [Market Data API overview](https://docs.alpaca.markets/us/docs/about-market-data-api) [Connect API overview](https://docs.alpaca.markets/us/docs/about-connect-api) [Broker API overview](https://docs.alpaca.markets/us/docs/about-broker-api)

**Fond inference:** the current single-owner, self-hosted installation should use Trading API. A future Fond service connecting existing Alpaca customers should use Connect OAuth. Broker API is a different business/compliance architecture and must not be pulled into the initial connector merely because it offers funding and account-opening APIs.

### Account, position, activity, and portfolio reads

Trading API exposes the account (`/v2/account`), open positions (`/v2/positions`), order history/current orders (`/v2/orders`), account activities (`/v2/account/activities`), and equity/P&L time series (`/v2/account/portfolio/history`). The account object includes cash, equity, portfolio value, buying power, margin values, and flags including `trade_suspended_by_user`, `trading_blocked`, `transfers_blocked`, `account_blocked`, and `shorting_enabled`. [Trading account](https://docs.alpaca.markets/us/docs/account-plans) [Positions](https://docs.alpaca.markets/us/docs/working-with-positions) [Account activities](https://docs.alpaca.markets/us/reference/account-activities-3) [Portfolio history](https://docs.alpaca.markets/us/reference/getaccountportfoliohistory-1)

Market Data is a separate API/subscription surface. The free Trading API Basic plan provides IEX real-time equities data rather than all-exchange SIP coverage; feed entitlement affects what a strategy can see. [Market Data API overview](https://docs.alpaca.markets/us/docs/about-market-data-api)

**Fond inference:** record both account facts and the market-data feed/as-of time used for analysis. Portfolio state is not the same thing as a market-data entitlement, and recommendations must not imply consolidated-market coverage when only IEX data was available.

### Authentication and permissions

For a user's own Trading API account, paper and live accounts have separate API keys and hosts (`paper-api.alpaca.markets` versus `api.alpaca.markets`); credentials for one environment cannot be used in the other. Trading API currently uses key ID/secret headers, while Alpaca's newer short-lived client-credentials flow is documented for Broker API and explicitly not yet available for Trading API. [Alpaca authentication](https://docs.alpaca.markets/us/docs/authentication)

For third-party apps, Alpaca OAuth authorization-code flow accepts an `env` of `paper` or `live`; omitting it can ask the user to authorize both. Read-only Trading API access is assumed by default. Optional scopes are `account:write` (account configurations/watchlists), `trading` (place, cancel, or modify orders), and `data` (Market Data API). The code exchange includes the client secret and must happen on the backend; state should be an unguessable anti-forgery value and the redirect URI must be pre-registered. An OAuth token can authorize one live account, one paper account, or both. [Alpaca OAuth guide](https://docs.alpaca.markets/us/docs/using-oauth2-and-trading-api)

Alpaca warns never to expose client secrets or OAuth access tokens publicly. Connect apps must register; commercial apps must disclose monetization and obtain written approval, and an app needs Alpaca approval to enable live trading for other users. [Connect API overview](https://docs.alpaca.markets/us/docs/about-connect-api)

**Fond inference:** store the environment as an immutable credential attribute and reject host/credential mismatches. Request no OAuth scopes for analysis. Request `trading` only through a separate, explicit paper or live enablement. Do not request `account:write` merely to obtain safety settings: it also permits changing configurations, and broadens authority. Direct API keys appear as a full-account secret rather than a least-privilege token, so Fond must impose an even stronger internal capability boundary around them.

### Paper versus live trading

Paper Trading uses the same API specification with distinct credentials/host, and does not route orders to a live exchange. It simulates fills from current quotes. Alpaca says it does not model market impact, information leakage, latency slippage, queue position, price improvement, regulatory fees, or dividends; it also does not validate order quantity against displayed NBBO liquidity. [Paper Trading](https://docs.alpaca.markets/us/docs/paper-trading)

Live trading requires an approved Alpaca brokerage account. Alpaca's current account documentation describes individual taxable accounts, listed US stocks and selected cryptocurrencies, margin account behavior, and provider-side account/trading blocks. [Trading account](https://docs.alpaca.markets/us/docs/account-plans)

**Fond inference:** paper success validates integration state machines and Fond's policies, not profitability, liquidity, or live execution quality. Promotion from paper to live needs a fresh capability grant, distinct credentials, explicit environment assertions in every command/event/audit record, and a review based on live-risk limits rather than paper returns.

### Orders and execution events

Trading API can monitor, place, replace, and cancel orders. It supports market, limit, stop, and advanced order classes such as bracket/OCO/OTO, subject to asset, time-in-force, session, and buying-power rules. Alpaca applies buying-power checks to opening long and short orders; open orders consume buying power until filled or canceled. A caller can provide a `client_order_id`, and Alpaca recommends the streaming interface for maintaining order state. [Orders at Alpaca](https://docs.alpaca.markets/us/docs/orders-at-alpaca) [Working with orders](https://docs.alpaca.markets/us/docs/working-with-orders)

For direct Trading API, order/account changes arrive through the `trade_updates` WebSocket rather than conventional HTTP webhooks. Events cover fills, partial fills, cancellations, rejections, and other order changes. The OAuth token can authenticate that stream. Alpaca notes that most Market Data users may have only one active stream connection. [Trading WebSocket](https://docs.alpaca.markets/us/docs/websocket-streaming) [Alpaca OAuth guide](https://docs.alpaca.markets/us/docs/using-oauth2-and-trading-api)

**Fond inference:** use a durable stream consumer plus periodic REST reconciliation; a WebSocket disconnect cannot be allowed to lose order state. Generate a stable `client_order_id` from Fond's execution intent, persist the intent before submission, and resolve uncertain responses by querying Alpaca before retrying. Persist Alpaca's order ID, all state transitions, fills, and `X-Request-ID` values.

### Provider risk controls and their limits

Alpaca's current account configurations can disable overnight trading, force long-only mode (`no_shorting`), cap the margin multiplier, cap options level, and block new orders (`suspend_trade`). The account also exposes provider- or user-imposed block flags. [Account configurations](https://docs.alpaca.markets/us/reference/patchaccountconfig-1) [Trading account](https://docs.alpaca.markets/us/docs/account-plans)

Alpaca rejects potential self-interacting/wash-trade orders and applies a limit-price sanity check. Its current user-protection documentation now uses the Intraday Margin Rule rather than legacy Pattern Day Trader controls. Under the documented rule, risk is measured continuously, margin deficits can produce calls and restrictions, losses can exceed collateral, and Alpaca may liquidate securities without advance notice to satisfy a call. [User protection](https://docs.alpaca.markets/us/docs/user-protection) [Intraday Margin Rule](https://docs.alpaca.markets/us/docs/the-intraday-margin-rule)

As of July 2026, Alpaca removed `pattern_day_trader`, day-trade-count/buying-power fields, and `pdt_check`/`dtbp_check` configurations from both Trading and Broker APIs. [Alpaca changelog: PDT fields removed](https://docs.alpaca.markets/us/changelog/2026-07-06-pdt-db49dba)

**Fond inference:** do not model the removed PDT fields. More importantly, broker rejections, buying-power checks, wash-trade prevention, and margin enforcement are last-line provider controls—not Fond's authorization or suitability layer. Fond must reject unsafe or unauthorized intents before sending them to Alpaca.

### Rate and connection limits

Alpaca's current primary Trading API documentation surveyed for this ticket does not publish one stable numeric REST limit for the Trading API. API references document `429 Too Many Requests` on rate-limited data routes, and Market Data entitlements and stream connection counts vary by plan. Therefore, a historical hard-coded “200 requests/minute” assumption should not become a contract without confirmation from the active account/Alpaca support.

For the future Broker API, limits are partner-specific and apply across the correspondent rather than per end-user. Every response reports `X-RateLimit-Limit`, `X-RateLimit-Remaining`, and `X-RateLimit-Reset`; exceeding the budget returns 429. Sandbox limits are deliberately much lower and are not a production-capacity proxy. [Broker API rate limits](https://docs.alpaca.markets/us/docs/broker-api-rate-limits)

**Fond inference:** make all Alpaca REST budgets configurable, centralize throttling per credential/correspondent, honor 429 and reset metadata when provided, apply jittered backoff, and prefer order streams to rapid polling. Load-test Fond with fakes, not Alpaca paper/Broker sandbox.

### Compliance and money-movement boundary

Alpaca Securities is the broker-dealer for live Trading API accounts and performs brokerage onboarding. Connect permits non-registered developers/fintechs to build OAuth apps, but Alpaca approval is required for live trading on behalf of other users and commercial use must be disclosed. Broker API is explicitly the path for businesses building full account-opening, funding, and trading experiences, with setup depending on a broker-dealer, RIA, or trading-app relationship. [Trading account](https://docs.alpaca.markets/us/docs/account-plans) [Connect API overview](https://docs.alpaca.markets/us/docs/about-connect-api) [Broker API overview](https://docs.alpaca.markets/us/docs/about-broker-api)

Broker API can create ACH/wire transfers and can combine Plaid processor tokens with Alpaca funding. Those capabilities are real money movement and carry separate review and information requirements. [Funding accounts](https://docs.alpaca.markets/us/docs/funding-accounts) [ACH funding](https://docs.alpaca.markets/us/docs/ach-funding)

**Fond inference:** do not implement Alpaca Broker funding, bank relationships, journals, wallets, or transfer endpoints in the initial investment connector. Open-source code, personal self-hosting, portfolio analytics, personalized recommendations, automated trading for other people, and operating a managed investment product do not necessarily have the same regulatory posture. Provider approval does not answer whether Fond is acting as an investment adviser, broker, or fiduciary. Obtain qualified securities/privacy counsel before offering recommendations or execution to other users; this research makes no legal classification.

## Required Fond connector contract

The documented provider behavior implies this initial contract:

1. **Separate capability grants.** Model `plaid.financial.read`, `plaid.investments.read`, `alpaca.portfolio.read`, `alpaca.paper.trade`, and `alpaca.live.trade` independently. No “finance connected” super-permission.
2. **Member-private ownership.** Tokens, accounts, holdings, transactions, proposals, approvals, and executions belong to the individual household member unless explicitly shared as a derived household artifact.
3. **Read-only defaults.** Plaid enables Transactions/Investments only. Alpaca OAuth begins with default read-only access and an explicit environment. Direct API keys are wrapped in a read-only Fond adapter until an execution capability is separately enabled.
4. **No funding routes.** The endpoint allowlist excludes Plaid Transfer/Auth/Payment/processor routes and Alpaca Broker/ACH/wire/journal/wallet transfer routes. Adding money movement requires a new Wayfinder decision.
5. **Execution isolation.** Model/recommendation code writes structured trade proposals only. A deterministic execution service alone may convert an approved proposal into a provider order.
6. **Approval-bound intent.** Approval binds account, paper/live environment, symbol/asset ID, side, quantity/notional, order type, limit/stop values, time-in-force, maximum acceptable price/quote age, and expiration. Any changed field creates a new proposal.
7. **Pre-trade policy.** Default to long-only equities/ETFs, no margin expansion, no options, no crypto, no shorting, no extended/overnight hours, bounded order/position/daily notional, and no action on stale data. Every relaxation is an explicit versioned policy.
8. **Idempotent execution and reconciliation.** Persist intent before I/O; use a stable client order ID; consume provider events durably; reconcile against REST after disconnects, timeouts, and ambiguous responses; never blindly retry an order submission.
9. **Two kill switches.** Fond has a synchronous global/account trading disable checked before every provider call. Where separately authorized, Alpaca `suspend_trade` can be a defense-in-depth provider switch; it is not a substitute for revoking/rotating exposed credentials.
10. **Provenance and audit.** Retain raw provider facts, cursor/event checkpoints, provider timestamps, feed entitlement, provider/model/policy versions, proposals, human/policy approvals, order/fill transitions, rejection reasons, and Plaid/Alpaca request identifiers without logging secrets.
11. **Test gates.** Plaid Sandbox tests cursor pagination, pending-to-posted churn, removals, duplicate/out-of-order/invalid webhooks, Item repair/revocation, and throttling. Alpaca tests fakes first, then paper order lifecycles, disconnect/reconciliation, rejection and buying-power paths, and environment isolation. Live trading is never part of ordinary CI.
12. **Commercialization gate.** Before another person's live brokerage account can be connected, verify current Alpaca Connect approval/terms and obtain a legal/compliance review of Fond's recommendation and automation model. Broker API remains a later, explicit product decision.

## Facts that must be re-verified during implementation

Provider documentation, entitlements, and rules are moving targets. In particular:

- Confirm the Fond Plaid account's approved products, plan, institutions, pricing, and actual per-client limits.
- Confirm whether Investments and on-demand refresh add-ons are enabled before designing freshness promises.
- Confirm the active Alpaca account's assets, options/margin permissions, market-data feed, Trading API limit behavior, and OAuth token lifecycle/revocation behavior.
- Re-read the Alpaca account schema and user-protection changelog; the PDT-to-intraday-margin change in July 2026 demonstrates why generated provider schemas and conformance tests must be versioned.
- Re-run legal/compliance review when moving from personal self-hosting to recommendations or live execution for other people.
