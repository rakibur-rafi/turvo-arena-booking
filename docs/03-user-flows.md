# Arena Booking Platform — User Flows

| Field     | Value                                      |
| --------- | ------------------------------------------ |
| Document  | `docs/03-user-flows.md`                    |
| Version   | 0.1                                        |
| Status    | Draft for approval                         |
| Date      | 2026-11-30                                 |
| Related   | `docs/01-product-requirements.md`, `docs/02-business-rules.md`, `AGENTS.md`, `docs/04-architecture-security.md`, `docs/06-api-contracts.md`, `docs/08-frontend-design.md` |

These flows describe the current MVP behaviour. Business rules and decision IDs are defined in `docs/02-business-rules.md`. Payment flows assume online payment at checkout is part of the MVP (PRD A5).

## 0. Scope and conventions

**In scope**

- Owner arena setup and weekly schedules.
- Customer availability, whole-hour booking, 5-minute hold, and SSLCommerz payment.
- Late/unmatched payment handling.
- Owner-managed bookings and overrides.
- Owner maintenance blocks.
- Admin visibility of payment exceptions.

**Out of scope**

- Cancellation, refunds, partial refunds, and chargebacks. No flow exists for them.
- Rescheduling is unresolved (`U-12`) and must not be implemented.
- Guest checkout remains unresolved (`O9`); these flows assume an authenticated customer.
- Reviews, messaging, recurring bookings, and other PRD exclusions.

**Flow conventions**

- Times are shown in the arena's local time zone; storage is UTC.
- A slot is one whole hour.
- A hold lasts exactly five minutes.
- `TBD` decisions are not implemented as hidden defaults.
- Authorization and availability are always rechecked server-side.

## F-01 — Owner creates and publishes an arena

**Actor:** Owner  
**Trigger:** Owner wants to list a new arena  
**Preconditions:** Owner is authenticated.

1. Owner creates an arena in `draft` state with name, location, and IANA time zone.
2. Owner configures a weekly operating schedule.
3. Owner configures the hourly price for the arena.
4. Owner publishes the arena.
5. The arena becomes visible and bookable according to its schedule and configured rules.

**Exceptions**

- Invalid time zone, schedule, or price configuration prevents publishing.
- An arena with no valid weekly operating window is not bookable.
- Split or overnight windows remain unresolved (`U-02`).
- If the owner later changes hours, existing confirmed bookings remain valid.

**Postconditions:** The arena is `published` or remains `draft`/`unpublished`.

**Rules:** `BR-RES-01`–`BR-RES-07`, `BR-SCH-01`–`BR-SCH-08`, `BR-PRC-01`–`BR-PRC-04`.

## F-02 — Customer checks availability and creates a hold

**Actors:** Customer, Next.js web app, Express API, MongoDB  
**Trigger:** Customer selects an arena and a whole-hour range  
**Preconditions:** Customer is authenticated (`A6`); arena is published.

1. Customer selects a start and end time on whole-hour boundaries.
2. The API validates the range: minimum one hour, contiguous hours, within the weekly schedule, not blocked, and not overlapping an active hold or confirmed booking.
3. The API calculates the total as the sum of hourly slot prices.
4. The API creates a `pending_payment` booking with a five-minute hold.
5. The customer is sent to SSLCommerz checkout.

**Exceptions**

- Unavailable slot: return a conflict; no hold or charge is created.
- Invalid duration: reject.
- Maximum duration, lead time, horizon, buffers, and cross-midnight bookings are unresolved (`U-01`, `U-08`) and must not be defaulted.
- Duplicate submission returns the existing booking through idempotency.
- If the hold expires before payment succeeds, the slot is released.

**Postconditions:** A five-minute hold exists, or the booking is rejected with no inventory change.

**Rules:** `BR-SLT-01`–`BR-SLT-11`, `BR-BKG-01`–`BR-BKG-09`.

### Booking and payment sequence

```mermaid
sequenceDiagram
    autonumber
    actor Customer
    participant Web as Next.js Web
    participant API as Express API
    participant DB as MongoDB
    participant Gateway as SSLCommerz

    Customer->>Web: Select arena and whole-hour range
    Web->>API: Create booking request
    API->>DB: Validate schedule, blocks, holds, bookings
    alt Inventory available
        API->>DB: Create pending_payment booking with 5-minute hold
        API-->>Web: Booking and payment initiation
        Web->>Gateway: Redirect to SSLCommerz checkout
        Customer->>Gateway: Complete payment
        Gateway-->>API: IPN / payment notification
        API->>Gateway: Validate transaction server-side
        Gateway-->>API: Validation result
        alt Valid before expiry and amount matches
            API->>DB: Confirm booking atomically
            API-->>Customer: Confirmation notification
        else Late payment or mismatch
            API->>DB: Mark payment unmatched for manual review
            API-->>Customer: Manual review notification
        end
    else Inventory unavailable
        API-->>Web: 409 conflict
    end
```

### Availability and hold decision

```mermaid
flowchart TD
    A[Customer selects whole-hour range] --> B{Contiguous and at least 1 hour?}
    B -- No --> X[Reject invalid duration]
    B -- Yes --> C{Within weekly schedule and not blocked?}
    C -- No --> Y[Return unavailable]
    C -- Yes --> D{Overlaps confirmed booking or active hold?}
    D -- Yes --> Y
    D -- No --> E[Calculate hourly price sum server-side]
    E --> F[Create pending_payment with 5-minute hold]
    F --> G[Redirect to SSLCommerz]
    G --> H{Validated payment before expiry?}
    H -- Yes --> I[Confirm booking]
    H -- No --> J[Expire booking and release slot]
    J --> K[Late payment becomes manual reconciliation]
```

## F-03 — Payment confirmation

**Actors:** Customer, SSLCommerz, Express API, MongoDB  
**Trigger:** SSLCommerz sends a notification or the customer returns from checkout  
**Preconditions:** A pending booking with an active hold exists.

1. SSLCommerz notifies the API.
2. The API validates the transaction using the provider's server-side validation mechanism.
3. The API reconciles booking reference, amount, and currency.
4. If the booking is still pending, the hold is active, and the values match, the booking is confirmed atomically and the payment is marked `paid`.
5. The customer receives confirmation.

**Exceptions**

- Invalid or unverifiable notification: no confirmation.
- Amount or currency mismatch: payment marked `unmatched`; manual review.
- Notification after expiry: payment marked `unmatched`; no automatic confirmation, slot reclaim, or refund.
- Duplicate notification: ignored idempotently.
- Second successful payment for an already confirmed booking: marked `unmatched`; no automatic refund.
- Browser redirect alone never confirms a payment.

**Postconditions:** Booking is `confirmed`, or the payment is `unmatched` for manual handling.

**Rules:** `BR-PAY-01`–`BR-PAY-12`, `BR-BKG-02`–`BR-BKG-05`.

## F-04 — Hold expiry

**Actors:** System  
**Trigger:** Five minutes elapse while a booking is `pending_payment`  
**Preconditions:** Booking has not been confirmed.

1. At exactly five minutes after hold creation, the booking becomes `expired`.
2. The inventory is released and becomes available immediately.
3. No confirmation or refund is attempted.

**Exceptions**

- A validated payment that arrives after expiry is handled by F-05.
- A payment attempt that is still pending with the provider does not extend the hold.

**Postconditions:** Booking is `expired`; slot is available.

**Rules:** `BR-BKG-02`–`BR-BKG-05`, `BR-PAY-08`.

```mermaid
flowchart TD
    A[Booking is pending_payment] --> B{Has 5-minute hold expired?}
    B -- No --> C{Validated payment applied?}
    C -- Yes --> D[Confirm booking]
    C -- No --> B
    B -- Yes --> E[Mark booking expired]
    E --> F[Release slot immediately]
    F --> G{Late validated payment arrives?}
    G -- Yes --> H[Mark payment unmatched]
    H --> I[Manual reconciliation; no auto confirm or refund]
    G -- No --> J[End]
```

## F-05 — Late or unmatched payment

**Actors:** Customer, SSLCommerz, Express API, Admin  
**Trigger:** A payment is validated but cannot be applied to a live booking  
**Preconditions:** Booking is expired, already confirmed, or the payment values do not match.

1. The API records the validated payment as `unmatched`.
2. The booking remains in its current state.
3. The case appears in the admin payment-exception view.
4. An authorized person handles it outside the automated flow.

**Exceptions**

- The slot may already be booked by another customer; the system does not reclaim it.
- No automatic refund, credit, or cancellation occurs.
- Chargebacks and partial refunds are out of scope.

**Postconditions:** Payment is `unmatched`; booking state is unchanged.

**Rules:** `BR-PAY-08`–`BR-PAY-10`, `BR-CAN-05`.

```mermaid
flowchart TD
    A[Validated SSLCommerz payment] --> B{Booking pending and hold active?}
    B -- Yes --> C{Amount and currency match?}
    C -- Yes --> D[Confirm booking and mark payment paid]
    C -- No --> E[Mark payment unmatched]
    B -- No --> E
    E --> F[Manual reconciliation queue]
    F --> G[No automatic confirmation, refund, or slot reclamation]
    G --> H[Handle outside the platform]
```

## F-06 — Owner creates a manual booking

**Actor:** Owner  
**Trigger:** Owner needs to record or reserve a booking directly  
**Preconditions:** Owner is authenticated and owns the arena.

1. Owner selects the arena and a whole-hour range.
2. The API verifies ownership.
3. The API rejects overlap with a confirmed booking or active hold.
4. The owner may apply a price override with a reason.
5. A blocked slot may be overridden and recorded. Creating a booking outside weekly operating hours requires a decision under `U-03`.
6. The booking is created and audited.
7. Status and payment recording follow the unresolved owner-booking decision (`U-05`).

**Exceptions**

- Overlap with confirmed/held inventory is always rejected; the owner cannot override it.
- Price override limits and whether existing confirmed bookings may be repriced are unresolved (`U-04`).
- Customer details and offline/manual payment recording are unresolved (`U-05`).

**Postconditions:** Owner-managed booking exists and is audited, or the request is rejected.

**Rules:** `BR-OWN-01`–`BR-OWN-11`, `BR-PRC-07`–`BR-PRC-08`.

```mermaid
flowchart TD
    A[Owner selects arena and whole-hour range] --> B{Owns arena?}
    B -- No --> X[403 Forbidden]
    B -- Yes --> C{Overlaps confirmed booking or active hold?}
    C -- Yes --> Y[Reject: confirmed or held inventory cannot be overridden]
    C -- No --> D{Slot blocked?}
    D -- Yes --> F[Record block override and reason]
    D -- No --> E{Outside weekly hours?}
    F --> E
    E -- Yes --> H{Allowed by U-03?}
    H -- No --> Z[Reject]
    H -- Yes --> I[Record hours override and reason]
    E -- No --> G[Apply optional price override and reason]
    I --> G
    G --> J[Create owner-managed booking]
    J --> K[Apply status and payment rule from U-05]
```

## F-07 — Owner blocks slots for maintenance

**Actor:** Owner  
**Trigger:** Owner needs to make slots unavailable  
**Preconditions:** Owner is authenticated and owns the arena.

1. Owner selects a future whole-hour range and provides a reason.
2. The API verifies ownership.
3. The API rejects the block if it overlaps a confirmed booking or active hold.
4. The block is created and audited.
5. Customer availability excludes the blocked slots.

**Exceptions**

- Confirmed booking in the range: reject the block. The operational conflict must be handled outside the platform because cancellation is out of scope.
- Active hold in the range: reject the block.
- Removing a block restores availability only if the slot is in the weekly schedule and unoccupied.
- No compensation, refund, or rescheduling occurs.

**Postconditions:** Block exists and is audited, or the request is rejected.

**Rules:** `BR-BLK-01`–`BR-BLK-10`.

```mermaid
flowchart TD
    A[Owner selects arena, whole hours, and reason] --> B{Owns arena?}
    B -- No --> X[403 Forbidden]
    B -- Yes --> C{Overlaps confirmed booking or active hold?}
    C -- Yes --> Y[Reject block]
    C -- No --> D[Create manual block]
    D --> E[Exclude slots from customer availability]
    E --> F{Remove block later?}
    F -- Yes --> G[Restore availability if schedule permits and slot is free]
    F -- No --> H[Block remains]
```

## F-08 — Admin reviews a payment exception

**Actor:** Admin  
**Trigger:** An `unmatched` payment needs investigation  
**Preconditions:** Admin is authenticated with the approved support capability.

1. Admin finds the payment and related booking.
2. Admin reviews SSLCommerz validation data, amount, currency, and booking state.
3. Admin records the outcome and any external action.
4. No refund or cancellation is performed through the platform.

**Exceptions**

- Refunds and chargebacks remain outside the system.
- Admin powers beyond exception visibility are unresolved (`O7`).

**Postconditions:** The exception is documented; booking/payment state does not change automatically.

**Rules:** `BR-PAY-09`, `BR-CAN-05`, `BR-CAN-06`.

## Status diagrams

### Booking status

```mermaid
stateDiagram-v2
    [*] --> PendingPayment: booking created
    PendingPayment --> Confirmed: validated payment and active hold
    PendingPayment --> Expired: 5 minutes elapsed
    Confirmed --> Completed: end time passed (U-06)
    Expired --> [*]
    Completed --> [*]
```

No `cancelled`, `refunded`, or `refund_pending` state exists.

### Payment status

```mermaid
stateDiagram-v2
    [*] --> Pending: payment initiated
    Pending --> Paid: validated and applied
    Pending --> Failed: declined or failed
    Pending --> Expired: hold expired
    Pending --> Unmatched: mismatch or duplicate successful payment
    Expired --> Unmatched: validated payment arrives late
    Paid --> [*]
    Failed --> [*]
    Expired --> [*]
    Unmatched --> [*]
```

`Unmatched` has no automatic onward transition. Refund states are intentionally absent.

## Deliberately absent flows

- **Customer cancellation:** not implemented.
- **Owner/admin cancellation:** not implemented.
- **Refund request or refund processing:** not implemented.
- **Rescheduling:** unresolved (`U-12`); do not implement without approval.
- **Automatic compensation for maintenance:** not implemented.

## Open questions affecting these flows

- `U-01`: maximum duration, lead time, horizon, buffers.
- `U-02`: split/overnight weekly windows.
- `U-03`: whether owners may book outside weekly operating hours.
- `U-04`: owner price-override scope.
- `U-05`: owner-created booking status and payment record.
- `U-06`: completion trigger.
- `U-07`: DST gaps and repeated local times.
- `U-08`: cross-midnight bookings.
- `U-09`–`U-11`: rate variation, currency/tax/fees, and payment terms.
- `U-12`: rescheduling.
- `U-13`: arena capacity.
