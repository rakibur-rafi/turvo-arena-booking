# Arena Booking Platform — Business Rules

| Field     | Value                                      |
| --------- | ------------------------------------------ |
| Document  | `docs/02-business-rules.md`                |
| Version   | 0.1                                        |
| Status    | Draft for approval                         |
| Date      | 2026-11-30                                 |
| Related   | `AGENTS.md`, `docs/01-product-requirements.md`, `docs/03-user-flows.md`, `docs/04-architecture-security.md`, `docs/06-api-contracts.md`, `docs/07-booking-payment-design.md`, `docs/08-frontend-design.md` |
| Scope     | Current MVP                               |

This document defines the business rules for the current MVP. It does not add features beyond the approved scope. Where a rule depends on an unresolved business decision, it is marked `TBD` and must not be implemented with an assumed default.

The payment and hold rules assume online payment at checkout is part of the MVP (PRD A5). If A5 is rejected, those rules must be revised.

## 0. Rule status and precedence

| Tag | Meaning |
| --- | ------- |
| `[CONFIRMED]` | Explicitly confirmed by the project brief, `AGENTS.md`, the PRD, or a recorded stakeholder decision. |
| `[DERIVED]` | Required by confirmed rules to keep the system consistent, secure, or concurrency-safe. It is not a commercial policy choice. |
| `[TBD]` | Unresolved. No default may be implemented. The rule is linked to a decision ID. |
| `[TBD-U-nn]` | Unresolved and blocked on decision `U-nn` in §14. The rule must not be implemented until that decision is recorded. |

**Precedence:** stakeholder decisions → `AGENTS.md` → confirmed PRD requirements → this document. If a rule conflicts with a confirmed decision, this document must be corrected.

**Terminology**

- **Owner:** an authenticated user with the owner role who manages their own arenas.
- **Arena (turf/ground):** the bookable resource. An owner lists arenas; a separate bookable venue entity is not required by the current scope.
- **Weekly schedule:** a recurring local-time operating pattern by weekday.
- **Slot:** one whole-hour interval aligned to the hour boundary in the arena's local time.
- **Hold:** a temporary reservation created with a booking while payment is pending. A hold is not a confirmed booking.
- **Booking:** a reservation for one arena over a contiguous whole-hour range.
- **Block:** a manual owner-created period of unavailability.
- **Payment attempt:** a single SSLCommerz transaction associated with a booking.
- **Owner-managed booking:** a booking created by the arena owner rather than the customer checkout flow.

## 1. Resolved decisions

| ID | Decision | Source |
| -- | -------- | ------ |
| BRD-01 | The arena/turf/ground is the bookable unit; owners list arenas. | Stakeholder decision |
| BRD-02 | Operating schedules are weekly only. | Stakeholder decision |
| BRD-03 | Bookings use whole-hour slots, with a minimum of one consecutive hour; hourly prices are summed. | Stakeholder decision (hourly slot model) |
| BRD-04 | An unpaid booking releases its inventory after 5 minutes. | Stakeholder decision (5-minute hold) |
| BRD-05 | Owners may create/manage bookings, override price, and override availability. | Stakeholder decision |
| BRD-06 | Owners cannot block a slot with a confirmed booking; conflicts are handled manually. | Stakeholder decision |
| BRD-07 | Cancellation and refunds are out of scope. | Stakeholder decision |
| BRD-08 | Late payment is handled manually; it does not auto-confirm. | Stakeholder decision |
| BRD-09 | Maintenance compensation is out of scope; owners update availability manually. | Stakeholder decision |

## 2. Arena and bookable resource management

| ID | Status | Rule |
| -- | ------ | ---- |
| BR-RES-01 | `[CONFIRMED]` | The arena/turf/ground is the bookable resource. Owners list their own arenas. |
| BR-RES-02 | `[CONFIRMED]` | An owner can manage only arenas they own. Admin oversight is platform-scoped and audited. |
| BR-RES-03 | `[DERIVED]` | An arena has an owner, a name, a location description, and an IANA time zone. Exact display fields are defined during schema design. |
| BR-RES-04 | `[DERIVED]` | Arena visibility states are `draft`, `published`, `unpublished`, and `suspended`. Only `published` arenas are customer-bookable. |
| BR-RES-05 | `[DERIVED]` | Owners publish and unpublish their arenas. Admins may suspend an arena for platform reasons. |
| BR-RES-06 | `[DERIVED]` | Unpublishing or suspending an arena prevents new customer bookings but does not invalidate existing confirmed bookings. Cancellation is out of scope, so the system does not alter those bookings automatically. |
| BR-RES-07 | `[DERIVED]` | Booking, payment, and audit history must be retained even if an arena is unpublished or suspended. Deletion and retention periods are governed by O13. |
| BR-RES-08 | `[TBD-U-13]` | Whether an arena can host more than one simultaneous booking (capacity greater than one) is unresolved. Current rules assume one active booking or hold per arena slot. |

## 3. Operating hours and schedules

| ID | Status | Rule |
| -- | ------ | ---- |
| BR-SCH-01 | `[CONFIRMED]` | Operating hours are a weekly recurring schedule. There are no date-range or seasonal schedule templates. |
| BR-SCH-02 | `[CONFIRMED]` | Schedules are interpreted in the arena's IANA time zone. |
| BR-SCH-03 | `[DERIVED]` | A weekly schedule defines operating windows for each local weekday. A day with no window is closed. |
| BR-SCH-04 | `[DERIVED]` | One-off closures are created as manual blocks, not as date-specific schedule exceptions. |
| BR-SCH-05 | `[DERIVED]` | A schedule change affects future availability. Existing confirmed bookings remain valid even if they fall outside the new hours; the system does not cancel or refund them. |
| BR-SCH-06 | `[DERIVED]` | An operating window must have a start before its end on the same local day unless overnight operation is approved under U-02. |
| BR-SCH-07 | `[DERIVED]` | An arena with no valid weekly operating window is not bookable. |
| BR-SCH-08 | `[TBD-U-02]` | Split daily windows (for example, morning and evening sessions) and overnight windows are unresolved. |
| BR-SCH-09 | `[TBD-U-07]` | DST transitions can create nonexistent or repeated local times. Handling is unresolved and must not be guessed. |

## 4. Slot duration and availability

| ID | Status | Rule |
| -- | ------ | ---- |
| BR-SLT-01 | `[CONFIRMED]` | Bookings are made in whole-hour slots. Start and end times align to the hour boundary. |
| BR-SLT-02 | `[CONFIRMED]` | The minimum booking duration is one hour. A booking may contain multiple consecutive hours. |
| BR-SLT-03 | `[CONFIRMED]` | The booking total is the sum of the prices of its hourly slots. |
| BR-SLT-04 | `[DERIVED]` | Partial-hour bookings are not supported. |
| BR-SLT-05 | `[DERIVED]` | Availability is computed server-side from the weekly schedule, confirmed bookings, active holds, and manual blocks. |
| BR-SLT-06 | `[DERIVED]` | A slot is unavailable if any active hold, confirmed booking, or block covers it. |
| BR-SLT-07 | `[DERIVED]` | The system must prevent overlapping active holds or confirmed bookings for the same arena slot through a database-enforced guarantee. A read-then-write check is insufficient. |
| BR-SLT-08 | `[DERIVED]` | An expired hold stops blocking availability at its exact expiry time, even before any cleanup job runs. |
| BR-SLT-09 | `[DERIVED]` | Customer-facing availability and prices must never be accepted from the client as authoritative; both are recalculated at booking creation. |
| BR-SLT-10 | `[TBD-U-01]` | Maximum booking duration, lead time, advance-booking horizon, and buffers between bookings are unresolved. |
| BR-SLT-11 | `[TBD-U-08]` | Whether a booking may cross midnight and how it is attributed to a local date is unresolved. |

## 5. Pricing

| ID | Status | Rule |
| -- | ------ | ---- |
| BR-PRC-01 | `[CONFIRMED]` | Each hourly slot has a price. The customer booking total is the sum of the hourly slot prices for the selected contiguous range. |
| BR-PRC-02 | `[DERIVED]` | The server computes the total from trusted arena and pricing records. A client-supplied price or total is ignored. |
| BR-PRC-03 | `[DERIVED]` | The applicable price is snapshotted on the booking when the hold is created. Later price changes do not alter that booking or hold. |
| BR-PRC-04 | `[DERIVED]` | Money is stored as integer minor units with an explicit currency. Floating-point arithmetic is not used for money. |
| BR-PRC-05 | `[TBD-U-09]` | Whether hourly prices vary by weekday, time of day, peak period, or date is unresolved. |
| BR-PRC-06 | `[TBD-U-10]` | Currency, platform fees, taxes, deposits, and rounding rules are unresolved. |
| BR-PRC-07 | `[CONFIRMED]` | Owners may override the price of owner-managed bookings. The override must be recorded with the actor and reason. |
| BR-PRC-08 | `[TBD-U-04]` | The scope of owner price overrides is unresolved: whether it applies only to new owner-managed bookings, whether confirmed bookings may be changed, and whether minimum or maximum prices apply. |
| BR-PRC-09 | `[TBD-U-10]` | Tax display and invoicing requirements are unresolved. |

## 6. Booking and temporary holds

| ID | Status | Rule |
| -- | ------ | ---- |
| BR-BKG-01 | `[DERIVED]` | A customer booking belongs to one customer and one arena, and covers one contiguous whole-hour range. |
| BR-BKG-02 | `[CONFIRMED]` | Creating a customer booking starts a 5-minute hold. The booking remains unconfirmed until a valid payment is applied or the hold expires. |
| BR-BKG-03 | `[DERIVED]` | The hold expires exactly 5 minutes after hold creation. The system must not extend it implicitly. |
| BR-BKG-04 | `[DERIVED]` | When the hold expires without a valid payment, the booking becomes `expired` and the inventory becomes available. |
| BR-BKG-05 | `[DERIVED]` | An expired hold cannot be confirmed. A payment validated after expiry is handled under the late-payment rule. |
| BR-BKG-06 | `[DERIVED]` | Booking creation must be idempotent. A retry or duplicate submission must return the same booking rather than create another. |
| BR-BKG-07 | `[DERIVED]` | The server revalidates availability, duration, schedule, blocks, price, and ownership at submission time. |
| BR-BKG-08 | `[DERIVED]` | A conflicting request returns an explicit conflict outcome and must not overwrite or displace an existing hold or booking. |
| BR-BKG-09 | `[DERIVED]` | A failed payment attempt does not confirm the booking and does not release the hold before its 5-minute expiry, unless a valid retry succeeds first. |
| BR-BKG-10 | `[DERIVED]` | Customers can view their own bookings. No cancellation action is available. |
| BR-BKG-11 | `[TBD-U-01]` | The maximum duration and any lead-time or booking-horizon restrictions are unresolved. |
| BR-BKG-12 | `[TBD-U-06]` | The trigger for moving a booking from `confirmed` to `completed` is unresolved. |
| BR-BKG-13 | `[TBD-U-08]` | Cross-midnight bookings are unresolved. |
| BR-BKG-14 | `[DERIVED]` | Booking records and status changes are retained for audit according to O13. |

## 7. Payment and confirmation

| ID | Status | Rule |
| -- | ------ | ---- |
| BR-PAY-01 | `[CONFIRMED]` | SSLCommerz is the online payment provider. |
| BR-PAY-02 | `[DERIVED]` | Payment must be initiated from the pending booking while its hold is active. |
| BR-PAY-03 | `[DERIVED]` | A browser return, redirect, query parameter, or client callback is not proof of payment. |
| BR-PAY-04 | `[DERIVED]` | Payment status is set only after the SSLCommerz notification is validated through the provider's documented server-side validation mechanism. |
| BR-PAY-05 | `[DERIVED]` | Before confirming, the server reconciles the transaction with the booking, including booking reference, amount, and currency. |
| BR-PAY-06 | `[DERIVED]` | Notification processing is idempotent by transaction identifier. Duplicate notifications must not create a second payment, booking, or confirmation. |
| BR-PAY-07 | `[DERIVED]` | A booking becomes `confirmed` only when all of the following hold: the booking is `pending_payment`; the hold has not expired; the payment is validated; the amount and currency match; and the inventory is still allocated to that booking. |
| BR-PAY-08 | `[CONFIRMED]` | A payment validated after hold expiry is handled manually. It must not automatically confirm the booking, reclaim the slot, or trigger an automatic refund. |
| BR-PAY-09 | `[DERIVED]` | If a validated payment cannot be applied because the booking expired, the amount or currency is wrong, or the inventory is no longer available, the payment is marked `unmatched` for manual reconciliation. |
| BR-PAY-10 | `[DERIVED]` | A second successful payment for an already confirmed booking is marked `unmatched`. No automatic refund occurs because refunds are out of scope. |
| BR-PAY-11 | `[DERIVED]` | The platform does not store card data. Payment credentials are handled by SSLCommerz. |
| BR-PAY-12 | `[TBD-U-11]` | Full payment versus deposit, accepted payment methods, merchant configuration, and payout model are unresolved. |

## 8. Cancellation and refunds

| ID | Status | Rule |
| -- | ------ | ---- |
| BR-CAN-01 | `[CONFIRMED]` | Cancellation is out of scope. |
| BR-CAN-02 | `[CONFIRMED]` | Refunds are out of scope, including partial refunds and chargeback handling. |
| BR-CAN-03 | `[DERIVED]` | No cancellation or refund endpoints, UI actions, booking states, or payment states may be implemented. |
| BR-CAN-04 | `[DERIVED]` | A confirmed booking cannot be cancelled through the platform. Any operational exception is handled entirely outside the system. |
| BR-CAN-05 | `[DERIVED]` | Late, duplicate, mismatched, or otherwise unmatched payments are recorded for manual reconciliation but are not refunded by the system. |
| BR-CAN-06 | `[DERIVED]` | No compensation, credit, or refund is issued automatically for maintenance or owner-initiated conflicts. |

## 9. Owner-managed bookings

| ID | Status | Rule |
| -- | ------ | ---- |
| BR-OWN-01 | `[CONFIRMED]` | Owners may create and manage bookings for arenas they own. |
| BR-OWN-02 | `[CONFIRMED]` | Owners may override price and availability for owner-managed bookings. |
| BR-OWN-03 | `[DERIVED]` | Owner actions are scoped to owned arenas and are audited with actor, time, and reason. |
| BR-OWN-04 | `[DERIVED]` | Owner-created bookings use the same whole-hour slot rules: contiguous hours, minimum one hour, and no overlap with a confirmed booking or active hold. |
| BR-OWN-05 | `[DERIVED]` | An owner cannot override a confirmed booking or an active customer hold. To change such inventory, the conflict must be resolved outside the platform because cancellation is out of scope. |
| BR-OWN-06 | `[DERIVED]` | An owner may create an owner-managed booking over a manual block; the override and its reason are recorded in the audit trail. Creating a booking outside weekly operating hours is `TBD-U-03`. |
| BR-OWN-07 | `[DERIVED]` | A price override applies to the owner-managed booking and is snapshotted. The original list price and the override reason are retained. |
| BR-OWN-08 | `[TBD-U-03]` | Whether an owner may create a booking outside weekly operating hours is unresolved. Overriding a manual block is covered by BR-OWN-06. |
| BR-OWN-09 | `[TBD-U-04]` | Price override limits and whether an existing confirmed booking may be repriced are unresolved. |
| BR-OWN-10 | `[TBD-U-05]` | Whether an owner-created booking is immediately `confirmed`, what payment record it receives, and what customer details are required are unresolved. |
| BR-OWN-11 | `[TBD-U-12]` | Rescheduling is unresolved and is not part of the current workflow. |

## 10. Blocked slots and maintenance

| ID | Status | Rule |
| -- | ------ | ---- |
| BR-BLK-01 | `[CONFIRMED]` | Owners manage maintenance and one-off closures by manually blocking slots. |
| BR-BLK-02 | `[DERIVED]` | Blocks are whole-hour intervals aligned to the slot grid. |
| BR-BLK-03 | `[DERIVED]` | A block requires a reason and is recorded in the audit trail. |
| BR-BLK-04 | `[CONFIRMED]` | An owner cannot block a slot that contains a confirmed booking. |
| BR-BLK-05 | `[DERIVED]` | An owner cannot block a slot that contains an active hold, because the hold reserves the inventory until expiry. |
| BR-BLK-06 | `[DERIVED]` | A block removes the covered slots from customer availability. Removing the block restores availability if the slot is within the weekly schedule and not otherwise occupied. |
| BR-BLK-07 | `[CONFIRMED]` | Maintenance compensation is out of scope. No automatic cancellation, refund, credit, or rescheduling occurs. |
| BR-BLK-08 | `[DERIVED]` | Recurring maintenance is not a separate capability. Owners apply blocks manually when needed. |
| BR-BLK-09 | `[DERIVED]` | An owner-managed booking may override a block under BR-OWN-06. The block record remains and the override is audited. |
| BR-BLK-10 | `[TBD-U-01]` | Buffers around maintenance blocks are unresolved. |

## 11. Booking and payment status transitions

### 11.1 Booking statuses

| Status | Meaning | Terminal |
| ------ | ------- | -------- |
| `pending_payment` | A hold exists and payment has not yet been validated. | No |
| `confirmed` | Payment requirements are satisfied, or the owner-created booking path approved under U-05. | No |
| `expired` | The 5-minute hold elapsed without valid payment. | Yes |
| `completed` | The booking's end time has passed under the approved completion rule. | Yes |

No `cancelled`, `refunded`, or `refund_pending` status exists in the current scope.

| From | To | Guard |
| ---- | -- | ----- |
| — | `pending_payment` | Customer booking created with a valid hold. |
| `pending_payment` | `confirmed` | Validated payment, active hold, matching amount and currency, inventory still allocated. |
| `pending_payment` | `expired` | 5 minutes elapsed without valid payment. |
| `confirmed` | `completed` | Completion trigger approved under U-06. |
| `expired` | `completed` | Not allowed. |
| Any status | `cancelled` | Not allowed; cancellation is out of scope. |

Owner-created bookings may start at a different status only after U-05 is resolved. Until then, do not implement a default.

### 11.2 Payment statuses

| Status | Meaning |
| ------ | ------- |
| `pending` | A payment attempt has been initiated and no terminal result has been applied. |
| `paid` | The payment was validated and successfully applied to a booking. |
| `failed` | The payment attempt failed or was declined. |
| `expired` | The hold expired before a validated payment could be applied. |
| `unmatched` | A validated payment could not be applied and requires manual reconciliation. |

No `refunded` or `partially_refunded` status exists.

| From | To | Guard |
| ---- | -- | ----- |
| — | `pending` | Payment attempt initiated for a pending booking. |
| `pending` | `paid` | SSLCommerz validation succeeded, amount/currency match, booking still pending, hold active. |
| `pending` | `failed` | Provider reports failure or the attempt is explicitly failed. |
| `pending` | `expired` | Hold expires with no validated result. |
| `pending` | `unmatched` | Validated result cannot be applied because of amount, currency, duplicate payment, or another mismatch. |
| `expired` | `unmatched` | A validated payment arrives after hold expiry. |

All transitions are atomic, conditional, audited, and idempotent. `unmatched` has no automatic onward transition. Each payment attempt has its own record; a second successful attempt for an already confirmed booking becomes a new `unmatched` record and does not alter the applied payment.

## 12. Timezone handling

| ID | Status | Rule |
| -- | ------ | ---- |
| BR-TZ-01 | `[CONFIRMED]` | Timestamps are stored in UTC. |
| BR-TZ-02 | `[CONFIRMED]` | Every arena has an explicit IANA time zone. |
| BR-TZ-03 | `[DERIVED]` | Weekly operating hours are interpreted in the arena's local time. Slot boundaries are generated locally and stored as UTC instants. |
| BR-TZ-04 | `[DERIVED]` | Weekday assignment uses the arena's local date, not the server's date or UTC date. |
| BR-TZ-05 | `[DERIVED]` | APIs expose UTC instants; the UI displays times in the arena's local time zone. |
| BR-TZ-06 | `[DERIVED]` | Time-zone and DST behavior must be covered by tests, including bookings around transitions. |
| BR-TZ-07 | `[TBD-U-07]` | DST gaps and repeated local times are unresolved. The system must not guess whether to skip, shift, or duplicate affected slots. |
| BR-TZ-08 | `[TBD-U-08]` | Cross-midnight date attribution and pricing are unresolved. |

## 13. Important edge cases

| Edge case | Required behaviour | Decision |
| --------- | ------------------ | -------- |
| Two customers submit the same slot concurrently. | Exactly one active hold/booking wins; the other receives a conflict. | BR-SLT-07 |
| The same customer retries a booking submission. | Idempotency returns the original booking; no duplicate hold. | BR-BKG-06 |
| Payment is validated before expiry. | Confirm the booking atomically if amount, currency, and inventory still match. | BR-PAY-07 |
| Payment is validated after expiry. | Mark payment `unmatched`; do not confirm or reclaim the slot; manual reconciliation. | BR-PAY-08 |
| Payment amount or currency differs. | Do not confirm; mark `unmatched` for manual review. | BR-PAY-09 |
| Duplicate SSLCommerz notification. | Ignore the duplicate; no second confirmation or payment. | BR-PAY-06 |
| Second successful payment for a confirmed booking. | Mark `unmatched`; no automatic refund. | BR-PAY-10 |
| Price changes while a hold is active. | The hold/booking keeps its snapshotted price. | BR-PRC-03 |
| Owner blocks a slot with a confirmed booking. | Reject the block. | BR-BLK-04 |
| Owner blocks a slot with an active hold. | Reject the block. | BR-BLK-05 |
| Owner creates a booking over a confirmed booking or active hold. | Reject; no override of confirmed/held inventory. | BR-OWN-05 |
| Owner creates a booking over their own block. | Permitted with an audited availability override. | BR-OWN-06, BR-BLK-09 |
| Owner creates a booking outside weekly operating hours. | Do not implement until U-03 is resolved. | BR-OWN-08 |
| Schedule is shortened after a booking is confirmed. | Keep the booking; do not cancel or refund. | BR-SCH-05 |
| Arena is unpublished with future bookings. | Keep the bookings; block new customer bookings. | BR-RES-06 |
| Booking crosses midnight. | Do not implement until U-08 is resolved. | BR-SLT-11 |
| Booking crosses a DST gap or overlap. | Do not implement until U-07 is resolved. | BR-SCH-09 |
| Customer requests cancellation or refund. | No platform workflow; handle outside the system. | BR-CAN-01–06 |
| Owner needs to close for maintenance with a confirmed booking. | The system rejects the block; handle the operational conflict manually outside the platform. | BR-BLK-04 |
| Payment attempt fails, then succeeds within the hold window. | Confirm on the successful attempt; earlier failures remain failed. | BR-BKG-09, BR-PAY-07 |

## 14. Unresolved decisions

Existing PRD decisions not fully resolved:

- **O1 remainder:** maximum duration, lead time, booking horizon, and buffers.
- **O3:** rate variation, fees, deposits, rounding, and currency details.
- **O5:** full payment versus deposit, payment methods, merchant model.
- **O6:** owner and arena verification.
- **O7:** admin powers other than refunds.
- **O8:** owner payouts and financial reporting.
- **O9:** guest checkout.
- **O10:** search geography and maps.
- **O11:** notification channels and reminders.
- **O12:** reviews and ratings (post-MVP scope decision).
- **O13:** retention, privacy, and backup targets.
- **O14:** tax and invoicing.
- **O15:** localization and multi-currency.

New decisions exposed by these rules:

| ID | Decision | Impact |
| -- | -------- | ------ |
| U-01 | Maximum booking duration, lead time, advance horizon, and buffers. | Slot validation, availability API, pricing. |
| U-02 | Split daily operating windows and overnight windows. | Weekly schedule model and slot generation. |
| U-03 | Whether an owner may create a booking outside weekly operating hours. Block overrides are confirmed under BR-OWN-06. | Owner booking flow, audit, availability. |
| U-04 | Owner price override scope and limits; whether confirmed bookings can be repriced. | Owner booking flow, pricing, audit. |
| U-05 | Owner-created booking status, payment record, and required customer details. | Owner booking flow and reporting. |
| U-06 | Booking completion trigger. | Booking status machine and reporting. |
| U-07 | DST gap and repeated-local-time handling. | Slot generation, pricing, timezone tests. |
| U-08 | Cross-midnight booking and local-date attribution. | Slot generation, pricing, booking validation. |
| U-09 | Time-based rate variation (weekday, peak, holiday). | Pricing model and price snapshot. |
| U-10 | Currency, fees, taxes, deposits, and rounding. | Pricing, checkout, SSLCommerz reconciliation. |
| U-11 | Full payment versus deposit, accepted methods, merchant model, payouts. | Checkout and reconciliation. |
| U-12 | Rescheduling. | Booking lifecycle; currently not part of any workflow. |
| U-13 | Arena capacity greater than one. | Inventory model and conflict prevention. |

## 15. Traceability

- Slot, hold, and payment rules implement PRD `FR-AVL`, `FR-BOOK`, and `FR-PAY`.
- Cancellation and refund requirements in earlier PRD versions are superseded by the stakeholder decision recorded in BRD-07 and PRD C12.
- Owner booking and override rules implement BRD-05 and the owner responsibilities in PRD §4.2.
- Time-zone rules implement `NFR-TZ-01` and PRD `FR-AVL-01`.
