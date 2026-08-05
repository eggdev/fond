# Household purchase ingestion across Costco, Instacart, and Amazon

Research only — no implementation. This answers the Wayfinder ticket:

> Using current primary provider documentation and terms, which supported APIs,
> exports, receipts, email flows, partner programs, or other user-authorized
> mechanisms can ingest item-level household purchases from Costco, Instacart,
> and Amazon, and what data quality, access, automation, privacy, and longevity
> constraints would Fond face?

Sources were checked on 2026-08-05. Provider facts are linked to current official
documentation. Statements marked **[INFERENCE]** are conclusions from the
documented interfaces or from the absence of a documented interface; they are not
provider promises. This is product and technical research, not legal advice.

## Resolution

Fond should **not** make authenticated retailer-page scraping, browser agents,
stored retailer passwords, or session-cookie replay part of the product. Costco
expressly prohibits bots and automated extraction; Instacart's May 2026 terms
expressly prohibit unapproved automated/agentic access; Amazon's retail site terms
exclude data-mining/robot extraction. Even if a scraper worked today, it would be
the highest-risk and shortest-lived path.

The supported path is a provider-neutral, provenance-preserving import pipeline
with several adapters, in this order:

1. **User-routed final receipt emails and user-uploaded artifacts** (`.eml`, PDF,
   CSV, image) are the universal baseline. Instacart explicitly emails a full
   receipt after delivery. Costco exposes printable warehouse and Costco.com
   receipts, and its online confirmations contain item numbers. Amazon provides
   order confirmations, invoices/order views, and an asynchronous "Your Orders"
   personal-data export. These sources require no retailer credentials in Fond.
2. **Manual privacy/export imports** provide backfill, never continuous sync.
   Costco and Instacart both provide verified personal-information access requests;
   Amazon's Privacy Central lets an authenticated customer request "Your Orders."
   Provider documentation does not promise stable schemas or recurring delivery,
   so Fond must retain the raw artifact and version its parsers.
3. **Amazon Business Reporting API** is the one current official, automatable,
   item-level history connector found. It returns order-line product details,
   quantities, unit prices, charges, sellers, and related shipment information.
   It is available only to Amazon Business customers and approved developers with
   the Amazon Business Analytics role; it is not an API for an ordinary Amazon
   retail buyer account.
4. **Instacart Business CSV/PDF receipt exports** are supported for Business
   accounts and can be imported, but a household should not be forced into a
   business account merely to unlock an export. Instacart Connect is retailer-only,
   while the public Developer Platform creates shoppable lists/recipes and does
   not expose a customer's past Marketplace orders.
5. **Costco has no documented member purchase-history API. [INFERENCE]** Use its
   member-facing receipt/download channels only, and ask Costco for a licensed
   integration if the future managed service needs continuous ingestion.

This yields useful automation without making the household inventory ledger depend
on an unsupported interface. It also preserves a future upgrade path: an official
provider connector can emit the same normalized purchase observations as an email,
CSV, or receipt parser.

## Capability matrix

| Provider / mechanism | Officially supported? | Item-level quality | Permission and automation | Longevity assessment |
|---|---|---|---|---|
| Costco in-warehouse receipts in the member account | Yes, interactive member feature | Receipt lines can be parsed into candidate SKU/description, price, and transaction detail; exact field quality is **[INFERENCE]** because the help page does not publish a schema | Membership must be verified and linked; no API; manual print/download/upload only | Medium as a user feature, low as an automated integration. Online window is two years and has explicit exclusions |
| Costco.com invoice / confirmation email | Yes | Better product text and documented Costco item number; ordered does not always mean received/kept | User downloads/forwards; no documented OAuth/API | Medium; retain source because templates and invoice layouts can change |
| Costco privacy access request | Yes, subject to identity verification and applicable rights | Scope/file format not promised by the public notice | Manual, asynchronous, unsuitable for polling | Low as a recurring connector; useful backfill only |
| Instacart final receipt email / account receipt | Yes | Strongest household grocery artifact: completed line items plus replacements/refunds, weight-driven adjustments, charges and later issue refunds | User forwards a selected email or uploads it; account page must not be scraped | Medium-high for forwarded email; parser must tolerate template changes and later corrections |
| Instacart Business PDF/CSV export | Yes, Business only | Structured receipt history; actual CSV schema is not contractually described on the help page | Owner/admin/buyer permissions determine visible history; manual export with emailed download link | Medium; Business feature, not a consumer API contract |
| Instacart personal-information request | Yes | Contents/schema not promised publicly | Identity verification; manual and asynchronous | Low for ongoing sync; backfill/portability only |
| Instacart Developer Platform | Yes, for app developers | Product/list data going **to** a shoppable page, not completed purchases coming back | API key, launch review/production approval; no customer order-history scope documented | Not applicable to ingestion; potentially useful later for shopping-list handoff |
| Instacart Connect Fulfillment API | Yes, for contracted retailer partners | Detailed orders that the retailer itself created through Connect | Signed agreement, assigned servers, client ID/secret, retailer storefront | Strong for a retailer, unavailable for Fond's general consumer-history use case |
| Amazon retail "Your Orders" personal-data export | Yes, authenticated customer flow | Historically useful structured order data, but the current public page publishes no schema **[INFERENCE]** | User requests and confirms; Amazon later emails a secure download; no recurring API | Medium for backfill, low for continuous sync; treat every file shape as versioned input |
| Amazon retail confirmations / invoices / receipt uploads | Yes | Likely item name, quantity, price, and order ID, but exact coverage is **[INFERENCE]** because Amazon does not publish a retail receipt schema; weaker as current inventory because later events may change the order | User forwards/downloads; no retailer password or browser session in Fond | Medium; robust if raw messages are retained and correction events reconcile by order/item ID |
| Amazon Business Reporting API | Yes, approved Business integration | High: ASIN/product details, quantity, unit price, charges, seller, order/date; shipment-line endpoint adds delivery/receiving context | Amazon Business approval, assigned Analytics role, OAuth customer/admin consent; private or App Center app | Highest official automation, but partner approval and API/version dependence remain |
| Amazon SP-API / Product Advertising or Creators API | Yes, but for sellers/vendors or affiliate product discovery | Not the connecting customer's household buyer history | Program-specific approval and terms | Not an ingestion path |
| Card/Plaid transaction | Yes, outside these retailer systems | Merchant/date/amount only; no item or quantity | User links financial account | Durable reconciliation signal, never an inventory increment source |

## Costco

### Supported member mechanisms

Costco documents in-account access to in-warehouse receipts after membership
verification. Receipts appear in six-month increments for **up to two years**, can
take up to 24 hours to appear, and are limited to the membership linked to the
signed-in Costco.com account. The documented exclusions are important: Instacart
orders, Food Court, Optical, and Travel do not appear; gasoline is available only
for purchases on or after 2024-09-30, and Pharmacy lines display as "Universal."
Older receipts require visiting a warehouse membership desk. See Costco's
[warehouse receipt instructions](https://customerservice.costco.com/app/answers/detail/a_id/10306).

Costco.com order invoices are also available online for two years; customer service
can email an older receipt to the original billing email address. See
[Costco.com receipt retrieval](https://customerservice.costco.com/app/answers/answer_view/a_id/758/).
For online orders, Costco says both the order detail and order/shipping confirmation
email contain the specific Costco item number. See
[finding an ordered item's item number](https://customerservice.costco.com/app/answers/detail/a_id/5885/).

These are valid **human download/forward/upload** sources. Fond may accept a file
the member deliberately obtained, a photographed paper receipt, or a confirmation
email the member deliberately routed to Fond. It must not turn the account pages
into an unofficial API.

Costco also offers a verified Data Rights Request. Its current privacy notice says
a user or authorized agent may request access, correction, or deletion, and Costco
must verify the user's identity or the agent's authority. Costco's published 2024
metrics report an average of 22 days for access requests, demonstrating that this
is a rights workflow rather than near-real-time sync. The notice does not promise
that the response includes a stable purchase-history file or schema. See
[Costco's privacy notice](https://www.costco.com/privacy-policy.html) and
[Data Rights Request](https://www.costco.com/RightsRequest.zu).

### Unsupported automation

No public API that authorizes a Costco member to grant a third-party application
access to their household purchase history was found in Costco's official customer,
privacy, or developer materials. **[INFERENCE]** A private vendor/partner interface
may exist, but it is not a supported product dependency until Costco grants Fond
access and contract terms for this use case.

Costco's site terms make authenticated scraping an unacceptable fallback. The
license excludes collection/use of product listings or descriptions and use of
"data mining, bots, spiders, automated tools or similar data gathering and
extraction methods," directly or indirectly. See
[Costco Terms and Conditions of Use](https://www.costco.com/f/-/terms-and-conditions-of-use).
The separately operated Costco Same-Day experience likewise says users may access
only through interfaces Instacart provides and may not scrape it. See
[Costco Same-Day Terms](https://sameday.costco.com/terms).

### Data-quality consequences

- Warehouse receipts are authoritative evidence that an SKU was purchased, but
  receipt abbreviations are not a food ontology. A Costco item may represent a
  multipack, variable weight, nonfood good, or a prepared food whose ingredient
  decomposition cannot be inferred from the receipt alone.
- Costco.com item numbers make catalog reconciliation much better, but Fond cannot
  build a catalog by scraping Costco product listings under the current terms.
  User-provided package barcode/label data, licensed product data, or explicit
  human matching must fill that gap.
- A purchase is not proof that the item entered the kitchen: gifts, immediate
  consumption, returns, damaged goods, and split households require confirmation
  or later corrections.
- Because Instacart orders are expressly excluded from Costco's warehouse history,
  deduplication must understand `retailer = Costco` and `channel = Instacart` as a
  distinct source, not assume Costco covers it.

## Instacart

### Supported customer artifacts

Instacart explicitly says it emails the customer a copy of the **full receipt once
delivery is complete** and also exposes the receipt in the user's order history.
Its receipt help describes pre-delivery refunds, "Not Charged" items, additional
charges, weight/replacement adjustment charges, post-delivery issue refunds, tips,
and final total. See [Instacart receipts and charges](https://www.instacart.com/help/section/360007902791/360050876371).
This is the best of the three ordinary-consumer sources for grocery inventory,
because the post-fulfillment receipt distinguishes requested items from what was
actually charged and delivered more clearly than a checkout confirmation.

Instacart Business adds an official export: users can export receipt history as
PDF and CSV and receive an email notification/download link; organization admins
can export team receipts from the Dashboard. The export can be filtered by date
range, user roles, and files. See
[Instacart Business receipt exports](https://www.instacart.com/help/section/3375565582/3216676979).
This is a useful optional adapter for an existing Business household/account, but
it is not documented as a consumer-account feature.

Instacart also permits customers to request a copy of their personal information
and recognizes an authorized agent. The help page does not specify the returned
purchase fields, file formats, frequency, or SLA. See
[Instacart personal-information access](https://www.instacart.com/help/section/360008840551).
Treat it as manual backfill and preserve the untouched archive.

### APIs do not expose Marketplace purchase history to Fond

The current Instacart Developer Platform is for applications that create product
discovery, shopping-list, recipe, and cart handoff experiences. Its documented
API suites are Shopping APIs and Retailer APIs; it does not document a customer
OAuth scope or endpoint for reading completed Marketplace orders. See the
[Developer Platform introduction](https://docs.instacart.com/developer_platform_api)
and [API overview](https://docs.instacart.com/developer_platform_api/api/overview/).
The production-key process also includes integration/demo approval and is described
as averaging 30–40 days from access request to demo approval. See
[Developer Platform getting started](https://docs.instacart.com/developer_platform_api/get_started/overview/).

Instacart Connect has detailed fulfillment order objects, including requested and
fulfilled quantities, but it is explicitly for **retailer partners integrating
their own ecommerce storefront**. The prerequisites include a signed Instacart
agreement, assigned development/production servers, client ID/secret, and the
retailer's storefront. See [Instacart Connect](https://docs.instacart.com/connect/)
and its [Fulfillment API](https://docs.instacart.com/connect/fulfillment/).
It can return orders the integrating retailer created; it is not a general-purpose
API for a household to read its existing Instacart Marketplace history.

### Terms and agent restrictions

Instacart's current consumer terms, last updated 2026-05-07, are unusually explicit.
They prohibit scraping, crawling, data-mining, collecting, harvesting, or otherwise
accessing services/content except through interfaces Instacart expressly
authorizes. Automated systems and AI agents may access an account only when
Instacart expressly authorizes them, using provided interfaces, tokens, scopes,
and purposes. Instacart may limit, suspend, revoke, update, or disable those
interfaces, and it requires approved agents to identify themselves. The terms also
restrict using service data to train or improve ML/LLM systems. See
[Instacart Terms, sections 4.3–4.4](https://www.instacart.com/terms?locale=en_US).

Consequently:

- Fond must not drive the Instacart website or app with a browser agent to harvest
  orders, even when the household supplies credentials.
- A user forwarding their own final receipt to Fond is materially different from
  Fond automating Instacart's service: Fond receives an artifact the user chose to
  send. **[INFERENCE]** Before a managed/commercial release, counsel should still
  review receipt parsing and any Instacart content retention against applicable
  terms and copyright/database rules.
- Instacart-derived receipt/product text must not be added to a general model
  training corpus. Fond should parse it deterministically or with an ephemeral
  local model for that household's transaction, not train a shared model on it.

### Data-quality consequences

- Ingest only the completed/final receipt as the initial inventory event. A cart
  or order confirmation reflects intent, not picked quantities.
- Preserve requested, substituted, fulfilled, not-charged, and refunded states as
  separate fields. Do not collapse them into one item before reconciliation.
- Weighted grocery quantities and later issue refunds can change after checkout;
  use provider order ID plus line identity/fingerprint for idempotent corrections.
- Instacart prices may differ from in-store prices, and tips/service/delivery fees
  are not inventory value. Retain charge allocation for finance but keep it out of
  food quantity.

## Amazon

### Ordinary retail account: supported artifacts, no buyer-history API found

An Amazon customer can review orders/invoices and use Amazon Privacy Central's
authenticated [Request Your Data](https://www.amazon.com/hz/privacy-central/data-requests/preview.html)
flow to request "Your Orders." The workflow requires account authentication and
confirmation, then delivers a secure download asynchronously. Amazon's public
page does not publish a versioned order-export schema, delivery SLA, incremental
cursor, webhook, or third-party authorization flow. **[INFERENCE]** Fond should
support a user-initiated archive upload, store the source hash and parser version,
and regard every file/column change as a normal importer-version event.

Order confirmations and invoices are legitimate user-provided inputs. **[INFERENCE]**
They commonly contain order/item identifiers and product, quantity, price, tax,
and address data, but Amazon does not publish a stable retail receipt schema. An
order may later split into shipments, be partially cancelled, returned, or refunded.
The ingestion model must therefore treat confirmation as `ordered`, a
shipment/final receipt as evidence for `received`, and returns/refunds as
superseding corrections. Amazon-owned Whole Foods provides a useful explicit
example: Dash Cart customers receive an email receipt, and receipts also appear in
Amazon "Your Orders" filtered to Local Store Orders. See
[Whole Foods customer-service FAQs](https://wfm.amazon.com/customer-service/topics).

No current official API was found that lets an ordinary Amazon retail buyer OAuth
an independent household application to read that buyer's Amazon.com order
history. **[INFERENCE]** The following similarly named programs are not substitutes:

- [Selling Partner API](https://developer.amazonservices.com/) exposes orders,
  shipments, payments, and other data to Amazon **sellers and vendors**, not the
  signed-in customer's buyer history.
- Amazon's Creators/Product Advertising APIs expose product/affiliate content
  under the Associates program; they do not authorize reading a customer's private
  retail order history. See the
  [Associates program policies](https://affiliate-program.amazon.com/help/operating/policies).

Amazon's [Conditions of Use](https://www.amazon.com/conditionsofuse) reserve
automated extraction and exclude collection/use of product listings and use of
data-mining, robots, or similar gathering tools from the ordinary site license.
Fond should not scrape "Your Orders," install an order-history browser extension,
or store/replay Amazon session cookies as a product connector.

### Amazon Business: a real item-level API, with a gated audience

Amazon Business is the major exception. Amazon says its REST APIs let Business
customers programmatically access orders, shipments, payments, and other data.
See [What are Amazon Business APIs?](https://docs.business.amazon.com/docs/what-are-amazon-business-apis).

The Reporting API's `getOrderLineItemReports` operation returns detailed line items
with order metadata, order-line ID, purchase-order references, product details,
actual unit price, quantity, charges, tax exemption, pricing program, sustainability
attributes, and seller. Shipment-line reports add shipment/product/charge fields
and receiving status/quantity. Requests can query at most a 366-day span and return
at most 100 results per page; current default rate is 0.5 requests/second with a
burst of 10. See the
[Reporting API overview](https://docs.business.amazon.com/docs/reporting-api-overview),
[retrieving order line items](https://docs.business.amazon.com/docs/retrieving-order-line-items),
and [v2025-06-09 reference](https://docs.business.amazon.com/docs/reporting-api-v2025-06-09-reference).

Access is partner- and role-gated:

- Amazon Business must approve the use case before developer registration. The
  request must disclose the intended APIs and whether software/agents will access
  them, and Amazon assigns roles after review. See
  [onboarding overview](https://docs.business.amazon.com/docs/onboarding-overview).
- The `Amazon Business Analytics` role controls Reporting API order details and
  tracking and exists to protect PII/sensitive data. See
  [Amazon Business API roles](https://docs.business.amazon.com/docs/amazon-business-roles).
- A customer grants the app consent to call APIs on its behalf. A public managed
  Fond integration would need the App Center authorization/listing path; a private
  self-host integration can be self-authorized for its organization after approval.
  See [authorization workflow](https://docs.business.amazon.com/docs/authorization-workflow)
  and [Business App Center](https://docs.business.amazon.com/docs/what-is-amazon-business-app-center).

This is technically a high-quality connector and a legitimate managed-service
path, but it does not solve ingestion for family members who shop with normal
Amazon retail accounts. Fond should implement it only behind an `amazon-business`
capability and never label it simply `amazon`.

### Data-quality consequences

- ASIN/product details are excellent identity candidates, but Amazon sells
  household goods, subscriptions, digital products, and multipacks. A classifier
  still decides whether a line affects kitchen inventory; the provider identifier
  must remain attached.
- Order quantity is package quantity, not necessarily edible units or mass. Product
  packaging/barcode facts are needed before decrement/freshness logic can reason
  about contents.
- Ordered, shipped, received, returned, and refunded are separate states. For
  ordinary retail email/export flows, missing events require human reconciliation;
  the Business shipment-line API can improve but not eliminate this.
- Amazon Fresh is expressly unsupported by the Amazon Business Ordering API's
  direct-order workflow, though Punchout is listed as an alternative. This does
  not itself prove whether every Fresh purchase is absent from Reporting API, so
  Fresh reporting coverage must be tested rather than assumed. **[INFERENCE]**

## Cross-provider ingestion contract

Purchase capture must not directly mutate a current `inventory_item` row. Each
adapter should emit immutable observations into a provider-neutral envelope, after
which deterministic reconciliation produces proposed inventory changes:

```text
PurchaseArtifact
  artifact_id, household_id, member_id
  provider, channel, source_kind
  received_at, content_hash, encrypted_object_ref, parser_version

PurchaseObservation
  provider_order_id, provider_line_id, occurred_at
  state: ordered | fulfilled | not_charged | received | returned | refunded
  raw_description, provider_product_id (SKU/ASIN/UPC when present)
  quantity, quantity_unit, unit_price, allocated_tax_discount
  confidence, source_locator, supersedes_observation_id

InventoryProposal
  canonical_food_id, storage_location, package_count, edible_quantity
  disposition: accept | correct | ignore_nonfood | needs_review
  evidence_observation_ids[]
```

Key rules:

1. Deduplicate on `(household, provider, provider_order_id, provider_line_id,
   state/version)` when identifiers exist; fall back to a stable content fingerprint
   only when the artifact has no durable line ID.
2. Preserve corrections. A refund/return/substitution supersedes a prior
   observation; it does not erase history.
3. Separate **financial truth** (amount paid/refunded) from **inventory truth**
   (what physically entered or left the household). Plaid can reconcile the former
   but cannot establish the latter.
4. Require review below a confidence threshold and for ambiguous multipacks,
   variable-weight goods, nonfood classifications, or a new product-to-food match.
   Save an accepted household mapping so repeated purchases become automatic.
5. Run OCR/parsing locally by default. A model proposes structured fields; Effect
   schemas and deterministic arithmetic validate identifiers, units, quantities,
   totals, and allowed state transitions.

## Email ingestion options and permissions

The privacy-preserving default is a unique forwarding address per household member,
not full-mailbox access. A member creates a retailer rule or manually forwards a
receipt; Fond sees only messages selected for purchase ingestion. The raw MIME
message, attachments, provider order ID, and content hash allow deterministic
reprocessing and deduplication.

An optional Gmail connector is technically supported through the Gmail API, but
`gmail.readonly` is a **restricted scope** because it reads message content. Google
requires the narrowest scope, and managed apps using restricted scopes generally
require OAuth verification plus an annual security assessment. Personal-use apps
with fewer than 100 users may continue unverified behind an unverified-app warning,
but all apps still owe the policy duties. See
[Gmail scopes](https://developers.google.com/workspace/gmail/api/auth/scopes),
[verification requirements](https://support.google.com/cloud/answer/13464321), and
[personal-use verification exceptions](https://support.google.com/cloud/answer/13464323).
Gmail push is not fire-and-forget: a mailbox `watch` must be renewed at least every
seven days and notifications can be delayed or dropped, so periodic history repair
is required. See
[Gmail push notifications](https://developers.google.com/workspace/gmail/api/guides/push).

Therefore:

- Start with forwarding/manual `.eml` import.
- Add mailbox APIs only as explicit, per-member opt-in adapters with sender/label
  filters, least-privilege scopes, revocation, token encryption, deletion, and
  a clear disclosure that the provider grants broader mailbox visibility than
  Fond intends to use.
- Never ask for IMAP passwords. Google notes IMAP requires the full
  `https://mail.google.com/` scope and directs read-only apps toward narrower Gmail
  API scopes.

## Privacy and household boundaries

Purchase data can reveal diet, religion, medical conditions, pregnancy, alcohol
use, location, travel, children, and finances. It may include names, email,
membership/customer identifiers, street addresses, payment type/last four digits,
gift recipients, and order support messages. Treat raw artifacts as sensitive
personal data, not harmless grocery lists.

Fond's ingestion boundary should be:

- Every source belongs to the member who connected, uploaded, photographed, or
  forwarded it. Adult household members do not automatically expose their full
  purchase history to an administrator.
- The member explicitly chooses whether normalized kitchen items become
  household-shared. Nonfood purchases and raw financial/receipt data remain
  member-private by default.
- Strip or separately encrypt unneeded address, card, membership, and recipient
  fields after parsing. A normalized inventory item should not carry those fields.
- Encrypt raw artifacts at rest with a separate retention policy; expose delete,
  disconnect, token revocation, and reprocessing controls. Keep normalized
  observations/provenance after raw-artifact deletion only when the member has
  explicitly chosen that retention.
- A privacy export often contains far more than purchase data. Import only the
  selected order file(s), never an entire account archive by default, and never
  send raw archives to remote inference. Local deterministic parsing/local models
  preserve Fond's standing data-sovereignty rule.
- Provider OAuth/client secrets are connector credentials; retailer account
  passwords and browser cookies are forbidden secrets because no supported flow
  requires Fond to possess them.

## Longevity and testing contract

Email and export templates are useful but not APIs. Official APIs are also subject
to version, role, approval, rate-limit, and program changes. Fond should contain
that volatility:

1. Store the raw artifact hash, source kind, provider/channel, parser version, and
   provider/model version with every observation.
2. Keep sanitized/constructed conformance fixtures for each known provider
   template and API version. Do not commit real household receipts or addresses.
3. Require parser tests for duplicates, split orders, substitutions, variable
   weights, multipacks, partial fulfillment, late refunds/returns, nonfood items,
   and corrupted files. Use property tests for money/unit arithmetic.
4. A connector health record reports `supported`, `degraded`, `reauthorization
   required`, `format unknown`, or `provider disabled`; parsing failure creates a
   review task rather than silently mutating inventory.
5. Retain the ability to re-run a newer parser against a raw artifact and create
   superseding observations with a visible diff.
6. Re-check provider docs/terms before releasing each connector and at least
   quarterly for managed service operation. Instacart's 2026 agent terms and
   Amazon Business's 2026 approval/agent disclosure changes show that automation
   policy is actively evolving.
7. Keep imports replaceable. `costco-receipt`, `instacart-email`,
   `instacart-business-export`, `amazon-retail-export`, and
   `amazon-business-api` are separate adapters behind one internal interface;
   no downstream domain package imports a provider payload type.

## Recommended delivery slices

1. Define the artifact/observation/proposal schemas and provenance, correction,
   household-privacy, and idempotency tests.
2. Add API/CLI upload for image, PDF, CSV, and `.eml`; store encrypted raw artifacts
   and produce review-only observations—no automatic inventory mutation yet.
3. Build `instacart-email` first because its final-receipt semantics are best;
   then Costco warehouse/online receipts; then Amazon retail export/email.
4. Add reconciliation UI-independent workflows through the CLI/API: list uncertain
   mappings, accept/correct/ignore, and export CSV review reports.
5. Add a dedicated receipt-forwarding service with per-member aliases only after
   the file parsers and privacy deletion path are proven.
6. Pursue Amazon Business API approval as an optional connector spike. Record
   whether the household's account and Fond's self-hosted/managed use cases are
   accepted before planning implementation around it.
7. Do not pursue Costco or Instacart authenticated scraping. Open partner outreach
   later if volume justifies a licensed integration; until then, improve the
   supported receipt/import path.

## Decision gist

**Build one provenance-first receipt/import pipeline, not three unofficial account
scrapers.** Final receipt emails and user uploads are the durable baseline;
privacy exports backfill; Amazon Business Reporting is the only current official
item-level history API worth a gated connector; Instacart Business CSV is optional;
Costco and normal Instacart/Amazon consumer histories have no documented delegated
read API. Inventory updates remain proposals until deterministic reconciliation
establishes what physically entered the household.
