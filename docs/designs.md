# Frontend Design Prompts

| Field     | Value |
| --------- | ----- |
| Status    | Draft for review |
| Date      | 2026-12-01 |
| Companion | `docs/08-frontend-design.md` (routes, behaviour, screens), `docs/06-api-contracts.md` (data), `docs/07-booking-payment-design.md` (booking and payment mechanics) |
| Scope     | Visual direction, design tokens, and copy-paste prompts for each screen group |
| Non-goals | No new routes, endpoints, fields, states, or features; no implementation code |

> **How this relates to `docs/08`.** `docs/08` is authoritative for routes, rendering, access, components, and states. This file adds the visual layer only. If a prompt here implies behaviour that `docs/08` does not define, the prompt is wrong.

---

## 0. How to use these prompts

1. Paste **Prompt 00** first. It establishes the visual system for every screen.
2. Paste **Prompt 01** for the shell you are designing (public, customer, owner, or admin).
3. Paste one screen prompt from §3. Each screen prompt assumes Prompt 00 and its shell are already in context.
4. Append the relevant state prompt from §4 when you need loading, empty, error, forbidden, or conflict designs.
5. Review the result against §6 before accepting it.

The prompts work with a design tool, a Figma-style generator, or a coding agent building the approved Next.js, Tailwind, and shadcn/ui stack. They describe intent, not implementation. Do not add a dependency or a new UI pattern to satisfy a prompt.

**Hard rule for every prompt:** design only what `docs/08` lists for that route. Do not add cancellation, refunds, rescheduling, reviews, guest checkout, maps, notification settings, owner-created bookings, photo galleries, analytics dashboards, or a dark theme.

---

## 1. Direction: "Court Book"

### 1.1 Concept

The product is a groundskeeper's booking ledger crossed with a court-side scoreboard. The interface is built from ruled paper, painted court lines, and hour blocks. It should feel like the place where a slot is written down and claimed, not like a generic SaaS dashboard.

The hour is the core unit. The slot grid is the recurring signature: hard-edged cells, clear hour labels, and a single floodlight-amber block marking the hour you are claiming. Arena pages are typographic because the contract has no images; the design treats that as a strength, drawing the court with lines instead of showing a stock photo.

One element carries the boldness: the **booking slip**, a ruled panel with a perforated top edge used for search and for the booking summary. Everything around it stays quiet.

### 1.2 Palette

A single light theme. The ground is chalk-white with a green cast, not cream. Text is green-black, the brand is deep turf green, and amber is reserved for the selected hour and the hold countdown.

| Token | Hex | Use | Constraint |
| ----- | --- | --- | --- |
| `paper` | `#F2F4EC` | Page ground, input fills, quiet panels | Never pure white |
| `ink` | `#16231C` | Body text, headings, hard rules | About 13:1 on paper |
| `turf` | `#1E5B43` | Primary actions, active navigation, booked slots | About 7.2:1 on paper |
| `turf-deep` | `#123B2C` | Hover and pressed states, dense headers | Use sparingly |
| `line` | `#C6D0C3` | 1 px dividers, cell borders, table rules | Never use for text |
| `muted` | `#5C6A60` | Secondary text, timestamps, helper copy | About 5.1:1 on paper |
| `floodlight` | `#FFD166` | Selected slot fill, hold urgency, focus companion | Always pair with `ink` text |
| `alert` | `#B3261E` | Destructive actions, failed and suspended states | About 5.9:1 on paper |

Amber is a signal, not decoration. It appears only on the chosen hour, the active hold, and the focus ring companion. If amber appears on three unrelated elements in one viewport, remove two.

### 1.3 Typography

Use one family with two widths: **Archivo** (variable, with a width axis), loaded through the approved Next.js font mechanism.

| Role | Treatment |
| ---- | --------- |
| Display | Archivo 700, width 112–120%, tight leading (0.95–1.0), sentence case |
| Headings | Archivo 650–700, width 100–108%, leading 1.1 |
| Body | Archivo 400, width 100%, 16 px / 26 px, maximum 68 characters per line |
| UI labels | Archivo 500–600, 14 px / 20 px, sentence case |
| Numerals | Archivo with `font-variant-numeric: tabular-nums` for prices, times, counts, and versions |
| Caption | Archivo 400, 12 px / 18 px, `muted` |

Do not add a second family. Do not use all-caps for labels, letter-spaced eyebrows, or a monospace face for data. The scoreboard feel comes from scale, width, and tabular numerals, not from a different typeface.

### 1.4 Layout and structure

- 12-column grid, 1200 px maximum, 24 px gutters, 24 px page padding on mobile.
- Left-aligned by default. Only short system states may centre.
- Asymmetric splits are preferred: 7/5 for hero and detail pages, 8/4 for forms with a summary rail.
- Section rhythm: 64 px on mobile, 96 px on desktop.
- Structural rules do real work. A 2 px `ink` rule opens a major section; 1 px `line` rules separate rows and fields. Section titles sit on the rule like a ledger heading.
- Radius: 3 px on controls, 6 px on overlays, 2 px on slot cells. Not every surface is rounded.
- Cards use borders, not shadows. One soft shadow is allowed for dialogs and drawers only.
- Tables are ruled, not striped. Header labels are sentence case, 13 px, weight 600, with a 2 px bottom rule.
- On mobile, tables become stacked records with the status tag in a fixed left column, not horizontally scrolling tables.

### 1.5 Signature elements

**The booking slip.** A paper panel with a 2 px `ink` top rule, a small sentence-case label ("Booking slip" or "Your hour"), ruled rows, and a perforated top edge made from a repeating notch pattern. Use it for the home search panel and the booking summary. Nowhere else.

**The slot grid.** Days across, hours down, or a single day as a vertical hour rail. Cells are rectangles with 1 px `line` borders and tabular hour labels. Available is `paper`; selected is `floodlight` with `ink` text; held is a diagonal hatch in `muted`; booked is `turf` with `paper` text; blocked is an `ink` 8% hatch; outside hours is transparent with only a baseline. Every cell has a visible text label; colour is never the only signal.

**The status tag.** A rectangle with a 2 px left bar, a sentence-case label, and a small icon. No pills, no dot-only states, no colour without text.

### 1.6 Motion

- One orchestrated page-load moment on the home page: the court diagram's hour ticks draw in over 400 ms, then the booking slip settles 8 px into place. Nothing else animates on load.
- Slot selection fills in 120 ms. A hold countdown changes colour under 60 seconds but never pulses.
- Dialogs and drawers enter with a 160 ms fade and 8 px rise.
- Respect `prefers-reduced-motion`: remove the draw and the rise, keep state changes instant.
- No hover lift on every card, no scroll-triggered fades, no parallax, no gradient animation.

### 1.7 Voice

Plain, active, sentence case. Name the action by what happens.

| Instead of | Write |
| ---------- | ----- |
| Submit | Find arenas |
| Book now | Hold this hour |
| Proceed to payment | Pay and confirm |
| Oops! Something went wrong | That hour was just taken. Pick another hour. |
| No data | No bookings yet. Browse arenas to book your first hour. |
| Are you sure? | Remove this block? The hour will become bookable again. |

Errors state what happened and what to do next. They do not apologise, do not use exclamation marks, and never show provider text, stack traces, or internal codes as the main message.

### 1.8 Avoid

- Stock photography, stadium renders, AI-generated turf images, empty image frames, gallery placeholders.
- Gradients, glassmorphism, neon glows, dark mode, cream-and-terracotta palettes.
- Identical rounded cards with the same soft shadow on every section.
- Big-number stat rows, fake testimonials, fake ratings, fake logos.
- All-caps eyebrows, numbered markers on non-sequential content, arrows appended to every link.
- Emoji as icons, icon-only actions without an accessible label, floating action buttons.
- Centred marketing heroes, three-column feature grids, "Welcome to" copy.
- Any control for a feature that `docs/08` §0.5 lists as absent.

---

## 2. Token block

Paste this with Prompt 00 when the tool accepts design tokens.

```css
:root {
  --paper: #f2f4ec;
  --ink: #16231c;
  --turf: #1e5b43;
  --turf-deep: #123b2c;
  --line: #c6d0c3;
  --muted: #5c6a60;
  --floodlight: #ffd166;
  --alert: #b3261e;

  --radius-control: 3px;
  --radius-overlay: 6px;
  --radius-cell: 2px;
  --rule-strong: 2px;
  --rule-quiet: 1px;

  --space-1: 4px;
  --space-2: 8px;
  --space-3: 12px;
  --space-4: 16px;
  --space-6: 24px;
  --space-8: 32px;
  --space-12: 48px;
  --space-16: 64px;
  --space-24: 96px;

  --font-sans: "Archivo", system-ui, sans-serif;
  --text-display: 56px;
  --text-h1: 36px;
  --text-h2: 28px;
  --text-h3: 20px;
  --text-body: 16px;
  --text-small: 14px;
  --text-caption: 12px;
}
```

---

## 3. Screen prompts

### 3.1 Prompt 00 — master art direction

```text
Design the frontend for Turvo, an arena and playground booking platform. Customers find a published arena by location and date, pick whole-hour slots, hold them for five minutes, and pay through SSLCommerz. Owners manage arenas, schedules, prices, availability, and blocks. Admins handle payment exceptions, arena suspension, users, and audit events.

Visual direction: "Court Book" — a groundskeeper's booking ledger crossed with a court-side scoreboard. The interface is ruled paper and painted court lines, not a SaaS dashboard. The hour is the core unit and the slot grid is the recurring signature.

Palette, light theme only:
- paper #F2F4EC for the page ground and quiet panels; never pure white.
- ink #16231C for text and hard rules.
- turf #1E5B43 for primary actions, active navigation, and booked slots.
- turf-deep #123B2C for hover and pressed states only.
- line #C6D0C3 for 1px dividers and cell borders.
- muted #5C6A60 for secondary text.
- floodlight #FFD166 only for the selected hour, the active hold, and a focus-ring companion; always with ink text.
- alert #B3261E for destructive and failed states.

Typography: one family, Archivo variable. Display uses weight 700 and width 112–120% with tight leading. Headings use 650–700 and 100–108% width. Body is 16px/26px at 100% width, maximum 68 characters per line. Prices, times, counts, and versions use tabular numerals. Sentence case everywhere. No all-caps labels, no letter-spaced eyebrows, no monospace data labels, no second typeface.

Layout: 12-column grid, 1200px maximum, 24px gutters. Left-aligned by default. Prefer 7/5 and 8/4 asymmetric splits. Section rhythm 64px mobile, 96px desktop. Use 2px ink rules to open major sections and 1px line rules for rows. Radius 3px on controls, 6px on overlays, 2px on slot cells. Cards use borders, not shadows; one soft shadow only for dialogs and drawers. Tables are ruled, not striped.

Signature elements:
1. A "booking slip" panel for the home search and the booking summary: paper ground, 2px ink top rule, a small sentence-case label, ruled rows, and a perforated top edge. Use it only in those two places.
2. A slot grid of hard-edged hour cells with tabular labels. Available is paper; selected is floodlight with ink text; held is a diagonal muted hatch; booked is turf with paper text; blocked is an ink 8% hatch; outside hours is transparent with a baseline. Text labels always present.
3. A status tag: rectangle with a 2px left bar, sentence-case label, and small icon. No pills and no dot-only states.

The arenas have no images, logos, or galleries in the contract. Do not use stock photography, stadium renders, empty image frames, or gallery placeholders. Draw a court with thin turf and line strokes when an illustration is useful.

Motion: one page-load moment on the home page only — hour ticks draw in over 400ms, then the slip settles 8px. Slot selection fills in 120ms. No hover lift on every card, no scroll fades, no parallax, no gradient animation. Respect prefers-reduced-motion.

Voice: plain, active, sentence case. "Find arenas", "Hold this hour", "Pay and confirm", "Save schedule". Errors say what happened and what to do next. No exclamation marks, no "Oops", no provider text.

Constraints: design only the routes and actions in the provided screen prompt. Do not add cancellation, refunds, rescheduling, reviews, guest checkout, maps, notification settings, owner-created bookings, photo galleries, analytics dashboards, or a dark theme. Do not invent endpoints, fields, totals, availability, or statuses. The server is the authority for identity, price, availability, and booking state.

Deliver a compact design-system frame first: palette swatches with contrast notes, the type scale, the slot-grid states, the status tags, and the booking slip. Then apply it to the requested screen. Show desktop and mobile. Keep decoration out; spend the boldness on the booking slip and the slot grid.
```

### 3.2 Prompt 01 — global shell

```text
Using the Court Book direction, design the global shells.

Public header: 64px tall, paper ground, 2px ink bottom rule. Wordmark "Turvo" in Archivo 700 at 108% width, no icon. Primary navigation is "Browse arenas" and "Sign in" as plain text links; when signed in, replace "Sign in" with an account menu labelled with the person's name. Below md, collapse navigation into a menu button that opens a full-height sheet with a focus trap.

Public footer: quiet, 1px line top rule, three short columns. Include only routes that exist: browse arenas, bookings, account, sign in. Do not invent legal, pricing, about, or social links.

Customer header: same as public, with "My bookings" and "Browse arenas" plus an account menu containing account and sign out.

Owner shell: persistent left sidebar from lg, 240px wide, paper ground with a 1px line right border. Sidebar items: Dashboard, Arenas, Bookings, with a small arena switcher above them when the owner has more than one arena. A top bar carries breadcrumbs and the account menu. Arena pages add a horizontal sub-navigation: Overview, Details, Schedule, Pricing, Availability, Blocks. Below lg the sidebar becomes a modal drawer with a focus trap; the arena sub-navigation becomes a horizontal scroll strip with the active section visible.

Admin shell: persistent left sidebar from lg with Payments, Arenas, Users, Bookings, Audit. Top bar carries breadcrumbs, an environment badge in non-production, and sign out. The payment item is labelled as the exception queue but shows no count badge, because the API exposes hasMore, not a total.

All shells: one h1 per page through a shared page header with optional description and actions. Breadcrumbs are real links; the current page is the last crumb and is not a link. Skip link first in the tab order. Visible focus ring: 2px paper gap plus 2px turf ring, or the inverse on turf surfaces. Minimum target 44px.

Do not render a theme toggle, a global search, notification bells, help widgets, or a "new booking" action for owners.
```

### 3.3 Prompt 02 — home (`/`, S-01)

```text
Design the public home page for Turvo using the Court Book direction.

The page has one job: start a search. Do not use a centred marketing hero, a stat row, testimonials, or a feature grid.

Layout: 7/5 asymmetric split below the header.
Left column: a two-line display headline, "Book a court by the hour." in Archivo 700 at 116% width. A short subline: "See what is open, hold your hour, and pay online." Then the booking slip: a paper panel with a 2px ink top rule, a small sentence-case label "Find your hour", a location text field, a date field, and a turf primary button "Find arenas". The slip has a perforated top edge and ruled field rows. It is the boldest element on the page; keep everything around it quiet.
Right column: a line-drawn court plan in turf and line strokes, with hour ticks along one sideline and one floodlight-amber hour block. Label it as an illustration of how hours work, not as live availability. No photo, no gradient, no fake data table.

Below the hero: a three-step sequence, because booking is genuinely sequential: "Find an arena", "Pick your hour", "Pay to confirm". Present it as three ruled rows with hour marks, not three identical cards. Use real copy, no numbered circles.

Then a short "Published arenas" section from GET /arenas: up to six ledger rows, not a card grid. Each row: arena name in 20px Archivo 600, area and time zone in muted small text, price summary right-aligned in tabular numerals, and a text link "View arena". Separate rows with 1px line rules. No images.

States: a skeleton that preserves the row rhythm; empty "No arenas are listed yet. Try a different location or date." with a reset action; an inline error card with retry while the header and search remain usable.

Do not add a carousel, a map, a category icon row, "trusted by" logos, or a newsletter form.
```

### 3.4 Prompt 03 — browse arenas (`/arenas`, S-02)

```text
Design the arena browse page using the Court Book direction.

Page header: h1 "Browse arenas" with a one-line description. Below it, a FilterBar rendered as a GET form: location text field, date field, and a turf "Apply filters" button, plus a quiet "Reset" link that preserves unrelated parameters. Fields sit on ruled rows, not in rounded pills.

Results: a ruled ledger list, not a card grid. Each arena row spans the content width: name and area on the left, time zone below the area in muted text, price summary right-aligned in tabular numerals, and a text link "View arena". Use 1px line rules between rows and a 2px ink rule above the list header. The header row labels the columns in sentence case at 13px, weight 600.

Pagination: cursor-based next and previous below the list. Previous uses a client-side cursor stack; a direct load shows a "First page" link. Do not show page numbers or a total count.

States: skeleton rows; empty "No arenas match these filters" with a reset action; error card with retry while filters stay visible; filtered state shows active filters as removable text chips that are links, not coloured pills.

Desktop and mobile: on mobile the ledger row becomes a stacked record with the name first, area and zone second, price right-aligned, and the link full width. No horizontal scroll.

Do not add sorting controls unless the endpoint defines them, a map toggle, saved searches, or arena images.
```

### 3.5 Prompt 04 — arena detail (`/arenas/[arenaId]`, S-03)

```text
Design the public arena detail page using the Court Book direction.

Layout: 7/5 split. Left column is the arena record; right column is a sticky availability panel from lg, stacked below the record on mobile.

Left: a typographic header, no image or gallery. Arena name as the h1 in Archivo 700 at 112% width. Area and time zone in muted text with a clear zone label. Description in body text at 68 characters maximum. A price summary block with a 2px ink top rule: hourly price in tabular numerals and the currency, with a note that the total is confirmed by the server at booking. If the contract has no description, omit the block rather than leaving an empty frame.

Right: the availability panel. A date range control (today plus the next six days, or the approved range), then a slot grid. Public statuses are only available and unavailable. Use the slot-grid treatment: hard cells, tabular hour labels, available paper, unavailable with a muted hatch, selected floodlight with ink text. Every cell has a text label and an accessible name. Show the arena's time zone next to the first time.

Selecting an available hour reveals a compact summary at the foot of the panel: date, time range, price, and a turf link-button "Continue to booking" that carries the selected date and start time to /book/[arenaId]. Do not compute a total on this page beyond the server-returned slot price.

States: detail skeleton plus availability skeleton; not found renders the segment 404 page; availability empty "No slots in this range. Try another date." with a date action; availability error renders inline with retry while the arena record stays readable.

Do not add a photo gallery, a map, reviews, ratings, amenities that are not in the contract, an owner contact block, or a cancellation policy.
```

### 3.6 Prompt 05 — booking review (`/book/[arenaId]`, S-04)

```text
Design the booking review page using the Court Book direction. This is where a selected hour becomes a booking.

Layout: 7/5 split. Left is the booking slip; right is the commitment rail.

Left: a large booking slip panel. Header label "Your hour" in sentence case. Ruled rows: arena name, area, date, start and end time with the arena time zone, hourly price, and a preview total clearly labelled "Preview — confirmed by the server". Use tabular numerals. The slip has the perforated top edge and a 2px ink top rule; it is the page's signature element.

Right: a sticky rail with the primary action. Explain the hold in one sentence: "We hold this hour for five minutes while you pay." Primary turf button "Hold this hour and pay". If the visitor is not signed in, show a short sign-in requirement with a link that returns to this page; do not show the payment button as enabled.

After submission: a pending state that keeps the slip visible, disables the action, and shows "Starting secure payment…". On success the browser is redirected to the provider checkout URL. Never mark the booking paid in the UI.

States: conflict "That hour was just taken. Pick another hour." with a link back to availability and the draft kept; price changed shows the new server total and requires explicit re-confirmation; provider error "Payment could not start. Your hour is still held until the countdown ends." with retry; validation errors inline.

Do not add a promo code, a service fee, a tax line, a cancellation option, a guest checkout, or a client-computed total.
```

### 3.7 Prompt 06 — authentication screens (S-05–S-09)

```text
Design the authentication screens using the Court Book direction: sign in, sign up, and the conditional forgot-password, reset-password, and verify-email pages.

Layout: a centred column, maximum 420px, with the public wordmark above and a quiet "Back to arenas" link below. No product navigation, no sidebar, no marketing panel. The card is a paper panel with a 2px ink top rule and 6px radius; do not make it a floating rounded card with a heavy shadow.

Sign in: h1 "Sign in", email and password fields, a turf "Sign in" button, and a link to sign up. Sign up: h1 "Create an account", name, email, password, and a turf "Create account" button. Field labels sit above inputs in sentence case; errors sit below the field and also appear in a summary above the form with links to each field. Focus moves to the summary after a failed submission.

States: invalid credentials "Email or password is incorrect."; duplicate account "An account with this email already exists. Sign in instead."; rate limited shows a countdown from Retry-After and disables submission; suspended account explains the state and offers sign out; verification required explains what to do next.

The forgot-password, reset-password, and verify-email screens exist only if AD-14 is approved. If it is not approved, do not design them. Never show whether an email address exists on the forgot-password screen; use a neutral response.

Do not add social sign-in, "remember me", password strength meters with gamified labels, or a marketing testimonial beside the form.
```

### 3.8 Prompt 07 — payment return pages (S-10–S-12)

```text
Design the three payment return pages using the Court Book direction: success, fail, and cancel.

These pages never change state and never trust query parameters. They render a server-side booking read when the visitor is authorised, or a generic page otherwise. Do not use confetti, celebratory illustrations, or a green checkmark animation.

Success: a quiet status stamp at the top, then the booking slip with arena, date, time range, time zone, total, and status. If the booking is confirmed, say "Payment confirmed" and show the confirmed time. If the booking is still pending, say "Payment received. We are confirming your booking." and show the current status; do not claim confirmation the server has not returned. If the visitor is anonymous, show a generic "Return to your bookings" page with a sign-in link.

Fail: explain that the payment did not complete and that the booking may still be held until the countdown ends. Show the booking status and a turf "Try payment again" action only when the contract returns a usable checkout URL. Do not show provider error text.

Cancel: informational only. "Payment was cancelled. Your hour may still be held until the countdown ends." with a link to the booking. No retry button unless the server exposes a usable checkout URL.

All three: a 2px ink rule above the status, tabular numerals for money and times, and a clear link back to the booking or bookings list. Keep the page calm and short. Do not add support chat, a refund link, or a cancellation action.
```

### 3.9 Prompt 08 — customer bookings list (`/bookings`, S-13)

```text
Design the customer bookings list using the Court Book direction.

Page header: h1 "My bookings" with a one-line description. Below it, a status filter as a GET form: all, awaiting payment, confirmed, completed, expired. Render the filter as a horizontal ruled tab row with sentence-case labels, not pills.

List: ruled records, not cards. Each record shows arena name, date, time range with the arena time zone, total in tabular numerals, and a status tag. The status tag is a rectangle with a 2px left bar and a text label. Awaiting payment also shows the hold countdown in tabular numerals. The whole record is a link to the booking detail; the link text is the arena name, not a bare arrow.

States: skeleton rows; empty "You have no bookings yet. Browse arenas to book your first hour." with a browse link; error card with retry; filtered empty "No bookings match this status." with a reset link.

Pagination: cursor-based next and previous, no totals.

Do not add cancellation, rescheduling, refunds, reviews, rebooking shortcuts, or a download invoice action.
```

### 3.10 Prompt 09 — customer booking detail (`/bookings/[bookingId]`, S-14)

```text
Design the customer booking detail page using the Court Book direction.

Layout: 7/5 split. Left is the booking slip and the payment history. Right is the status rail.

Left: the booking slip with arena, date, time range, arena time zone, hourly price rows, and total in tabular numerals. Below it, a payment attempts table: initiated time, amount, status tag, and a safe failure reason when present. Do not show provider transaction identifiers to customers.

Right: the status rail. A large status tag, the hold countdown while the booking is pending, and the primary action. Pending with a usable checkout URL: turf button "Pay and confirm". Confirmed: no action, show the confirmed time. Completed: no action. Expired: explain that the hold ended and offer "Book this arena again" as a link, not a payment button.

States: skeleton; not found renders the 404 page for unknown or foreign bookings; payment error inline "Payment could not start. Try again while the hour is still held."; expired explains that the hour was released.

Do not add cancellation, refunds, rescheduling, reviews, an invoice download, or a support chat.
```

### 3.11 Prompt 10 — account (`/account`, S-15)

```text
Design the account page using the Court Book direction.

Layout: a single 640px column, left-aligned. Page header h1 "Account" with a short description. A ruled form with name and email. Email is read-only because `PATCH /me` rejects it. If `O13` approves phone storage, include a phone field in E.164 format; otherwise omit it. A turf "Save changes" button and a quiet "Cancel" link.

Use ruled field rows with labels above inputs, 1px line dividers, and inline validation below each field. On success, show a small inline confirmation "Changes saved." near the button, not a toast that disappears before it is read. On validation failure, show a summary above the form and move focus to it.

Below the form, a quiet section "Roles" that lists the person's roles as text, not badges. Do not add notification preferences, password change, connected accounts, or delete account unless an endpoint exists.

Do not add a profile photo upload, a cover image, or a preferences sidebar.
```

### 3.12 Prompt 11 — owner dashboard (`/owner`, S-16)

```text
Design the owner dashboard using the Court Book direction.

This is a working overview, not an analytics dashboard. There are no charts and no totals beyond what the list endpoints return.

Layout: owner shell with sidebar. Page header h1 "Dashboard". Two stacked sections, each opened by a 2px ink rule.

Section 1, "Your arenas": up to five arena ledger rows with name, area, status tag, and a text link "Open arena". A quiet "View all arenas" link and a turf "Create arena" action. Empty state "Create your first arena to start taking bookings." with the create action.

Section 2, "Recent bookings": up to five booking rows with arena, date, time range, customer name where the contract provides it, total, and status tag. A quiet "View all bookings" link. Empty state "No bookings yet. Publish an arena to start taking bookings."

Each section can fail independently: show an inline error card with retry inside that section while the other section remains usable. Use skeleton rows that preserve the ledger rhythm.

Do not add revenue totals, occupancy percentages, charts, date-range pickers, or an owner-created booking action.
```

### 3.13 Prompt 12 — owner arenas list and new arena (S-17, S-18)

```text
Design two owner screens using the Court Book direction.

Owner arenas list: page header h1 "Arenas" with a turf "Create arena" action. A status filter as a ruled tab row: all, draft, published, unpublished, suspended. Results as ledger rows: arena name, area, time zone, status tag, and a text link "Open arena". Empty "No arenas yet. Create your first arena." with the create action. Error card with retry. Cursor pagination.

New arena: a single 720px column. Page header h1 "Create arena" with a short description that a draft is created first and published later from the arena overview. Ruled form fields: name, description (optional, multiline), area, and time zone. Time zone is a searchable select with IANA identifiers, not a free-text field. Primary turf button "Create draft" and a quiet "Cancel" link.

Validation: inline field errors plus a summary above the form; focus moves to the summary. On success, navigate to the new arena's overview. Do not show publish controls on this screen.

Do not add image upload, map picker, amenities, multiple locations, or a multi-step wizard.
```

### 3.14 Prompt 13 — owner arena overview and edit (S-19, S-20)

```text
Design two owner arena screens using the Court Book direction.

Shared: owner shell with the arena sub-navigation. Breadcrumbs: Owner / Arenas / Arena name / Overview or Details. Page header h1 is the arena name, with the status tag beside it and the area and time zone below.

Overview: a readiness panel with a 2px ink top rule. Rows for "Details", "Weekly schedule", and "Pricing", each with a complete or missing marker as text plus icon, and a text link to the section. Below it, publish controls: a turf "Publish arena" button when the arena is draft or unpublished, and a quiet "Unpublish" action when published. Suspended is read-only with an explanation and no actions. Publish errors show a conflict banner and refetch the current state. Do not show a checklist that invents requirements; use only the readiness the API returns.

Edit: a 720px form with name, description, area, and time zone. The form shows the current version in a quiet caption. Primary "Save changes". On a stale version, open a conflict dialog that explains another change was saved and offers "Reload current values"; keep the draft. On success, update the version caption and show "Changes saved."

Do not add an owner-created booking action, a delete-arena action, image upload, or a publish button inside the edit form.
```

### 3.15 Prompt 14 — schedule and pricing (S-21, S-22)

```text
Design two owner arena editors using the Court Book direction.

Shared: owner shell, arena sub-navigation, breadcrumbs, page header with the arena name and section name, and a quiet version caption.

Schedule: a weekly editor with one row per weekday, Sunday through Saturday, in the arena's local time. Each row has an enable control, an opens-at time field, and a closes-at time field, with a 1px line rule between rows. Times use 24-hour tabular numerals and the arena time zone is stated once above the grid. An empty schedule state explains that no hours are open and offers "Add hours". Validation: closes must be after opens; overnight is not allowed until U-02 is resolved, so do not offer a cross-midnight control. Primary "Save schedule". Stale version opens a conflict dialog with reload; keep the draft.

Pricing: a single 640px form. Currency as a read-only field once bookings exist, with an explanation; hourly price in major units with the currency code visible, stored and validated as integer minor units by the system. Show a quiet preview "One hour = [amount]" in tabular numerals. Primary "Save pricing". Missing pricing state explains that the arena cannot be published until a price is set. Stale version conflict as above.

Do not add peak pricing, weekday multipliers, fees, taxes, discounts, or a currency selector after bookings exist.
```

### 3.16 Prompt 15 — owner availability and blocks (S-23, S-24)

```text
Design two owner arena screens using the Court Book direction.

Availability: a calendar-style view with days across and hours down, or a vertical hour rail per day on mobile. Owner statuses are held, booked, blocked, and outside hours, plus available. Use the slot-grid treatment: held is a diagonal muted hatch, booked is turf with paper text, blocked is an ink 8% hatch, outside hours is transparent with a baseline, available is paper. Every cell has a text label; hovering or focusing shows a small popover with the time range and status, but the label is always visible without hover. Include a legend with text labels above the grid. Empty range "No slots in this range." with a date action. Loading skeleton preserves the grid.

Blocks: a list of active and removed blocks as ruled rows: date, time range, reason, status tag, and a quiet "Remove" action for active blocks. A turf "Add block" button opens a dialog with date, start time, end time, and a required reason of 3–500 characters. Removal opens a confirm dialog that names the date and time range and explains the hour becomes bookable again; the confirm button is alert-coloured and says "Remove block". Conflict and stale version errors keep the dialog open and explain what to do.

Do not add drag-to-create, recurring blocks, blackout templates, or a bulk editor.
```

### 3.17 Prompt 16 — owner bookings (S-25, S-26)

```text
Design two owner booking screens using the Court Book direction.

Owner bookings list: page header h1 "Bookings". A FilterBar as a GET form with arena select and status select, plus "Apply filters" and a reset link. Results as ruled rows: arena, date, time range with time zone, customer name where provided, total in tabular numerals, and status tag. Empty "No bookings for this arena yet." with a reset action. Error card with retry. Cursor pagination.

Owner booking detail: breadcrumbs Owner / Bookings / Booking identifier. Page header h1 "Booking" with the status tag. A booking slip with arena, date, time range, time zone, customer, and total. Below it, a payment attempts table with initiated time, amount, status tag, and a safe failure reason. Read-only; there is no action to change payment state. If the booking is unmatched, show a clear "Needs review" explanation and a link to the admin exception queue only for an admin viewer, not for the owner.

Do not add owner-created bookings, cancellation, refunds, rescheduling, or a "mark as paid" action.
```

### 3.18 Prompt 17 — admin hub and payments (S-27–S-29)

```text
Design three admin screens using the Court Book direction.

Admin hub: page header h1 "Admin". Do not build a chart dashboard. A ruled index of sections: Payments, Arenas, Users, Bookings, Audit. Each row has the section name, a one-line description of the job, and a text link "Open". Payments is described as the exception queue. No totals, no badges, no graphs.

Payments list: page header h1 "Payments" with a description that this is the exception queue. The default filter is status=unmatched, shown as an active ruled tab. FilterBar with status and query, plus apply and reset. Results as a ruled table: initiated time, booking identifier, amount, currency, status tag, and a text link "Review". Empty "No payments need review." Error card with retry. Cursor pagination.

Payment detail: breadcrumbs Admin / Payments / Identifier. Page header h1 "Payment" with the status tag. A detail panel with booking, amount, currency, provider, initiated and settled times, and a safe failure reason. Show validation identifiers only in a restricted support block, never raw provider payloads. A turf "Revalidate payment" button opens a confirm dialog that explains revalidation checks the provider again and does not change the booking directly. Pending validation state disables the action and shows progress. Terminal states hide the action.

Do not add refunds, manual payment edits, a "mark paid" action, or a customer-facing payment link.
```

### 3.19 Prompt 18 — admin arenas (S-30)

```text
Design the admin arenas screen using the Court Book direction.

Page header h1 "Arenas" with a short description. FilterBar as a GET form: query, status, owner identifier, plus apply and reset. Results as a ruled table: arena name, owner identifier, area, status tag, updated time, and a text link "Open". There is no admin arena detail endpoint, so "Open" must not navigate to a detail page; instead, the row expands in place to show the fields the list returns and the suspend or reinstate actions. If the contract cannot support expansion, render the actions in a dialog from the row.

Suspend and reinstate: a reason dialog with a required reason of the approved length. The dialog names the arena and explains the consequence. The confirm button is alert-coloured for suspend and turf for reinstate, and says exactly "Suspend arena" or "Reinstate arena". Stale version opens a conflict dialog with reload; keep the reason. Success refreshes the row and shows an inline confirmation.

Empty "No arenas match these filters." Error card with retry. Cursor pagination.

Do not add an arena editor, image moderation, owner impersonation, or a delete action.
```

### 3.20 Prompt 19 — admin users (S-31, S-32)

```text
Design two admin user screens using the Court Book direction.

Users list: page header h1 "Users". FilterBar with query, role, and status, plus apply and reset. Ruled table: name, email, roles as plain text, status tag, created time, and a text link "Open". Empty "No users match these filters." Error card with retry. Cursor pagination.

User detail: breadcrumbs Admin / Users / Identifier. Page header h1 with the user's name and the status tag. A detail panel with email, roles, created time, and last updated time. Actions: a role dialog that adds or removes customer, owner, or admin, with an explanation of the consequence; suspend and reinstate dialogs with a required reason; and a support notes section with a note composer and a list of prior notes where the contract returns them.

Last-admin protection: when the action would remove the final admin, show an inline explanation and keep the action disabled, not a generic error. Suspended users show the reinstate action instead of suspend. All privileged actions require a reason and show an audit confirmation.

Do not add password reset, impersonation, account deletion, or an email composer.
```

### 3.21 Prompt 20 — admin bookings and audit (S-33–S-35)

```text
Design three admin screens using the Court Book direction.

Admin bookings list: page header h1 "Bookings". FilterBar with query, status, arena, and customer, plus apply and reset. Ruled table: booking identifier, arena, customer, date, time range, total, status tag, and a text link "Open". Empty "No bookings match these filters." Error card with retry. Cursor pagination.

Admin booking detail: breadcrumbs Admin / Bookings / Identifier. Page header h1 "Booking" with the status tag. Booking slip with arena, customer, date, time range, time zone, price rows, and total. Payment attempts table with amount, status, and safe failure reason. Read-only. No action changes booking or payment state.

Audit events: page header h1 "Audit events". FilterBar with date range, actor, action, and entity, plus apply and reset. Ruled table: occurred time, actor, action, entity type and identifier, reason, and request identifier. The summary object opens in a side sheet as a readable key-value list; never render raw JSON as the primary view. Empty "No audit events in this range." Error card with retry. Cursor pagination.

Do not add export, delete, retention controls, or a live event stream.
```

### 3.22 Prompt 21 — system states (S-36–S-38)

```text
Design the system states using the Court Book direction.

Not found: a short page, left-aligned in a 640px column. A 2px ink rule, h1 "Page not found", one sentence explaining that the address may be wrong or the record may no longer be available, and a turf link-button "Browse arenas". No illustration of a lost ball or a confused mascot.

Error: a short page with h1 "Something went wrong", a safe sentence, a request identifier in muted tabular text, and a turf "Try again" button. The request identifier is selectable. No stack trace, no provider text, no apology.

Forbidden: a short page with h1 "You do not have access to this page", one sentence explaining the role or ownership requirement without revealing another user's data, and a link to the visitor's own landing page. No "contact support" unless a support channel exists.

Loading: skeletons that preserve the final layout's rhythm. Use ruled rows for lists, a slip-shaped block for booking summaries, and a grid of cell outlines for availability. No spinners on full pages.

Empty: a short explanation and one next action. Empty is not an error and never shows a retry button.

Do not add illustrations, mascots, jokes, or a search box on system pages.
```

---

## 4. Component prompts

### 4.1 Prompt 22 — slot grid

```text
Design the slot grid component in the Court Book direction.

Structure: a grid with day columns and hour rows on desktop, or a single-day vertical hour rail on mobile. Each cell is a 2px-radius rectangle with a 1px line border and a tabular hour label inside. The grid has a text legend above it, not a colour-only key.

States: available (paper with ink label), selected (floodlight fill with ink label and a 2px ink inner border), held (diagonal muted hatch with ink label), booked (turf fill with paper label), blocked (ink 8% hatch with ink label), outside hours (transparent, baseline only, muted label), disabled (muted text, no hover). Every state has a visible label and an accessible name that includes the time range and status.

Interaction: keyboard navigation with arrow keys between cells, Enter or Space selects an available cell, and focus is always visible. Selected state is announced. Do not use colour alone, do not use pills, and do not rely on hover for the time range.

Sizing: cells at least 44px tall on touch. The grid may scroll horizontally only if the day count cannot fit; prefer a vertical rail on small screens.
```

### 4.2 Prompt 23 — status system

```text
Design the status tag and status rail in the Court Book direction.

Tag: a rectangle with a 2px left bar, a sentence-case label at 13px weight 600, and a 14px icon. Radius 2px. Tones: neutral (line bar, ink text), positive (turf bar), warning (floodlight bar with ink text), danger (alert bar), muted (muted bar and text). Never use a pill, never use a dot alone, never use colour without a label.

Status rail: a right-column panel for detail pages. It carries a larger status tag, one sentence of explanation, the hold countdown where applicable, and the primary action. The rail has a 2px ink top rule and a paper ground. Actions sit at the bottom, full width on mobile.

Countdown: tabular numerals, label "Time left to pay", and a quiet progress line. Under 60 seconds the numerals turn alert; the element does not pulse or shake.

Map every status exactly as defined in docs/08 §5.4. Do not invent labels or merge states.
```

### 4.3 Prompt 24 — tables, filters, and pagination

```text
Design the data table, filter bar, and cursor pagination in the Court Book direction.

Table: ruled rows, no zebra striping, no card wrapper. A 2px ink rule above the header, 1px line rules between rows, sentence-case header labels at 13px weight 600. Row height 52px. The first column is the record name and is a real link. Numeric columns are right-aligned with tabular numerals. Status uses the status tag. On mobile, each row becomes a stacked record with the status tag in a fixed left column; no horizontal scroll.

Filter bar: a GET form on a ruled panel. Text, select, and date fields in a single row on desktop, stacked on mobile. Primary "Apply filters" in turf, quiet "Reset" link. Active filters appear below as removable text links, not coloured pills. The form must work without client JavaScript.

Pagination: "Previous" and "Next" text buttons with cursor semantics, plus "First page" on a direct load. No page numbers and no total count. Disabled states are visibly disabled but still readable. Announce the new result count where the API provides it; otherwise do not invent one.

Empty and error: empty is a short explanation plus a reset or create action. Error is an inline card with retry and a request identifier, placed where the table would be, while the page header and filters remain.
```

### 4.4 Prompt 25 — forms and dialogs

```text
Design the form and dialog patterns in the Court Book direction.

Form: labels above inputs in sentence case at 14px weight 600. Inputs are 44px tall, paper ground, 1px line border, 3px radius, ink text. Focus is a 2px turf ring with a 2px paper gap. Helper text is muted and sits below the input. Errors replace helper text, use alert text plus an icon, and are linked from a summary above the form. Required fields are marked in the label with the word "required", not an asterisk alone. Sections are separated by 1px rules; the primary action sits left-aligned below the form with a quiet cancel link.

Validation: inline on blur and on submit. After a failed submit, focus the summary, then the first invalid field. Do not use toast for field errors. Do not disable the submit button to hide validation; disable only while a request is in flight.

Dialog: paper ground, 6px radius, one soft shadow, 2px ink top rule, h2 in sentence case. Body copy names the object and the consequence. Actions are right-aligned: quiet cancel, then the primary or alert action. Destructive actions use alert and repeat the verb ("Remove block", "Suspend arena"). A reason dialog keeps submit disabled until the reason meets the length rule and shows a live character count.

Drawer: same surface rules, full height on mobile, focus trap, closes on Escape and returns focus to the trigger.

Do not use full-screen modals on desktop, nested dialogs, or a generic "Are you sure?".
```

### 4.5 Prompt 26 — loading, empty, error, forbidden

```text
Design the four state components in the Court Book direction.

Loading: skeletons that preserve the final layout. Lists use ruled row skeletons, booking summaries use a slip-shaped block, availability uses cell outlines, and detail pages use a title block plus ruled rows. No full-page spinner, no shimmer gradient; use a slow opacity pulse that stops under prefers-reduced-motion.

Empty: a short h2, one sentence explaining why the list is empty, and one next action as a turf link-button or text link. Keep it left-aligned in the content area. No illustration, no mascot, no exclamation mark.

Error: an inline card with a 2px alert left bar, h2 "This section could not load", a safe sentence, a muted request identifier, and a "Try again" button. If the error is for a secondary region, keep the primary region usable. Never show stack traces, provider text, or internal codes as the main message.

Forbidden: a short page with h1 "You do not have access to this page", one sentence about the role or ownership requirement, and a link to the visitor's own landing page. Do not reveal whether a foreign record exists.

Do not use the same visual treatment for empty and error; they mean different things.
```

---

## 5. Screen coverage

| Prompt | Screens | Routes |
| ------ | ------- | ------ |
| 02 | S-01 | `/` |
| 03 | S-02 | `/arenas` |
| 04 | S-03 | `/arenas/[arenaId]` |
| 05 | S-04 | `/book/[arenaId]` |
| 06 | S-05–S-09 | `/sign-in`, `/sign-up`, `/forgot-password`, `/reset-password`, `/verify-email` |
| 07 | S-10–S-12 | `/payment/return/success`, `/payment/return/fail`, `/payment/return/cancel` |
| 08 | S-13 | `/bookings` |
| 09 | S-14 | `/bookings/[bookingId]` |
| 10 | S-15 | `/account` |
| 11 | S-16 | `/owner` |
| 12 | S-17, S-18 | `/owner/arenas`, `/owner/arenas/new` |
| 13 | S-19, S-20 | `/owner/arenas/[arenaId]`, `/owner/arenas/[arenaId]/edit` |
| 14 | S-21, S-22 | `/owner/arenas/[arenaId]/schedule`, `/owner/arenas/[arenaId]/pricing` |
| 15 | S-23, S-24 | `/owner/arenas/[arenaId]/availability`, `/owner/arenas/[arenaId]/blocks` |
| 16 | S-25, S-26 | `/owner/bookings`, `/owner/bookings/[bookingId]` |
| 17 | S-27–S-29 | `/admin`, `/admin/payments`, `/admin/payments/[paymentId]` |
| 18 | S-30 | `/admin/arenas` |
| 19 | S-31, S-32 | `/admin/users`, `/admin/users/[userId]` |
| 20 | S-33–S-35 | `/admin/bookings`, `/admin/bookings/[bookingId]`, `/admin/audit-events` |
| 21 | S-36–S-38 | Not found, error, forbidden |

Every screen in `docs/08` §12.1 is covered. Screens deliberately not created are listed in `docs/08` §12.2 and must not appear in any prompt output.

---

## 6. Review checklist

Use this before accepting a generated screen.

**Direction**
- [ ] The page reads as ruled paper and court lines, not as a generic SaaS dashboard.
- [ ] Amber appears only on the selected hour, the active hold, or a focus companion.
- [ ] The booking slip appears only on the home search and the booking summary.
- [ ] The slot grid is the recurring motif and every cell has a text label.
- [ ] No stock photos, gradients, glass, dark mode, or empty image frames.

**Typography**
- [ ] One family, two widths. No second typeface.
- [ ] Sentence case everywhere; no all-caps labels or tracked eyebrows.
- [ ] Prices, times, counts, and versions use tabular numerals.
- [ ] Body line length is 68 characters or fewer.

**Layout**
- [ ] 12-column grid, 1200 px maximum, consistent gutters.
- [ ] Asymmetric splits where the page has a summary or action rail.
- [ ] Cards use borders, not shadows; one shadow only for overlays.
- [ ] Tables are ruled, not striped; mobile becomes stacked records.

**Behaviour**
- [ ] Only the routes, actions, and states in `docs/08` are present.
- [ ] No cancellation, refund, reschedule, review, map, guest checkout, notification settings, owner-created booking, gallery, or analytics control.
- [ ] The server is shown as the authority for price, availability, identity, and status.
- [ ] Empty and error are visually and verbally distinct.
- [ ] Errors say what happened and what to do next, with no provider text.

**Access**
- [ ] Keyboard focus is visible on every control and slot cell.
- [ ] Targets are at least 44 px on touch.
- [ ] Colour is never the only signal.
- [ ] `prefers-reduced-motion` removes the load draw and the slip settle.
- [ ] One h1 per page; breadcrumbs are real links; the skip link is first.

---

## 7. Open visual questions

These are design choices, not product decisions. They need review before the direction is treated as final.

1. **Typeface licensing and loading.** Archivo is proposed because it is open source and has a width axis. Confirm the exact variable axes and fallback stack at scaffold time.
2. **Booking slip extent.** It is used on the home search and booking summary only. Confirm it does not spread into auth, owner, or admin surfaces.
3. **Court illustration.** The home page uses a line-drawn court as the only non-typographic element. Confirm it is decorative and never implies live availability.
4. **Mobile slot grid.** A vertical hour rail is proposed for one day at a time. Confirm the day-switching control fits the approved date-range interaction.
5. **Status tag iconography.** The tag uses a small icon plus a label. Confirm the icon set is available in the approved stack or replace icons with text-only tags.
