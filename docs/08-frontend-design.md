# Arena Booking Platform — Frontend Design

| Field     | Value                                                                 |
| --------- | --------------------------------------------------------------------- |
| Document  | `docs/08-frontend-design.md`                                           |
| Version   | 0.1                                                                   |
| Status    | Draft for approval                                                    |
| Date      | 2026-12-01                                                            |
| Related   | `AGENTS.md`, `docs/01-product-requirements.md`, `docs/02-business-rules.md`, `docs/03-user-flows.md`, `docs/04-architecture-security.md`, `docs/06-api-contracts.md`, `docs/07-booking-payment-design.md` |
| Scope     | Next.js App Router structure, routes, layouts, components, forms, API access, state, states, responsiveness, screen inventory; no UI implementation |

> **Source note.** The task referenced `docs/05-architecture-security.md`. That file does not exist. The architecture document is `docs/04-architecture-security.md`; `docs/05` is reserved for the data model. This design follows `docs/04`, the endpoint contract in `docs/06`, and the reservation mechanics in `docs/07`.

> **Repository note.** `turvo-web/` holds the Next.js 16 client scaffold (App Router, Tailwind 4, shadcn/ui, `next-themes`) and `turvo-server/` holds the Express API scaffold; neither contains product code. The directory tree below is rooted at `turvo-web/`. Two template details are not approved product behaviour: the dark-mode hotkey and `next-themes` provider must be removed or disabled unless dark mode is approved, and the web app should enable `noUncheckedIndexedAccess` and disable `allowJs` when scaffolded.

> **Design prompts.** The visual direction and screen-by-screen design prompts are in `docs/designs.md`. They add a visual layer only and do not change the routes, behaviour, or states defined here.

This document defines how the Next.js application in `turvo-web` is structured. It introduces no new product behaviour. Where the contract is silent or an `U-*` decision is unresolved, the UI omits the capability rather than inventing a default.

## 0. Scope, principles, and decisions

### 0.1 In scope

- App Router route tree, route groups, and access rules.
- Layouts for public, authentication, customer, owner, and admin surfaces.
- Component organisation and the reusable/feature-specific split.
- Form, validation, concurrency, and idempotency conventions.
- Typed API access, server/client boundaries, caching, and state ownership.
- Loading, empty, error, forbidden, and not-found behaviour.
- Responsive and accessibility conventions.
- A complete screen inventory mapped to the endpoints in `docs/06`.

### 0.2 Out of scope

- Any React, TypeScript, or Tailwind implementation.
- Visual design comps, brand, copywriting, and illustration.
- New endpoints, fields, or business rules.
- Cancellation, refund, review, rescheduling, messaging, guest checkout, maps, and owner-created booking UI.
- Analytics, feature flags, internationalisation, and theming beyond a single light theme.

### 0.3 Principles

| ID | Principle | Consequence |
| -- | --------- | ----------- |
| FP-01 | The API is the only authority for identity, role, ownership, price, availability, and booking state | The UI renders server results; it never computes or overrides them |
| FP-02 | Server components by default | Client JavaScript exists only for interaction that cannot be expressed as navigation or a server read |
| FP-03 | One transport path for mutations | Browser-originated requests only, so the API sees a real `Origin` and one CSRF model applies |
| FP-04 | The URL is the state container for filters and pagination | Lists are shareable, back/forward works, and no client cache is required |
| FP-05 | Unknown or unresolved product rules are omitted | No disabled-but-present control implies an unapproved feature |
| FP-06 | Every failure has an explicit screen | No blank pages, silent fallthroughs, or optimistic success |

### 0.4 Frontend decisions

These are design decisions within the approved stack. They require review with this document but add no dependency.

| ID | Decision | Rationale | Consequence |
| -- | -------- | --------- | ----------- |
| FD-01 | Server components by default; client islands at the smallest interactive leaf | Meets `docs/04` §3 and keeps bundles small | `"use client"` appears only in feature components, never in route files |
| FD-02 | Domain mutations originate in the browser, not in server components or server actions | The API's origin check and JSON content-type rule apply directly; one path to test | No server action may create, update, or delete domain data |
| FD-03 | Protected layouts call `GET /api/v1/me`; middleware is optional and never authoritative | Exactly one identity authority, per `docs/04` §3 | A missing role renders a forbidden state, not a redirect loop |
| FD-04 | Search parameters are the source of truth for filters, date ranges, and cursors | Shareable URLs and server rendering | Every page validates `searchParams` before calling the API |
| FD-05 | No global client store and no optimistic mutations for booking, payment, or owner writes | Server state is already authoritative; optimistic UI would show states that do not exist | After a mutation, re-read from the server |
| FD-06 | One typed API module per domain with runtime response validation | Contract drift fails visibly at the boundary | No generated client until an OpenAPI document exists |
| FD-07 | Availability and all authenticated reads are uncached; public catalog reads use short time-based revalidation | Availability changes on hold expiry; catalog changes on publish | No tag-based invalidation, because the API cannot signal the web app |
| FD-08 | Owner-created booking has no route, button, or form until `U-05` is decided | `docs/06` §5.6 is blocked; a control would imply an unapproved capability | The owner booking surface is documented as absent |
| FD-09 | Cancellation, refunds, and reviews have no routes or controls | `C12`, `BRD-07`, `BR-CAN-01`–`BR-CAN-06`, `docs/06` §9 | Direct navigation returns the app's not-found page |
| FD-10 | Payment return pages never mutate state and never trust query parameters for status | `BR-PAY-03`, `docs/07` §6.2 | They render a server-side booking read, or a generic page when unauthenticated |
| FD-11 | shadcn/ui primitives are vendored and not forked; shared compositions live in `components/shared` | One component system, per `AGENTS.md` §10 | Feature code may compose primitives, not edit them in place |
| FD-12 | No arena imagery in the MVP | `docs/06` §2.1 has no media fields | Arena cards and detail pages are typographic; no placeholder gallery implies missing data |

### 0.5 Deliberately absent UI

| Absent surface | Reason | Client behaviour |
| -------------- | ------ | ---------------- |
| Cancel booking | Cancellation out of scope (`C12`) | No control; direct API call returns `404` |
| Request refund | Refunds out of scope (`BR-CAN-02`) | No control or route |
| Reschedule booking | `U-12` unresolved | No control or route |
| Leave or read a review | Reviews out of scope (PRD §8.2) | No control or route |
| Owner creates a booking | `U-05` unresolved | No route or control (`FD-08`) |
| Guest checkout | `O9` unresolved | Booking routes require an authenticated customer |
| Map discovery | `O10` unresolved | Location is displayed as text only |
| Notification preferences | No endpoint exists | No settings screen |
| Admin metrics dashboard | No aggregate endpoint exists | `/admin` is a navigation hub, not a chart dashboard |
| Arena photo gallery | No media fields in the contract | Typographic presentation only (`FD-12`) |

## 1. Rendering model and data flow

### 1.1 Server-first rendering

The application is a server-rendered product with client islands. A route file is a server component: it validates route parameters, reads data through the server API client, and composes presentational components. Interactivity is isolated in leaf components that receive plain, already-authorized data.

```mermaid
flowchart LR
  B[Browser]
  subgraph Web["Next.js server"]
    R[Route file<br/>server component]
    L[Layout<br/>session + role guard]
    C[Client island<br/>interaction only]
    S[Server API client<br/>forwards cookies]
  end
  subgraph Api["Express API"]
    E["/api/v1/*"]
    A["/api/auth/*"]
  end

  B -->|document request| L
  L --> R
  R --> S
  S -->|"GET + Cookie"| E
  R -->|HTML + RSC payload| B
  B -->|"hydrate"| C
  C -->|"mutation + Cookie + Origin"| E
  C -->|"credential request"| A
```

Reads travel server-to-server with the visitor's cookie forwarded. Mutations travel from the browser so the API can enforce its origin and content-type rules. No domain write passes through a Next.js route handler.

### 1.2 What runs where

| Surface | Server component | Client island | Reason |
| ------- | ---------------- | ------------- | ------ |
| Public catalog and arena detail | Yes | No | Read-only, indexable, fast first paint |
| Availability calendar | Initial data server-fetched | Yes | Date changes and slot selection need interaction |
| Booking review | Shell and initial recheck | Confirm action | The commit must be explicit and idempotent |
| Hold countdown | Initial `holdExpiresAt` | Yes | Ticking clock is browser-only |
| Booking history | Yes | No | Read-only list |
| Account profile | Initial values | Yes | Editable form |
| Owner lists and detail | Yes | No | Read-only views |
| Owner forms and editors | Initial values | Yes | Editing, validation, conditional requests |
| Admin lists and detail | Yes | No | Read-only tables |
| Admin actions | Row data | Yes | Confirmation dialogs and reason capture |
| Payment return pages | Yes | No | Server-side status read; no interaction |
| Error boundary | — | Yes | Next.js requires a client error boundary |

### 1.3 Streaming and Suspense

- The page shell renders first; slow regions stream behind a `Suspense` boundary with a layout-matched skeleton.
- Availability is the primary streamed region on the arena detail page. A failure there renders an inline error card and leaves the arena details usable.
- Secondary regions (payment attempts, audit rows, block history) stream independently so one failure does not blank the page.
- Mutations are never streamed and never optimistic. The user sees a pending state until the server responds.

### 1.4 Middleware policy

Middleware is **not** the authorization boundary. It may perform one cheap usability check: redirect a visitor with no session cookie away from a protected prefix. It must not parse the cookie, call the API on every request, or decide roles. Layouts perform the authoritative `GET /me` check.

If middleware is omitted entirely, protected layouts still redirect correctly before rendering. The default design omits middleware to keep one code path.

### 1.5 Why mutations are browser-originated

A server-side fetch has no browser `Origin`. The API rejects state-changing requests without a trusted origin (`docs/04` §5.3). Routing mutations through Next.js would therefore require either an origin exception or a second authentication path. Both weaken the model. The design keeps writes in the browser and reads on the server.

## 2. Route tree and access

### 2.1 Route groups

Route groups do not appear in the URL. They exist to attach the correct layout and guard.

| Group | URL prefix | Guard | Layout |
| ----- | ---------- | ----- | ------ |
| `(public)` | `/`, `/arenas/*`, `/payment/return/*` | None | Marketing header and footer |
| `(auth)` | `/sign-in`, `/sign-up`, conditional reset and verification | Redirect signed-in users to their landing page | Minimal centred shell |
| `(customer)` | `/book/*`, `/bookings/*` | Authenticated and holds the `customer` role | Product header and account menu |
| `(account)` | `/account` | Any authenticated user | Product header and account menu |
| `(owner)` | `/owner/*` | Authenticated and holds the `owner` role | Owner sidebar shell |
| `(admin)` | `/admin/*` | Authenticated and holds the `admin` role | Admin sidebar shell |

Roles are additive. An account may hold `customer` and `owner`; the navigation shows both areas. An admin without `customer` cannot use `/bookings`, because the API requires the customer role for that surface.

### 2.2 Route tree

```text
app/
├─ layout.tsx                              root shell, fonts, tokens, skip link
├─ globals.css
├─ not-found.tsx                           global not found
├─ error.tsx                               global client error boundary
├─ (public)/
│  ├─ layout.tsx
│  ├─ page.tsx                             /
│  ├─ arenas/
│  │  ├─ page.tsx                          /arenas
│  │  └─ [arenaId]/
│  │     └─ page.tsx                       /arenas/[arenaId]
│  └─ payment/
│     └─ return/
│        ├─ success/page.tsx               /payment/return/success
│        ├─ fail/page.tsx                  /payment/return/fail
│        └─ cancel/page.tsx                /payment/return/cancel
├─ (auth)/
│  ├─ layout.tsx
│  ├─ sign-in/page.tsx                     /sign-in
│  ├─ sign-up/page.tsx                     /sign-up
│  ├─ forgot-password/page.tsx             conditional on AD-14
│  ├─ reset-password/page.tsx              conditional on AD-14
│  └─ verify-email/page.tsx                conditional on AD-14
├─ (customer)/
│  ├─ layout.tsx
│  ├─ book/
│  │  └─ [arenaId]/
│  │     └─ page.tsx                       /book/[arenaId]
│  └─ bookings/
│     ├─ page.tsx                          /bookings
│     └─ [bookingId]/
│        └─ page.tsx                       /bookings/[bookingId]
├─ (account)/
│  ├─ layout.tsx
│  └─ account/
│     └─ page.tsx                          /account
├─ (owner)/
│  ├─ layout.tsx
│  └─ owner/
│     ├─ page.tsx                          /owner
│     ├─ arenas/
│     │  ├─ page.tsx                       /owner/arenas
│     │  ├─ new/
│     │  │  └─ page.tsx                    /owner/arenas/new
│     │  └─ [arenaId]/
│     │     ├─ layout.tsx                  arena sub-navigation
│     │     ├─ page.tsx                    /owner/arenas/[arenaId]
│     │     ├─ edit/page.tsx               /owner/arenas/[arenaId]/edit
│     │     ├─ schedule/page.tsx           /owner/arenas/[arenaId]/schedule
│     │     ├─ pricing/page.tsx            /owner/arenas/[arenaId]/pricing
│     │     ├─ availability/page.tsx       /owner/arenas/[arenaId]/availability
│     │     └─ blocks/page.tsx             /owner/arenas/[arenaId]/blocks
│     └─ bookings/
│        ├─ page.tsx                       /owner/bookings
│        └─ [bookingId]/
│           └─ page.tsx                    /owner/bookings/[bookingId]
└─ (admin)/
   ├─ layout.tsx
   └─ admin/
      ├─ page.tsx                          /admin
      ├─ payments/
      │  ├─ page.tsx                       /admin/payments
      │  └─ [paymentId]/
      │     └─ page.tsx                    /admin/payments/[paymentId]
      ├─ arenas/
      │  └─ page.tsx                       /admin/arenas
      ├─ users/
      │  ├─ page.tsx                       /admin/users
      │  └─ [userId]/
      │     └─ page.tsx                    /admin/users/[userId]
      ├─ bookings/
      │  ├─ page.tsx                       /admin/bookings
      │  └─ [bookingId]/
      │     └─ page.tsx                    /admin/bookings/[bookingId]
      └─ audit-events/
         └─ page.tsx                       /admin/audit-events
```

### 2.3 Access matrix

| Route area | Anonymous | Customer | Owner | Admin |
| ---------- | --------- | -------- | ----- | ----- |
| `/`, `/arenas`, `/arenas/[arenaId]` | Read | Read | Read | Read |
| `/payment/return/*` | Generic status only | Own booking status | Own booking status | Generic status only |
| `/sign-in`, `/sign-up` | Yes | Redirect | Redirect | Redirect |
| `/book/[arenaId]`, `/bookings` | Redirect to sign-in | Yes | Only with `customer` role | Only with `customer` role |
| `/account` | Redirect to sign-in | Yes | Yes | Yes |
| `/owner/*` | Redirect to sign-in | Forbidden | Yes | Forbidden |
| `/admin/*` | Redirect to sign-in | Forbidden | Forbidden | Yes |

A forbidden response is a rendered state with a link to the visitor's own landing page, not a redirect loop. The API remains the final authority; a forged navigation attempt produces `403` or `404` from the API and is rendered as such.

### 2.4 Route conventions

- Dynamic segments are opaque identifiers. The UI never parses, sorts, or constructs meaning from them.
- `searchParams` are validated on every page. Invalid display filters fall back to the documented default with a visible notice; an invalid cursor resets to the first page.
- No catch-all routes, no optional catch-all routes, and no route that merely forwards to another route.
- Feature names are lowercase and kebab-case. Tabs are routes, not query parameters, so each owner arena section is directly linkable.
- The locale is not in the path. The MVP is English-only.
- Trailing slashes are disabled.

## 3. Layouts and navigation

### 3.1 Layout hierarchy

```text
Root layout (html, body, fonts, tokens, skip link, toast region)
├─ (public) layout      header + footer
├─ (auth) layout        centred card, no product navigation
├─ (customer) layout    product header + account menu
├─ (account) layout     product header + account menu
├─ (owner) layout       sidebar + top bar + arena sub-navigation
└─ (admin) layout       sidebar + top bar + breadcrumbs
```

### 3.2 Layout responsibilities

| Layout | Responsibilities | Must not |
| ------ | ---------------- | -------- |
| Root | Document metadata, font loading, CSS tokens, skip link, global toast region | Fetch user data or decide access |
| Public | Header, footer, catalog navigation, session-aware sign-in or account link | Guard routes |
| Auth | Centred card, link back to public site, redirect already-signed-in users | Render product navigation |
| Customer | Fetch `/me`, redirect on `401`, render header and account menu, require `customer` role for booking routes | Hide a page and rely on that as authorization |
| Account | Fetch `/me`, redirect on `401` | Require the customer role |
| Owner | Fetch `/me`, require `owner`, render sidebar, arena switcher, breadcrumbs | Fetch arena data for the page body |
| Admin | Fetch `/me`, require `admin`, render sidebar, breadcrumbs, environment label in non-production | Expose customer-facing navigation as if the admin were a customer |

The owner and admin layouts use React `cache()` so the layout and page share one `/me` read per request.

### 3.3 Navigation by role

| Shell | Primary navigation | Secondary |
| ----- | ------------------ | --------- |
| Public header | Browse arenas, sign in | Account menu when signed in |
| Customer header | My bookings, browse arenas | Account, sign out |
| Owner sidebar | Dashboard, Arenas, Bookings | Arena sub-navigation: Overview, Details, Schedule, Pricing, Availability, Blocks |
| Admin sidebar | Payments, Arenas, Users, Bookings, Audit | Sign out, environment badge |

Admin navigation labels the payment list as the exception queue by default (`status=unmatched`). There is no badge count because the list response exposes `hasMore`, not a total.

### 3.4 Page header and breadcrumbs

- Every page renders one `h1` through a shared `PageHeader` with optional description and actions.
- Owner arena pages render breadcrumbs: Owner / Arenas / Arena name / Section.
- Admin detail pages render breadcrumbs: Admin / Section / Identifier.
- Breadcrumb links are real links, not JavaScript handlers.
- The current page is the last crumb and is not a link.

### 3.5 Responsive shells

- Public and customer headers collapse to a menu button below `md`.
- Owner and admin sidebars are persistent from `lg`; below `lg` they become a modal drawer with a focus trap.
- The drawer closes on route change and on `Escape`, and returns focus to the trigger.
- The owner arena sub-navigation becomes a horizontal scroll strip below `lg`, with the active section visible.

## 4. Component organisation

### 4.1 Directory layout

```text
turvo-web/
├─ app/                         routes only; no reusable components
├─ components/
│  ├─ ui/                       shadcn/ui primitives, vendored
│  ├─ layout/                   shells, headers, sidebars, breadcrumbs
│  ├─ shared/                   app-wide compositions
│  ├─ forms/                    form primitives and dialog patterns
│  ├─ catalog/                  arena discovery
│  ├─ availability/             calendars, slot grid, legend
│  ├─ booking/                  booking review, summary, status, payment
│  ├─ owner/                    arena, schedule, pricing, block components
│  └─ admin/                    exception, user, audit components
├─ lib/
│  ├─ api/                      transport, server client, browser client, domains
│  ├─ auth/                     session read helpers and return-path validation
│  ├─ validation/               form and search-parameter schemas
│  ├─ format/                   money, date, time zone, duration
│  └─ config/                   environment parsing and constants
├─ types/                       domain types mirroring docs/06 §2
├─ hooks/                       client-only hooks
└─ styles/                      tokens and Tailwind layer configuration
```

### 4.2 Layering rules

| Layer | May import | Must not import |
| ----- | ---------- | --------------- |
| `components/ui` | React, class utilities, design tokens | Anything from `app`, `lib`, or feature folders |
| `components/shared` | `ui`, `lib/format`, `types` | `lib/api`, feature folders, `app` |
| `components/forms` | `ui`, `shared`, `lib/validation` | Domain API modules |
| Feature components | `ui`, `shared`, `forms`, `lib/api` (browser), `lib/format`, `types` | Other feature folders |
| Route files | Feature components, server API client, `lib/auth` | Browser API client directly |
| `lib/api` | `types`, `lib/config`, `lib/format` | Components, `app` |

Cross-feature composition happens in a route file or in `components/shared`. A booking component does not import an owner component.

### 4.3 File conventions

- Server components have no directive. Client components declare `"use client"` at the top of the smallest interactive file.
- Server-only modules are named `*.server.ts` and are imported only by route files and layouts. A lint boundary enforces this; the optional `server-only` guard package may be added at scaffold time.
- Browser-only modules are named `*.client.ts`.
- One exported component per file, named after the file.
- Imports use the `@/` alias configured by the scaffold, for example `@/components/shared/page-header`.
- Props are explicit, readonly, and serializable across the server/client boundary.
- No default exports except Next.js route files, layouts, and error boundaries, which require them.

### 4.4 Reusable versus feature-specific

| Component | Type | Location | Consumers |
| --------- | ---- | -------- | --------- |
| `Button`, `Input`, `Select`, `Dialog`, `Tabs`, `Table` | Reusable primitive | `components/ui` | Every feature |
| `AppShell` | Reusable layout | `components/layout` | Customer, account, owner, admin |
| `PublicHeader`, `PublicFooter` | Reusable layout | `components/layout` | Public pages |
| `SidebarNav`, `MobileNav`, `Breadcrumbs` | Reusable layout | `components/layout` | Owner, admin |
| `PageHeader` | Reusable | `components/shared` | Every page |
| `SectionCard` | Reusable | `components/shared` | Every detail and form page |
| `DataTable` | Reusable | `components/shared` | Owner and admin lists |
| `CursorPagination` | Reusable | `components/shared` | Every paginated list |
| `FilterBar` | Reusable | `components/shared` | Catalog, owner and admin lists |
| `EmptyState`, `ErrorState`, `ForbiddenState` | Reusable | `components/shared` | Every surface |
| `StatusBadge` | Reusable | `components/shared` | Arena, booking, payment, block, user |
| `Money`, `DateTime`, `LocalDate`, `Duration` | Reusable | `components/shared` | Every surface that shows money or time |
| `DefinitionList` | Reusable | `components/shared` | Detail pages |
| `RequestIdNotice` | Reusable | `components/shared` | Error states |
| `Form`, `FormField`, `FormErrorSummary`, `SubmitButton` | Reusable form | `components/forms` | Every form |
| `ConfirmDialog`, `ReasonDialog` | Reusable form | `components/forms` | Destructive and audited actions |
| `UnsavedChangesGuard` | Reusable form | `components/forms` | Long owner forms |
| `ArenaCard` | Feature | `components/catalog` | Home, catalog |
| `ArenaFilters` | Feature | `components/catalog` | Catalog |
| `ArenaSummary` | Feature | `components/catalog` | Arena detail, booking review, owner overview |
| `AvailabilityCalendar` | Feature | `components/availability` | Arena detail, booking review, owner availability |
| `SlotGrid` | Feature | `components/availability` | Availability surfaces |
| `SlotLegend` | Feature | `components/availability` | Availability surfaces |
| `BookingSummary` | Feature | `components/booking` | Booking review, customer detail, owner detail |
| `PriceBreakdown` | Feature | `components/booking` | Booking review, customer detail, owner detail |
| `BookingStatusTimeline` | Feature | `components/booking` | Customer and owner booking detail |
| `HoldCountdown` | Feature | `components/booking` | Booking review, customer detail |
| `PaymentAttemptList` | Feature | `components/booking` | Customer, owner, admin booking detail |
| `PayNowButton` | Feature | `components/booking` | Booking review, customer detail |
| `ArenaForm` | Feature | `components/owner` | Create and edit arena |
| `ScheduleEditor` | Feature | `components/owner` | Schedule page |
| `PricingForm` | Feature | `components/owner` | Pricing page |
| `PublishChecklist` | Feature | `components/owner` | Arena overview |
| `BlockManager` | Feature | `components/owner` | Blocks page |
| `PaymentExceptionTable` | Feature | `components/admin` | Admin payments |
| `RevalidatePaymentDialog` | Feature | `components/admin` | Admin payment detail |
| `UserRoleEditor` | Feature | `components/admin` | Admin user detail |
| `UserStatusDialog` | Feature | `components/admin` | Admin user detail |
| `AuditEventTable` | Feature | `components/admin` | Admin audit |

## 5. Shared UI system

### 5.1 shadcn/ui usage

- Primitives are generated into `components/ui` and treated as vendored source. They are updated through the CLI, not hand-forked.
- Variants are defined once per primitive. Feature code selects a variant; it does not add ad-hoc class overrides for the same intent.
- `Dialog`, `Sheet`, `Tabs`, `Select`, `Table`, `Form`, `Toast`, and `Skeleton` cover the interactive needs of this design.
- A new primitive requires a demonstrated need and follows the dependency rule in `AGENTS.md` §13.

### 5.2 Design tokens

| Token group | Use | Rule |
| ----------- | --- | ---- |
| Colour | Surface, text, border, accent, destructive, success, warning, muted | Semantic names only; no raw palette values in feature code |
| Typography | Display, heading, body, caption, numeric | One scale; tabular numerals for money and times |
| Spacing | 4 px base scale | Layout gaps use the scale, not arbitrary values |
| Radius and elevation | Cards, dialogs, inputs | Consistent per surface; no per-page overrides |
| Motion | Enter, exit, countdown | Respect `prefers-reduced-motion` |

The MVP ships a light theme only. Tokens are structured so a dark theme can be added later without rewriting components, but no theme toggle is rendered.

### 5.3 Shared component responsibilities

| Component | Responsibility | Key rules |
| --------- | -------------- | --------- |
| `DataTable` | Render rows with a caption and column priorities | Desktop table; card list below `md`; no sorting unless the endpoint defines it |
| `CursorPagination` | Next/previous through opaque cursors | Previous uses a client-side cursor stack; direct loads offer "first page" |
| `FilterBar` | Submit filters as a GET form | No client JavaScript required; resets preserve unrelated parameters |
| `EmptyState` | Explain why a list is empty and offer the next action | Never used for errors |
| `ErrorState` | Show a safe message, request ID, and retry | Never shows stack traces or provider text |
| `ForbiddenState` | Explain a role or ownership failure | Links to the visitor's own landing page |
| `StatusBadge` | Map a domain status to label, icon, and tone | Text is always present; colour is never the only signal |
| `Money` | Format integer minor units with a currency | No arithmetic; totals come from the server |
| `DateTime` | Format an instant in the arena zone | Renders `<time>` with an explicit zone label |
| `LocalDate` | Format a local `YYYY-MM-DD` without shifting the day | Never converted through the browser's local zone |
| `Duration` | Render a start and end as a readable range | Handles same-day ranges; overnight display is blocked with `U-08` |
| `FormErrorSummary` | List field errors with links and move focus | Focus lands on the summary, then the first invalid field |
| `ReasonDialog` | Capture a required reason for an audited action | Submit stays disabled until the reason meets the length rule |
| `ConfirmDialog` | Confirm a destructive or irreversible action | Names the object and the consequence; no generic "Are you sure?" |

### 5.4 Status presentation

| Domain | Status | Label | Tone | Extra |
| ------ | ------ | ----- | ---- | ----- |
| Arena | `draft` | Draft | Neutral | Publish action available |
| Arena | `published` | Published | Positive | Unpublish action available |
| Arena | `unpublished` | Unpublished | Warning | Republish action available |
| Arena | `suspended` | Suspended | Danger | Read-only; admin reason shown when available |
| Booking | `pending_payment` | Awaiting payment | Warning | Countdown while the hold is active |
| Booking | `confirmed` | Confirmed | Positive | No action |
| Booking | `completed` | Completed | Neutral | No action |
| Booking | `expired` | Expired | Muted | Explanation and a link to book again |
| Payment | `pending` | Pending | Warning | Checkout link only while usable |
| Payment | `paid` | Paid | Positive | Amount and time |
| Payment | `failed` | Failed | Danger | Safe failure reason |
| Payment | `expired` | Expired | Muted | No action |
| Payment | `unmatched` | Needs review | Danger | Admin-only emphasis; customers see a support message |
| Block | `active` | Active | Warning | Removal action |
| Block | `removed` | Removed | Muted | Historical only |
| User | `active` | Active | Positive | Suspend action |
| User | `suspended` | Suspended | Danger | Reinstate action |

### 5.5 Money and time formatting

- Money is always integer minor units plus an ISO 4217 code. Formatting uses `Intl.NumberFormat`; no float arithmetic and no client-side fee, tax, or discount calculation.
- Times are stored and transported as UTC instants and displayed in the arena's IANA zone. The zone is labelled next to the first time on a page and in the booking summary.
- Local dates (`YYYY-MM-DD`) are formatted without constructing a `Date` in the browser's zone, so the displayed day cannot shift.
- The MVP does not add a date library. `Intl.DateTimeFormat` covers display. If a calendar library becomes necessary, it follows the dependency rule.
- A price preview on the booking review page is the sum of the server-returned slot prices, clearly labelled as a preview. The booking response replaces it with the server snapshot.

### 5.6 No media in the MVP

The arena representation in `docs/06` §2.1 contains no image, logo, or gallery field. Arena cards and detail pages therefore use a typographic header with the arena name, area, and time zone. The design does not render empty image frames, because they imply missing content rather than an absent capability.

## 6. Forms and validation

### 6.1 Ownership of validation

| Rule type | Client | Server | Notes |
| --------- | ------ | ------ | ----- |
| Required, length, format, range | Yes, for immediate feedback | Yes, authoritative | Same schema intent, separate implementations |
| Start before end, whole hours, contiguous range | Yes, to prevent invalid selection | Yes, authoritative | The server also checks schedule, blocks, and holds |
| Availability, price, publish readiness, ownership, role | No | Yes | The client never decides these |
| Unknown fields | Never constructed | Rejected with `422` | Payloads are built field by field |
| Cross-field business rules | Display only | Yes | The client may explain a rejection, not prevent it silently |

The validator library is `AD-04` and is not chosen here. The architecture requires one schema per form in `lib/validation`, a runtime adapter at the API boundary, and a field-path mapping from `422` details to form fields. Native HTML constraints mirror the schema for basic browser behaviour but are never the only check.

### 6.2 Form anatomy

1. The server component loads the current resource and passes initial values, the resource `version`, and the ETag to the client form.
2. The client form owns draft state, touched state, and the in-flight flag.
3. Submission builds an explicit payload; it never spreads a form object into the request.
4. The API client sends the required conditional or idempotency headers.
5. Success updates the local version from the response and calls `router.refresh()` so server components re-render.
6. Failure is mapped by error code, not by message text.

### 6.3 Concurrency with `If-Match`

- Owner `PATCH`, `PUT`, `DELETE`, and admin arena actions require `If-Match`.
- The form keeps the ETag from the last successful read and sends it unchanged.
- `428 PRECONDITION_REQUIRED`: fetch the latest resource once, show a notice that the form was reloaded, and require the user to review and submit again. Never auto-resubmit.
- `409 STALE_VERSION`: show a conflict dialog explaining that another change occurred. Offer "Reload latest" and keep the user's draft in memory for manual comparison. Never auto-merge.
- After success, replace the stored ETag with the one returned by the mutation.

### 6.4 Idempotency

- Required on booking creation, payment creation, owner block creation, admin role changes, and payment revalidation (`docs/06` §0.7).
- A key is generated with `crypto.randomUUID()` when the submission intent begins.
- The key stays stable across network retries and page reloads for the same payload. It is stored in `sessionStorage` under a route-and-payload fingerprint, which contains no personal data.
- A new key is generated after success, after the payload changes, or after the user explicitly starts over.
- A key is never reused with a different payload; doing so is `409 IDEMPOTENCY_CONFLICT`.
- A lost response is recovered by resubmitting with the same key, which replays the original result.

### 6.5 Error mapping in forms

| API outcome | Form behaviour |
| ----------- | -------------- |
| `422 VALIDATION_FAILED` with field details | Inline messages, summary at the top, focus the summary |
| `409 SLOT_UNAVAILABLE` | Keep the draft, show the conflicting range, link back to availability |
| `409 PRICE_CHANGED` | Show the new server total, require an explicit re-confirm; never auto-retry |
| `409 STALE_VERSION` | Conflict dialog with reload; keep the draft |
| `409 IDEMPOTENCY_CONFLICT` | Explain that the same intent was already submitted with different data; offer a fresh attempt |
| `428 PRECONDITION_REQUIRED` | Reload the resource, show a notice, require resubmission |
| `429 RATE_LIMITED` | Disable submit and show a countdown from `Retry-After` |
| `503 PAYMENT_UNAVAILABLE` | Explain that payment could not start, keep the booking pending, offer retry |
| `503 DATABASE_UNAVAILABLE` | Explain the transient failure and offer retry |
| `401`, `403` | Session or permission handling; never shown as a field error |

### 6.6 Form inventory

| Form | Screen | Endpoint | Conditional | Idempotency |
| ---- | ------ | -------- | ----------- | ----------- |
| Sign in | `/sign-in` | `POST /api/auth/sign-in/email` | — | — |
| Sign up | `/sign-up` | `POST /api/auth/sign-up/email` | — | — |
| Forgot password | `/forgot-password` | `POST /api/auth/forget-password` | — | — |
| Reset password | `/reset-password` | `POST /api/auth/reset-password` | — | — |
| Profile | `/account` | `PATCH /api/v1/me` | — | — |
| Create arena | `/owner/arenas/new` | `POST /api/v1/owner/arenas` | — | — |
| Edit arena | `/owner/arenas/[arenaId]/edit` | `PATCH /api/v1/owner/arenas/{id}` | `If-Match` | — |
| Publish arena | `/owner/arenas/[arenaId]` | `POST .../publish` | `If-Match` | — |
| Unpublish arena | `/owner/arenas/[arenaId]` | `POST .../unpublish` | `If-Match` | — |
| Weekly schedule | `/owner/arenas/[arenaId]/schedule` | `PUT .../schedule` | `If-Match` | — |
| Hourly pricing | `/owner/arenas/[arenaId]/pricing` | `PUT .../pricing` | `If-Match` | — |
| Create block | `/owner/arenas/[arenaId]/blocks` | `POST .../blocks` | — | Required |
| Remove block | `/owner/arenas/[arenaId]/blocks` | `DELETE .../blocks/{id}` | `If-Match` | — |
| Create booking | `/book/[arenaId]` | `POST /api/v1/bookings` | — | Required |
| Start or retry payment | `/bookings/[bookingId]` | `POST /api/v1/bookings/{id}/payments` | — | Required |
| Admin suspend arena | `/admin/arenas` | `POST /api/v1/admin/arenas/{id}/suspend` | `If-Match` | — |
| Admin reinstate arena | `/admin/arenas` | `POST /api/v1/admin/arenas/{id}/reinstate` | `If-Match` | — |
| Admin change role | `/admin/users/[userId]` | `POST /api/v1/admin/users/{id}/roles` | — | Required |
| Admin suspend user | `/admin/users/[userId]` | `POST /api/v1/admin/users/{id}/suspend` | — | — |
| Admin reinstate user | `/admin/users/[userId]` | `POST /api/v1/admin/users/{id}/reinstate` | — | — |
| Admin note | `/admin/users/[userId]` | `POST /api/v1/admin/users/{id}/notes` | — | — |
| Admin revalidate payment | `/admin/payments/[paymentId]` | `POST /api/v1/admin/payments/{id}/revalidate` | — | Required |
| List filters | Catalog, owner and admin lists | `GET` endpoints | — | — |

### 6.7 Form UX rules

- One primary action per form. Secondary actions are links or outline buttons.
- Submit is disabled while a request is in flight, but the values stay editable only if the API is not mid-write. For writes, the form is frozen until the response arrives.
- A failed submission keeps every value and the idempotency key.
- Destructive actions use a dialog that names the object and requires a reason where the API requires one.
- Unsaved-changes protection applies to long owner forms (arena details, schedule, pricing) and not to filters.
- Server errors are announced in an `aria-live` region and focus moves to the summary.
- No client-side authorization gate substitutes for a server check. A hidden control is usability, not security.

## 7. API communication

### 7.1 Client modules

| Module | Responsibility |
| ------ | -------------- |
| `lib/api/http.ts` | Build URLs, set headers, parse JSON, enforce timeouts, map the error envelope |
| `lib/api/server.ts` | Server-only wrapper that forwards cookies and uses the server base URL |
| `lib/api/client.ts` | Browser wrapper that uses same-origin relative URLs and includes credentials |
| `lib/api/catalog.ts` | Public arena list and detail |
| `lib/api/availability.ts` | Public and owner availability |
| `lib/api/booking.ts` | Create booking, list and read bookings, read payments |
| `lib/api/payment.ts` | Create payment attempt, admin payment reads and revalidation |
| `lib/api/owner.ts` | Arenas, schedule, pricing, blocks, owner bookings |
| `lib/api/admin.ts` | Arenas, users, roles, notes, audit, bookings |
| `lib/api/account.ts` | Current user read and profile update |

`http.ts` is the only module that knows the base URL, the error envelope, and the timeout policy. Domain modules describe endpoints and response validators.

### 7.2 Base URL and cookies

| Context | Base URL | Credentials |
| ------- | -------- | ----------- |
| Browser | Same origin, relative `/api/v1` and `/api/auth` | `credentials: "include"` |
| Server component | `API_ORIGIN` (server-only environment variable), defaulting to the public origin | Forward the incoming `Cookie` header |
| Health checks | Not used by the UI | — |

`API_ORIGIN` is server-only and never exposed through `NEXT_PUBLIC_*`. The browser never needs an absolute API URL because the deployment uses one origin (`docs/04` §1).

Server reads forward the cookie and use the caching policy in §7.5: public catalog reads may be revalidated briefly, while availability and authenticated reads use `cache: "no-store"`. They do not forward the `Host` header.

### 7.3 Boundary validation

Every response is treated as `unknown` and parsed through a validator before it becomes a domain type. A validation failure is a contract defect, not a user error:

- The page renders an error state with the request ID.
- The event is logged without the response body.
- The UI never casts the payload with `as` to silence the failure.

Request bodies are constructed explicitly from typed values. Unknown fields are never sent, and the API rejects them if they appear.

### 7.4 Error model

```text
ApiResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: ApiError }

ApiError = {
  status: number
  code: string
  message: string
  details?: FieldError[]
  requestId?: string
  retryAfterSeconds?: number
}
```

The UI branches on `code` and `status`, never on `message` text. `requestId` is displayed in error states so support can correlate a report with server logs. Provider payloads, driver messages, and stack traces are never rendered.

### 7.5 Caching policy

| Read | Cache | Reason |
| ---- | ----- | ------ |
| Public catalog and arena detail | `revalidate: 30` | Published data changes infrequently; a short window is acceptable |
| Public availability | `no-store` | Holds and bookings change continuously |
| Owner availability | `no-store` | Includes holds and bookings |
| `/me` | `no-store`, deduplicated per request with React `cache()` | Session can change or be revoked |
| Customer bookings and payment attempts | `no-store` | Status changes after payment |
| Owner and admin lists | `no-store` | Operational data |
| Audit events | `no-store` | Append-only and time-sensitive |
| Static assets | Immutable, content-hashed | Standard Next.js behaviour |

Tag-based revalidation is not used because the API cannot notify the web app when an arena is published or a booking changes. Time-based revalidation is limited to public catalog reads, which are safe to show slightly stale.

### 7.6 Pagination

- All lists use cursor pagination with the contract's default and maximum limits.
- The URL carries the current cursor so a page is shareable.
- Previous-page navigation uses a cursor stack held in component state and mirrored in `sessionStorage` for the current route and filter set.
- A direct load shows "first page" rather than a broken previous link.
- Changing a filter resets the stack and the cursor.
- The UI never requests more than 100 rows and never concatenates pages into an unbounded list.

### 7.7 Timeouts and retries

| Operation | Timeout | Automatic retry |
| --------- | ------- | --------------- |
| Server read | 10 seconds | None; the error boundary offers a retry |
| Browser read | 10 seconds | One retry on a network error, with jitter |
| Mutation | 20 seconds | None; the user retries with the same idempotency key |
| Payment session creation | 20 seconds | None; retry is an explicit action |

Automatic retries never change the payload or the key. `429` responses are never retried automatically; the UI honours `Retry-After`.

### 7.8 Types and contract drift

- `types/` mirrors the canonical shapes in `docs/06` §2. Types are hand-written because no OpenAPI document exists.
- Each domain module pairs a type with a validator. A missing or renamed field fails at the boundary, not deep in a component.
- When the contract changes, the type, validator, and affected screens change together.
- A generated client is reconsidered only after an OpenAPI document is approved.

### 7.9 Server reads versus browser mutations

| Operation | Origin | Why |
| --------- | ------ | --- |
| Catalog, availability, lists, details, session | Server component | Fast first paint, no client data waterfall |
| Sign in, sign up, sign out | Browser | Better Auth client and cookie handling |
| Booking creation, payment start | Browser | Origin-checked mutation, explicit idempotency key |
| Owner and admin writes | Browser | Origin-checked mutation, explicit conditional headers |
| Payment return status | Server component | Reads the authoritative booking state |

## 8. Server and client boundaries

### 8.1 Boundary matrix

| Component or route | Boundary | Initial data from | Interaction |
| ------------------ | -------- | ----------------- | ----------- |
| Public header | Server, with a client account menu | `/me` when a cookie exists | Sign out |
| Catalog page | Server | `GET /arenas` | Filter form navigates |
| Arena detail | Server | `GET /arenas/{id}` | Slot selection navigates to booking review |
| Availability calendar | Client island | Server-fetched initial range | Date change fetches availability, slot selection |
| Booking review | Server shell plus client confirm | Availability recheck | Confirm creates the booking |
| Hold countdown | Client | `holdExpiresAt` | Displays remaining time, refreshes at zero |
| Pay now | Client | Booking ID and current status | Creates an attempt, redirects to checkout |
| Booking list | Server | `GET /bookings` | Pagination links |
| Booking detail | Server plus client countdown and pay | `GET /bookings/{id}`, `GET .../payments` | Retry payment |
| Account form | Client | `GET /me` | `PATCH /me` |
| Owner lists | Server | Owner list endpoints | Pagination and filters |
| Arena form | Client | `GET /owner/arenas/{id}` | `PATCH` with `If-Match` |
| Schedule editor | Client | `GET .../schedule` | `PUT` with `If-Match` |
| Pricing form | Client | `GET .../pricing` | `PUT` with `If-Match` |
| Block manager | Server list plus client dialogs | `GET .../blocks` | Create and remove |
| Admin tables | Server | Admin list endpoints | Filters and pagination |
| Admin actions | Client dialogs | Row data | Reason capture and mutation |
| Payment return | Server | `GET /bookings/{id}` when authorized | None |
| Error boundary | Client | Next.js error object | Reset or navigate |

### 8.2 Client island rules

- Declare `"use client"` at the smallest file that needs state, effects, or event handlers.
- Do not fetch first-paint data in `useEffect`; the server provides it.
- Fetch on the client only for user-driven changes that cannot be expressed as navigation, such as changing the availability date range.
- Pass identifiers and plain data, never functions, class instances, or large object graphs.
- Do not pass the whole session object to a client component. Pass the display fields it needs.
- No secret, token, or privileged value is ever passed to a client component.

### 8.3 Session handling

- Layouts call `GET /api/v1/me` through the server client and pass a minimal `SessionUser` to navigation.
- `401` redirects to `/sign-in?returnTo=<path>`. `returnTo` is accepted only when it is a relative path beginning with a single `/`, never `//` or an absolute URL.
- `403 ACCOUNT_SUSPENDED` clears the client session, shows a suspended-account page, and offers no retry.
- A missing role renders `ForbiddenState` with a link to the visitor's landing page.
- Sign-out calls Better Auth, then replaces the route and refreshes so server components drop the session.

## 9. State management

### 9.1 State categories

| State | Owner | Lifetime | Example |
| ----- | ----- | -------- | ------- |
| Server data | API, read by server components | Request | Arena, booking, payment attempt |
| URL state | Router | Navigation history | Location filter, date range, cursor, tab route |
| Session display | Server layout | Request | Name, roles, status |
| Local UI state | Client island | Component lifetime | Open dialog, selected slot, menu |
| Form draft | Client island | Until submit or leave | Arena details, schedule windows |
| Hold countdown | Client island, derived from server time | Until expiry | Remaining hold time |
| Cursor history | Client, mirrored in `sessionStorage` | Tab session | Previous-page stack |
| Idempotency key | Client, mirrored in `sessionStorage` | Until success or payload change | Booking creation key |

### 9.2 URL as state

- Filters, date ranges, and cursors are search parameters.
- A filter form uses `method="get"` so it works before hydration and produces a shareable URL.
- Changing a filter resets the cursor and the cursor stack.
- The URL never contains a price, availability claim, or booking status used as truth. Those are always re-read.
- The booking review URL may carry `startAt` and `endAt` as UTC instants. They describe the requested range, not its availability.

### 9.3 Hold countdown

- The server returns `holdExpiresAt`; the client derives the remaining time.
- The client computes an offset from the response `Date` header when it is available, so a skewed device clock does not display a wildly wrong remaining time. Otherwise the local clock is used and the display is labelled approximate.
- At zero, the client refetches the booking. It never releases inventory, extends a hold, or marks anything expired locally.
- The countdown is display-only. The server decides expiry at settlement and read time.
- Multi-tab staleness is handled by refetching on `visibilitychange`. No cross-tab synchronization library is used.

### 9.4 Invalidation after mutation

- A successful mutation returns the updated resource. The form updates its local copy and version from that response.
- The route then calls `router.refresh()` so server components re-read the API.
- There is no client cache to invalidate and no manual cache mutation.
- Booking creation navigates directly to the booking detail; the server read is already fresh.
- A payment return page always reads fresh state and is never cached.

### 9.5 No global store

The MVP does not add Redux, Zustand, Jotai, MobX, or a client query cache. The server is the cache. If a cross-tree client state need appears, it is solved with a feature-scoped React context first, and a library only with justification and approval.

### 9.6 Optimistic updates

None for booking, payment, owner, or admin mutations. The only optimistic behaviour permitted is local UI state such as opening a dialog or highlighting a selected slot before navigation. Every persisted state change waits for the server.

## 10. Loading, empty, and error states

### 10.1 File conventions

| File | Scope | Behaviour |
| ---- | ----- | --------- |
| `loading.tsx` | Route segment | Layout-matched skeleton, not a full-page spinner |
| `error.tsx` | Route segment | Client boundary with safe message, request ID, retry, and home link |
| `not-found.tsx` | Route segment and global | Explains the missing resource and offers the nearest useful link |
| `Suspense` | Slow region | Streams a skeleton while the shell stays interactive |
| `EmptyState` | List or section | Explains why it is empty and offers the next action |
| `ForbiddenState` | Guarded layout | Explains the role or ownership failure |

### 10.2 Screen state matrix

| Screen type | Loading | Empty | Error |
| ----------- | ------- | ----- | ----- |
| Catalog | Card grid skeleton | "No arenas match these filters" with a reset action | Inline error card with retry; header and filters remain |
| Arena detail | Detail skeleton plus availability skeleton | Availability: "No slots in this range" with a date change action | Details render; availability shows an inline error and retry |
| Booking review | Summary skeleton | Not applicable; an invalid range returns to the arena page | Conflict, price change, or validation state in place |
| Booking list | Row skeleton | "You have no bookings yet" with a browse link | Page error with retry |
| Booking detail | Detail skeleton | Not applicable | `404` page for unknown or foreign booking; payment error inline |
| Owner dashboard | Section skeletons | "Create your first arena" | Section-level error; other sections remain |
| Owner arena list | Row skeleton | "No arenas yet" with a create action | Page error with retry |
| Owner editor | Form skeleton | Not applicable | Field errors, conflict dialog, or page error |
| Owner bookings | Row skeleton | "No bookings for this arena yet" | Page error with retry |
| Admin list | Table skeleton | "No records match these filters" with a reset action | Page error with retry |
| Admin detail | Detail skeleton | Not applicable | `404` page or inline action error |
| Audit list | Table skeleton | "No audit events in this range" | Page error with retry |

### 10.3 Error code to UI mapping

| Code | Status | UI behaviour |
| ---- | ------ | ------------ |
| `UNAUTHENTICATED` | 401 | Redirect to sign-in with a validated `returnTo` |
| `FORBIDDEN` | 403 | Forbidden state with the visitor's landing link |
| `ACCOUNT_SUSPENDED` | 403 | Suspended-account page; the sign-out action clears the cookie |
| `NOT_FOUND` | 404 | Render the segment's not-found page |
| `VALIDATION_FAILED` | 422 | Field errors and a summary; focus the summary |
| `SLOT_UNAVAILABLE` | 409 | Conflict banner, reload availability, keep the draft |
| `PRICE_CHANGED` | 409 | Show the new server total and require explicit re-confirmation |
| `INVALID_STATE_TRANSITION` | 409 | Refetch and explain the current state; no blind retry |
| `IDEMPOTENCY_CONFLICT` | 409 | Explain the duplicate intent and offer a fresh attempt |
| `STALE_VERSION` | 409 | Conflict dialog with reload; keep the draft |
| `PRECONDITION_REQUIRED` | 428 | Reload once, show a notice, require resubmission |
| `RATE_LIMITED` | 429 | Disable the action and count down from `Retry-After` |
| `PAYMENT_UNAVAILABLE` | 503 | Explain that payment could not start; keep the booking pending |
| `DATABASE_UNAVAILABLE` | 503 | Transient-failure message with retry |
| `METHOD_NOT_ALLOWED` | 405 | Treat as a defect; generic error state with request ID |
| `PAYLOAD_TOO_LARGE` | 413 | Treat as a defect; generic error state |
| `UNSUPPORTED_MEDIA_TYPE` | 415 | Treat as a defect; generic error state |
| `INTERNAL_ERROR` | 500 | Generic error state with request ID; no details |

### 10.4 Empty versus error

- Empty means the request succeeded and the result set is empty. It offers a next action.
- Error means the request failed. It offers a retry and a request ID.
- A failed secondary region does not replace a successful primary region.
- Copy never blames the user and never exposes internal codes as the primary message.

### 10.5 404 and 403

- An API `404` for an arena, booking, payment, or user renders the segment's not-found page. Foreign resources also return `404`, so the UI does not reveal whether an identifier exists.
- A role failure renders a forbidden state in place of the page body, inside the correct shell, with a link to the visitor's own area.
- Neither state retries automatically, because the outcome will not change.

## 11. Responsive design and accessibility

### 11.1 Breakpoints

| Name | Width | Primary layout |
| ---- | ----- | -------------- |
| Base | Below 640 px | Single column, drawer navigation, card lists, sticky action bar |
| `sm` | 640 px | Two-column forms and card grids |
| `md` | 768 px | Tables become usable, filters inline, two-column detail |
| `lg` | 1024 px | Persistent owner and admin sidebars, week calendar |
| `xl` | 1280 px | Maximum content width, three-column catalog grid |

### 11.2 Layout rules

- Content max width is 1280 px; reading text is capped near 720 px.
- Admin tables may use the full content width with an explicit horizontal scroll container.
- Page padding is 16 px on mobile, 24 px on tablet, and 32 px on desktop.
- The primary booking action is a sticky bottom bar on mobile, with the total and a single continue button; it respects the safe-area inset.
- Dialogs become full-height sheets on mobile and centred dialogs from `sm`.
- No layout depends on hover. Every hover affordance has a focus and touch equivalent.

### 11.3 Component adaptations

| Component | Mobile | Desktop |
| --------- | ------ | ------- |
| Public and customer navigation | Menu button and sheet | Inline links and account menu |
| Owner and admin navigation | Modal drawer | Persistent sidebar |
| Arena sub-navigation | Horizontal scroll strip | Vertical section list |
| Catalog | Single column cards | Two or three columns |
| Filters | Collapsible panel with an apply action | Inline row |
| Data table | Card list with priority fields | Table with column priorities |
| Slot grid | Two or three columns | Four to six columns |
| Availability calendar | Day list with a date switcher | Week grid |
| Forms | Single column, labels above | Two columns for short paired fields |
| Dialogs | Full-height sheet | Centred dialog |
| Pagination | Previous and next buttons | Previous, next, and page context |

### 11.4 Accessibility

Target: WCAG 2.1 AA for customer and owner flows (`NFR-A11Y-01`), applied to admin as well.

- One `h1` per page, semantic landmarks, and a skip link to the main content.
- Focus is visible and moves to the page heading after navigation, or to the error summary after a failed submission.
- The slot grid supports arrow keys, `Home`, `End`, `Enter`, and `Space`. Unavailable slots are disabled and explain why in text.
- Status is never conveyed by colour alone. Every badge has text and an icon.
- The hold countdown uses `aria-live="polite"` and announces at coarse milestones, not every second. Reduced motion disables animation.
- Form fields have persistent labels, `aria-invalid`, and `aria-describedby` linking to the error text.
- Tables have captions and column headers with `scope`. Responsive card lists preserve the same labels.
- Touch targets are at least 44 by 44 px.
- Text contrast meets 4.5:1 for body text and 3:1 for large text and UI boundaries.
- The layout remains usable at 200% zoom and in a 320 px viewport.
- Error messages and status changes are announced without stealing focus.

### 11.5 Performance

- Target LCP under 2.5 s on a mid-tier mobile connection (`NFR-PERF-02`).
- Above-the-fold content is server-rendered; availability streams rather than blocking the arena details.
- Client JavaScript is limited to islands. No client data-fetching library and no global store are shipped.
- Public catalog links prefetch. Admin and owner tables do not prefetch every row.
- Fonts are loaded through `next/font` with subsetting and `font-display: swap`.
- There are no images in the MVP. If media is approved later, it uses `next/image` with explicit dimensions.
- Web Vitals are measured once a reporting tool is approved; the design does not add one.

## 12. Screen inventory

### 12.1 Screens

| ID | Route | Actor | Rendering | Endpoints | Key states | Flow |
| -- | ----- | ----- | --------- | --------- | ---------- | ---- |
| S-01 | `/` | Public | Server | `GET /arenas` | Loading, empty, error | F-02 entry |
| S-02 | `/arenas` | Public | Server | `GET /arenas` | Loading, empty, error, filtered | F-02 |
| S-03 | `/arenas/[arenaId]` | Public | Server plus client availability | `GET /arenas/{id}`, `GET /arenas/{id}/availability` | Loading, not found, availability empty or error, slot selected | F-02 |
| S-04 | `/book/[arenaId]` | Customer | Server shell plus client confirm | `GET /arenas/{id}`, `GET /arenas/{id}/availability`, `POST /bookings` | Loading, invalid range, conflict, price change, pending, provider error | F-02 |
| S-05 | `/sign-in` | Public | Server shell plus client form | `POST /api/auth/sign-in/email` | Invalid credentials, rate limited, suspended | All |
| S-06 | `/sign-up` | Public | Server shell plus client form | `POST /api/auth/sign-up/email` | Validation, duplicate, rate limited, verification required | All |
| S-07 | `/forgot-password` | Public | Server shell plus client form | `POST /api/auth/forget-password` | Conditional on `AD-14`; neutral response | All |
| S-08 | `/reset-password` | Public | Server shell plus client form | `POST /api/auth/reset-password` | Conditional on `AD-14`; invalid or expired token | All |
| S-09 | `/verify-email` | Public | Server | `GET /api/auth/verify-email` | Conditional on `AD-14`; verified, invalid, expired | All |
| S-10 | `/payment/return/success` | Public or customer | Server | `GET /bookings/{id}` when authorized | Confirmed, still pending, generic when anonymous | F-03 |
| S-11 | `/payment/return/fail` | Public or customer | Server | `GET /bookings/{id}` when authorized | Pending with retry, expired, generic | F-03, F-04 |
| S-12 | `/payment/return/cancel` | Public or customer | Server | `GET /bookings/{id}` when authorized | Informational only; no state change | F-03 |
| S-13 | `/bookings` | Customer | Server | `GET /bookings` | Loading, empty, error, status filter | F-02, F-03 |
| S-14 | `/bookings/[bookingId]` | Customer | Server plus client countdown and pay | `GET /bookings/{id}`, `GET /bookings/{id}/payments`, `POST /bookings/{id}/payments` | Pending, confirmed, expired, completed, payment error | F-02–F-05 |
| S-15 | `/account` | Authenticated | Server shell plus client form | `GET /me`, `PATCH /me` | Loading, validation, success | FR-AUTH-04 |
| S-16 | `/owner` | Owner | Server | `GET /owner/arenas`, `GET /owner/bookings` | Loading, empty, section error | F-01, F-07 |
| S-17 | `/owner/arenas` | Owner | Server | `GET /owner/arenas` | Loading, empty, error, status filter | F-01 |
| S-18 | `/owner/arenas/new` | Owner | Server shell plus client form | `POST /owner/arenas` | Validation, success navigation | F-01 |
| S-19 | `/owner/arenas/[arenaId]` | Owner | Server plus client actions | `GET /owner/arenas/{id}`, `GET .../schedule`, `GET .../pricing`, `POST .../publish`, `POST .../unpublish` | Draft readiness, published, unpublished, suspended, conflict | F-01 |
| S-20 | `/owner/arenas/[arenaId]/edit` | Owner | Server shell plus client form | `GET /owner/arenas/{id}`, `PATCH .../arenas/{id}` | Validation, stale version, success | F-01 |
| S-21 | `/owner/arenas/[arenaId]/schedule` | Owner | Server shell plus client editor | `GET .../schedule`, `PUT .../schedule` | Empty schedule, validation, stale version, success | F-01 |
| S-22 | `/owner/arenas/[arenaId]/pricing` | Owner | Server shell plus client form | `GET .../pricing`, `PUT .../pricing` | Missing pricing, validation, currency locked, stale version | F-01 |
| S-23 | `/owner/arenas/[arenaId]/availability` | Owner | Server plus client calendar | `GET /owner/arenas/{id}/availability` | Loading, empty range, held, booked, blocked, outside hours | F-01, F-07 |
| S-24 | `/owner/arenas/[arenaId]/blocks` | Owner | Server list plus client dialogs | `GET .../blocks`, `POST .../blocks`, `DELETE .../blocks/{id}` | Loading, empty, conflict, stale version | F-07 |
| S-25 | `/owner/bookings` | Owner | Server | `GET /owner/bookings` | Loading, empty, error, arena and status filters | F-01, F-03 |
| S-26 | `/owner/bookings/[bookingId]` | Owner | Server plus client payment read | `GET /owner/bookings/{id}`, `GET /bookings/{id}/payments` | Pending, confirmed, expired, completed, unmatched | F-01, F-03, F-05 |
| S-27 | `/admin` | Admin | Server | None | Navigation hub only | F-08 |
| S-28 | `/admin/payments` | Admin | Server | `GET /admin/payments` | Loading, empty, error, default unmatched filter | F-05, F-08 |
| S-29 | `/admin/payments/[paymentId]` | Admin | Server plus client revalidate | `GET /admin/payments/{id}`, `POST .../revalidate` | Loading, terminal state, pending validation, error | F-08 |
| S-30 | `/admin/arenas` | Admin | Server plus client actions | `GET /admin/arenas`, `POST .../suspend`, `POST .../reinstate` | Loading, empty, error, stale version, reason required | FR-CAT-04 |
| S-31 | `/admin/users` | Admin | Server | `GET /admin/users` | Loading, empty, error, role and status filters | FR-ADM-01 |
| S-32 | `/admin/users/[userId]` | Admin | Server plus client actions | `GET /admin/users/{id}`, `POST .../roles`, `POST .../suspend`, `POST .../reinstate`, `POST .../notes` | Loading, last-admin protection, note count, action error | FR-ADM-02–FR-ADM-04 |
| S-33 | `/admin/bookings` | Admin | Server | `GET /admin/bookings` | Loading, empty, error, filters | FR-ADM-01 |
| S-34 | `/admin/bookings/[bookingId]` | Admin | Server plus client payment read | `GET /admin/bookings/{id}`, `GET /bookings/{id}/payments` | Loading, not found, payment summary | F-08 |
| S-35 | `/admin/audit-events` | Admin | Server | `GET /admin/audit-events` | Loading, empty, error, filters | FR-ADM-03 |
| S-36 | Not found | Any | Server | — | Global and segment-level | — |
| S-37 | Error | Any | Client boundary | — | Safe message, request ID, retry | — |
| S-38 | Forbidden | Any guarded | Server | — | Role or ownership explanation | — |

### 12.2 Screens deliberately not created

| Screen | Reason |
| ------ | ------ |
| Owner booking creation | Blocked on `U-05`; `docs/06` §5.6 must not ship |
| Booking cancellation | Out of scope (`C12`) |
| Refund request or status | Out of scope (`BR-CAN-02`) |
| Reschedule booking | `U-12` unresolved |
| Review submission or list | Out of scope (PRD §8.2) |
| Guest checkout | `O9` unresolved |
| Map or geospatial search | `O10` unresolved |
| Notification settings | No endpoint |
| Admin arena detail | No `GET /admin/arenas/{arenaId}` endpoint; see §16.1 |
| Admin analytics dashboard | No aggregate endpoint |
| User or owner onboarding wizard | `A2` is an assumption, not an approved flow |

## 13. Endpoint coverage

### 13.1 Consumed by the UI

| Endpoint group | Screens |
| -------------- | ------- |
| `GET /me`, `PATCH /me` | S-15, all guarded layouts |
| `GET /arenas`, `GET /arenas/{id}` | S-01, S-02, S-03, S-04 |
| `POST /owner/arenas` | S-18 |
| `GET /owner/arenas`, `GET /owner/arenas/{id}` | S-16, S-17, S-19, S-20 |
| `PATCH /owner/arenas/{id}` | S-20 |
| `POST /owner/arenas/{id}/publish`, `unpublish` | S-19 |
| `GET /owner/arenas/{id}/pricing`, `PUT` | S-19, S-22 |
| `GET /owner/arenas/{id}/schedule`, `PUT` | S-19, S-21 |
| `GET /arenas/{id}/availability` | S-03, S-04 |
| `GET /owner/arenas/{id}/availability` | S-23 |
| `GET /owner/arenas/{id}/blocks`, `POST`, `DELETE` | S-24 |
| `POST /bookings` | S-04 |
| `GET /bookings`, `GET /bookings/{id}` | S-13, S-14, S-10, S-11, S-12 |
| `GET /bookings/{id}/payments` | S-14, S-26, S-34 |
| `POST /bookings/{id}/payments` | S-14 |
| `GET /owner/bookings`, `GET /owner/bookings/{id}` | S-16, S-25, S-26 |
| `GET /admin/payments`, `GET /admin/payments/{id}`, `POST .../revalidate` | S-28, S-29 |
| `GET /admin/arenas`, `POST .../suspend`, `POST .../reinstate` | S-30 |
| `GET /admin/users`, `GET /admin/users/{id}`, `POST .../roles`, `POST .../suspend`, `POST .../reinstate`, `POST .../notes` | S-31, S-32 |
| `GET /admin/bookings`, `GET /admin/bookings/{id}` | S-33, S-34 |
| `GET /admin/audit-events` | S-35 |

### 13.2 Not consumed by the UI

| Endpoint | Reason |
| -------- | ------ |
| `POST /owner/bookings` | Blocked on `U-05`; no route or control |
| `POST /payments/webhooks/sslcommerz` | Provider-only; never called from a browser |
| `GET /health/live`, `GET /health/ready` | Infrastructure only |

### 13.3 Conditional on decisions

| Endpoint group | Condition |
| -------------- | --------- |
| `/api/auth/forget-password`, `/reset-password`, `/send-verification-email`, `/verify-email` | Only if `AD-14` enables reset and verification |
| Any map or media field | Only after `O10` or a media decision adds contract fields |

## 14. Security and privacy in the browser

| Concern | Rule |
| ------- | ---- |
| Session storage | The session lives in an HttpOnly cookie. The app never reads or writes it with JavaScript |
| Tokens | No access token, refresh token, or session identifier is stored in `localStorage` or `sessionStorage` |
| CSRF | Mutations are same-origin JSON requests with `credentials: include`; the API checks origin and content type |
| Server reads | Forward only the cookie and a correlation header; never forward a client-supplied identity header |
| Open redirects | `returnTo` must be a relative path starting with `/` and not `//` |
| XSS | User content is rendered as text. No `dangerouslySetInnerHTML`; a rich-text field would require sanitisation and approval first |
| Payment redirect | Only `https:` checkout URLs are followed; `javascript:`, `data:`, and malformed URLs are rejected |
| Payment returns | Query parameters are lookup hints, never status. The page reads the booking server-side and checks ownership |
| Sensitive data | Card data never reaches the app. `validationId` and provider payloads are not rendered to customers |
| Admin data | Admin views show only the safe reconciliation fields in the contract, never credentials |
| Error output | Only the safe message and request ID are shown; stack traces and provider text stay server-side |
| Indexing | Public catalog pages are indexable; booking, account, owner, admin, and payment return pages are `noindex` |
| Client logging | No PII, tokens, payment data, or full URLs with identifiers in client logs or error reports |
| Content security | A restrictive CSP, HSTS, and frame-ancestors policy are set at deployment; the app ships no inline scripts beyond framework requirements |

## 15. Observability and testing

### 15.1 Observability

- Error boundaries display the request ID from the error envelope and offer a copy action.
- Client error reporting includes the route, request ID, and error code, never the response body or form values.
- Payment return pages log only that a return was rendered, not the query string.
- Web Vitals and client error tooling are chosen at scaffold time and require approval.

### 15.2 Testing

| Layer | Coverage |
| ----- | -------- |
| Unit | Money, date, time-zone, and duration formatters; search-parameter validation; error-code mapping; status-badge mapping |
| Component | Slot grid keyboard behaviour, form error focus, countdown milestones, dialog focus trap, responsive table and card rendering |
| Integration | Server component reads with a mocked API client, `401` and `403` guards, `404` handling, cursor pagination |
| End-to-end | F-01, F-02, F-03, F-04, F-05, F-07, F-08; booking conflict, price change, hold expiry, payment return with no state change |
| Accessibility | Automated checks once tooling is approved, plus manual keyboard and screen-reader passes on the slot grid and forms |
| Responsive | 320 px, 768 px, 1024 px, and 1440 px viewports for the booking, owner, and admin flows |

F-06 (owner-created booking) has no end-to-end test until `U-05` is decided. There is no test for cancellation, refunds, reviews, or rescheduling, because those surfaces do not exist.

## 16. Contract gaps and open decisions

### 16.1 Gaps found while designing the screens

These are recorded, not resolved. They require a contract or product decision before the affected screen is final.

| ID | Gap | Impact | Suggested resolution |
| -- | --- | ------ | -------------------- |
| G-01 | No `GET /admin/arenas/{arenaId}` endpoint | Admin arena management is list-only; no detail page | Add an admin arena read endpoint or keep list-only actions |
| G-02 | No read endpoint for admin notes; user detail returns only a note count | Notes can be created but not listed | Add a paginated notes read or accept write-only notes |
| G-03 | No quote or price-preview endpoint | Booking review composes a preview from availability slots | Keep the preview explicitly non-authoritative, or add a quote endpoint |
| G-04 | Pricing response has no `hasBookings` or currency-lock indicator | The UI cannot pre-disable a currency change | Let the server reject with `422` and render the message, or add the flag |
| G-05 | Public arena shape in `docs/06` §2.1 has no price summary, while §3.1 says one is exposed | Catalog cards cannot show a price without inventing a field | Add a `priceSummary` field or keep price on availability only |
| G-06 | `GET /arenas` accepts `date`, but its filtering semantics are undefined | The catalog date filter cannot be built safely | Define the semantics or omit the filter |
| G-07 | No payment lookup by merchant transaction identifier | Payment return pages need a booking reference in the return URL | Have the API include an opaque booking reference, or render a generic page |
| G-08 | No arena media fields | No gallery, logo, or photo on cards or detail | Accept typographic presentation, or add media to the contract |
| G-09 | No aggregate or metrics endpoint | Admin home has no counts or charts | Keep `/admin` as a navigation hub |
| G-10 | `GET /admin/users/{id}` returns a note count but no note bodies | The note UI is create-only | Resolve with G-02 |

### 16.2 Open decisions affecting the frontend

| Decision | Effect on this design |
| -------- | --------------------- |
| `U-01` max duration, lead time, horizon, buffers | No client-side maximum is imposed; the server rejects and the UI explains |
| `U-02` split and overnight windows | The schedule editor allows at most one window per weekday and no overnight range |
| `U-03` owner booking outside hours | No UI; the owner booking surface is blocked with `U-05` |
| `U-04` price override limits | No UI; no override control is rendered |
| `U-05` owner booking status and payment | No route or control; the owner booking creation screen is absent |
| `U-06` completion trigger | The UI displays `completed` if returned; it offers no manual completion action |
| `U-07` DST handling | Display only; the server generates slots and decides validity |
| `U-08` cross-midnight bookings | The slot picker keeps a selection within one local day until the rule changes |
| `U-09` rate variation | The UI displays per-slot `priceMinor`; no rate table or peak labels |
| `U-10` currency, fees, taxes, rounding | The UI displays server totals; it performs no fee or tax math |
| `U-11` deposits and payment timing | One payment attempt at a time; no deposit or instalment UI |
| `U-12` rescheduling | No control or route |
| `U-13` capacity | Availability is treated as binary; no "N left" display |
| `O9` guest checkout | Booking routes require authentication |
| `O10` maps | Location is text only |
| `O11` notification channels | No notification settings |
| `O13` retention | No deletion or retention UI |
| `AD-01` package manager | No run commands are documented yet |
| `AD-04` validator library | The boundary adapter and schema locations are defined; the library is not chosen |
| `AD-14` verification and reset | Routes S-07, S-08, and S-09 are conditional and omitted if disabled |

### 16.3 Dependencies

This design proposes **no new dependency**. It uses Next.js, React, TypeScript, Tailwind CSS, and shadcn/ui from the approved stack.

Explicitly not chosen here: form library, validation library, date library, state library, data-fetching library, table library, chart library, map library, rich-text editor, and analytics SDK. Each would require the justification in `AGENTS.md` §13 and, for validation and forms, the `AD-04` decision.

## 17. Traceability

- Routing, layouts, and server-first rendering implement `docs/04` §3 and `AGENTS.md` §10.
- Strict TypeScript, boundary validation, and no `any` implement `AGENTS.md` §5 and `NFR-MNT-01`.
- Server-authoritative pricing, availability, and authorization implement `C8`, `BR-SLT-09`, `BR-PRC-02`, and `FR-AVL-02`.
- Booking and payment screens implement `FR-BOOK-01`–`FR-BOOK-09` and `FR-PAY-01`–`FR-PAY-07`.
- Payment return behaviour implements `BR-PAY-03` and `docs/07` §6.2.
- Owner arena, schedule, pricing, block, and booking screens implement `FR-CAT-01`, `FR-AVL-01`, `FR-AVL-05`, and `FR-BOOK-06`.
- Admin screens implement `FR-CAT-04`, `FR-ADM-01`–`FR-ADM-04`, and `FR-PAY-07`.
- The absence of cancellation, refund, review, reschedule, and owner booking screens implements `C12`, `BR-CAN-01`–`BR-CAN-06`, `U-05`, and `U-12`.
- Loading, empty, and error states implement `docs/04` §3 and `NFR-UX-01`.
- Accessibility and performance conventions implement `NFR-A11Y-01` and `NFR-PERF-02`.
- Time-zone display implements `NFR-TZ-01`.
- Security rules implement `NFR-SEC-01`–`NFR-SEC-04` and `docs/04` §5.3.

## 18. Next steps

1. Approve this document, or correct the route tree, layouts, and component boundaries.
2. Resolve the contract gaps in §16.1 that block a screen: G-01, G-02, G-03, G-05, G-06, and G-07.
3. Decide `AD-04` (validator) and `AD-14` (verification and reset) before the affected forms and routes are built.
4. Decide `AD-01` (package manager) and scaffold the workspace only after approval.
5. Produce `docs/05-data-model.md` and the test strategy, then reconcile the canonical types with the data model.
6. Keep `U-05` closed: no owner booking route, control, or test until the decision is recorded.
