# Arena Booking Platform — Proposed MongoDB Collection Schema

| Field | Value |
| --- | --- |
| Document | `docs/05-data-model.md` |
| Status | Proposed design; not implemented |
| Date | 2026-12-02 |
| Related | `AGENTS.md`, `docs/02-business-rules.md`, `docs/04-architecture-security.md`, `docs/06-api-contracts.md`, `docs/07-booking-payment-design.md` |

## Purpose and status

This document consolidates the collection concepts already described in the architecture and booking/payment designs. It is a design reference for review, not a database migration, MongoDB validator, or description of live data. The backend currently has no MongoDB connection, repositories, collection definitions, validators, or index scripts. Do not treat any field or index below as implemented.

The product rules and several schema choices remain unresolved. In particular, currency/pricing policy, schedule edge cases, owner-created booking behavior, identity hosting/session details, and retention are still open in `AGENTS.md`, `docs/02-business-rules.md`, and `docs/04-architecture-security.md`. Resolve those decisions before committing executable schemas or migrations.

## Conventions

- MongoDB `_id` values are `ObjectId` unless the identity provider owns the identifier. References are stored as the referenced document's canonical identifier; API DTOs remain separate from stored documents.
- Persist instants as BSON `Date` in UTC. Local schedule values are interpreted using the arena's IANA time zone.
- Store money as integer minor units with an explicit ISO 4217 currency. Never store monetary values as floating point.
- Store creation/update timestamps explicitly. Keep status changes and payment events auditable; do not use TTL deletion to implement booking expiry.
- A **unique** index below is a correctness constraint. Other indexes are query support candidates and need confirmation against actual query patterns before creation.

## Collection overview

| Collection | Owning area | Role | Status |
| --- | --- | --- | --- |
| `user`, `session`, `account`, `verification` | Better Auth | Provider-managed identity and sessions | Proposed; exact shape depends on approved Better Auth adapter/configuration |
| `user_roles` | identity | Role grants and audit metadata | Proposed |
| `arenas` | catalog | Arena details, owner, time zone, publication state, version | Proposed |
| `arena_schedules` | schedule | Weekly operating windows and pricing schedule/version | Proposed |
| `slot_reservations` | inventory | Active held/booked/blocked arena-hour claims and retained release history | Proposed |
| `bookings` | booking | Booking state, selected time range, price snapshot, hold expiry | Proposed |
| `payments` | payment | Provider payment attempts and validated/unmatched outcomes | Proposed |
| `idempotency_keys` | booking/payment | Request replay protection and stored outcome reference | Proposed |
| `audit_events` | audit | Append-only security and domain event history | Proposed |
| `outbox_events` | notification | Transactional notifications/integration work queue | Proposed |
| `job_leases` | platform | Distributed lease for scheduled work | Proposed only if background workers are approved |

Identity collection schemas are provider-owned and should not be copied into a hand-maintained application schema. `job_leases` is conditional on approval of a worker/job strategy.

## Proposed document shapes

The fields below are logical shape summaries. Requiredness, BSON validators, retention, and exact enum values must be finalized with the related business decisions.

### `user_roles`

```text
_id: ObjectId
userId: identity user identifier
role: "customer" | "owner" | "admin"
grantedBy: identity user identifier
grantedAt: Date
reason?: string
```

Proposed unique index: `{ userId: 1, role: 1 }` to prevent duplicate grants. Role changes require an audit event and appropriate session revocation; clients never supply authoritative roles.

### `arenas`

```text
_id: ObjectId
ownerId: identity user identifier
name: string
description?: string
location: { ... }                 # exact address/coordinates are open
timeZone: string                  # IANA identifier
status: "draft" | "published" | "unpublished" | "suspended"
version: integer
createdAt: Date
updatedAt: Date
```

Proposed query indexes: `{ ownerId: 1, status: 1 }` for owner-scoped management and `{ status: 1 }` for published catalog browsing. Geospatial fields/indexes depend on approved location search behavior.

### `arena_schedules`

```text
_id: ObjectId
arenaId: ObjectId
version: integer
weeklyWindows: [{ weekday: integer, opensAtLocal: string, closesAtLocal: string }]
hourlyPrices: [{ weekday?: integer, startLocal?: string, priceMinor: integer, currency: string }]
createdAt: Date
updatedAt: Date
```

This is a conceptual summary, not a final nested schema. Split/overnight windows, price variation, currency and schedule versioning remain subject to the open decisions. Proposed unique index: `{ arenaId: 1 }` if one current schedule document per arena is retained; history/version storage needs a separate decision.

### `slot_reservations`

One document claims one whole-hour slot. A multi-hour booking creates one reservation per slot.

```text
_id: ObjectId
arenaId: ObjectId
slotStartUtc: Date
kind: "held" | "booked" | "blocked"
active: boolean
bookingId?: ObjectId              # held/booked
blockId?: ObjectId                # blocked, if block records are modeled separately
expiresAt?: Date                  # held only
createdAt: Date
releasedAt?: Date
releaseReason?: string
```

Required correctness index from `docs/07-booking-payment-design.md`: unique `{ arenaId: 1, slotStartUtc: 1 }` with partial filter `{ active: true }`. This makes an active claim exclusive regardless of whether it is a hold, booking, or owner block. Proposed supporting indexes: `{ bookingId: 1, active: 1 }` for booking transitions and `{ arenaId: 1, slotStartUtc: 1, kind: 1, expiresAt: 1 }` for availability/release queries. A TTL index is not the expiry mechanism.

### `bookings`

```text
_id: ObjectId
customerId: identity user identifier
arenaId: ObjectId
status: "pending_payment" | "confirmed" | "expired" | "completed"
startAt: Date
endAt: Date
holdExpiresAt?: Date
price: {
  hourly: [{ slotStartUtc: Date, priceMinor: integer }],
  totalMinor: integer,
  currency: string,
  scheduleVersion: integer
}
version: integer
createdAt: Date
updatedAt: Date
```

The state set is provisional and must match approved rules. Proposed query indexes: `{ customerId: 1, createdAt: -1 }`, `{ arenaId: 1, startAt: 1 }`, and `{ status: 1, holdExpiresAt: 1 }` for expiry batches. Idempotency is stored separately. Reservation uniqueness, not an overlap query on this collection, prevents double booking.

### `payments`

```text
_id: ObjectId
bookingId: ObjectId
provider: "sslcommerz"
providerTransactionId?: string
status: "pending" | "paid" | "failed" | "expired" | "unmatched"
amountMinor: integer
currency: string
validationReference?: string
validatedAt?: Date
unmatchedReason?: string
providerOccurredAt?: Date
createdAt: Date
updatedAt: Date
```

Proposed unique partial index: `{ provider: 1, providerTransactionId: 1 }` when the transaction identifier exists, for provider-event idempotency. Proposed query index: `{ bookingId: 1, createdAt: 1 }`. Do not store card data or raw provider secrets/payloads. Provider-specific validation data must be minimized and retention defined.

### `idempotency_keys`

```text
_id: ObjectId
actorId: identity user identifier
route: string
key: string
fingerprint: string
resourceId?: ObjectId
responseStatus: integer
responseBody: object
createdAt: Date
expiresAt: Date
```

Proposed unique index: `{ actorId: 1, route: 1, key: 1 }`. A TTL index may clean old replay records after the documented retention window; it is not used for booking correctness.

### `audit_events`

```text
_id: ObjectId
actor: { kind: "user" | "system", userId?: identity user identifier }
action: string
resourceType: string
resourceId?: ObjectId
reason?: string
before?: object
after?: object
correlationId?: string
createdAt: Date
```

Append-only by application policy. Proposed indexes: `{ resourceType: 1, resourceId: 1, createdAt: -1 }` and `{ actor.userId: 1, createdAt: -1 }`. Define redaction and retention before recording before/after data.

### `outbox_events`

```text
_id: ObjectId
type: string
aggregateType: string
aggregateId: ObjectId
payload: object
status: "pending" | "processing" | "sent" | "failed"
attempts: integer
availableAt: Date
createdAt: Date
updatedAt: Date
```

Proposed worker index: `{ status: 1, availableAt: 1 }`. Payloads should contain only the minimum information needed by the notification handler; retry and retention policies need to be finalized.

### `job_leases` (conditional)

```text
_id: string                         # stable job name
ownerId: string
leaseUntil: Date
updatedAt: Date
```

Only add this collection if a multi-instance worker/lease design is approved. Proposed key uniqueness is provided by `_id`.

## Transaction and integrity requirements

- Booking creation, active slot reservations, idempotency outcome, and required audit/outbox records are one atomic transaction.
- Payment settlement and booking confirmation/reservation conversion/audit events are atomic and conditional on the booking still being pending with an unexpired hold.
- MongoDB deployment must support transactions (replica set or supported sharded topology).
- Database validators should enforce basic BSON types, required fields, and enum membership at write boundaries. Unique indexes provide concurrency guarantees that application checks cannot replace.
- Index and validator changes require checked-in, reviewed migration/index-management scripts before deployment. No such scripts currently exist.

## Related references

- Reservation semantics and transaction flows: `docs/07-booking-payment-design.md`.
- Proposed HTTP DTOs (not storage documents): `docs/06-api-contracts.md` §2.
- Collection ownership overview and architecture: `docs/04-architecture-security.md` §6.2.
- Business decisions that constrain schema: `docs/02-business-rules.md` §14 and `AGENTS.md` §15.
