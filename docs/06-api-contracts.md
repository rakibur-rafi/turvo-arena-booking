# Arena Booking Platform — REST API Contracts

| Field     | Value                                                                 |
| --------- | --------------------------------------------------------------------- |
| Document  | `docs/06-api-contracts.md`                                             |
| Version   | 0.1                                                                   |
| Status    | Draft for approval                                                    |
| Date      | 2026-11-30                                                            |
| Related   | `AGENTS.md`, `docs/02-business-rules.md`, `docs/04-architecture-security.md`, `docs/07-booking-payment-design.md`, `docs/08-frontend-design.md` |
| Scope     | HTTP contract for the MVP; no application code                        |

**Implementation status (2026-12-02):** This document is a proposed product API contract, not the current HTTP surface. The Express app currently mounts `GET /api/v1/arena` and `GET /api/v1/availability`, both returning placeholder responses; it also serves `GET /` outside the versioned API. No authentication, booking, payment, owner, admin, or catalog workflows described below are implemented. See `docs/04-architecture-security.md` §2 for the current backend layout.

This document proposes the public HTTP contract for a future Express API. It does not describe endpoints that currently work. Behaviour is proposed in `docs/02-business-rules.md`, architecture in `docs/04-architecture-security.md`, collection design in `docs/05-data-model.md`, and booking/payment mechanics in `docs/07-booking-payment-design.md`.

Three decisions are applied here and are repeated for approval:

| ID | Decision | Consequence |
| -- | -------- | ----------- |
| DAC-01 | Cancellation, refunds, and reviews remain out of scope (C12, `BRD-07`, `BR-CAN-01`–`BR-CAN-06`, PRD §8.2) | No such endpoints exist. §10 lists what would be required to add them. |
| DAC-02 | Canonical HTTP resource shapes are defined in this document | §2 describes proposed API representations. Persisted collection documents are specified separately in `docs/05-data-model.md`; the two representations are intentionally distinct. |
| DAC-03 | Owner-created bookings are blocked on `U-05` | §7.5 defines the intended contract but it must not ship until the decision is recorded. |

## 0. Conventions

### 0.1 Base URL and versioning

| Item | Rule |
| ---- | ---- |
| API base | `/api/v1` |
| Identity | `/api/auth/*` is owned by Better Auth and is **not** versioned by us |
| Public origin | One origin; `/` is Next.js, `/api` is Express (`docs/04` §1) |
| Versioning | Breaking changes require `/api/v2`; additive fields are allowed within v1 |
| Content type | `application/json; charset=utf-8` for requests and responses |
| Method semantics | `GET` is safe and idempotent; `GET` never mutates state |

### 0.2 Representation

| Concern | Rule |
| ------- | ---- |
| Field naming | `camelCase` |
| Identifiers | Opaque strings; clients must not parse them |
| Timestamps | RFC 3339 with `Z` (UTC). Example: `2026-12-01T09:00:00Z` |
| Local dates | `YYYY-MM-DD` interpreted in the arena's IANA time zone, only where explicitly stated |
| Money | Integer minor units plus an ISO 4217 currency; never floats, never client-supplied totals |
| Enumerations | Lowercase `snake_case` values, documented per resource |
| Nullability | Absent means "not set"; `null` is only used where documented |
| Unknown fields | Rejected with `422 VALIDATION_FAILED` for request bodies |
| Secrets | Responses never include passwords, session tokens, provider credentials, or card data |

### 0.3 Error envelope

Every non-2xx response uses one shape: a stable machine-readable `code`, a safe `message`, the request correlation ID, and optional field-level `details`. Stack traces, driver messages, and provider payloads are never returned.

### 0.4 Error catalogue

| Code | Status | Meaning |
| ---- | ------ | ------- |
| `UNAUTHENTICATED` | 401 | Missing, invalid, or expired session |
| `FORBIDDEN` | 403 | Authenticated but the role does not permit the action |
| `ACCOUNT_SUSPENDED` | 403 | Account is suspended; sessions are revoked |
| `NOT_FOUND` | 404 | Resource does not exist **or** belongs to another actor |
| `METHOD_NOT_ALLOWED` | 405 | Route exists, method does not |
| `PAYLOAD_TOO_LARGE` | 413 | Body exceeds the configured limit |
| `UNSUPPORTED_MEDIA_TYPE` | 415 | Body is not JSON |
| `VALIDATION_FAILED` | 422 | Malformed input, unknown field, or failed rule |
| `SLOT_UNAVAILABLE` | 409 | One or more requested slots are held, booked, or blocked |
| `PRICE_CHANGED` | 409 | Supplied quote hint no longer matches the server price |
| `INVALID_STATE_TRANSITION` | 409 | Operation is not allowed from the current status |
| `IDEMPOTENCY_CONFLICT` | 409 | Same idempotency key, different payload |
| `STALE_VERSION` | 409 | `If-Match` version does not match the current version |
| `PRECONDITION_REQUIRED` | 428 | Mutating request omitted `If-Match` |
| `RATE_LIMITED` | 429 | Limit exceeded; `Retry-After` provided |
| `PAYMENT_UNAVAILABLE` | 503 | Payment provider unreachable or rejected the call |
| `DATABASE_UNAVAILABLE` | 503 | Transient database failure; safe to retry |
| `INTERNAL_ERROR` | 500 | Unexpected failure; details only in logs |

`404` is used instead of `403` for resources owned by another actor, so identifiers cannot be enumerated. `403` is reserved for role failures.

### 0.5 Pagination, filtering, sorting

- Cursor pagination only: `?limit=25&cursor=<opaque>`. Default `limit` is 25, maximum 100.
- Responses: `{ "data": [...], "page": { "nextCursor": "...", "hasMore": true } }`. `nextCursor` is `null` on the last page.
- Unknown query parameters are rejected.
- Date filters use RFC 3339 instants, except availability which accepts local dates (§5.3).
- Maximum query ranges: availability 31 days; owner and admin lists 92 days; audit events 92 days.
- Sorting is fixed per endpoint and documented; arbitrary sort fields are not accepted.

### 0.6 Conditional requests

Mutable owner resources expose a `version` integer and an `ETag`.

| Header | Rule |
| ------ | ---- |
| `ETag` | Returned on `GET` and successful mutations, value derived from `version` |
| `If-Match` | Required on `PATCH`, `PUT`, and destructive `DELETE` |
| Missing `If-Match` | `428 PRECONDITION_REQUIRED` |
| Mismatch | `409 STALE_VERSION`, no change applied |

### 0.7 Idempotency

| Item | Rule |
| ---- | ---- |
| Header | `Idempotency-Key`, 16–128 printable characters |
| Required on | `POST /bookings`, `POST /bookings/{id}/payments`, `POST /owner/bookings`, `POST /owner/arenas/{id}/blocks`, `POST /admin/users/{id}/roles` |
| Scope | Actor plus route |
| Fingerprint | Canonical hash of method, path, and body |
| Same key, same fingerprint | Stored response replayed, with `Idempotent-Replay: true` |
| Same key, different fingerprint | `409 IDEMPOTENCY_CONFLICT` |
| Retention | 24 hours by default; stale keys are purged |
| Missing key | `422 VALIDATION_FAILED` |

### 0.8 Rate limits and size limits

| Scope | Default | Notes |
| ----- | ------- | ----- |
| Authentication routes | 10 requests per minute per IP | Delegated to Better Auth plus edge limits |
| Booking creation | 10 per minute per actor | Prevents inventory hoarding |
| Availability reads | 60 per minute per actor or IP | Cached briefly at the edge |
| Mutations (general) | 60 per minute per actor | |
| Request body | 64 KiB, except schedule uploads at 256 KiB | |
| Response arrays | Bounded by `limit` | No unbounded collections |

`429` responses include `Retry-After` and rate-limit headers. Limits are configuration, not contract constants.

### 0.9 Authorization matrix

| Area | Anonymous | Customer | Owner | Admin |
| ---- | --------- | -------- | ----- | ----- |
| Published arena catalog and availability | Read | Read | Read | Read |
| Own profile | — | Read/write | Read/write | Read/write |
| Booking creation and own bookings | — | Create/read own | Create/read own | Read all |
| Owner arena management | — | — | Own arenas only | Suspend/reinstate |
| Schedules, blocks, owner bookings | — | — | Own arenas only | Read |
| Payments for own bookings | — | Create/read own | Read own arenas | Read/support actions |
| Roles, suspensions, audit | — | — | — | Yes, audited |

Every owner-scoped query filters by `ownerId` in the database query, not after the fact. Role membership is read from the identity store on each request.

## 1. Authentication and users

### 1.1 Delegated Better Auth routes

These routes are mounted at `/api/auth/*` and are defined by Better Auth, not by this contract. They are listed so clients and reviewers know the surface; request and response bodies follow the library's documented shapes.

| Method | URL | Purpose | Notes |
| ------ | --- | ------- | ----- |
| `POST` | `/api/auth/sign-up/email` | Create account | Rate limited; may require verification (`AD-14`) |
| `POST` | `/api/auth/sign-in/email` | Sign in | Sets the session cookie |
| `POST` | `/api/auth/sign-out` | Sign out | Revokes the current session |
| `GET` | `/api/auth/get-session` | Current session | Used by the web app for display only |
| `POST` | `/api/auth/forget-password` | Start reset | Requires an email provider (`AD-06`) |
| `POST` | `/api/auth/reset-password` | Complete reset | Token validated by the library |
| `POST` | `/api/auth/send-verification-email` | Resend verification | Only if `AD-14` enables verification |
| `GET` | `/api/auth/verify-email` | Verify address | Redirect target from the email |

Failure behaviour: `401` for invalid credentials, `422` for malformed input, `429` for abuse. The API never returns whether an email address exists.

### 1.2 `GET /api/v1/me`

**Auth:** any authenticated user.
**Input:** none.

**Success:** `200` with the current user, their roles, and status. Never includes session tokens or identity-provider internals.

**Errors:** `401`, `403 ACCOUNT_SUSPENDED`, `429`.

### 1.3 `PATCH /api/v1/me`

**Auth:** any authenticated user.

**Input**

| Field | Type | Required | Rules |
| ----- | ---- | -------- | ----- |
| `name` | string | No | 1–120 characters after trimming |
| `phone` | string | No | E.164 format; stored only if `O13` permits |

`email`, `roles`, `status`, and identifiers are rejected as unknown fields.

**Success:** `200` with the updated user representation.

**Errors:** `401`, `403`, `422`, `429`.

## 2. Canonical representations

These shapes are the contract. Fields marked "later" are deliberately absent until the referenced decision is recorded.

### 2.1 Arena

| Field | Type | Notes |
| ----- | ---- | ----- |
| `id` | string | Opaque |
| `ownerId` | string | Present for owner and admin views only |
| `name` | string | 1–120 characters |
| `description` | string | Optional, bounded length |
| `location` | object | `area` required; `address`, `latitude`, `longitude` only if `O10` approves maps |
| `timeZone` | string | IANA identifier, validated against the runtime database |
| `status` | enum | `draft`, `published`, `unpublished`, `suspended` |
| `version` | integer | Optimistic concurrency |
| `createdAt`, `updatedAt` | timestamp | UTC |

### 2.2 Schedule

| Field | Type | Notes |
| ----- | ---- | ----- |
| `arenaId` | string | |
| `timeZone` | string | Copied from the arena |
| `version` | integer | |
| `windows` | array | At most one window per weekday until `U-02` is resolved |
| `windows[].weekday` | integer | 0 = Sunday through 6 = Saturday, local time |
| `windows[].opensAt` | string | `HH:mm`, local time |
| `windows[].closesAt` | string | `HH:mm`, must be after `opensAt`; overnight requires `U-02` |
| `updatedAt` | timestamp | |

### 2.3 Availability

| Field | Type | Notes |
| ----- | ---- | ----- |
| `arenaId` | string | |
| `timeZone` | string | Arena zone |
| `days[].date` | string | Local `YYYY-MM-DD` |
| `days[].slots[].startAt`, `endAt` | timestamp | Whole hours, UTC |
| `days[].slots[].status` | enum | Public: `available` or `unavailable`. Owner view adds `held`, `booked`, `blocked`, `outside_hours` |
| `days[].slots[].priceMinor`, `currency` | integer, string | Present for available slots |
| `generatedAt` | timestamp | |

### 2.4 Block

| Field | Type | Notes |
| ----- | ---- | ----- |
| `id` | string | |
| `arenaId` | string | |
| `startAt`, `endAt` | timestamp | Whole hours |
| `reason` | string | Required, 3–500 characters |
| `status` | enum | `active`, `removed` |
| `createdBy` | string | Actor ID |
| `version` | integer | Optimistic concurrency for removal |
| `createdAt`, `removedAt` | timestamp | |

### 2.5 Booking

| Field | Type | Notes |
| ----- | ---- | ----- |
| `id` | string | |
| `arenaId` | string | |
| `customerId` | string | Absent for owner-created bookings until `U-05` |
| `createdBy` | enum | `customer`, `owner` |
| `startAt`, `endAt` | timestamp | Whole hours, UTC |
| `status` | enum | `pending_payment`, `confirmed`, `completed`, `expired` |
| `holdExpiresAt` | timestamp | Present only while `pending_payment` |
| `confirmedAt`, `completedAt` | timestamp | Optional |
| `price` | object | `hourly[]` with `startAt` and `priceMinor`, plus `totalMinor`, `currency`, `scheduleVersion` |
| `version` | integer | |
| `createdAt`, `updatedAt` | timestamp | |

### 2.6 Payment attempt

| Field | Type | Notes |
| ----- | ---- | ----- |
| `id` | string | |
| `bookingId` | string | |
| `provider` | string | `sslcommerz` |
| `merchantTransactionId` | string | Derived from the booking; unique |
| `providerTransactionId` | string | Provided after settlement |
| `validationId` | string | Provider validation reference; never logged |
| `status` | enum | `pending`, `paid`, `failed`, `expired`, `unmatched` |
| `amountMinor`, `currency` | integer, string | Snapshotted from the booking |
| `initiatedAt`, `settledAt` | timestamp | |
| `failureReason` | string | Safe code, not provider text |
| `checkoutUrl` | string | Present only while the attempt is usable |

`validationId` and raw provider payloads are restricted to the payment module and admin support views; they are never returned to customers.

### 2.7 Pricing

| Field | Type | Notes |
| ----- | ---- | ----- |
| `arenaId` | string | |
| `currency` | string | ISO 4217; immutable once bookings exist |
| `hourlyPriceMinor` | integer | Positive minor units |
| `version` | integer | |
| `updatedAt` | timestamp | |

### 2.8 User

| Field | Type | Notes |
| ----- | ---- | ----- |
| `id` | string | |
| `email` | string | Returned to the user and to admins only |
| `name` | string | |
| `roles` | array | `customer`, `owner`, `admin` |
| `status` | enum | `active`, `suspended` |
| `createdAt`, `updatedAt` | timestamp | |

### 2.9 Audit event

| Field | Type | Notes |
| ----- | ---- | ----- |
| `id` | string | |
| `actorId` | string | Absent for system events |
| `action` | string | Stable verb, for example `booking.confirm` |
| `entityType`, `entityId` | string | |
| `reason` | string | Present for privileged and owner actions |
| `requestId` | string | Correlation ID |
| `occurredAt` | timestamp | |
| `summary` | object | Before/after fields, no secrets |

## 3. Arenas and resources

### 3.1 Public catalog

| Method | URL | Auth | Input | Success | Errors |
| ------ | --- | ---- | ----- | ------- | ------ |
| `GET` | `/arenas` | Anonymous | `location`, `date`, `limit`, `cursor` | `200` with published arenas only | `422`, `429` |
| `GET` | `/arenas/{arenaId}` | Anonymous | Path only | `200` arena; `draft`, `unpublished`, and `suspended` arenas are `404` | `404`, `429` |

Published arenas expose name, description, location, time zone, and a price summary. They never expose `ownerId` or internal notes.

### 3.2 Owner arena management

| Method | URL | Auth | Input | Success | Errors |
| ------ | --- | ---- | ----- | ------- | ------ |
| `POST` | `/owner/arenas` | Owner | `name`, `description?`, `location`, `timeZone` | `201` arena in `draft` | `401`, `403`, `422`, `429` |
| `GET` | `/owner/arenas` | Owner | `limit`, `cursor`, `status?` | `200` own arenas | `401`, `403`, `429` |
| `GET` | `/owner/arenas/{arenaId}` | Owner | Path only | `200` own arena | `401`, `403`, `404`, `429` |
| `PATCH` | `/owner/arenas/{arenaId}` | Owner | Partial arena fields, `If-Match` required | `200` updated arena with new `version` | `401`, `403`, `404`, `409 STALE_VERSION`, `422`, `428`, `429` |
| `POST` | `/owner/arenas/{arenaId}/publish` | Owner | `If-Match`, empty body | `200` arena `published` | `401`, `403`, `404`, `409 INVALID_STATE_TRANSITION`, `422`, `428`, `429` |
| `POST` | `/owner/arenas/{arenaId}/unpublish` | Owner | `If-Match`, optional `reason` | `200` arena `unpublished` | `401`, `403`, `404`, `409`, `422`, `428`, `429` |

Publishing requires a valid weekly schedule with at least one window (`BR-SCH-07`) and pricing configured under §3.4. Publishing never cancels existing bookings (`BR-RES-06`).

### 3.3 Admin arena actions

| Method | URL | Auth | Input | Success | Errors |
| ------ | --- | ---- | ----- | ------- | ------ |
| `POST` | `/admin/arenas/{arenaId}/suspend` | Admin | `reason` required, `If-Match` | `200` arena `suspended`, audit event | `401`, `403`, `404`, `409`, `422`, `428`, `429` |
| `POST` | `/admin/arenas/{arenaId}/reinstate` | Admin | `reason` required, `If-Match` | `200` previous status restored, audit event | `401`, `403`, `404`, `409`, `422`, `428`, `429` |
| `GET` | `/admin/arenas` | Admin | `query?`, `status?`, `ownerId?`, `limit`, `cursor` | `200` arenas with publication state | `401`, `403`, `422`, `429` |

Suspension blocks new customer bookings but leaves confirmed bookings intact and is fully audited (`FR-CAT-04`, `FR-ADM-03`).

### 3.4 Pricing configuration

The minimal confirmed model is one hourly price per arena: each booked hour is priced, and the total is their sum (`BR-PRC-01`). Variation by weekday or peak period is `U-09`; currency, fees, taxes, and rounding are `U-10`. Neither is defaulted here.

| Method | URL | Auth | Input | Success | Errors |
| ------ | --- | ---- | ----- | ------- | ------ |
| `GET` | `/owner/arenas/{arenaId}/pricing` | Owner or admin | Path only | `200` pricing with `currency`, `hourlyPriceMinor`, `version`, `updatedAt` | `401`, `403`, `404`, `429` |
| `PUT` | `/owner/arenas/{arenaId}/pricing` | Owner | `hourlyPriceMinor`, `currency`, `If-Match` | `200` updated pricing with new `version` | `401`, `403`, `404`, `409 STALE_VERSION`, `422`, `428`, `429` |

Rules:

- `hourlyPriceMinor` is a positive integer in minor units; zero and negative values are rejected.
- `currency` is an ISO 4217 code. Changing it is rejected once any booking exists for the arena, because stored snapshots and provider reconciliation are currency-specific.
- A price change affects future bookings only; existing bookings keep their snapshotted prices (`BR-PRC-03`).
- Publishing requires pricing to be configured, in addition to a valid schedule.
- Owner-managed bookings may carry an override with a reason; that is a booking-level operation, not a pricing change (§5.6).

## 4. Schedules and availability

### 4.1 `GET /api/v1/owner/arenas/{arenaId}/schedule`

**Auth:** owner of the arena, or admin.
**Input:** path only.

**Success:** `200` with the schedule, its `version`, and the effective time zone.

**Errors:** `401`, `403`, `404`, `429`.

### 4.2 `PUT /api/v1/owner/arenas/{arenaId}/schedule`

Full replacement of the weekly schedule. Partial window updates are not supported, so a schedule is always internally consistent.

**Auth:** owner of the arena.
**Conditional:** `If-Match` required.

**Input**

| Field | Type | Required | Rules |
| ----- | ---- | -------- | ----- |
| `windows` | array | Yes | 0–7 entries; at most one per weekday until `U-02` |
| `windows[].weekday` | integer | Yes | 0–6 |
| `windows[].opensAt` | string | Yes | `HH:mm`, minute granularity must be `00` until `U-01`/`U-02` |
| `windows[].closesAt` | string | Yes | After `opensAt`, same local day; overnight requires `U-02` |
| `timeZone` | string | No | Must match the arena; changing it is an arena operation |

**Success:** `200` with the stored schedule, a new `version`, and `ETag`.

**Errors**

| Status | Code | Condition |
| ------ | ---- | --------- |
| 401 | `UNAUTHENTICATED` | No valid session |
| 403 | `FORBIDDEN` | Not the owner |
| 404 | `NOT_FOUND` | Unknown arena or foreign arena |
| 409 | `STALE_VERSION` | `If-Match` mismatch |
| 422 | `VALIDATION_FAILED` | Invalid window, duplicate weekday, non-hour boundary (pending `U-01`) |
| 428 | `PRECONDITION_REQUIRED` | Missing `If-Match` |

A schedule change affects future availability only; confirmed bookings remain valid (`BR-SCH-05`).

### 4.3 `GET /api/v1/arenas/{arenaId}/availability`

**Auth:** anonymous.
**Input query**

| Parameter | Required | Rules |
| --------- | -------- | ----- |
| `fromDate` | Yes | Local `YYYY-MM-DD` in the arena time zone |
| `toDate` | Yes | Inclusive, at most 31 days after `fromDate` |
| `timeZone` | No | Display assertion only; a mismatch with the arena is `422` |

**Success:** `200` with `days[]` of whole-hour slots. Only `available` and `unavailable` statuses are exposed. Prices are the current list prices; the booking response is authoritative.

**Errors:** `404` for non-published arenas, `422` for an excessive range or unknown zone, `429`.

Availability is computed per request from schedule, active reservations, and blocks. It is explicitly not a guarantee; the booking call revalidates (§5.1).

### 4.4 `GET /api/v1/owner/arenas/{arenaId}/availability`

**Auth:** owner or admin. Same parameters as §4.3, plus richer slot statuses (`held`, `booked`, `blocked`, `outside_hours`), booking references for `booked` slots, and block references for `blocked` slots.

**Errors:** `401`, `403`, `404`, `422`, `429`.

## 5. Bookings

### 5.1 `POST /api/v1/bookings`

Creates a booking and its five-minute hold, atomically.

**Auth:** authenticated customer (`A6`).
**Idempotency:** required.
**Headers:** `Idempotency-Key`.

**Input**

| Field | Type | Required | Rules |
| ----- | ---- | -------- | ----- |
| `arenaId` | string | Yes | Must be published |
| `startAt` | timestamp | Yes | UTC, whole hour |
| `endAt` | timestamp | Yes | UTC, whole hour, after `startAt`, at least 1 hour |
| `quotedTotalMinor` | integer | No | Client display hint only. A mismatch returns `409 PRICE_CHANGED` and creates nothing |

`customerId`, `price`, `totalMinor`, `status`, and `holdExpiresAt` are rejected as unknown fields.

**Success:** `201 Created` with the booking, `holdExpiresAt`, the snapshotted price breakdown, and a `payment` object containing the checkout URL when the provider session is created. `Location: /api/v1/bookings/{bookingId}`.

**Errors**

| Status | Code | Condition |
| ------ | ---- | --------- |
| 401 | `UNAUTHENTICATED` | No session |
| 403 | `ACCOUNT_SUSPENDED` | Suspended account |
| 404 | `NOT_FOUND` | Unknown or unpublished arena |
| 409 | `SLOT_UNAVAILABLE` | Any requested slot is held, booked, or blocked |
| 409 | `PRICE_CHANGED` | `quotedTotalMinor` does not match |
| 409 | `IDEMPOTENCY_CONFLICT` | Key reused with a different body |
| 422 | `VALIDATION_FAILED` | Partial hour, inverted range, outside hours, more than the maximum duration (pending `U-01`), cross-midnight (pending `U-08`) |
| 429 | `RATE_LIMITED` | Booking spam protection |
| 503 | `DATABASE_UNAVAILABLE` | Retry after a short backoff |

A replay with the same key returns the original status and body plus `Idempotent-Replay: true`.

```mermaid
sequenceDiagram
  autonumber
  participant C as Client
  participant A as API
  participant I as inventory
  participant D as MongoDB

  C->>A: POST /bookings + Idempotency-Key
  A->>D: lookup idempotency key
  alt key present, same fingerprint
    D-->>A: stored 201
    A-->>C: 201 replay + Idempotent-Replay
  else key absent
    A->>D: begin transaction
    A->>I: claim slots
    I->>D: release expired holds, insert reservations
    alt duplicate key
      D-->>A: conflict, abort
      A-->>C: 409 SLOT_UNAVAILABLE
    else claimed
      A->>D: insert booking + snapshot + audit + outbox
      A->>D: store idempotency record, commit
      A-->>C: 201 booking + hold expiry + checkout URL
    end
  end
```

### 5.2 `GET /api/v1/bookings`

**Auth:** customer. Returns only the actor's bookings.

**Input:** `status?`, `from?`, `to?`, `limit`, `cursor`.

**Success:** `200` list of bookings without provider internals.

**Errors:** `401`, `422`, `429`.

### 5.3 `GET /api/v1/bookings/{bookingId}`

**Auth:** the owning customer, the arena owner, or an admin.

**Success:** `200` booking with payment summary. Customers see only their own payment attempts. Owners and admins see the booking without `validationId`.

**Errors:** `401`, `404` for foreign bookings, `429`.

### 5.4 `GET /api/v1/bookings/{bookingId}/payments`

**Auth:** owning customer, arena owner, or admin.

**Success:** `200` attempts ordered by `initiatedAt`, with statuses and amounts; `checkoutUrl` only while the attempt is usable.

**Errors:** `401`, `404`, `429`.

### 5.5 Owner booking views

| Method | URL | Auth | Input | Success | Errors |
| ------ | --- | ---- | ----- | ------- | ------ |
| `GET` | `/owner/bookings` | Owner | `arenaId?`, `status?`, `from?`, `to?`, `limit`, `cursor` | `200` bookings limited to owned arenas | `401`, `403`, `422`, `429` |
| `GET` | `/owner/bookings/{bookingId}` | Owner | Path only | `200` booking for an owned arena | `401`, `403`, `404`, `429` |

### 5.6 `POST /api/v1/owner/bookings` — **blocked on `U-05`**

Intended contract, recorded so the shape is reviewed once, but it must not ship before `U-05` decides the initial status, payment record, and required customer details.

**Auth:** owner of the arena.
**Idempotency:** required.

**Input (proposed)**

| Field | Type | Required | Notes |
| ----- | ---- | -------- | ----- |
| `arenaId` | string | Yes | Owned by actor |
| `startAt`, `endAt` | timestamp | Yes | Whole hours |
| `priceOverride` | object | No | `totalMinor` and `reason`; limits pending `U-04` |
| `customer` | object | TBD | Required fields pending `U-05` |
| `availabilityOverride` | object | No | `reason`; block override is confirmed, hours override pending `U-03` |

**Success (undecided):** the status is `confirmed` only if `U-05` says so; otherwise the endpoint stays unimplemented.

**Errors (proposed):** `401`, `403`, `404`, `409 SLOT_UNAVAILABLE` for held or confirmed inventory, `409 INVALID_STATE_TRANSITION` if the initial status is disallowed, `422`, `429`.

The API must reject overlap with confirmed bookings and active holds under all circumstances (`BR-OWN-05`).

## 6. Blocks

### 6.1 `GET /api/v1/owner/arenas/{arenaId}/blocks`

**Auth:** owner or admin. **Input:** `from?`, `to?` (max 92 days), `status?`, `limit`, `cursor`.
**Success:** `200` blocks for the arena. **Errors:** `401`, `403`, `404`, `422`, `429`.

### 6.2 `POST /api/v1/owner/arenas/{arenaId}/blocks`

**Auth:** owner of the arena. **Idempotency:** required.

**Input**

| Field | Type | Required | Rules |
| ----- | ---- | -------- | ----- |
| `startAt`, `endAt` | timestamp | Yes | Whole hours, future only |
| `reason` | string | Yes | 3–500 characters, stored in the audit trail |

**Success:** `201` block with `status: active`, plus audit event.

**Errors**

| Status | Code | Condition |
| ------ | ---- | --------- |
| 401 | `UNAUTHENTICATED` | No session |
| 403 | `FORBIDDEN` | Not the owner |
| 404 | `NOT_FOUND` | Unknown or foreign arena |
| 409 | `SLOT_UNAVAILABLE` | The range contains a confirmed booking or an active hold (`BR-BLK-04`, `BR-BLK-05`) |
| 422 | `VALIDATION_FAILED` | Past range, partial hour, inverted range, missing reason |
| 429 | `RATE_LIMITED` | |

There is no force option. A maintenance conflict with a confirmed booking is resolved outside the platform (`BR-BLK-07`).

### 6.3 `DELETE /api/v1/owner/arenas/{arenaId}/blocks/{blockId}`

**Auth:** owner. **Conditional:** `If-Match`. **Input:** optional `reason` in the body.

**Success:** `200` block with `status: removed`; slots return to availability only if the schedule permits and no other reservation covers them (`BR-BLK-06`).

**Errors:** `401`, `403`, `404`, `409 STALE_VERSION` or `INVALID_STATE_TRANSITION` when already removed, `422`, `428`, `429`.

## 7. Payments

### 7.1 `POST /api/v1/bookings/{bookingId}/payments`

Creates or reuses a provider checkout session while the hold is active. The amount is always the booking's snapshotted total.

**Auth:** owning customer.
**Idempotency:** required.

**Input**

| Field | Type | Required | Rules |
| ----- | ---- | -------- | ----- |
| `provider` | string | No | Must be `sslcommerz`; any other value is `422` |

**Success:** `201` with the payment attempt and `checkoutUrl`. If an active attempt already exists for the booking, `200` returns it instead of creating a second one.

**Errors**

| Status | Code | Condition |
| ------ | ---- | --------- |
| 401 | `UNAUTHENTICATED` | No session |
| 403 | `ACCOUNT_SUSPENDED` | Suspended |
| 404 | `NOT_FOUND` | Unknown or foreign booking |
| 409 | `INVALID_STATE_TRANSITION` | Booking is not `pending_payment`, or the hold already expired |
| 409 | `IDEMPOTENCY_CONFLICT` | Key reused with a different body |
| 503 | `PAYMENT_UNAVAILABLE` | Provider unreachable; the booking stays pending and the hold may expire |
| 429 | `RATE_LIMITED` | |

`POST` never marks anything paid. It only creates an intent and returns a redirect target.

### 7.2 `POST /api/v1/payments/webhooks/sslcommerz`

Provider notification endpoint. Unauthenticated by session and therefore validated by construction.

**Auth:** none; the request is authenticated by server-side validation with the provider.
**Content type:** provider form encoding as delivered; the API accepts it only on this route.

**Input:** provider fields, including the validation reference, merchant transaction identifier, amount, currency, and status. Unknown extra fields are ignored rather than rejected, because provider payloads evolve.

**Success:** `200` with `{ "received": true }` when the notification is processed, already processed, or intentionally ignored. `200` is also returned for duplicates and for payments that become `unmatched`, so the provider stops retrying.

**Errors**

| Status | Code | Condition |
| ------ | ---- | --------- |
| 400 | `VALIDATION_FAILED` | Structurally invalid notification, missing transaction reference |
| 503 | `PAYMENT_UNAVAILABLE` | Provider validation endpoint unreachable; the provider may retry |

**Never:** `2xx` for unvalidated data, or any response that reveals internal state.

### 7.3 Provider return redirects

| Method | URL | Auth | Effect |
| ------ | --- | ---- | ------ |
| `GET` | `/payment/return/success` | None | Renders a status page; **no state change** |
| `GET` | `/payment/return/fail` | None | Renders a retry page while the hold is active; no state change |
| `GET` | `/payment/return/cancel` | None | Renders an informational page only |

These are Next.js routes, not API endpoints. The third URL is a provider requirement for abandoned checkouts and does not constitute a platform cancellation feature (`BR-CAN-01`–`BR-CAN-03`).

### 7.4 Admin payment operations

| Method | URL | Auth | Input | Success | Errors |
| ------ | --- | ---- | ----- | ------- | ------ |
| `GET` | `/admin/payments` | Admin | `status?` (default `unmatched`), `bookingId?`, `from?`, `to?`, `limit`, `cursor` | `200` attempts with safe reconciliation fields | `401`, `403`, `422`, `429` |
| `GET` | `/admin/payments/{paymentId}` | Admin | Path only | `200` attempt including provider references, still without credentials | `401`, `403`, `404`, `429` |
| `POST` | `/admin/payments/{paymentId}/revalidate` | Admin | `reason` required, `Idempotency-Key` required | `200` with the resulting status; `202` when validation is pending | `401`, `403`, `404`, `409 INVALID_STATE_TRANSITION` for terminal states, `422`, `503`, `429` |

`revalidate` re-runs provider validation and the normal settlement path. It cannot set a payment to `paid` without a validated provider result, and it cannot issue a refund (`BR-CAN-05`, `AGENTS.md` §7).

## 8. Admin operations

### 8.1 Users

| Method | URL | Auth | Input | Success | Errors |
| ------ | --- | ---- | ----- | ------- | ------ |
| `GET` | `/admin/users` | Admin | `query?`, `role?`, `status?`, `limit`, `cursor` | `200` users without credentials | `401`, `403`, `422`, `429` |
| `GET` | `/admin/users/{userId}` | Admin | Path only | `200` user with roles, status, and note count | `401`, `403`, `404`, `429` |
| `POST` | `/admin/users/{userId}/roles` | Admin | `role`, `action` (`grant`/`revoke`), `reason` | `200` updated roles, audit event, sessions revoked when a role is revoked | `401`, `403`, `404`, `409` (last admin protection), `422`, `429` |
| `POST` | `/admin/users/{userId}/suspend` | Admin | `reason` | `200` status `suspended`, sessions revoked | `401`, `403`, `404`, `409`, `422`, `429` |
| `POST` | `/admin/users/{userId}/reinstate` | Admin | `reason` | `200` status `active`, audit event | `401`, `403`, `404`, `409`, `422`, `429` |
| `POST` | `/admin/users/{userId}/notes` | Admin | `body` 3–2000 characters | `201` note with actor and timestamp | `401`, `403`, `404`, `422`, `429` |

Role changes cannot remove the final admin. Admin grants are audited and require a reason. There is no impersonation endpoint (`O7`, PRD §8.2).

### 8.2 Audit

| Method | URL | Auth | Input | Success | Errors |
| ------ | --- | ---- | ----- | ------- | ------ |
| `GET` | `/admin/audit-events` | Admin | `actorId?`, `entityType?`, `entityId?`, `action?`, `from?`, `to?`, `limit`, `cursor` | `200` append-only events, newest first | `401`, `403`, `422`, `429` |

Audit events have no mutation endpoints. Corrections are additional events, never edits.

### 8.3 Booking oversight

| Method | URL | Auth | Input | Success | Errors |
| ------ | --- | ---- | ----- | ------- | ------ |
| `GET` | `/admin/bookings` | Admin | `arenaId?`, `customerId?`, `status?`, `from?`, `to?`, `limit`, `cursor` | `200` bookings | `401`, `403`, `422`, `429` |
| `GET` | `/admin/bookings/{bookingId}` | Admin | Path only | `200` booking with payment summary | `401`, `403`, `404`, `429` |

Admins cannot edit bookings, prices, or payment states through the API; only the documented support actions exist.

## 9. Deliberately absent endpoints

These are **not** part of the API. They are listed so clients do not assume them and so a future decision has a starting point.

| Absent endpoint | Why | What would be required first |
| --------------- | --- | ---------------------------- |
| `POST /bookings/{id}/cancel` | Cancellation out of scope (`C12`, `BR-CAN-01`, `BR-CAN-03`, `BR-CAN-04`) | New stakeholder decision, booking `cancelled` state, inventory release rules, notification and audit rules, PRD/`AGENTS.md` updates |
| `POST /bookings/{id}/reschedule` | `U-12` unresolved | Repricing rules, inventory re-claim, transition guards, conflict semantics |
| `POST /payments/{id}/refund` | Refunds out of scope (`BR-CAN-02`, `BR-CAN-05`) | Refund entity and state machine, provider refund API, partial/chargeback policy, reconciliation and ledger |
| `GET /bookings/{id}/refunds` | Same as above | Refund records and reporting |
| `POST /arenas/{id}/reviews` | Reviews out of scope (PRD §8.2, `O12`) | Eligibility rule, moderation policy, rating aggregation, abuse controls |
| `GET /arenas/{id}/reviews` | Same as above | Public read model and pagination |
| `POST /owner/arenas/{id}/blackout-dates` | One-off closures are manual blocks (`BR-SCH-04`) | A date-range schedule exception model; current design uses blocks |
| `POST /bookings/{id}/complete` | Completion trigger is `U-06` | Decided trigger (time-based or job-based) and audit semantics |

Client behaviour for these routes: the web app must not render controls for them, and a direct call returns `404`.

## 10. Endpoint index

| # | Method | URL | Auth | Idempotency | Section |
| - | ------ | --- | ---- | ----------- | ------- |
| 1 | `GET` | `/me` | Any | — | 1.2 |
| 2 | `PATCH` | `/me` | Any | — | 1.3 |
| 3 | `GET` | `/arenas` | Anonymous | — | 3.1 |
| 4 | `GET` | `/arenas/{arenaId}` | Anonymous | — | 3.1 |
| 5 | `POST` | `/owner/arenas` | Owner | — | 3.2 |
| 6 | `GET` | `/owner/arenas` | Owner | — | 3.2 |
| 7 | `GET` | `/owner/arenas/{arenaId}` | Owner | — | 3.2 |
| 8 | `PATCH` | `/owner/arenas/{arenaId}` | Owner | — | 3.2 |
| 9 | `POST` | `/owner/arenas/{arenaId}/publish` | Owner | — | 3.2 |
| 10 | `POST` | `/owner/arenas/{arenaId}/unpublish` | Owner | — | 3.2 |
| 11 | `GET` | `/owner/arenas/{arenaId}/pricing` | Owner | — | 3.4 |
| 12 | `PUT` | `/owner/arenas/{arenaId}/pricing` | Owner | — | 3.4 |
| 13 | `POST` | `/admin/arenas/{arenaId}/suspend` | Admin | — | 3.3 |
| 14 | `POST` | `/admin/arenas/{arenaId}/reinstate` | Admin | — | 3.3 |
| 15 | `GET` | `/admin/arenas` | Admin | — | 3.3 |
| 16 | `GET` | `/owner/arenas/{arenaId}/schedule` | Owner | — | 4.1 |
| 17 | `PUT` | `/owner/arenas/{arenaId}/schedule` | Owner | — | 4.2 |
| 18 | `GET` | `/arenas/{arenaId}/availability` | Anonymous | — | 4.3 |
| 19 | `GET` | `/owner/arenas/{arenaId}/availability` | Owner | — | 4.4 |
| 20 | `GET` | `/owner/arenas/{arenaId}/blocks` | Owner | — | 6.1 |
| 21 | `POST` | `/owner/arenas/{arenaId}/blocks` | Owner | Required | 6.2 |
| 22 | `DELETE` | `/owner/arenas/{arenaId}/blocks/{blockId}` | Owner | — | 6.3 |
| 23 | `POST` | `/bookings` | Customer | Required | 5.1 |
| 24 | `GET` | `/bookings` | Customer | — | 5.2 |
| 25 | `GET` | `/bookings/{bookingId}` | Customer/owner/admin | — | 5.3 |
| 26 | `GET` | `/bookings/{bookingId}/payments` | Customer/owner/admin | — | 5.4 |
| 27 | `GET` | `/owner/bookings` | Owner | — | 5.5 |
| 28 | `GET` | `/owner/bookings/{bookingId}` | Owner | — | 5.5 |
| 29 | `POST` | `/owner/bookings` | Owner | Required | 5.6 (blocked `U-05`) |
| 30 | `POST` | `/bookings/{bookingId}/payments` | Customer | Required | 7.1 |
| 31 | `POST` | `/payments/webhooks/sslcommerz` | Provider | — | 7.2 |
| 32 | `GET` | `/admin/payments` | Admin | — | 7.4 |
| 33 | `GET` | `/admin/payments/{paymentId}` | Admin | — | 7.4 |
| 34 | `POST` | `/admin/payments/{paymentId}/revalidate` | Admin | Required | 7.4 |
| 35 | `GET` | `/admin/users` | Admin | — | 8.1 |
| 36 | `GET` | `/admin/users/{userId}` | Admin | — | 8.1 |
| 37 | `POST` | `/admin/users/{userId}/roles` | Admin | Required | 8.1 |
| 38 | `POST` | `/admin/users/{userId}/suspend` | Admin | — | 8.1 |
| 39 | `POST` | `/admin/users/{userId}/reinstate` | Admin | — | 8.1 |
| 40 | `POST` | `/admin/users/{userId}/notes` | Admin | — | 8.1 |
| 41 | `GET` | `/admin/audit-events` | Admin | — | 8.2 |
| 42 | `GET` | `/admin/bookings` | Admin | — | 8.3 |
| 43 | `GET` | `/admin/bookings/{bookingId}` | Admin | — | 8.3 |
| 44 | `GET` | `/health/live` | Internal | — | `04` §10 |
| 45 | `GET` | `/health/ready` | Internal | — | `04` §10 |

## 11. Open decisions affecting this contract

| Decision | Effect on the API |
| -------- | ----------------- |
| `U-01` max duration, lead time, horizon, buffers | Validation rules and availability range limits in §5.1, §4.3 |
| `U-02` split/overnight windows | `windows[]` cardinality and `closesAt` rules in §2.2, §4.2 |
| `U-03` owner booking outside hours | `availabilityOverride` semantics in §5.6 |
| `U-04` price override limits | `priceOverride` validation in §5.6 |
| `U-05` owner booking status and payment | Whether §5.6 ships and its success shape |
| `U-06` completion trigger | Whether any endpoint or job exposes completion |
| `U-07` DST handling | Local-date availability around transitions |
| `U-08` cross-midnight bookings | Whether `endAt` may fall on the next local day |
| `U-09` rate variation | Price fields in availability and booking |
| `U-10` currency, fees, taxes, rounding | Money fields, totals, `PRICE_CHANGED` semantics |
| `U-11` payment terms | Whether deposits or partial payment need additional attempts |
| `U-13` capacity | Whether `SLOT_UNAVAILABLE` becomes capacity-aware |
| `O9` guest checkout | Whether `POST /bookings` accepts anonymous callers |
| `O10` maps | Whether `latitude`/`longitude` are accepted |
| `O11` channels | Notification-related admin endpoints |
| `O13` retention | Idempotency retention and audit retention exposure |
| `AD-14` verification policy | Presence of verification and reset routes |

## 12. Traceability

- Booking, hold, and pricing endpoints implement `BR-BKG-01`–`BR-BKG-14`, `BR-PRC-01`–`BR-PRC-09`, `BR-SLT-01`–`BR-SLT-11`.
- Reservation conflicts surface as `409 SLOT_UNAVAILABLE` from `BR-SLT-07`, `BR-BLK-04`, `BR-BLK-05`, and `BR-OWN-05`.
- Payment endpoints implement `BR-PAY-01`–`BR-PAY-12` and the webhook rules in `docs/07-booking-payment-design.md`.
- Authorization and audit endpoints implement `FR-AUTH-01`–`FR-AUTH-04`, `FR-ADM-01`–`FR-ADM-04`.
- Rate limits and error handling implement `NFR-SEC-01`, `NFR-SEC-02`, and `docs/04` §9.
- The absence of cancellation, refund, and review routes implements `C12`, `BR-CAN-01`–`BR-CAN-06`, and PRD §8.2.
