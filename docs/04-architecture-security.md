# Arena Booking Platform — Architecture and Security

| Field     | Value                                                                 |
| --------- | --------------------------------------------------------------------- |
| Document  | `docs/04-architecture-security.md`                                     |
| Version   | 0.1                                                                   |
| Status    | Draft for approval                                                    |
| Date      | 2026-11-30                                                            |
| Related   | `AGENTS.md`, `docs/01-product-requirements.md`, `docs/02-business-rules.md`, `docs/03-user-flows.md`, `docs/06-api-contracts.md`, `docs/07-booking-payment-design.md`, `docs/08-frontend-design.md` |
| Scope     | Technical architecture for the current MVP; no application code       |

**Implementation status (2026-12-02):** This is a proposed architecture, not a description of deployed behavior. The repository currently has a minimal Express app and route aggregator, placeholder arena and availability GET routes, and empty folders for most planned modules. It has no MongoDB connection/repositories, authentication, worker, or product workflows. The current source tree is documented in §2; proposed MongoDB collections are documented separately in `docs/05-data-model.md`.

This document defines the proposed technical architecture for the arena booking platform. It does not add product scope. Business behaviour is defined by `docs/02-business-rules.md`; flows are defined by `docs/03-user-flows.md`.

## 0. Constraints and how they were applied

| Constraint | Source | Applied in this design |
| ---------- | ------ | ---------------------- |
| Next.js frontend in strict TypeScript | C2, `AGENTS.md` §5 | §3, §12 |
| Express backend in strict TypeScript, compiled before runtime | C3, `AGENTS.md` §2, §3 | §4, §5, §6 |
| MongoDB | C4 | §6 |
| Better Auth is the identity source | C5, `AGENTS.md` §7 | §5, evaluated in §5.2 |
| Express owns domain logic, persistence, authorization, and payments | C7 | §4 |
| Server-authoritative authorization, pricing, availability, payment status | C8, `docs/02` | §5, §6, §9 |
| Runtime validation, concurrency safety, idempotency | C9, `AGENTS.md` §8 | §4.5, §6.3, §9 |
| SSLCommerz is the only payment provider | C11 | §7 |
| Cancellation and refunds out of scope | C12 | §7.1 |
| Two deployables, no second backend inside Next.js | `AGENTS.md` §4 | §2, §3, §12 |

**Language note.** TypeScript is used across the stack. The Next.js app is strict TypeScript and the Express API is strict TypeScript compiled to JavaScript before runtime. Better Auth is an ESM-only, TypeScript-first library, so both the web app and the API consume its types directly; this is recorded as decision `AD-00` and the consequences are described in §5.2.

**Out of scope for this document:** executable database validators and index scripts, the live API endpoint implementation, and test implementation. The proposed collection model is in `docs/05-data-model.md`; proposed HTTP contracts are in `docs/06-api-contracts.md`.

## 1. System context

```mermaid
flowchart LR
  B[Browser]
  subgraph Edge["Public edge"]
    P["Reverse proxy / CDN<br/>TLS, WAF, coarse rate limits"]
  end
  subgraph App["Application tier"]
    W["Next.js web<br/>strict TypeScript"]
    A["Express API<br/>TypeScript, ESM, modular monolith"]
    K["Worker process<br/>same image, worker flag"]
  end
  subgraph Data["Data tier"]
    M[("MongoDB replica set")]
  end
  subgraph Ext["Third parties"]
    S[SSLCommerz]
    E[Email provider]
  end

  B -->|HTTPS| P
  P -->|"/"| W
  P -->|"/api/*"| A
  W -->|"server-side fetch to /api"| P
  A --> M
  K --> M
  A -->|"init session, validate transaction"| S
  S -->|"IPN POST"| P
  A --> E
```

**Single public origin.** The browser sees one origin; `/` is served by Next.js and `/api` by Express. This was chosen over `app.example.com` + `api.example.com` because:

- session cookies stay first-party and host-only, so no `SameSite=None`, no credentialed CORS, and no cookie-domain mistakes;
- Better Auth's origin trust model is exercised in its simplest configuration;
- CSRF defence reduces to origin checks on a known origin instead of cross-site cookie rules.

Cost: one extra hop through the proxy, and the routing table becomes a deployment dependency that must be versioned with the apps.

**Boundaries.** Next.js renders product UI and may read API data server-side, but never decides authorization, pricing, or availability. Express is the only component that talks to MongoDB or to third parties. The worker shares the API image but must not serve HTTP.

## 2. Repository layout

Current workspace layout (the two app packages have npm lockfiles; root workspace tooling remains undecided):

```text
/
  AGENTS.md
  docs/
  turvo-web/     Next.js application (TypeScript, Tailwind, shadcn/ui)
  turvo-server/  Express application (TypeScript, ESM)
```

The existing backend source tree is:

```text
turvo-server/src/
  app.ts
  server.ts
  routes/index.ts
  modules/
    admin/ audit/ booking/ catalog/ identity/ inventory/
    notification/ payment/ platform/ schedule/  # empty placeholders
    arena/       # route, controller, and placeholder service
    availability/ # placeholder route
  config/ jobs/ shared/ types/                  # empty placeholders
turvo-server/tests/unit/                        # empty
turvo-server/tests/integration/                 # empty
```

`server.ts` starts the Express app on port 5000. `app.ts` mounts the route aggregator at `/api/v1` and also serves a root greeting. The aggregator currently mounts `/arena` and `/availability`. Do not infer the existence of the worker, packages, scripts directory, database layer, or module files from earlier proposed layouts; none is present in the current tree.

Rules:

- `turvo-web` and `turvo-server` currently have separate package manifests and npm lockfiles; there is no root workspace manifest.
- The API does not import from `turvo-web`, and the web app does not import API internals; the contract between them is HTTP plus a typed client in `turvo-web/lib/api`.
- A shared package is **not** created now (`AGENTS.md` §4). The cost of duplication is measured before adding one (`AD-02`).
- `turvo-web/` is the approved client scaffold location and `turvo-server/` is the approved API scaffold location. The API compiles TypeScript to JavaScript before runtime; source is never shipped directly.

## 3. Frontend architecture (`turvo-web`)

**Rendering model.** Server components by default. Client components only where interaction requires them: slot picker, checkout handoff, owner calendar, admin action dialogs. Public arena pages, customer booking history, and admin tables are server-rendered; only their filters and action dialogs are client islands.

**Data access.** One typed API client module per domain (`catalog`, `availability`, `booking`, `payment`, `owner`, `admin`, `account`) that:

- calls `/api/...` with `credentials: "include"`;
- parses every response through a validator at the boundary, treating the payload as `unknown`, then narrowing to a domain type;
- converts API error envelopes into a discriminated result the UI can render;
- never recomputes price, availability, or booking state locally.

**No business rules in the UI.** The client may show a computed preview, but it is always replaced by the server's response. Client validation exists for user experience only (`AGENTS.md` §10).

**Route map.** The detailed route tree, layouts, and screen inventory are in `docs/08-frontend-design.md` §2 and §12; that document is authoritative for routes. Summary:

| Area | Routes | Notes |
| --- | --- | --- |
| Public | `/`, `/arenas`, `/arenas/[arenaId]`, `/payment/return/*` | Server-rendered; payment returns never change state |
| Customer | `/book/[arenaId]`, `/bookings`, `/bookings/[bookingId]`, `/account` | Booking handoff, history, profile |
| Owner | `/owner`, `/owner/arenas`, `/owner/arenas/new`, `/owner/arenas/[arenaId]/*`, `/owner/bookings` | Arena sections: overview, details, schedule, pricing, availability, blocks |
| Admin | `/admin`, `/admin/payments`, `/admin/arenas`, `/admin/users`, `/admin/bookings`, `/admin/audit-events` | Support and exception views |
| Auth | `/sign-in`, `/sign-up`, plus reset and verification only if enabled by `AD-14` | Better Auth client against the API |

**Auth in the frontend.** Better Auth's client is used for sign-in, sign-up, and sign-out. Session display for rendering comes from `GET /api/v1/me`, so there is one representation of the current user. A Next.js middleware may redirect visitors with no session cookie for usability, but layouts perform the authoritative check and every protected API route re-verifies the session. Middleware never decides roles, and server components call the API rather than verifying cookies locally.

**Error and state handling.** Loading, empty, error, unauthorized, and expired-hold states are explicit screens, not fallthroughs. A `409 SLOT_UNAVAILABLE` reloads availability and explains the conflict without charging.

**Secrets.** No server secret reaches a client bundle. Only non-sensitive configuration may use a `NEXT_PUBLIC_*` variable (§11).

## 4. Backend architecture (`turvo-server`)

### 4.1 Modular monolith

One deployable, internally partitioned by domain capability. Each module owns its routes, controller, service, repository, validation schemas, and domain errors. Modules communicate through exported service functions only.

```mermaid
flowchart TB
  HTTP["HTTP layer<br/>routes, auth, validation, idempotency, error mapping"]
  ID[identity]
  CAT[catalog]
  SCH[schedule]
  INV[inventory]
  BK[booking]
  PAY[payment]
  NOT[notification]
  AUD[audit]
  ADM[admin]

  HTTP --> ID
  HTTP --> CAT
  HTTP --> INV
  HTTP --> BK
  HTTP --> PAY
  HTTP --> ADM
  INV --> CAT
  INV --> SCH
  BK --> INV
  BK --> CAT
  BK --> SCH
  BK --> AUD
  PAY --> BK
  PAY --> AUD
  ADM --> CAT
  ADM --> BK
  ADM --> PAY
  NOT -.->|"reads outbox events"| BK
  NOT -.->|"reads outbox events"| PAY
```

### 4.2 Module responsibilities

| Module | Owns | Key rules implemented | Explicitly not responsible for |
| --- | --- | --- | --- |
| `identity` | Better Auth mount, session verification, role grants, user profile | `FR-AUTH-01`–`FR-AUTH-04` | Arena ownership checks, booking rules |
| `catalog` | Arena records, publication states, discovery filters | `BR-RES-01`–`BR-RES-07`, `FR-CAT-01`–`FR-CAT-04` | Reservations, prices history |
| `schedule` | Weekly operating windows, IANA time zone, slot-grid generation | `BR-SCH-01`–`BR-SCH-09`, `BR-TZ-01`–`BR-TZ-08` | Persisting occupancy |
| `inventory` | Slot reservations (holds, confirmed occupancy, blocks), availability projection | `BR-SLT-05`–`BR-SLT-09`, `BR-BLK-01`–`BR-BLK-09` | Pricing decisions, payment state |
| `booking` | Booking aggregate, 5-minute hold lifecycle, state machine, owner-managed bookings, idempotency keys | `BR-BKG-01`–`BR-BKG-14`, `BR-OWN-01`–`BR-OWN-11` | Gateway calls, email delivery |
| `payment` | SSLCommerz session init, IPN validation, reconciliation, unmatched queue | `BR-PAY-01`–`BR-PAY-12` | Mutating booking status directly |
| `notification` | Outbox dispatch, email composition, delivery attempts | `FR-NOT-01`–`FR-NOT-03` | Changing booking or payment state |
| `audit` | Append-only domain and privilege events | `AGENTS.md` §8, `FR-ADM-03` | Being mutable through the API |
| `admin` | Search, suspension, support notes, exception views | `FR-ADM-01`–`FR-ADM-04`, `FR-REP-02` | Bypassing service-layer rules |
| `platform` | Config validation, Mongo client, logging, jobs, middleware, error mapping | NFR-OBS, NFR-SEC | Any domain decision |

Why `inventory` is separate from `booking`: holds, confirmed slots, and owner blocks all contend for the same (arena, hour). Giving one module ownership of the reservation documents makes the concurrency guarantee a single database primitive instead of three cooperating checks. The cost is one more module and one more indirection; the benefit is that `BR-SLT-07`, `BR-BLK-04`, `BR-BLK-05`, and `BR-OWN-05` cannot drift apart.

### 4.3 Layering and dependency rules

```text
route -> middleware -> controller -> service -> repository -> MongoDB
```

- Controllers parse transport input, call exactly one service operation, and map the outcome to HTTP. No branching on business state.
- Services never receive Express `req`/`res`. They receive an actor object and validated input.
- Repositories are private to their module; cross-module reads go through the owning service.
- Domain errors are typed and thrown by services; a single error middleware maps them to HTTP.
- Dependency direction is enforced in CI (`AD-12`).

### 4.4 Request pipeline

```mermaid
flowchart LR
  R[Incoming request] --> C[Correlation ID + access log start]
  C --> BA{"Path is /api/auth/* ?"}
  BA -- Yes --> BH[Better Auth node handler]
  BA -- No --> BP["Body parser with size limits"]
  BP --> RL[Rate limit]
  RL --> SV[Session verification]
  SV --> V["Schema validation (strict)"]
  V --> I["Idempotency check for writes"]
  I --> CT[Controller]
  CT --> DS[Domain service]
  DS --> RP[Repository]
  RP --> DB[(MongoDB)]
  DS -.->|domain error| EM[Central error mapper]
  CT -.->|outcome| EM
  EM --> RES[Response envelope + correlation ID]
```

Ordering matters and is deliberate:

1. **Better Auth is mounted before the JSON body parser.** The library consumes the raw request stream; mounting it later breaks sign-in and session refresh (verified in Better Auth's Express documentation).
2. **Correlation ID first**, so auth failures and parser errors are traceable too.
3. **Validation before any service call**, with unknown fields rejected (§9.1).
4. **Idempotency for booking and payment creation only**, keyed by a client-supplied header plus actor scope, backed by a unique index.
5. **Static and health routes** bypass session verification but not logging.

### 4.5 Validation

- Runtime validation at every trust boundary: bodies, query, path params, headers used for decisions, cookies handled by Better Auth, and third-party responses (`AGENTS.md` §3.4).
- Object schemas are strict: unknown fields are rejected rather than ignored, preventing mass assignment of `ownerId`, `price`, `status`, or `role`.
- Query parameters are coerced only where documented (`page`, `limit`, dates) and bounded: maximum page size, maximum date range.
- Validation errors return field-level details without echoing secrets or internal identifiers.
- The validation library is `AD-04`; the architecture only requires a runtime schema validator shared by controllers and the frontend boundary.

## 5. Authentication and authorization

### 5.1 Identity and sessions

- Better Auth is hosted in the Express API at `/api/auth/*`, mounted per §4.4.
- Sessions are server-side records in MongoDB with an HttpOnly cookie (`Secure` in production, `SameSite=Lax`, `Path=/`, host-only, no `Domain` attribute).
- Every protected API request calls `auth.api.getSession` with the incoming headers. A missing or invalid session yields `401`; the API never trusts a user ID, role, or email supplied by the client.
- The API is stateless: sessions live in MongoDB, so instances can be replaced freely (§12).

**Authorization model.**

| Layer | Decision | Enforced in |
| --- | --- | --- |
| Authentication | Is there a valid, unexpired session? | Middleware |
| Role | Does the actor hold `customer`, `owner`, or `admin`? | Service guard |
| Ownership | Does the actor own this arena or this booking? | Service guard, applied inside the repository query |
| State | Is this transition allowed from the current status? | Domain service, conditional update |
| Field-level | May this actor change this field? | Strict validation schema + service allowlist |

Roles are stored in an application-owned collection (`user_roles`) rather than relying on a mutable field in the session payload. Grants and revocations are written with actor, reason, and timestamp, satisfying `FR-AUTH-02` and `FR-ADM-03`. Better Auth's admin plugin is **not** enabled in the MVP: it would add user-management endpoints that are outside approved scope (`AGENTS.md` §10).

```mermaid
flowchart TD
  A["Request to /api/v1/*"] --> B{"Session cookie present?"}
  B -- No --> E["401 UNAUTHENTICATED"]
  B -- Yes --> C["betterAuth.getSession(headers)"]
  C --> D{"Session valid and unexpired?"}
  D -- No --> E
  D -- Yes --> F["Load roles for actor"]
  F --> G{"Route requires a role?"}
  G -- Yes --> H{"Actor holds role?"}
  H -- No --> I["403 FORBIDDEN"]
  G -- No --> J["Call service with actor"]
  H -- Yes --> J
  J --> K{"Resource is owner-scoped?"}
  K -- No --> N["Proceed"]
  K -- Yes --> L{"ownerId matches actor?"}
  L -- No --> M["404 NOT_FOUND<br/>(no existence disclosure)"]
  L -- Yes --> N
```

**Ownership is a query filter, not a post-check.** Owner reads use `findOne({ _id, ownerId: actor.userId })` so a missed guard cannot leak another owner's data. Returning `404` instead of `403` for foreign resources avoids identifier enumeration.

### 5.2 Better Auth compatibility evaluation

Evaluated against the chosen architecture before approval.

| Criterion | Finding | Consequence |
| --- | --- | --- |
| Module format | ESM only; CommonJS is unsupported | `turvo-server` must set `"type": "module"`; no `require`; test runner must support ESM |
| Express mount | `toNodeHandler(auth)` at `/api/auth/*` (Express 4) or `/api/auth/*splat` (Express 5) | Route syntax depends on `AD-03`; the handler must precede `express.json()` |
| MongoDB storage | `@better-auth/mongo-adapter`; transactions only when the shared `MongoClient` is passed | Replica set is mandatory (§6.1); auth writes join the same client and pool |
| Index creation | Adapter builds `user`, `session`, `account` indexes at startup, asynchronously | Uniqueness is not guaranteed until the build finishes; deployment pre-creates/verifies indexes (§12.4) |
| Transaction retries | Adapter retries write conflicts for a long bounded window; `before` hooks and some callbacks can re-run | Email or external calls must happen in `after` hooks or, preferably, through our outbox (§7.2) |
| Session lookup | `auth.api.getSession({ headers: fromNodeHeaders(req.headers) })` | One database read per protected request; acceptable, and measurable |
| Cookie cache | Optional cached session payload reduces reads | If enabled, a revoked role or suspended user can remain valid briefly; mitigation in §5.4 |
| Origin trust | `trustedOrigins` must list the public origin | Single origin makes this one value; still set explicitly in staging and production |
| Cross-origin cookies | Not required under §1 | The main Better Auth deployment risk is removed |
| Type safety | TypeScript-first library consumed from TypeScript | Compile-time checking covers the auth configuration; a boot smoke test still asserts the instance initializes |
| Plugin surface | Plugins add endpoints and schema | Only plugins explicitly approved in the task are enabled; admin plugin is out |

**Verdict: compatible and approved, with conditions.**

| ID | Condition | Verification |
| --- | --- | --- |
| CBA-1 | API is ESM with `"type": "module"` | Build and start scripts |
| CBA-2 | Auth handler mounted before body parsing | Integration test signs in through `/api/auth` |
| CBA-3 | MongoDB replica set with transactions enabled and shared client | Startup check plus transaction test |
| CBA-4 | Auth indexes created and verified during deploy, not left to first boot | Deploy check compares expected index names |
| CBA-5 | Authorization reads roles from `user_roles`, never from the session payload | Authorization tests |
| CBA-6 | No Better Auth plugin enabled without approval | Dependency/config review |
| CBA-7 | Session invalidation on role change or suspension | Revoke sessions in the same operation that changes the role |
| CBA-8 | Auth routes excluded from body logging and body-size limits applied to them | Log inspection test |

Residual risk: the auth configuration surface can drift from the runtime instance if types are widened. Mitigated by strict TypeScript, an integration test, and a boot smoke test that asserts the instance initializes.

### 5.3 Session and CSRF controls

- Cookie: `HttpOnly`, `Secure` in production, `SameSite=Lax`, `Path=/`, no `Domain`, bounded lifetime with rotation on privilege change.
- Better Auth's origin checking protects its own routes; our JSON API additionally:
  - rejects state-changing requests whose `Origin`/`Referer` is not the configured public origin;
  - requires `Content-Type: application/json` for mutations, which also blocks simple-form CSRF;
  - never performs a mutation on `GET`.
- No CSRF token is introduced in the MVP because cookies are first-party and `SameSite=Lax` plus origin checks cover the threat; if a cross-site embed is ever required, `AD-13` must be revisited.
- Session fixation and rotation are delegated to Better Auth; the API must not mint its own session identifiers.

### 5.4 Authorization failure modes

| Failure | Behaviour |
| --- | --- |
| Expired session | `401`, client redirects to sign-in and returns to the original page |
| Suspended account | Session revoked; all requests `403` with `ACCOUNT_SUSPENDED` |
| Role revoked while session cached | Revocation deletes sessions; a cached payload can last at most the configured TTL (`AD-10`), which is set to a small value |
| Foreign arena or booking | `404 NOT_FOUND`, logged as an authorization event |
| Owner attempting admin action | `403 FORBIDDEN`, audited |
| Admin action without reason | Rejected by validation |

## 6. Database access

### 6.1 Client and topology

- Official `mongodb` driver with a single shared `MongoClient` per process; connection pooling, server selection timeout, `retryWrites`, and a transaction timeout configured explicitly.
- **Replica set required** in every environment above local unit tests. Multi-document booking and payment transitions use `session.withTransaction` (`AGENTS.md` §8, `NFR-REL-02`). Standalone MongoDB is not a supported production topology.
- One database per environment; collections are prefixed by module ownership in documentation, not by name.
- The application's database user has read/write on its database only, plus `createIndex` where the migration job runs as a separate, more privileged user (`AD-11`).

### 6.2 Collections (overview only)

| Collection | Owner | Purpose |
| --- | --- | --- |
| `user`, `session`, `account`, `verification` | Better Auth | Identity and session state |
| `user_roles` | `identity` | Audited role grants |
| `arenas` | `catalog` | Arena records and publication state |
| `arena_schedules` | `schedule` | Weekly windows per arena and weekday |
| `slot_reservations` | `inventory` | One document per arena and whole hour: `held`, `booked`, or `blocked` |
| `bookings` | `booking` | Booking aggregate, status, snapshotted price, hold expiry |
| `payments` | `payment` | Payment attempts, validation data, reconciliation state |
| `idempotency_keys` | `booking`, `payment` | Unique scope plus key, with request fingerprint and stored outcome |
| `outbox_events` | `notification` | Transactional outbox for email and integrations |
| `audit_events` | `audit` | Append-only actor, reason, before/after summary |
| `job_leases` | `platform` | Leader lease for scheduled jobs |

These are proposed collections only. No MongoDB client, connection, collection, validator, or index has been implemented in the current backend. Proposed field shapes and index intent are in `docs/05-data-model.md`; those designs do not create runtime behavior.

### 6.3 The concurrency invariant

`slot_reservations` holds one document per `(arenaId, slotStartUtc)`. A **partial unique index** on `{ arenaId: 1, slotStartUtc: 1 }` applies where `active: true`. Holds, confirmed slots, and owner blocks share the collection with different `kind` values, so a single uniqueness rule enforces:

- no two active holds for one slot (`BR-SLT-07`);
- no owner block over a confirmed booking (`BR-BLK-04`) or an active hold (`BR-BLK-05`);
- no owner-created booking over confirmed or held inventory (`BR-OWN-05`).

```mermaid
sequenceDiagram
  autonumber
  participant C as Customer
  participant B as booking service
  participant I as inventory service
  participant D as MongoDB transaction

  C->>B: create booking (idempotency key, arena, slots)
  B->>D: begin transaction
  B->>D: replay check on idempotency key
  B->>I: claim slots
  I->>D: release expired holds for those slots (active=false)
  I->>D: insert reservations with active=true
  alt unique index conflict
    D-->>I: duplicate key
    I-->>B: SLOT_UNAVAILABLE
    B->>D: abort
    B-->>C: 409 SLOT_UNAVAILABLE
  else slots claimed
    I-->>B: reservation ids
    B->>D: insert booking pending_payment + price snapshot + holdExpiresAt
    B->>D: insert idempotency record, audit event, outbox event
    B->>D: commit
    B-->>C: booking + payment initiation
  end
```

Rules that follow from this design:

- **Expiry is a comparison, not a deletion.** Availability and claim both filter `kind: "held"` with `expiresAt > now`. An expired hold stops blocking at its exact expiry time, even if the sweeper has not run (`BR-SLT-08`).
- **Release before claim.** A claim transaction first marks expired holds inactive for the requested slots, then inserts. Without this step a stale document would block a legitimately free slot.
- **Confirmation is conditional.** `findOneAndUpdate` on `{ _id, status: "pending_payment", holdExpiresAt: { $gt: now } }` plus reservation updates to `kind: "booked"` in one transaction; a miss means the payment becomes `unmatched` (`BR-PAY-07`–`BR-PAY-09`).
- **Owner blocks are reservations.** Removing a block sets `active: false`, so history is retained and re-blocking is a new audited record (`BR-BLK-03`, `BR-BLK-06`).
- **Retries are bounded.** Transient transaction and write-conflict errors are retried a small number of times with jitter; exhausting retries returns `409` or `503`, never a partial booking.

### 6.4 Reads, caching, and pagination

- Availability is computed per request from schedule, reservations, and blocks for a bounded date range; responses are not cached for booking decisions.
- Catalog listing may use a short-lived cache (seconds) because staleness there cannot cause a double booking; the booking path always re-checks.
- All list endpoints paginate with a maximum page size and a maximum date range (`FR-AVL-04`, `NFR-SCL-01`).
- Aggregations for owner and admin reporting run against read-optimized indexes, not against raw collections with unbounded scans.
- Every non-trivial index is documented with the query it serves, in the data-model document.

## 7. External integrations

### 7.1 SSLCommerz

- A `payment` module adapter isolates the provider: initialize session, validate transaction server-side by validation identifier, never trust return URLs.
- Payment initialization happens only for a booking whose hold is active; the booking reference is carried into the transaction identifier.
- Every attempt is stored before redirect, with amount and currency snapshotted from the booking, so the notification can be reconciled against trusted values.
- Timeouts are short and explicit; initialization is not retried blindly, and any retry reuses the same transaction identifier so the provider cannot create a second charge.
- Validation failures are logged with the provider's status code only, never with credentials.

```mermaid
sequenceDiagram
  autonumber
  participant G as SSLCommerz
  participant P as payment service
  participant B as booking service
  participant D as MongoDB

  G->>P: IPN / callback (validation id, transaction id, amount)
  P->>G: server-side validation request
  G-->>P: validated transaction
  P->>P: reconcile booking reference, amount, currency
  P->>D: upsert payment attempt by transaction id
  alt booking pending and hold active
    P->>B: applyValidatedPayment()
    B->>D: conditional confirm + reservations booked (transaction)
    B-->>P: confirmed
    P->>D: payment paid + outbox event
    P-->>G: acknowledgement
  else expired, duplicate, or mismatch
    P->>D: payment unmatched + audit event
    P-->>G: acknowledgement
  end
```

**Idempotency.** Duplicate notifications are absorbed by a unique index on the provider transaction identifier plus a state guard; a repeat cannot confirm twice or write a second paid record (`BR-PAY-06`).

**Late and duplicate payments** become `unmatched` and never auto-confirm, reclaim inventory, or refund (`BR-PAY-08`–`BR-PAY-10`, `BR-CAN-05`). A reconciliation job retries validation for attempts still `pending` beyond a threshold and surfaces the result to admins.

**Provider-required failure and cancel redirect targets.** SSLCommerz requires success, failure, and cancellation return URLs. These are redirect destinations only; they never change booking or payment state, and the platform exposes no cancellation feature (`BR-CAN-01`–`BR-CAN-03`).

### 7.2 Email

- Transactional outbox: the booking or payment transaction writes an outbox event; a dispatcher sends it and records attempts, so `FR-NOT-02` holds even when the provider is down.
- Provider is undecided (`O11`, `AD-06`); the module exposes a narrow interface so the choice does not leak into domain code.
- Emails contain the booking reference and arena/time details, never tokens, payment credentials, or full personal profiles.
- Better Auth's verification and reset emails use the same dispatcher; they must not be sent from inside a transaction retry path (§5.2).

### 7.3 Failure policy

| Dependency | Timeout | Retry | Fallback |
| --- | --- | --- | --- |
| SSLCommerz initialization | Short, explicit | Only with the same transaction id | Booking stays `pending_payment`, hold expires naturally |
| SSLCommerz validation | Short, explicit | Bounded, then `unmatched` | Manual reconciliation |
| Email provider | Short | Outbox retry with backoff and cap | Event stays pending, visible to support |
| MongoDB | Driver defaults plus transaction cap | Driver retries plus bounded application retries | `503`, no partial success |

## 8. Background work

MVP jobs, all idempotent and safe to re-run:

| Job | Purpose | Correctness dependency |
| --- | --- | --- |
| Hold sweeper | Marks expired holds inactive and expires bookings | None — expiry is already enforced by queries |
| Payment reconciliation | Re-validates `pending` attempts, flags stale ones | None — improves visibility |
| Outbox dispatcher | Sends pending emails and records attempts | None — events persist |
| Completion transition | Moves bookings to `completed` once `U-06` is decided | Blocked on `U-06` |
| Index/lease maintenance | Rebuilds leases, verifies indexes | Operational |

Execution model: same image, worker flag disabled on web-serving instances. A single active worker is elected through a lease document with a TTL and heartbeat. This avoids a new dependency (queue or scheduler) for the MVP. Trade-off: scale-out requires either a dedicated scheduler or a real queue (`AD-07`).

## 9. Error handling

### 9.1 Validation and rejection

- Reject unknown fields (`strict` schemas) rather than silently dropping them, so attempts to set `price`, `total`, `status`, `ownerId`, or `role` fail loudly.
- Reject non-hour-aligned or inverted ranges before hitting the database.
- Bound body size, array length, page size, and date range.
- Never pass raw request objects into repositories.

### 9.2 Error envelope

Every error returns the same shape: a stable machine-readable code, a safe human message, the correlation ID, and optional field details. The envelope never includes stack traces, driver messages, or third-party payloads.

### 9.3 Status mapping

| Condition | Status | Example code |
| --- | --- | --- |
| Missing or invalid session | `401` | `UNAUTHENTICATED` |
| Authenticated but not permitted | `403` | `FORBIDDEN`, `ACCOUNT_SUSPENDED` |
| Missing resource, or foreign resource | `404` | `NOT_FOUND` |
| Malformed or invalid input | `422` | `VALIDATION_FAILED` |
| Slot taken, state transition rejected, stale version | `409` | `SLOT_UNAVAILABLE`, `INVALID_STATE_TRANSITION`, `IDEMPOTENCY_CONFLICT` |
| Duplicate submission replayed | `200` | stored outcome returned |
| Rate limited | `429` | `RATE_LIMITED` |
| Dependency unavailable | `503` | `PAYMENT_UNAVAILABLE`, `DATABASE_UNAVAILABLE` |
| Unexpected | `500` | `INTERNAL_ERROR` (details only in logs) |

Domain errors are mapped in one place. Duplicate-key errors are translated to `SLOT_UNAVAILABLE` only where a uniqueness rule is expected, and to `500` elsewhere so real bugs stay visible.

### 9.4 Idempotency

- Client sends an `Idempotency-Key` header on booking and payment creation.
- The key is scoped to actor plus operation, stored with a request fingerprint and the resulting status code and body reference.
- A replay with the same fingerprint returns the stored outcome; a replay with a different fingerprint returns `409 IDEMPOTENCY_CONFLICT`.
- The record is written inside the booking transaction so a crash cannot leave a booking without its key.

## 10. Logging and observability

**Structured logging.** JSON logs to stdout with: timestamp, level, correlation ID, route, method, status, latency, actor ID (when known), module, outcome code. Request and response bodies are not logged by default. Redaction covers cookies, authorization headers, passwords, session tokens, provider credentials, and validation identifiers. Better Auth routes are excluded from body logging entirely.

**Correlation.** An inbound `X-Request-Id` is honoured only if it matches a safe pattern; otherwise one is generated. The same ID is returned to the client, attached to logs, and stored on audit events created by that request.

**Audit trail.** Separate append-only collection for privileged and domain-significant events: role changes, arena publish/suspend, owner price or availability overrides, blocks, payment reconciliation decisions, admin support actions. Each event records actor, reason, timestamp, correlation ID, and a before/after summary. Application code has no update or delete path for this collection.

**Metrics and alerts.** Booking conflict rate, hold-expiry latency, pending-to-confirmed conversion, unmatched payments, IPN validation failures, reconciliation backlog, outbox backlog, API error rate by code, p95 latency per route. Alerts fire on: repeated IPN validation failures, unmatched payment growth, transaction retry saturation, outbox backlog growth, and any `500` spike.

**Health.** Liveness (process up) and readiness (database reachable, auth initialized, indexes verified). Detailed health output is not public.

## 11. Environment configuration

- Each app validates its environment at startup with a runtime schema and exits non-zero on missing or malformed values, listing variable names only. No service starts in a half-configured state.
- `.env.example` files are checked in per app with placeholder values and no secrets.
- Secrets live in the platform secret store per environment; they are never committed, never logged, and never exposed to the browser.
- Only `NEXT_PUBLIC_*` variables may reach the client, and they are limited to public URLs.

| Variable | App | Secret | Purpose |
| --- | --- | --- | --- |
| `NODE_ENV` | both | No | Environment mode |
| `PORT` | api | No | Listen port |
| `PUBLIC_ORIGIN` | both | No | Single public origin used for origin checks and links |
| `MONGODB_URI` | api | Yes | Replica-set connection string |
| `MONGODB_DB` | api | No | Database name |
| `MONGODB_MAX_POOL_SIZE` | api | No | Pool sizing |
| `BETTER_AUTH_SECRET` | api | Yes | Session signing |
| `BETTER_AUTH_URL` | api | No | Auth base URL |
| `BETTER_AUTH_TRUSTED_ORIGINS` | api | No | Allowed origins (explicit list) |
| `SESSION_COOKIE_CACHE_TTL` | api | No | Cookie cache window (`AD-10`) |
| `SSLCOMMERZ_STORE_ID` | api | Yes | Provider credentials |
| `SSLCOMMERZ_STORE_PASSWORD` | api | Yes | Provider credentials |
| `SSLCOMMERZ_SANDBOX` | api | No | Sandbox versus live |
| `SSLCOMMERZ_IPN_URL` | api | No | Notification endpoint |
| `SSLCOMMERZ_SUCCESS_URL` / `FAIL_URL` / `CANCEL_URL` | api | No | Provider-required redirect targets only |
| `EMAIL_PROVIDER` | api | No | Selected provider (`AD-06`) |
| `EMAIL_API_KEY` | api | Yes | Provider credential |
| `EMAIL_FROM` | api | No | Sender identity |
| `RATE_LIMIT_WINDOW_MS` / `RATE_LIMIT_MAX` | api | No | Edge and app limits |
| `JOB_WORKER_ENABLED` | api | No | Worker flag (false on web instances) |
| `JOB_LEASE_DURATION_MS` | api | No | Leader lease |
| `PAYMENT_RECONCILE_INTERVAL_MS` | api | No | Reconciliation cadence |
| `LOG_LEVEL` | both | No | Log verbosity |
| `NEXT_PUBLIC_APP_URL` | web | No | Canonical URL for metadata only |

## 12. Deployment architecture

```mermaid
flowchart TB
  U[Browser] --> CDN["CDN + WAF + TLS<br/>single origin"]
  CDN -->|"/"| W["web container(s)"]
  CDN -->|"/api/*"| A["api container(s)<br/>no worker flag"]
  A --> M[("MongoDB Atlas replica set<br/>PITR, least-privilege users")]
  K["worker container<br/>single active lease"] --> M
  A --> S[SSLCommerz]
  A --> E[Email provider]
  A --> O["Logs, metrics, error tracking"]
  W --> O
  MIG["Deploy-time job<br/>indexes and validators"] --> M
```

### 12.1 Environments

| Environment | Data | Payments | Notes |
| --- | --- | --- | --- |
| Local | Single-node replica set in a container | SSLCommerz sandbox | Mail capture service; seeded arenas |
| Staging | Dedicated cluster | Sandbox | Same topology as production; used for release gates |
| Production | Atlas replica set with backups | Live | No direct developer access to data |

### 12.2 Release process

1. Build both apps from one commit; pin Node to the current LTS in `engines`.
2. Run the index and validator job **before** starting new instances, using a privileged migration user. Index creation is never left to application boot, because Better Auth builds its own indexes asynchronously and concurrent builds can collide.
3. Start new instances, wait for readiness, then drain and stop old ones. Shutdown stops accepting connections, finishes in-flight requests, stops the worker lease, and closes the Mongo client.
4. Rollback is a redeploy of the previous image; index changes must be backward compatible for one release.

### 12.3 Scaling path

- API instances are stateless; sessions live in MongoDB, so horizontal scaling needs only sticky-free routing.
- Rate limiting must move to a shared store before running more than one instance (`AD-09`); in-memory limits are per instance and therefore weaker.
- The worker stays single-active until `AD-07` introduces a queue or scheduler.
- Availability reads scale with indexes; the write path is bounded by per-slot uniqueness, which is intentional.

### 12.4 Operational requirements

- Backups: automated snapshots plus point-in-time recovery; restore is rehearsed, not assumed. RPO/RTO targets are pending `O13`.
- Index verification runs on every deploy and fails the release if an expected unique index is missing, because a missing unique index silently disables the double-booking guarantee.
- Log retention and PII handling follow `O13`; until then, logs exclude personal data beyond identifiers.
- No production access to raw payment data; provider dashboards are the source for transaction disputes.

## 13. Security boundaries and threat model

**Trust zones.**

```mermaid
flowchart LR
  Z1["Zone 1: browser<br/>untrusted"] --> Z2["Zone 2: edge<br/>TLS, WAF, rate limits"]
  Z2 --> Z3["Zone 3: web tier<br/>no auth decisions"]
  Z2 --> Z4["Zone 4: API tier<br/>authenticated, authoritative"]
  Z4 --> Z5["Zone 5: data tier<br/>private network, least privilege"]
  Z4 --> Z6["Zone 6: third parties<br/>untrusted responses"]
```

**Threats and mitigations.**

| Threat | Zone | Mitigation | Residual risk |
| --- | --- | --- | --- |
| Price, total, availability, or role tampering from the client | 1 → 4 | Server recomputes from trusted records; strict schemas reject unknown fields | None accepted |
| Double booking under concurrency or retries | 4 → 5 | Partial unique index plus transactions; idempotency keys; concurrency tests | Retry exhaustion returns an error, never a duplicate |
| Payment confirmation forgery or replay (IPN spoofing) | 6 → 4 | Server-side validation by validation identifier; amount and currency reconciled; unique transaction index | Provider compromise is out of scope |
| Late or duplicate payment applied twice | 6 → 4 | Conditional state transitions; unmatched queue; no auto-confirm after expiry | Manual reconciliation remains manual |
| IDOR and cross-tenant access | 1 → 4 | Ownership as a query filter; `404` for foreign resources; isolation tests | None accepted |
| Mass assignment of protected fields | 1 → 4 | Strict validation; field allowlists in services | None accepted |
| Session theft via XSS | 1 | HttpOnly cookies, React escaping, CSP, no `dangerouslySetInnerHTML` with user data | XSS elsewhere in the stack remains a risk |
| CSRF on state-changing requests | 1 → 4 | First-party cookies, `SameSite=Lax`, origin and content-type checks, no mutating `GET` | Same-site subdomain compromise |
| Credential stuffing and booking spam | 2, 4 | Edge and app rate limits, Better Auth protections, per-actor booking limits, monitoring | Distributed low-rate abuse |
| Enumeration of users, arenas, or bookings | 4 | Uniform `404`, bounded pagination, no verbose validation echoes | Timing differences |
| Injection through query or filter construction | 4 → 5 | Parameterized queries, no raw operator injection, validated identifiers | None accepted |
| Denial of service via large or unbounded queries | 2, 4 | Body limits, max page size, max date range, query timeouts | Resource exhaustion under sustained attack |
| Secret leakage into the browser bundle or logs | 3, 4 | Only `NEXT_PUBLIC_*` public; redaction; build-time scan | Developer error |
| Privilege escalation through role changes | 4 | Roles in `user_roles`, grants audited, no client-supplied role, session revocation on change | Compromised admin account |
| Admin overreach | 4 | Least privilege, reason required, append-only audit, no impersonation in MVP | Authorized misuse |
| Supply-chain compromise | all | Lockfiles, pinned versions, dependency review, justified additions (`AGENTS.md` §13) | Upstream compromise |
| Data exposure through backups or logs | 5 | Encryption at rest, private networking, redaction | Provider-side breach |
| SSRF through provider callbacks or user URLs | 4 | No user-supplied URLs in MVP; outbound allowlist to provider domains | Future image uploads require review |
| Time and DST manipulation | 4 | UTC storage, arena-local slot generation, tests around transitions | `U-07`, `U-08` unresolved |

**Security acceptance criteria.** `NFR-SEC-01`–`NFR-SEC-04` are met by: input validation at every boundary; authorization in services with ownership in the query; rate limiting at edge and app; secrets server-side only; and isolation tests in CI. Payment and booking endpoints are tested for replay and duplicate submission before release (§12, release gates in `docs/01`).

## 14. Trade-offs

| Decision | Alternative | Why chosen | Cost accepted |
| --- | --- | --- | --- |
| Modular monolith | Microservices per domain | One deployable, one database, transactional invariants across modules; fits MVP scale | Module discipline must be enforced mechanically |
| TypeScript API | JavaScript API with JSDoc | Confirmed by C3; compile-time contracts across the backend and shared types with Better Auth | Requires a build step and a compile-before-run pipeline |
| Single origin via proxy | Subdomains plus CORS | First-party cookies, no CORS, simplest auth and CSRF story | One proxy hop and routing configuration to maintain |
| Official MongoDB driver | Mongoose ODM | Explicit transactions, conditional updates, partial unique indexes; no hidden queries | More repository code |
| Per-slot reservation documents | Interval overlap queries | Double booking becomes a database guarantee, not a code convention | Extra collection and storage proportional to horizon |
| Server-side sessions in MongoDB | JWT bearer tokens | Immediate revocation, no token invalidation problem, no client-held authorization claims | One database read per request |
| Transactional outbox for email | Send inline or add a queue | No lost notifications, no new infrastructure | Dispatcher and backlog monitoring |
| In-process worker with lease | Queue or external scheduler | No new dependency for MVP | Single active worker; scale-out needs `AD-07` |
| No shared contracts package | Shared TypeScript package | `AGENTS.md` discourages preemptive packages; the API and client already share TypeScript | Duplicated client types, mitigated by contract tests |
| Path-routed API under `/api` | Separate API domain | Cookies and trust boundaries stay simple | Web and API releases share one routing surface |

## 15. Unresolved decisions

### 15.1 New architecture decisions

| ID | Decision | Blocks | Recommended default if approved |
| --- | --- | --- | --- |
| AD-00 | Backend language | Everything | TypeScript per C3 (selected) |
| AD-01 | Workspace layout and package manager | Scaffold | npm workspaces with `turvo-web` and `turvo-server` |
| AD-02 | Contract strategy between web and API | Client typing | Hand-written typed client plus contract tests; shared package only if drift appears |
| AD-03 | Express major version | Auth mount path, middleware API | Express 5 with `/*splat` auth mount |
| AD-04 | Runtime validation library | Validation layer | One schema library usable from TypeScript |
| AD-05 | Hosting and edge provider | Deployment topology | Containers behind a managed proxy with CDN/WAF |
| AD-06 | Email provider | Notifications | Transactional email API with webhook events |
| AD-07 | Job strategy | Scaling, scheduling | Single leased worker for MVP |
| AD-08 | Observability tooling | Metrics, alerting | Managed log and error tracking with OpenTelemetry-compatible tracing |
| AD-09 | Rate-limit store | Multi-instance correctness | In-memory for single instance; shared store before scale-out |
| AD-10 | Session cookie-cache TTL | Role staleness window | Disabled or very short TTL with revocation on role change |
| AD-11 | Index and validator migration tooling | Releases | Versioned scripts run as a deploy job |
| AD-12 | Dependency-boundary enforcement | Module integrity | Lint rule in CI |
| AD-13 | CSRF strategy if cross-site embedding is ever required | Auth model | Revisit with tokens or BFF |
| AD-14 | Email verification and password reset policy | Auth screens, email volume | Enable verification if the product requires it; reset flow follows Better Auth defaults once approved |

### 15.2 Product decisions that constrain the architecture

`O1` (max duration, lead time, horizon, buffers, cross-midnight) affects slot validation and the reservation model. `O3` and `O14` affect pricing fields, currency, and checkout. `O5` and `O8` affect payment timing, provider methods, and owner payouts. `O6` affects onboarding and verification. `O7` bounds admin powers. `O9` determines whether guest checkout needs an unauthenticated booking path. `O10` affects catalog search indexes. `O11` affects notification channels. `O13` sets log, audit, and backup retention. `O15` affects currency and localization fields.

`U-01`–`U-13` in `docs/02-business-rules.md` remain blocking for their respective rule areas: slot policy, split/overnight windows, owner booking outside hours, price-override limits, owner-booking status, completion trigger, DST, cross-midnight, rate variation, currency and fees, payment terms, rescheduling, and arena capacity. None of them is resolved or defaulted by this document.

Notable architectural consequence: if `U-13` allows capacity greater than one, the unique index key becomes `(arenaId, slotStartUtc, capacityUnit)` and availability subtracts confirmed units instead of asserting boolean occupancy. The design intentionally keeps reservation documents per unit so this change stays contained in `inventory`.

## 16. Follow-up design work

1. Proposed collection model and index specification (`docs/05-data-model.md`) is now documented. It is not implemented; reconcile it with approved business decisions before creating database code or indexes.
2. Test strategy: unit tests for pricing, availability, and time zones; integration tests for concurrency, idempotency, authorization, and IPN handling (`AGENTS.md` §11).
3. Scaffold plan: workspace creation, scripts, CI pipeline, and local runtime.

Delivered separately:

- API contract: `docs/06-api-contracts.md`.
- Booking and payment mechanics: `docs/07-booking-payment-design.md`.
- Frontend design: `docs/08-frontend-design.md`.

## 17. Traceability

- Layering and module boundaries implement `AGENTS.md` §4 and PRD C7.
- Server-authoritative decisions implement C8 and `docs/02` pricing, availability, and payment rules.
- Reservation and transaction design implement `BR-SLT-07`, `BR-BKG-06`, `BR-BKG-08`, `BR-BLK-04`, `BR-BLK-05`, `BR-OWN-05`, `BR-PAY-06`–`BR-PAY-09`.
- Auth and audit design implement `FR-AUTH-01`–`FR-AUTH-04`, `FR-ADM-03`, and `AGENTS.md` §7.
- Logging, correlation, and alerting implement `NFR-OBS-01`; time handling implements `NFR-TZ-01`; pagination and statelessness implement `NFR-SCL-01`.
- Deployment rules implement `AGENTS.md` §8 and §9 requirements for transactions, idempotency, and retained audit history.
