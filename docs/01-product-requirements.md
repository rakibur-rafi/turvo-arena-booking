# Arena Booking Platform — Product Requirements

| Field     | Value                                      |
| --------- | ------------------------------------------ |
| Document  | `docs/01-product-requirements.md`          |
| Version   | 0.3                                        |
| Status    | Draft for approval                         |
| Date      | 2026-12-01                                 |
| Related   | `AGENTS.md`, `docs/02-business-rules.md`, `docs/03-user-flows.md`, `docs/04-architecture-security.md`, `docs/06-api-contracts.md`, `docs/08-frontend-design.md` |
| Owner     | Product                                    |

**Revision 0.4:** Backend language changed from JavaScript to TypeScript; the API is compiled before runtime. This supersedes the language statement in Revision 0.2.

**Revision 0.3:** Cancellation and refunds removed from scope. Business rules and user flows are defined in `docs/02-business-rules.md` and `docs/03-user-flows.md`.

**Revision 0.2:** Backend language recorded as JavaScript (superseded by Revision 0.4); SSLCommerz confirmed as the payment provider.

**How to read this document**

- **Confirmed** requirements come from the project brief or `AGENTS.md`.
- **Assumptions** are working hypotheses that must be validated before they become requirements.
- **Open decisions** are business or commercial rules that are intentionally undefined. Do not implement a default.
- Functional requirements below are **proposed** to satisfy the confirmed inputs. They require approval.
- **Must** = MVP blocker if approved. **Should** = valuable, may slip. **Could** = candidate beyond MVP. **Out** = explicitly excluded. **Deferred** = unresolved; do not implement.
- No pricing, commission, or approval policy is defined in this document; slot, hold, booking, and payment rules are in `docs/02-business-rules.md`.
- Cancellation and refunds are explicitly out of scope. Do not add related requirements, states, endpoints, or UI.

## 1. Problem statement and target users

### 1.1 Problem hypothesis

> To be validated through customer and owner discovery.

We believe arena and playground operators often coordinate bookings through a mix of phone calls, chat messages, and spreadsheets. Customers cannot reliably see what is available or what it costs, while operators spend time manually checking schedules and risk double bookings, missed enquiries, and disputed payments.

The platform should provide a single place where customers can discover and book available arenas, and owners can manage their inventory and bookings with trustworthy availability and pricing.

### 1.2 Target users

| User | Description | Primary need |
| ---- | ----------- | ------------ |
| **Customer** | A person booking an arena or playground for a date and time. | Find a suitable arena, trust that the slot is available, book and pay without manual coordination. |
| **Owner** | A person or business managing one or more arenas. | Keep availability and prices accurate, manage bookings, and reduce administrative work. |
| **Admin** | Platform staff operating the marketplace. | Support users, moderate listings, resolve exceptions, and maintain platform integrity. |

Detailed customer segments, geographies, arena types, and booking volumes are **not yet defined**. Discovery must establish them before launch planning.

### 1.3 Product goals

| ID  | Goal |
| --- | ---- |
| G1  | Give customers a trustworthy view of availability and price. |
| G2  | Enable self-service booking without manual owner coordination. |
| G3  | Give owners accurate control over their inventory and bookings. |
| G4  | Give admins the oversight needed to operate the marketplace safely. |
| G5  | Prevent double bookings and payment/booking mismatches. |
| G6  | Provide enough operational data to measure booking and payment health. |

Proposed measures, not launch targets: booking funnel completion, confirmed double-booking incidents (target: zero), owner time to publish an arena, and unreconciled payment events.

## 2. Confirmed requirements

| ID  | Confirmed requirement | Source |
| --- | --------------------- | ------ |
| C1  | The product is an arena/playground booking platform. | Project brief |
| C2  | Frontend uses Next.js, TypeScript, Tailwind CSS, and shadcn/ui. | Project brief |
| C3  | Backend uses Node.js, Express.js, and strict TypeScript compiled to JavaScript before runtime. | Project brief |
| C4  | MongoDB is the database. | Project brief |
| C5  | Better Auth provides authentication. | Project brief |
| C6  | The product must support customer, owner, and admin responsibilities. | Project brief |
| C7  | The Express API owns domain logic, persistence, authorization, and payment integration; the Next.js app remains the product frontend. | `AGENTS.md` |
| C8  | Authorization, role, ownership, pricing, totals, availability, and payment status are always determined server-side from trusted data. | `AGENTS.md` |
| C9  | All external inputs are validated; frontend and backend TypeScript are strict; booking operations must be concurrency-safe and idempotent. | `AGENTS.md` |
| C10 | No unapproved features, undocumented dependencies, or implementation defaults for undefined business rules. | `AGENTS.md` |
| C11 | SSLCommerz is the payment provider for online payments. | Project brief |
| C12 | Cancellation and refunds are out of scope, including partial refunds and chargebacks. | Project brief |

## 3. Assumptions

These are **not confirmed**. Each must be validated before the related design is treated as final.

| ID  | Assumption | Impact if wrong |
| --- | ---------- | --------------- |
| A1  | The platform is a two-sided marketplace where independent owners list arenas. | The owner model, onboarding, and admin tooling change. |
| A2  | Owners onboard themselves rather than being created by admins. | Onboarding, verification, and admin workflows change. |
| A3  | An owner may manage multiple arenas. | Data model and permission scoping simplify. |
| A4  | A booking covers one arena for one contiguous time range. | Cart, multi-resource, and group-booking flows are required. |
| A5  | Online payment is part of the MVP. | Checkout, holds, and reconciliation may be deferred or redesigned. |
| A6  | Customers must have an account to complete a booking. | Guest checkout and account-linking flows are required. |
| A7  | Email is the primary booking notification channel. | SMS/push infrastructure and consent handling are required. |
| A8  | The product is a responsive web application; native apps are not required for MVP. | Mobile distribution and app-store requirements change. |
| A9  | Admins are platform staff, not arena staff. | Role boundaries and tenant scoping change. |
| A11 | Customers search by location and date in the MVP; map-based discovery is not required. | Geospatial search and map UI enter scope. |
| A12 | The platform, not each owner, owns the SSLCommerz merchant integration. | Merchant-of-record, payout, and compliance responsibilities change. |
| A13 | Basic booking lists/calendars are sufficient for owner reporting in MVP. | Financial reporting and payout statements enter scope. |

**Resolved by stakeholder decision (former A10, removed):** owners define their arenas' availability and prices. Weekly schedules, whole-hour slots, the five-minute hold, and owner-managed bookings are defined in `docs/02-business-rules.md`. The A10 slot is intentionally unused to keep the remaining identifiers stable.

## 4. Roles and responsibilities

Granular permissions are proposed and require approval. The binding principles are least privilege, server-enforced authorization, and ownership scoping on every resource.

### 4.1 Customer

- Discover arenas; view details, policies, server-derived availability, and displayed prices.
- Create and pay for bookings for their own account.
- View booking history and current status.
- Request changes only through approved support channels; cancellation and rescheduling are out of scope or unresolved.
- Manage their own profile and contact details.
- Receive booking and payment notifications.

**Must not:** access another customer's data, set or override price, mark a booking as paid, or confirm availability from client-side state.

### 4.2 Owner

- Maintain business and arena profiles for owned resources.
- Configure arena details, operating hours, closures/blackouts, and availability rules.
- Configure prices and booking settings within approved platform rules.
- Publish and unpublish owned arenas.
- View and manage bookings for owned arenas, subject to approved policies.
- View basic booking and occupancy information; payout visibility depends on the approved commercial model.
- Respond to customer or admin enquiries through approved support channels.

**Must not:** access another owner's resources or bookings, grant themselves admin rights, alter payment truth, or change platform-wide policy.

### 4.3 Admin

- Search and inspect users, owners, arenas, and bookings for support and moderation.
- Review, approve, suspend, or reinstate accounts and arenas where policy requires it.
- Investigate booking and payment exceptions; take corrective action only within approved powers.
- Maintain platform configuration and audit privileged actions.
- Enforce platform policies and support dispute resolution.

**Must not:** view or store card data, change payment status without a validated SSLCommerz notification or approved adjustment process, or perform unaudited privileged actions.

## 5. Core user journeys

### J1 — Customer discovers and books

1. Customer browses or searches arenas by date and location.
2. Customer opens an arena page and sees details, policies, price presentation, and server-derived availability.
3. Customer signs in or creates an account (assumption A6).
4. Customer selects a whole-hour range and submits a booking request.
5. Server revalidates input, availability, and price; creates a five-minute hold.
6. Customer reviews the server-calculated total and pays through SSLCommerz (C11) within the hold, subject to O5.
7. Booking becomes confirmed only when server-side confirmation conditions are met, including verified payment where required.
8. Customer receives confirmation and can view the booking. Cancellation is out of scope.

**Failure branches:** slot taken before submission → clear conflict and no charge; payment declined → retry within the hold or let it expire; SSLCommerz notification delayed → pending state with reconciliation; hold expired → cannot confirm; duplicate submit → same result, not duplicate booking.

### J2 — Owner publishes and operates

1. Owner registers and completes any required verification (open decision O6).
2. Owner creates an arena (turf/ground) with a location and IANA time zone.
3. Owner configures weekly operating hours, manual blocks, and hourly prices under `docs/02-business-rules.md`; remaining policy is tracked in O1 and O3.
4. Owner publishes the arena, subject to any required approval.
5. Owner monitors bookings through a calendar/list and creates/manages owner bookings within the rules.
6. Owner views basic booking/occupancy reporting and, if approved, payout information.
7. Owner can temporarily unpublish or block inventory without deleting history.

### J3 — Admin supports and moderates

1. Admin reviews accounts, arenas, or listings requiring approval or investigation.
2. Admin searches for a user, arena, or booking by approved identifiers.
3. Admin performs a permitted support or moderation action.
4. Admin records the reason and outcome; the action is written to the audit trail.
5. Admin monitors payment and booking exceptions and escalates unresolved cases.

### J4 — Exception recovery (cross-role)

- Conflicting concurrent bookings produce one winner and clear rejection for the others.
- Failed or abandoned payments release inventory when the five-minute hold expires.
- Late payment events are reconciled without creating a second booking or overwriting a terminal state.
- Late, duplicate, or mismatched payments are flagged for manual reconciliation; no automatic confirmation or refund occurs.
- Maintenance conflicts with confirmed bookings are handled outside the platform; the system rejects blocking confirmed inventory.
- Cancellation and refunds are out of scope. Rescheduling and no-show handling remain unresolved and must not be implemented without approval.

## 6. Functional requirements (proposed)

All requirements below are proposed pending MVP approval.

### 6.1 Accounts and access

| ID | Priority | Requirement |
| -- | -------- | ----------- |
| FR-AUTH-01 | Must | Customers, owners, and admins can sign in and out through Better Auth; protected API routes verify the session server-side. |
| FR-AUTH-02 | Must | Roles are assigned and changed only through authorized server-side flows; users cannot self-assign owner or admin access. |
| FR-AUTH-03 | Must | Owner access is scoped to owned arenas; admin access is scoped to approved platform capabilities. |
| FR-AUTH-04 | Should | Users can view and update their own profile and contact details. |

### 6.2 Arena catalog

| ID | Priority | Requirement |
| -- | -------- | ----------- |
| FR-CAT-01 | Must | Owners can create, edit, publish, and unpublish arenas they own. Required fields are defined during schema design; name, location, description, and time zone are the minimum expected set. |
| FR-CAT-02 | Must | Customers can browse and filter arenas by date and location; additional filters are pending approval. |
| FR-CAT-03 | Must | Arena pages show approved details, policies, price presentation, and current server-derived availability. |
| FR-CAT-04 | Must | Admins can review, suspend, and reinstate listings through audited actions. |

### 6.3 Availability and inventory

| ID | Priority | Requirement |
| -- | -------- | ----------- |
| FR-AVL-01 | Must | Owners can configure weekly operating hours, manual closure blocks, and time zone for owned arenas. Maximum duration, lead time/horizon, buffers, and cross-midnight handling are pending O1. |
| FR-AVL-02 | Must | Availability is computed server-side from arena configuration, confirmed bookings, and active holds. |
| FR-AVL-03 | Must | The system prevents double booking through a database-enforced guarantee; a read-then-write availability check is not acceptable. |
| FR-AVL-04 | Must | Availability queries are bounded by date range and pagination limits. |
| FR-AVL-05 | Should | Owners can manually block inventory with a reason and audit record. |

### 6.4 Booking lifecycle

| ID | Priority | Requirement |
| -- | -------- | ----------- |
| FR-BOOK-01 | Must | An authenticated customer can create a booking for an available arena; the server recalculates availability and price from trusted data. |
| FR-BOOK-02 | Must | The checkout flow creates a five-minute hold; an unpaid booking expires and releases inventory per `docs/02-business-rules.md`. |
| FR-BOOK-03 | Must | Booking creation is idempotent; retries and duplicate submissions cannot create multiple bookings. |
| FR-BOOK-04 | Must | Bookings follow an explicit state machine with allowed transitions, timestamps, and an audit trail. |
| FR-BOOK-05 | Must | Customers can list and view their own bookings. Cancellation is out of scope. |
| FR-BOOK-06 | Must | Owners can list and view bookings for owned arenas and create/manage owner bookings under the rules in `docs/02-business-rules.md`. Cancellation and refunds are out of scope. |
| FR-BOOK-07 | Deferred | Rescheduling is unresolved (`U-12`); it must not be implemented without approval. |
| FR-BOOK-08 | Must | A conflicting booking attempt returns an explicit conflict outcome without overwriting an existing booking. |
| FR-BOOK-09 | Must | Booking history is retained according to the approved retention policy O13; deletion must not orphan payment records. |

### 6.5 Payments and reconciliation

| ID | Priority | Requirement |
| -- | -------- | ----------- |
| FR-PAY-01 | Must | If online payment is approved (A5), customers can initiate payment through SSLCommerz (C11); accepted payment methods are pending O5. |
| FR-PAY-02 | Must | SSLCommerz IPN/callback notifications are validated server-side using the documented validation mechanism and reconciled with the booking, amount, and currency; processing is idempotent by transaction identifier. |
| FR-PAY-03 | Must | Payment status comes only from validated SSLCommerz notifications or approved manual adjustments; redirects and client callbacks are not proof of payment. |
| FR-PAY-04 | Must | Failed, abandoned, or expired payments never confirm a booking; inventory releases at the five-minute hold expiry. |
| FR-PAY-05 | Out | Refunds, partial refunds, and chargebacks are out of scope. Unmatched payments are recorded for manual handling only. |
| FR-PAY-06 | Must | The platform does not store card data; payment credentials are handled by SSLCommerz. |
| FR-PAY-07 | Should | Payment events and bookings can be reconciled, with unresolved exceptions visible to admins. |

### 6.6 Notifications

| ID | Priority | Requirement |
| -- | -------- | ----------- |
| FR-NOT-01 | Must | Customers receive booking confirmation notices by email (assumption A7). Cancellation notices are out of scope. |
| FR-NOT-02 | Must | Notification failure must not change booking or payment state; delivery is retried or surfaced for support. |
| FR-NOT-03 | Should | Owners receive notices for new bookings on their arenas. Change and cancellation notices are deferred or out of scope. |

### 6.7 Admin and reporting

| ID | Priority | Requirement |
| -- | -------- | ----------- |
| FR-ADM-01 | Must | Admins can search users, arenas, and bookings using approved identifiers. |
| FR-ADM-02 | Must | Admins can suspend and reinstate users or listings according to policy. |
| FR-ADM-03 | Must | Privileged admin actions are recorded in an append-only audit trail with actor, reason, and timestamp. |
| FR-ADM-04 | Should | Admins can record support notes against a user, arena, or booking. |
| FR-REP-01 | Should | Owners can view a booking calendar/list and basic booking totals for owned arenas. |
| FR-REP-02 | Could | Admins can view platform-level booking and payment-health metrics. Cancellation metrics are out of scope. |

## 7. Non-functional requirements

Measurement targets marked **proposed** must be confirmed before being treated as SLAs.

| ID | Category | Requirement |
| -- | -------- | ----------- |
| NFR-SEC-01 | Security | Apply OWASP-aligned controls; validate all input; enforce authorization and ownership on every request. |
| NFR-SEC-02 | Security | Rate-limit authentication, booking, and payment endpoints; protect against credential stuffing and booking abuse. |
| NFR-SEC-03 | Security | Secrets stay server-side; logs exclude credentials, session tokens, card data, and unnecessary personal data. |
| NFR-SEC-04 | Security | Tenant isolation is tested: an owner cannot read or mutate another owner's resources. |
| NFR-REL-01 | Reliability | Concurrent booking, retry, and idempotency scenarios are covered by automated tests. |
| NFR-REL-02 | Reliability | Multi-document booking and payment transitions are atomic or compensated; no partially confirmed state is exposed as success. |
| NFR-REL-03 | Reliability | Database backup and restore are defined; RPO/RTO are pending O13. |
| NFR-PERF-01 | Performance | Proposed: p95 API response under 400 ms for reads and 800 ms for writes, excluding third-party payment latency. |
| NFR-PERF-02 | Performance | Proposed: catalog and availability pages reach LCP under 2.5 s on a mid-tier mobile connection. |
| NFR-A11Y-01 | Accessibility | Proposed: WCAG 2.1 AA for customer and owner flows. |
| NFR-UX-01 | Compatibility | Proposed: responsive web supporting the latest two major versions of Chrome, Safari, Firefox, and Edge. |
| NFR-OBS-01 | Observability | Structured logs with correlation IDs, error tracking, and alerts for payment failures, SSLCommerz notification errors, and booking conflicts. |
| NFR-TZ-01 | Time | Timestamps are stored in UTC; arena IANA time zones are explicit; DST transitions are tested. |
| NFR-SCL-01 | Scalability | API is stateless, list endpoints are paginated, and indexes support defined query patterns; expected volumes are pending. |
| NFR-PRV-01 | Privacy | Collect minimum personal data; retention, deletion, and jurisdiction requirements are pending O13. |
| NFR-MNT-01 | Maintainability | Strict frontend and backend TypeScript, documented contracts, automated tests, and documentation kept in sync with implementation. |

## 8. MVP scope and exclusions

### 8.1 Proposed MVP

Subject to approval and resolution of O1, O3, O5–O8, and the `U-*` decisions in `docs/02-business-rules.md`:

- **Customer:** account creation, arena discovery by location and date, arena details, server-derived availability, whole-hour booking, online payment (A5), confirmation, and booking history.
- **Owner:** self-serve account and arena setup, weekly operating hours, manual blocks, price configuration, publish/unpublish, booking calendar/list, and owner-managed bookings with price and availability overrides.
- **Admin:** user/arena/booking search, listing suspension, support notes, payment exception visibility, and audit trail.
- **Platform:** Better Auth roles, server-authoritative authorization/pricing/availability/payment status, concurrency-safe booking, idempotency, email notifications, SSLCommerz payment integration and notification handling, observability, and responsive UI.

### 8.2 Out of scope for MVP

Exclusions are not future commitments.

- Cancellation, refunds, partial refunds, and chargebacks.
- Rescheduling until `U-12` is resolved.
- Native mobile applications.
- Reviews, ratings, and public social features.
- Customer–owner chat or messaging.
- Recurring bookings, memberships, waitlists, and subscriptions.
- Dynamic/surge pricing, coupons, promotions, and loyalty.
- Multi-arena carts or group bookings across arenas.
- Equipment rental, coaching, tournaments, and other add-ons.
- SMS and push notifications.
- Advanced analytics, BI exports, and custom reporting.
- Multi-language and multi-currency support.
- White-label sites or custom owner domains.
- Automated tax calculation and invoicing.
- Guest checkout, unless approved.
- Admin impersonation, unless approved.
- Public APIs or third-party integrations.

## 9. Risks

| ID | Risk | Impact | Mitigation |
| -- | ---- | ------ | ---------- |
| R1 | Double booking under concurrent requests. | Lost trust, double-booked customers, operational harm. | Database-enforced reservation, conditional transitions, concurrency tests. |
| R2 | Payment status drifts from booking status. | Free bookings, double charges, disputes. | Validated SSLCommerz notifications, idempotent processing, reconciliation, explicit state machine. |
| R3 | Pricing and payment rules remain undefined. | Design and implementation stall or encode wrong rules. | Resolve O1, O3, and O5 before booking/payment implementation. |
| R4 | Owners publish incomplete or inaccurate arena data. | Poor customer experience and support load. | Required fields, validation, review/approval if approved, easy unpublish. |
| R5 | Time-zone and DST errors. | Wrong slots and pricing. | UTC storage, explicit arena time zones, DST test coverage. |
| R6 | Cross-tenant data exposure. | Security and trust breach. | Ownership checks in services, isolation tests, least privilege. |
| R7 | SSLCommerz merchant onboarding, sandbox access, or integration delays. | MVP slip. | Confirm merchant account and sandbox early; build against sandbox; keep the payment boundary isolated. |
| R8 | Scope creep into marketplace extras. | Delayed launch, complexity. | Enforce MVP exclusions and approval rule. |
| R9 | Fraud, spam bookings, or abusive accounts. | Revenue and inventory loss. | Rate limits, monitoring, suspension tools, SSLCommerz and platform fraud controls. |
| R10 | Notification delivery failures. | Customers unaware of bookings. | Retry/visibility for failures; booking state independent of email. |
| R11 | Privacy/compliance obligations unknown. | Legal exposure and rework. | Resolve jurisdiction, retention, and terms before launch (O13). |
| R12 | Better Auth and Express integration friction. | Auth delays. | Validate the integration in the scaffold spike before feature work. |

## 10. Unresolved decisions

No default may be implemented for these items.

| ID | Decision | Why it matters | Resolve before |
| -- | -------- | -------------- | -------------- |
| O1 | Remaining slot policy: maximum duration, lead time, advance-booking horizon, buffers, and cross-midnight handling. Hourly slots and the one-hour minimum are confirmed. | Determines schema and availability edge cases. | Data model and availability API. |
| O3 | Pricing model: hourly/session/peak pricing, deposits, platform fees, taxes, currency, and rounding. | Determines price calculation and booking snapshots. | Pricing service and checkout. |
| O5 | Payment timing (full payment vs. deposit/pay later), SSLCommerz payment methods, merchant model, and payouts/commission. Provider is fixed to SSLCommerz (C11). | Determines checkout, reconciliation, and owner reporting. | Payment integration and owner onboarding. |
| O6 | Owner/arena verification and listing approval requirements. | Affects onboarding, admin workload, and trust. | Owner and admin flows. |
| O7 | Admin powers: booking edits, suspensions, impersonation, and data access. Refunds are out of scope. | Security and audit scope. | Admin console and audit design. |
| O8 | Payout and financial reporting model for owners. | Affects ledger design and owner dashboard. | Owner reporting design. |
| O9 | Guest checkout vs. mandatory account. | Changes identity and booking ownership flows. | Auth and booking flow design. |
| O10 | Search geography and whether maps/geospatial search are needed. | Affects data model, third-party integrations, and UI. | Catalog design. |
| O11 | Notification channels and reminder policy. | Affects integrations, consent, and operations. | Notification design. |
| O12 | Reviews/ratings and public owner responses. | Moderation and data model scope. | Post-MVP planning. |
| O13 | Privacy jurisdiction, data retention, deletion, and backup RPO/RTO. | Legal compliance and operations. | Launch readiness. |
| O14 | Tax handling and invoicing requirements. | Financial compliance and checkout design. | Payment and finance design. |
| O15 | Localization and multi-currency requirements. | Data model and UI scope. | MVP approval. |

**Closed:** O2 is resolved to a five-minute hold; O4 cancellation/refund is out of scope (C12). Rescheduling remains unresolved and is tracked as `U-12` in `docs/02-business-rules.md`.

## 11. Release gates

The MVP is not releasable until:

1. An end-to-end customer booking succeeds and fails safely in the SSLCommerz sandbox.
2. Automated tests prove that concurrent attempts cannot double-book the same inventory.
3. Authorization tests prove customers and owners cannot access each other's data.
4. SSLCommerz notification validation, reconciliation, replay protection, and idempotency are tested.
5. Owner setup-to-publish and admin suspension/audit flows are complete.
6. Booking, payment, and notification failure paths are visible to support.
7. Accessibility, performance, and responsive checks meet the approved NFR targets.
8. Documentation, environment examples, and run commands match the implementation.

## 12. Next steps

1. Approve or correct C1–C12 and assumptions A1–A9 and A11–A13 (A10 is resolved).
2. Review `docs/02-business-rules.md` and `docs/03-user-flows.md`.
3. Resolve O1, O3, O5–O7, O9, O13 and `U-01`–`U-13` before database and API design.
4. Confirm the proposed MVP scope and exclusions.
5. Approve `docs/06-api-contracts.md`, `docs/07-booking-payment-design.md`, and `docs/08-frontend-design.md`, then produce the data model and test strategy.
