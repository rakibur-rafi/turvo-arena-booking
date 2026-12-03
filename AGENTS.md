# AGENTS.md

Project-wide instructions for AI agents and human contributors working on the arena/playground booking platform.

Read this file before changing anything. If a task conflicts with these rules, stop and ask for approval instead of guessing. When a convention changes, update this file in the same change.

## 1. Project status

- Product: a full-stack arena/playground booking platform.
- Repository state (2026-12-02): `turvo-web/` is a Next.js 16 template with no booking product behavior. `turvo-server/` is an early Express 5/TypeScript API. Current HTTP entry points expose `GET /` (`Hello rad!`), `GET /api/v1/arena` (placeholder arena objects), and `GET /api/v1/availability` (a static availability message). These are scaffolding responses, not the approved product API. No MongoDB connection, persistence, authentication, or domain workflows are implemented.
- The backend has `src/app.ts`, `src/server.ts`, a route aggregator, and domain folders under `src/modules/` for `admin`, `arena`, `audit`, `availability`, `booking`, `catalog`, `identity`, `inventory`, `notification`, `payment`, `platform`, and `schedule`. Only `arena` and `availability` currently contain source files. `src/config/`, `src/jobs/`, `src/shared/`, `src/types/`, and `tests/unit/` and `tests/integration/` currently contain no files. See `docs/04-architecture-security.md` for the observed layout and `docs/05-data-model.md` for proposed collection design.
- `turvo-web/package.json` and `turvo-server/package.json` expose per-app npm scripts and each app has an npm lockfile; there is no root package/workspace configuration. The server scripts are `dev`, `build`, `start`, `typecheck`, and a placeholder `test`; its `build` script references `tsconfig.build.json`, which is currently absent, and `test` deliberately exits with “no test specified.” Do not describe these as working build/test pipelines. The web scripts are `dev`, `build`, `start`, `lint`, `format`, and `typecheck`.
- Product and technical documents under `docs/` describe proposed behavior and design unless a section explicitly labels something implemented. Do not present planned features, schemas, endpoints, or security controls as available functionality.
- Do not implement domain features or add libraries until the implementation plan is approved. Git state and user changes must be preserved; do not rewrite history, change repository structure, or alter version-control configuration without approval.

## 2. Approved stack

| Layer          | Choice                                      |
| -------------- | ------------------------------------------- |
| Frontend       | Next.js, TypeScript, Tailwind CSS, shadcn/ui |
| Backend        | Node.js, Express.js, TypeScript             |
| Database       | MongoDB                                     |
| Authentication | Better Auth                                 |
| Payments       | SSLCommerz                                  |

The stack above is the baseline. Anything not listed is unapproved by default. Stack changes require explicit approval and must be reflected here.

## 3. Core engineering rules

1. **Modular architecture.** Group code by domain capability (for example: arenas, availability, bookings, payments, users). Keep transport, business logic, and persistence in separate layers.
2. **Separation of concerns.** Controllers and UI components must not contain business rules. Business logic belongs in services; database access belongs in repositories/data-access modules.
3. **Type safety.** Frontend and backend code are strict TypeScript: do not use `any`, and use `unknown` plus narrowing at trust boundaries. Backend public contracts are expressed in TypeScript types and validated at runtime; the backend has a TypeScript build step.
4. **Validate every external input.** Request bodies, path/query parameters, headers, cookies, webhook payloads, environment variables, and third-party responses.
5. **Never trust the client.** Authorization, role, ownership, pricing, discounts, totals, availability, and payment status are always determined server-side from trusted data.
6. **Assume concurrency.** Booking operations must be correct under parallel requests, retries, duplicate submissions, and partial failures.
7. **Avoid overengineering.** No abstraction, layer, package, or pattern without a present need. Prefer the simplest design that preserves correctness.
8. **Keep documentation synchronized.** If behavior, configuration, contracts, or commands change, update the matching documentation in the same change.
9. **Justify every dependency.** Explain the problem it solves, alternatives considered, maintenance/security cost, and why the platform or an existing dependency is insufficient. Get approval before adding it.
10. **No unapproved features.** Implement only what has been explicitly requested and approved. Do not add "helpful" endpoints, fields, admin screens, dashboards, integrations, or background jobs.

"Approved" means explicit confirmation from the project owner in the task description or an approved plan — not an inference from the stack.

## 4. Architecture and boundaries

- Treat the Next.js app and the Express API as two deployables with clear responsibilities: Next.js renders the product and talks to the API; Express owns domain logic, persistence, authorization, and payment integration.
- Do not grow a second backend inside Next.js. Route handlers and server actions may adapt or proxy requests, but must delegate domain rules to the API.
- Recommended API request flow: **route → controller → service → repository → database**. A controller parses/validates transport input, calls one service operation, and maps the result to HTTP. Services must not depend on Express request/response objects.
- Domain modules own their service, repository, contracts, and validation. Cross-module access goes through the other module's public service API, not its collections or internals.
- Share validation schemas or contract definitions between web and API only when both genuinely consume them. Do not create a shared package preemptively.
- Establish the concrete workspace layout at scaffold time, document it, and keep it consistent. If the layout differs from this guidance, update this file.

**Current workspace layout (observed):**

```text
/
  AGENTS.md
  docs/
  turvo-web/       Next.js app and its own package.json/package-lock.json
  turvo-server/    Express app and its own package.json/package-lock.json
```

There is currently no root package manifest, npm workspace, shared package, worker entry point, or operational scripts directory. Backend domain folders are listed in `docs/04-architecture-security.md`; empty folders represent planned organization, not implemented modules.

## 5. Type safety and TypeScript

**Frontend (TypeScript)**

- Enable strict mode, including `strictNullChecks`, `noImplicitAny`, and `noUncheckedIndexedAccess` where practical.
- Model domain states with discriminated unions and explicit status enums/unions; avoid loose strings and boolean flags that permit invalid combinations.
- Validate at the boundary, then work with typed, trusted values inside the domain. Do not scatter runtime checks deep in the code as a substitute for boundary validation.
- Prefer `unknown` for untrusted data and narrow with validators or type guards.
- Avoid non-null assertions and double assertions (`as unknown as T`) as shortcuts. Fix the type or validate explicitly.

**Backend (TypeScript)**

- Use strict TypeScript with `noUncheckedIndexedAccess`; give exported functions explicit return types.
- Do not use `any`; use `unknown` plus narrowing at trust boundaries. Prefer discriminated unions and readonly types for domain states.
- Compile to JavaScript for runtime. Do not ship TypeScript source directly to production.
- TypeScript types are not enforcement: validate every external input at runtime before using it.
- Use explicit status constants/unions and avoid ad-hoc object shapes that permit invalid states.

**Both**

- Keep DTOs and API contracts explicit; do not leak database documents directly to clients.

## 6. Validation and API behavior

- Validate all input at the API edge before it reaches business logic. Reject invalid or ambiguous input with a 4xx response; do not silently coerce values unless coercion is documented and safe.
- Strip or reject unknown fields where mass-assignment could change protected state. Never pass raw request objects into database queries.
- Use a consistent error envelope with stable machine-readable codes and safe messages. Map domain errors to HTTP status codes in one place; never expose stack traces, driver errors, or secrets.
- Distinguish authentication failures (401), authorization failures (403), missing resources (404), validation/conflicts (400/409), and unexpected failures (500).
- Make write operations safe to retry. Booking and payment creation endpoints must support idempotency keys, backed by a unique constraint.
- Paginate list endpoints. Define and enforce maximum page sizes and date ranges.
- Log structured events with request/correlation IDs. Never log passwords, tokens, session cookies, full payment data, or unnecessary personal data.

## 7. Authentication, authorization, and security

- Better Auth is the identity source. Verify sessions and users on the server for every protected API request; never rely on the frontend having hidden a control or route.
- Derive the acting user and role from the verified session only. Never accept `userId`, `role`, `price`, `total`, `discount`, `status`, or availability claims from the client as authoritative.
- Enforce authorization in the service layer, deny by default, and check resource ownership on every read and mutation. UI checks are usability only.
- Decide and document where Better Auth is hosted. The API must remain the single authority for session verification and permissions; the web app must not issue its own authorization decisions.
- Use secure cookie settings (HttpOnly, Secure in production, appropriate SameSite) and document the chosen CSRF strategy for cookie-based auth.
- Keep secrets server-side. Only non-sensitive configuration may use public environment variables. Validate required environment variables at startup.
- Apply rate limiting and abuse protection to authentication, booking, and payment endpoints once the relevant middleware is approved.
- Verify every SSLCommerz payment notification using its documented server-side validation mechanism, and reconcile the notified amount, currency, and transaction against the booking. Treat IPN/callback data and browser redirects as untrusted until validated, and process notifications idempotently by transaction identifier.
- Apply standard HTTP hardening, CORS allowlisting, and input-size limits. Do not add security middleware packages without following the dependency rule.

## 8. Booking domain invariants

These rules are non-negotiable for any booking, availability, pricing, or payment code.

**Availability and concurrency**

- Availability is computed server-side from current database state for the requested arena, date range, and time zone. Client-provided availability is never trusted.
- Prevent double booking with a database-enforced guarantee (for example, unique constraints over discrete reserved slots, or an equivalent atomic mechanism). A read-then-insert "check if free" flow is not acceptable.
- All state transitions must be atomic and conditional, for example `update ... where status = 'pending' and expiresAt > now`. Do not read, mutate in memory, and write back without a concurrency guard.
- Use transactions for multi-document writes that must succeed or fail together. Ensure the deployment uses a MongoDB topology that supports transactions; do not rely on standalone MongoDB in production.
- Holds must expire. Expired holds are excluded from availability and cannot be confirmed, even if payment later arrives. A TTL index may clean up data but must never be the correctness mechanism for expiry.
- Tests must cover simultaneous booking attempts for the same slot and retry/duplicate-submission scenarios.

**Pricing**

- Compute prices, fees, taxes, and totals on the server from trusted database records. Never accept a client total.
- Store money as integer minor units with an explicit currency; never use floating-point arithmetic for money.
- Snapshot the price and pricing inputs on the booking at creation/confirmation time so later catalog changes do not rewrite history. Define and document rounding once.

**Time**

- Store timestamps in UTC. Store the arena's IANA time zone explicitly and convert only at scheduling/display boundaries.
- Validate that start is before end, that the range aligns to allowed slots, that it falls within operating hours and blackout periods, and that required buffers are respected.
- Handle daylight-saving transitions explicitly in availability and pricing tests.

**State and payments**

- Define an explicit booking state machine (for example: pending payment → confirmed → completed, or pending payment → expired) and allow only documented transitions. Reject invalid transitions instead of overwriting status.
- Booking confirmation requires a validated SSLCommerz payment notification when payment is required. A browser redirect, query parameter, or client SDK callback must never mark a booking paid.
- Cancellation and refunds are currently out of scope. Do not add cancellation/refund endpoints, states, or UI. If introduced later, their rules must be enforced server-side and recorded with actor, reason, and timestamp.
- Preserve an audit trail for status changes and payment events.

## 9. MongoDB and data integrity

- Enforce correctness with schema validation at the write boundary plus database constraints/indexes. Do not rely on application checks alone.
- Create indexes for real query patterns and uniqueness requirements. Document why each non-trivial index exists; review the cost of new indexes.
- Keep documents bounded. Avoid unbounded arrays; use separate collections and pagination where growth is possible.
- Check in migration or index-management scripts for schema/index changes. Do not make undocumented manual production changes.
- Use optimistic concurrency (version fields) or conditional updates where concurrent edits are possible.
- Avoid denormalization unless a measured query need exists; if used, document how consistency is maintained.

## 10. Frontend conventions

- Keep components presentational. Fetching, validation, pricing, and authorization decisions belong to the API and typed client/data-access layer.
- Prefer server components; introduce client components only for interactivity that requires them. Do not place secrets or privileged logic in client bundles.
- Client-side validation is for user experience only. The server remains authoritative and its errors must be surfaced clearly.
- Reuse shadcn/ui primitives and project design tokens instead of creating parallel component systems. Keep accessibility (keyboard, focus, labels, contrast) and responsive behavior in scope.
- Handle loading, empty, error, and unauthorized states explicitly. Do not assume happy-path data.

## 11. Testing

- Unit-test pricing, availability, time-zone handling, and booking state transitions with deterministic clocks.
- Integration-test booking concurrency, idempotency, authorization/ownership, and SSLCommerz notification/validation handling against an isolated test database.
- Add contract coverage for public API request/response shapes when the API is introduced.
- Every bug fix includes a regression test. Do not claim a booking or payment change is complete without tests covering its failure modes.
- Document how to run tests here once the test tooling exists.

## 12. Documentation

- Keep these synchronized with the implementation: this file, product/business/flow docs under `docs/`, `README.md`, `.env.example`, API/contract docs, and any architecture decision notes.
- Document intent and trade-offs, not line-by-line restatements of code.
- Never document planned, unbuilt, or disabled behavior as if it works.
- When adding a dependency or making a significant architectural decision, record the rationale where the project keeps decisions (initially, the change description and README are sufficient; add a dedicated decision log only if it becomes useful).

## 13. Dependency policy

Before adding a dependency, state:

1. The concrete problem it solves and why current code/platform features are insufficient.
2. Alternatives considered, including implementing it locally.
3. Maintenance, bundle/runtime cost, license, and security exposure.

Commit lockfiles, avoid overlapping libraries, remove unused dependencies, and prefer the platform or standard library when it is adequate. Do not add a dependency as part of an unrelated change.

## 14. Change workflow and definition of done

- Inspect the repository before editing and preserve existing configuration, scripts, and conventions. Do not rewrite unrelated files or reformat code wholesale.
- For any new feature, present a short plan and wait for approval when the scope is not already explicit.
- Keep changes small and focused. Avoid destructive commands, history rewrites, and forced pushes unless explicitly requested.
- Do not modify generated output (`node_modules`, build output, generated clients) or hand-edit lockfiles.

A change is done only when:

- The approved scope is implemented with no extra features.
- Inputs are validated and authorization/pricing/availability are server-authoritative.
- Concurrency and failure paths are handled and tested where relevant.
- Frontend and backend types are strict with no new `any`; backend public contracts have accurate TypeScript types and runtime validation.
- Documentation, environment examples, and commands are current.
- New dependencies are justified and approved.

## 15. Open decisions

These are intentionally undecided. Do not assume an answer; propose options and wait for approval before scaffolding:

- Root workspace tooling. Each app currently has an npm lockfile, but there is no root workspace configuration.
- Validation library and MongoDB driver/ODM.
- Hosting of Better Auth (recommended default: the Express API owns auth) and session transport details.
- SSLCommerz merchant/account configuration, accepted payment methods, and payment timing.
- Deployment topology, observability, and background-job strategy.
- Maximum booking duration, lead time/horizon, and pricing rules as product requirements.
