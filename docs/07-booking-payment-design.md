# Arena Booking Platform — Booking and Payment Design

| Field     | Value                                                                 |
| --------- | --------------------------------------------------------------------- |
| Document  | `docs/07-booking-payment-design.md`                                    |
| Version   | 0.1                                                                   |
| Status    | Draft for approval                                                    |
| Date      | 2026-11-30                                                            |
| Related   | `docs/02-business-rules.md`, `docs/04-architecture-security.md`, `docs/06-api-contracts.md`, `docs/08-frontend-design.md` |
| Scope     | Reservation, hold, checkout, webhook, idempotency, consistency, recovery; no application code |

This document specifies how inventory is reserved, how holds expire, how payment is taken and verified, and how MongoDB and SSLCommerz stay consistent. It implements the rules in `docs/02-business-rules.md` and the contracts in `docs/06-api-contracts.md`; it introduces no new product behaviour.

**Implementation status (2026-12-02):** This is a proposed design only. The current backend has no database connection, booking or payment modules with source files, reservation collection, transaction logic, background jobs, or SSLCommerz integration. The `slot_reservations` and related collection designs below are not deployed or implemented. See `docs/05-data-model.md` for the consolidated proposed collection reference.

Cancellation, refunds, and reviews are out of scope (`C12`, `BRD-07`, `BR-CAN-01`–`BR-CAN-06`, PRD §8.2). §11 records what would have to change if they are ever approved.

## 0. Invariants

These hold at every commit boundary. Any design choice that breaks one is a defect, not a trade-off.

| ID | Invariant | Enforced by |
| -- | --------- | ----------- |
| I1 | At most one active reservation exists per arena and slot hour | Partial unique index on `slot_reservations` |
| I2 | A customer booking is `confirmed` only after one of its payment attempts is `paid` and validated | Single transaction covering booking and payment |
| I3 | A `paid` payment attempt applies to exactly one booking | Conditional booking update plus unique provider transaction id |
| I4 | Terminal states are never overwritten | Conditional updates on status |
| I5 | Booking status is never derived from a browser redirect or client callback | No code path reads redirect parameters as truth |
| I6 | Money compared with the provider is always the amount snapshotted on the booking | Payment records copy the snapshot at creation |
| I7 | An expired hold never blocks new inventory for longer than the expiry comparison allows | Release-before-claim plus expiry filters |
| I8 | Every state change is audited with actor or system cause | Booking and payment services write audit events in-transaction |

## 1. Reservation model

`slot_reservations` holds one document per arena and whole hour. Holds, confirmed occupancy, and owner blocks share the collection so that one uniqueness rule covers all contention.

| Field | Type | Notes |
| ----- | ---- | ----- |
| `_id` | ObjectId | |
| `arenaId` | string | Indexed |
| `slotStartUtc` | date | Whole-hour boundary, UTC |
| `kind` | enum | `held`, `booked`, `blocked` |
| `active` | boolean | The release flag; `false` means released or removed |
| `bookingId` | string | Present for `held` and `booked` |
| `blockId` | string | Present for `blocked` |
| `expiresAt` | date | Present only for `held` |
| `createdAt` | date | |
| `releasedAt`, `releaseReason` | date, enum | Set on release |
| `version` | integer | Optional optimistic guard |

**Indexes.**

| Index | Purpose |
| ----- | ------- |
| `{ arenaId: 1, slotStartUtc: 1 }` unique, partial on `{ active: true }` | I1; makes double booking a database error |
| `{ bookingId: 1, active: 1 }` | Confirm, release, and inspect a booking's slots |
| `{ arenaId: 1, slotStartUtc: 1, kind: 1, expiresAt: 1 }` | Availability range scans |
| `{ expiresAt: 1 }` partial on `{ kind: "held", active: true }` | Sweeper batches |

Documents are kept after release for audit. Growth is bounded by booking retention (`O13`); released reservations may be archived, never deleted while their booking exists.

```mermaid
stateDiagram-v2
    [*] --> Free
    Free --> Held: claim (pending_payment)
    Held --> Booked: validated payment
    Held --> Free: hold expired or attempt abandoned
    Free --> Blocked: owner block
    Blocked --> Free: block removed
    Booked --> [*]: no exit in MVP
    note right of Booked
        Cancellation is out of scope,
        so a booked slot is terminal.
    end note
```

## 2. Atomic slot reservation

### 2.1 Preconditions

Checked inside the transaction so the decision uses one consistent snapshot:

- the arena exists, is `published`, and is owned by the actor when applicable;
- the requested range is whole hours, ordered, at least one hour, within the operating window, and within the booking horizon;
- no requested hour is blocked, held by an unexpired hold, or booked;
- the client is not suspended and the actor may create bookings.

Cross-midnight and DST-edge ranges are rejected until `U-07` and `U-08` are decided. Maximum duration and horizon are configuration placeholders until `U-01`.

### 2.2 Claim algorithm

1. **Fast replay check.** Read the idempotency record for actor, route, and key. If it exists with the same fingerprint, return the stored response without touching inventory.
2. **Begin transaction.** Snapshot read concern, majority write concern.
3. **Authoritative replay check.** Re-read the idempotency record inside the transaction to close the race between two identical concurrent requests.
4. **Load arena and schedule.** Validate publication, ownership, time zone, operating windows, and horizon.
5. **Release expired holds.** Mark reservations inactive for the requested hours where `kind = "held"`, `active = true`, and `expiresAt <= now`. This is what makes an expired hold stop blocking immediately.
6. **Insert reservations.** One document per hour with `kind = "held"`, `active = true`, and `expiresAt = now + 5 minutes`, inserted in a fixed order.
7. **Insert booking.** `status = "pending_payment"` with the price snapshot: hourly prices, total, currency, and the schedule version used.
8. **Insert idempotency record.** Scope, key, fingerprint, and the prepared response reference.
9. **Insert audit and outbox events.**
10. **Commit.** Retry on transient commit outcomes until the outcome is known.

Ordering inside the step matters: releasing before inserting prevents a stale hold from permanently blocking a free slot, and inserting reservations before the booking means a uniqueness failure aborts everything without leaving a booking with no inventory.

### 2.3 Failure mapping

| Failure | Detection | Result |
| ------- | --------- | ------ |
| One or more slots already reserved | Duplicate key on the partial unique index | Transaction aborted, `409 SLOT_UNAVAILABLE` |
| Reservation insert failed for a non-uniqueness reason | Driver error classification | Aborted, `503 DATABASE_UNAVAILABLE` |
| Idempotency duplicate with different body | Fingerprint mismatch | Aborted, `409 IDEMPOTENCY_CONFLICT` |
| Idempotency duplicate with same body | Matching fingerprint | Commit aborted or skipped, stored response replayed |
| Transient transaction error, write conflict | Error label | Retry the whole transaction, bounded attempts with jitter |
| Unknown commit result | Driver error label | Retry commit; then re-read booking and idempotency key before deciding |
| Retries exhausted | Attempt counter | `503`, no booking created, no partial inventory |

Retry bounds: three attempts, exponential backoff with jitter, capped in the low hundreds of milliseconds. Booking requests must fail fast rather than queue behind contention.

### 2.4 Concurrent claims

```mermaid
sequenceDiagram
  autonumber
  participant C1 as Customer A
  participant C2 as Customer B
  participant A as API
  participant D as MongoDB

  C1->>A: claim 09:00-10:00
  C2->>A: claim 09:00-10:00
  A->>D: txn 1 insert reservation active=true
  A->>D: txn 2 insert reservation active=true
  alt txn 1 commits first
    D-->>A: txn 2 duplicate key
    A-->>C1: 201 + hold
    A-->>C2: 409 SLOT_UNAVAILABLE
  else txn 2 commits first
    D-->>A: txn 1 duplicate key
    A-->>C2: 201 + hold
    A-->>C1: 409 SLOT_UNAVAILABLE
  end
```

Exactly one wins because the winner's index entry is visible to the loser's insert. No read-then-write check participates in the decision.

### 2.5 Owner block versus booking

```mermaid
sequenceDiagram
  autonumber
  participant O as Owner
  participant C as Customer
  participant A as API
  participant D as MongoDB

  O->>A: block 09:00-11:00
  C->>A: book 09:00-10:00
  A->>D: block inserts kind=blocked, active=true
  A->>D: booking inserts kind=held, active=true
  alt block commits first
    D-->>A: booking duplicate key
    A-->>C: 409 SLOT_UNAVAILABLE
    A-->>O: 201 block
  else booking commits first
    D-->>A: block duplicate key
    A-->>O: 409 SLOT_UNAVAILABLE
    A-->>C: 201 hold
  end
```

The same index enforces `BR-BLK-04`, `BR-BLK-05`, and `BR-OWN-05` with no additional locking logic. A block that overlaps a hold or booking is rejected rather than truncated.

## 3. Holds and expiration

### 3.1 Creation

- A hold exists only as `kind = "held"` reservations plus a `booking.status = "pending_payment"`.
- `holdExpiresAt` is computed once, from the server clock, as creation time plus 300 seconds. It is never extended implicitly (`BR-BKG-03`).
- A failed payment attempt does not release the hold early; the customer may retry within the window (`BR-BKG-09`).
- A retried booking submission returns the same booking through idempotency rather than creating a second hold.

### 3.2 Expiry semantics

Expiry is a comparison, not a deletion.

| Read | Filter |
| ---- | ------ |
| Availability | `active = true` and (`kind = "booked"` **or** (`kind = "held"` and `expiresAt > now`) **or** `kind = "blocked"`) |
| Claim | Release `kind = "held"` with `active = true` and `expiresAt <= now`, then insert |
| Settlement | Confirm only while `booking.holdExpiresAt > now` |
| Expiry job | Select `kind = "held"`, `active = true`, `expiresAt <= now` |

Boundary rule: a hold whose expiry instant equals the current instant is expired. Settlement and release therefore cannot both succeed for the same hold; whichever transaction commits first is authoritative.

### 3.3 Expiry job

The sweeper exists for cleanliness, not correctness:

- runs every 30 seconds, bounded batch, ordered by `expiresAt`;
- transactionally sets the matching bookings from `pending_payment` to `expired` and releases their reservations;
- if the job is down, availability is still correct because every read filters by `expiresAt`;
- a TTL index is **never** used as the correctness mechanism (`AGENTS.md` §8) and is not enabled on `slot_reservations`.

### 3.4 Expiry versus settlement race

```mermaid
sequenceDiagram
  autonumber
  participant G as SSLCommerz
  participant P as Payment service
  participant S as Sweeper
  participant D as MongoDB

  G->>P: validated notification at expiry instant
  P->>D: txn settle (status pending and holdExpiresAt > now)
  S->>D: txn expire (status pending and holdExpiresAt <= now)
  alt settlement commits first
    D-->>P: confirmed, reservations booked
    D-->>S: no matching booking
    P-->>G: 200 paid
  else expiry commits first
    D-->>S: expired, reservations released
    D-->>P: no matching pending booking
    P->>D: attempt marked unmatched
    P-->>G: 200 recorded for manual review
  end
```

There is no lost update: both operations are conditional on the same booking status, and the reservation updates are guarded by `kind = "held"`.

## 4. Booking state machine

```mermaid
stateDiagram-v2
    [*] --> PendingPayment: create booking with hold
    PendingPayment --> Confirmed: validated payment and active hold
    PendingPayment --> Expired: holdExpiresAt reached
    Confirmed --> Completed: completion trigger (U-06)
    Expired --> [*]
    Completed --> [*]
    note right of PendingPayment
        Five-minute hold.
        No implicit extension.
    end note
```

| From | To | Guard | Atomic operation |
| ---- | -- | ----- | ---------------- |
| — | `pending_payment` | Claim succeeded | Insert booking and reservations in one transaction |
| `pending_payment` | `confirmed` | Payment validated, hold active, amount and currency match, reservations still held by this booking | Update booking conditionally and flip reservations to `booked` in one transaction |
| `pending_payment` | `expired` | `holdExpiresAt <= now` | Update booking conditionally; release reservations |
| `confirmed` | `completed` | Completion rule once `U-06` is decided | Conditional update; no reservation change |
| `expired` | `confirmed` | Never | Rejected by the status filter |
| `confirmed` | any other | Never in MVP | Cancellation is out of scope |
| `completed` | any other | Never | Terminal |

`version` increments on every transition. Audit events record the previous status, the new status, the trigger, and the correlation ID. There is no `cancelled`, `refunded`, or `refund_pending` state.

## 5. Payment attempt state machine

```mermaid
stateDiagram-v2
    [*] --> Pending: checkout session created
    Pending --> Paid: validated and applied
    Pending --> Failed: provider declined or init failed
    Pending --> Expired: hold expired with no settlement
    Pending --> Unmatched: validated but not applicable
    Expired --> Unmatched: validated payment arrives late
    Paid --> [*]
    Failed --> [*]
    Unmatched --> [*]
    note right of Unmatched
        Manual reconciliation only.
        No automatic refund.
    end note
```

| From | To | Guard |
| ---- | -- | ----- |
| — | `pending` | Booking is `pending_payment`, amount snapshotted, attempt inserted before redirect |
| `pending` | `paid` | Provider validation succeeds; amount, currency, and booking reference match; booking still pending; hold active; inventory still allocated |
| `pending` | `failed` | Provider reports a terminal failure, or session creation failed and no charge exists |
| `pending` | `expired` | Booking expired while the attempt was unresolved |
| `pending` | `unmatched` | Validation succeeded but the booking is expired, already confirmed, or values disagree |
| `expired` | `unmatched` | A validated payment arrives after expiry (`BR-PAY-08`) |
| any terminal | any | Not allowed; a duplicate becomes a new attempt record |

`paid`, `failed`, and `unmatched` are terminal. A second successful charge produces a new attempt that becomes `unmatched`; it never rewrites the applied payment (`BR-PAY-10`).

## 6. Checkout

### 6.1 Steps

1. Authorize the caller as the booking's customer.
2. Verify the booking is `pending_payment` and `holdExpiresAt > now`.
3. Reuse an existing usable attempt for the same booking instead of creating a second one.
4. Snapshot `amountMinor`, `currency`, `arenaId`, and `bookingId` onto the attempt.
5. Insert the attempt with a unique merchant transaction identifier derived from the booking and attempt sequence, with no personal data.
6. Call the provider to create the hosted checkout.
7. Store the checkout reference and URL, then return it.
8. On provider failure, mark the attempt `failed` with a safe reason; the booking remains pending and retryable until expiry.

Booking creation may create the first attempt as part of its own request; the same rules apply. If the API crashes after creating a provider session but before storing its URL, the attempt record still exists and remains payable; a retry may create a second attempt. Only one can ever settle, because the booking confirms once, and every other validated charge becomes `unmatched`.

The client never supplies an amount. The provider is told the server's value, and the same value is stored locally for reconciliation.

### 6.2 Redirect handling

Return URLs are for the browser only. They may render "confirmed", "failed", or "pending" based on a **server-side read of the booking**, never on query parameters. A success-looking URL with no validated notification shows `pending_payment` until the webhook settles.

### 6.3 Checkout and settlement

```mermaid
sequenceDiagram
  autonumber
  participant C as Customer
  participant A as API
  participant G as SSLCommerz
  participant D as MongoDB

  C->>A: POST /bookings/{id}/payments
  A->>D: insert attempt (amount snapshot, unique tran id)
  A->>G: create checkout session
  G-->>A: checkout URL
  A-->>C: 201 + checkout URL
  C->>G: pay on hosted page
  G->>A: IPN notification
  A->>G: validate transaction server-side
  G-->>A: validated result
  A->>D: txn confirm booking + reservations booked + attempt paid
  A-->>G: 200 received
  A->>D: outbox event (confirmation email)
  C->>A: GET /bookings/{id}
  A-->>C: confirmed
```

## 7. Webhook verification

### 7.1 Processing steps

1. Accept the provider's POST on the dedicated route; do not apply session authentication.
2. Extract the merchant transaction reference and validation reference. If the transaction reference is missing, return `400` and change nothing.
3. Look up the attempt by merchant transaction identifier.
   - Unknown identifier: return `200`, record a security anomaly, and alert. This avoids confirming to an attacker whether a reference exists.
4. Validate the transaction with the provider's server-side validation endpoint. Transient failure returns `503` so the provider retries; the notification is not applied.
5. Compare validated status, amount, and currency with the stored attempt and the booking snapshot. Any mismatch is a reconciliation failure, never an adjustment.
6. Apply settlement in one transaction:
   - conditional booking update from `pending_payment` to `confirmed` with `holdExpiresAt > now`;
   - reservations for that booking flipped from `held` to `booked`;
   - attempt moved to `paid` with provider references;
   - audit event and outbox event.
7. If step 6 matches nothing or count checks fail, mark the attempt `unmatched` with a reason code, write an audit event, and leave the booking untouched.
8. Return `200` with an acknowledgement body.

### 7.2 Duplicates, replays, and ordering

| Situation | Handling |
| --------- | -------- |
| Identical notification delivered twice | Second call sees a terminal attempt and returns `200`; no writes |
| Two notifications race | Conditional status update allows one winner; the loser observes a terminal state |
| Notification after expiry | Attempt becomes `unmatched`; slot is not reclaimed |
| Notification for an already confirmed booking | New attempt becomes `unmatched`; existing confirmation untouched |
| Provider reports failure after success for the same attempt | Terminal state is not overwritten; case flagged for manual review |
| Retry after our `503` | Provider redelivers; processing is idempotent |

`200` for duplicates and anomalies is deliberate: it stops pointless retries while keeping the event recorded. Only transient infrastructure failures return `503`.

### 7.3 Late or duplicate notification

```mermaid
sequenceDiagram
  autonumber
  participant G as SSLCommerz
  participant A as API
  participant D as MongoDB
  participant Q as Admin queue

  G->>A: IPN for expired booking
  A->>G: validate
  G-->>A: valid charge
  A->>D: attempt unmatched, reason hold_expired
  A->>D: audit event
  A-->>G: 200
  A->>Q: surface exception
  Note over Q: Manual handling outside the platform.
  Note over Q: No refund, no slot reclaim, no auto-confirm.
```

## 8. Idempotency and duplicate event handling

| Layer | Key | Scope | Outcome |
| ----- | --- | ----- | ------- |
| Booking creation | `Idempotency-Key` header | Actor and route, 24h | Stored response replayed |
| Payment session creation | `Idempotency-Key` header | Actor and route, 24h | Stored response replayed; active attempt reused |
| Owner block creation | `Idempotency-Key` header | Actor and route, 24h | Stored response replayed |
| Webhook delivery | Provider transaction identifier | Attempt lifecycle | Duplicate absorbed by terminal state and unique index |
| Settlement | `(bookingId, status)` plus reservation kind | Transaction | One winner, no second confirmation |
| Outbox dispatch | Event identifier plus consumer | At-least-once delivery | Consumer applies an idempotent effect |

Rules:

- The idempotency record is written **inside** the booking transaction. A crash cannot leave a booking without its key, and a replay cannot create a second booking.
- Stored responses include the status code, body reference, and fingerprint, so a replay returns the same answer.
- The same key with a different payload is a conflict, not a silent overwrite.
- The webhook does not use idempotency keys; provider transaction identity plus terminal-state guards provide the same effect.
- Events are processed at least once by design, so every consumer must be idempotent. Email dispatch records delivery attempts and never changes booking state (`FR-NOT-02`).

## 9. MongoDB and provider consistency

### 9.1 Source-of-truth split

| Concern | Authority | Why |
| ------- | --------- | --- |
| Entitlement to a slot | MongoDB | Only the platform knows schedule, holds, and blocks |
| Booking status | MongoDB, derived only from validated provider results | Client and redirects are untrusted |
| Money movement | SSLCommerz | The platform never stores or moves card data |
| Amount charged | The value sent to the provider, snapshotted in MongoDB | Local comparison must use what was requested |
| Payment outcome | Provider validation response, recorded locally | Notification payloads alone are not trusted |

Neither side infers the other's state. The local system records intent before the charge and records the result only after validation.

### 9.2 Guarantees

| Guarantee | Mechanism | Bound |
| --------- | --------- | ----- |
| Local `paid` implies a validated provider charge | Settlement only runs after validation | Immediate |
| Provider charge implies a local attempt exists | Attempt is inserted before redirect | Immediate for our own sessions |
| Provider charge implies eventual local settlement or exception | Reconciliation job re-validates unresolved attempts | Minutes, not unbounded |
| No booking confirmed without payment | Conditional confirm inside the settlement transaction | Immediate |
| No double confirmation from duplicate events | Terminal states plus unique transaction index | Immediate |
| No double charge from a retried checkout | Attempt reuse and one merchant transaction identifier per attempt | Immediate |

### 9.3 Divergence matrix

| Local booking | Local attempt | Provider | Detection | Automated action | Manual action |
| ------------- | ------------- | -------- | --------- | ---------------- | ------------- |
| `pending_payment` | `pending` | Charged, notification delayed | Reconciliation query | Settle if hold active, else `unmatched` | None unless `unmatched` |
| `pending_payment` | `pending` | Not charged | Reconciliation query or attempt expiry | Attempt `expired` when booking expires | None |
| `expired` | `unmatched` | Charged | Webhook or reconciliation | Record only | Resolve commercially outside the platform |
| `confirmed` | `paid` | Charged once | Normal | — | — |
| `confirmed` | `paid` plus a second attempt | Charged twice | Second notification | New attempt `unmatched` | Manual resolution; no auto-refund |
| `confirmed` | `paid` | Refunded or charged back externally | Provider dashboard only | None | Out of scope; handled outside the platform |
| `confirmed` | `paid` | Provider reports failure later | Reconciliation or anomaly alert | Flag for review; do not reverse the booking | Investigate outside the platform |

The only states that require a human are `unmatched` attempts and provider-side reversals. The platform never automatically reverses entitlement, because refunds and cancellations are out of scope.

### 9.4 Reconciliation job

- Selects attempts still `pending` beyond a short threshold and attempts already `unmatched` for reporting.
- Re-runs provider validation through the same code path as the webhook, so there is exactly one settlement implementation.
- Applies status transitions only through conditional updates; a late success against an expired booking becomes `unmatched`, never a confirmation (`BR-PAY-08`).
- Caps attempts per record and then marks it `needs_attention` for an admin, so a broken integration cannot loop forever.
- Writes an audit event for every automated decision and emits metrics (§12).

### 9.5 Time and money

- The server clock is authoritative for hold expiry and settlement guards. Hosts run NTP; a drifted clock is an operational incident, not a silent behaviour change.
- Provider timestamps are stored for audit but never used to extend a hold or to decide expiry.
- Amount comparison is exact, in integer minor units, in the booking's currency. There is no conversion, rounding, or tolerance. Currency and fee rules remain `U-10`.
- A partial payment, deposit, or instalment model would require separate attempt semantics and is blocked on `U-11`.

## 10. Failure recovery

### 10.1 Crash-point matrix

| Crash point | Durable state | Detection | Recovery | Customer impact |
| ----------- | ------------- | --------- | -------- | --------------- |
| Before attempt insert | Booking pending, no attempt | None needed | Customer retries | None |
| After attempt insert, before provider call | Attempt pending | Reconciliation finds no provider record | Attempt expires with the hold | Retry checkout |
| After provider call, before redirect returned | Attempt pending, charge possible | Reconciliation validates | Settle or `unmatched` | May need a second browser attempt |
| After customer pays, before notification | Charge exists, booking pending | Webhook or reconciliation | Settle within hold, else `unmatched` | Pending, then confirmed or manual review |
| Validation timeout | Unknown provider state | Retry with backoff | Redelivery or reconciliation | Pending |
| After settlement commit, before response | Booking confirmed | Webhook retry | Replay absorbed as already processed | May see pending briefly |
| Mid-claim transaction | Nothing committed | Driver error | Retry, then `503` | Explicit failure, no partial booking |
| MongoDB failover during commit | Unknown commit result | Driver label | Re-read booking and idempotency record before deciding | Possible retry, never duplicate |
| Sweeper crash | Expired holds still present | Expiry comparisons in reads | No action required for correctness | None |
| Outbox dispatcher crash | Emails undelivered | Backlog metric | Resume dispatch | Late email, booking unaffected |

### 10.2 Retry policy

| Operation | Retries | Notes |
| --------- | ------- | ----- |
| Slot claim transaction | 3 | Jittered backoff; conflict is not retried as a transient error |
| Settlement transaction | 3 | Same guards; duplicate event short-circuits |
| Provider validation | 3 with backoff | Exhaustion returns `503` to trigger redelivery |
| Provider session creation | 1 | Reuses the same merchant transaction identifier |
| Provider query in reconciliation | Bounded per cycle | Caps prevent infinite loops |
| Outbox dispatch | Backoff with cap | Backlog surfaced to support |

Never retried: validation failures, authorization failures, terminal state transitions, and any request where the fingerprint changed.

### 10.3 Manual recovery runbook

1. Open the admin exception list and select the `unmatched` attempt.
2. Read the stored amount, currency, booking reference, and provider references.
3. Confirm the charge in the provider dashboard, independently of our data.
4. Re-run validation through the admin endpoint. This may confirm a pending booking but can never force `paid` for an expired booking.
5. Record the commercial outcome outside the platform and add a support note. No refund or cancellation is executed through the API.
6. Escalate if the same failure repeats, because repetition indicates an integration defect rather than a one-off.

### 10.4 Out-of-scope recovery

- Chargebacks, disputes, and provider-initiated reversals are handled in the provider dashboard and through finance processes.
- There is no automated compensation for maintenance conflicts (`BR-BLK-07`).
- A confirmed booking whose slot is operationally lost is resolved outside the platform, because cancellation is out of scope.

## 11. If cancellation or refunds are ever approved

Not implemented. Adding them requires, in this order:

1. A stakeholder decision superseding `C12`, `BRD-07`, and `BR-CAN-01`–`BR-CAN-06`.
2. Updates to `AGENTS.md` §8, the PRD, and `docs/02` before any code.
3. New booking state `cancelled` with guards, actor, reason, and timestamps; reservation release semantics that respect future bookings.
4. A refund entity and state machine, provider refund calls, partial-refund accounting, and reconciliation against the provider ledger.
5. Policy decisions: refund windows, percentages, who may waive, and how owner-initiated cancellations compensate customers.
6. New endpoints, audit events, notifications, and reporting.

Until all six exist, the correct behaviour is to reject the operation and handle the case outside the platform.

## 12. Observability

| Signal | Why | Alert threshold (initial) |
| ------ | --- | ------------------------- |
| Slot conflict rate | Detects contention and abuse | Sustained rise against baseline |
| Claim transaction retries | Detects hot slots or index pressure | Retry rate above a small percentage |
| Hold-expiry lag | Sweeper health | Expired holds unresolved beyond minutes |
| Pending attempts older than threshold | Stuck checkouts | Any beyond the reconciliation interval |
| Unmatched attempts | Money/entitlement divergence | Any new record pages support |
| Webhook validation failures | Provider or credential problem | Repeated failures |
| Webhook latency | Provider health | p95 above the provider's tolerance |
| Outbox backlog | Email delivery failure | Growth over consecutive checks |
| Settlement transaction failures | Integrity risk | Any unhandled failure |
| Availability latency | Booking UX | p95 above target |

Every alert links to the correlation ID and the affected booking or payment, and no alert includes card data, tokens, or validation references.

## 13. Open decisions

| Decision | Impact on this design |
| -------- | --------------------- |
| `U-01` duration, lead time, horizon, buffers | Claim validation and reservation volume |
| `U-02` split or overnight windows | Slot generation and same-day window assumption |
| `U-03` owner booking outside hours | Owner claim path |
| `U-04` price override limits | Owner booking snapshot |
| `U-05` owner booking status and payment record | Whether owner bookings confirm without a provider payment |
| `U-06` completion trigger | `confirmed → completed` transition |
| `U-07` DST gaps and repeats | Slot generation and expiry arithmetic around transitions |
| `U-08` cross-midnight bookings | Range validation and date attribution |
| `U-09` rate variation | Price snapshot shape |
| `U-10` currency, fees, taxes, rounding | Exact comparison and totals |
| `U-11` deposits and payment timing | Attempt model and partial settlement |
| `U-12` rescheduling | Would add a transition and inventory swap |
| `U-13` capacity | Reservation key and availability arithmetic |
| `O13` retention | Reservation and idempotency retention |

## 14. Traceability

- Claim, hold, and conflict rules implement `BR-SLT-05`–`BR-SLT-08`, `BR-BKG-02`–`BR-BKG-09`, `BR-BLK-04`, `BR-BLK-05`, and `BR-OWN-05`.
- Expiry semantics implement `BR-BKG-03`–`BR-BKG-05` and `BR-PAY-08`.
- Settlement and duplicate handling implement `BR-PAY-04`–`BR-PAY-10`.
- Transaction, retry, and audit behaviour implement `AGENTS.md` §8, `NFR-REL-01`, `NFR-REL-02`, and `BR-CAN-05`.
- The absence of cancellation and refund mechanics implements `C12`, `BRD-07`, and `BR-CAN-01`–`BR-CAN-06`.
