# Architecture

```
 Phones (Android/iOS – Capacitor)      Laptops (Electron: Win/Mac/Linux)      Browsers / PWA
                 \                              |                              /
                  \_____________ HTTPS / JSON + WebSocket (STOMP) ____________/
                                               |
                         Spring Boot 3 API (Java 21) – stateless, JWT
         ┌────────────┬────────────┬───────────┼────────────┬─────────────┬────────────┐
       Auth &      Leasing &     Billing &   Maintenance   Visitors,     Community   Short-stay
       roles       screening     accounting  & vendors     vehicles,     (polls,     (reservations,
                                                           parking       chat…)      housekeeping)
                                               |
              PostgreSQL (RDS)  ·  S3 (files)  ·  SES (email)  ·  SNS (SMS/push)  ·  Stripe
```

## Backend (`backend/`)

- **Multi-tenant**: every record extends `CommunityEntity` (`communityId`), and every query is scoped to the signed-in user's community from the JWT. One deployment can host many communities (`SUPER_ADMIN` creates them via `/api/platform/communities`).
- **Generic CRUD** (`CommunityCrudController`) gives each module paged list / get / create / update / delete with role rules: staff-only reads, admin-only writes, residents creating and editing only their own records, and protected fields residents can't change (status, fines…).
- **Business logic** lives in action controllers: billing & Stripe, gate & plate lookup, maintenance workflow, leasing lifecycle, voting, short-stay front desk, reports & exports.
- **Automation** (`AutomationJobs`): recurring charges, overdue + late fees, payment reminders, lease renewals, pass / permit expiry.
- **Notifications**: in-app + WebSocket, SES email, SNS SMS, SNS mobile push (FCM / APNs).
- **Webhooks** (`WebhookService`) with HMAC-SHA256 signatures for smart locks, gates, Zapier, e-signature.
- **Audit log** via an aspect on every create / update / delete.
- **Schema**: Hibernate `ddl-auto=update` creates and evolves tables automatically. For strict change control set `DDL_AUTO=validate` and manage migrations with Flyway.

### Roles

| Role | Can |
|---|---|
| SUPER_ADMIN | create communities (platform owner) |
| ADMIN / MANAGER | everything in their community |
| STAFF | operations: requests, visitors, parking, housekeeping, documents |
| SECURITY | gate console, plate lookup, gate log, violations |
| OWNER | own owner statements, own records |
| VENDOR | work orders assigned to them, status & comments |
| RESIDENT | own account, payments, requests, guests, vehicles, bookings, voting, chat |

## Front end (`web/`)

React 19 + TypeScript, no UI framework (fast, small). Hash routing so the same build runs in browsers, Electron and Capacitor. Most modules are declared as schemas (`src/lib/schemas.tsx`) rendered by `ResourcePage`; richer screens (dashboard, gate console, maintenance board, parking map, front-desk calendar, reports, chat, voting) are custom pages. `src/lib/demo.ts` is an in-browser mock of the API used for the demo build.

## Desktop (`desktop/`)

Electron shell. "Run on this computer" starts the bundled Java runtime + API jar with an H2 database in the user's data folder (`local` profile) and opens it at `http://localhost:8787`. "Connect" loads the community's server URL. "Demo" loads the demo build.

## Scaling beyond one API instance

1. Set `APP_JOBS_ENABLED=false` on all but one instance (jobs run once).
2. Replace the in-memory STOMP broker with an external relay (Amazon MQ for RabbitMQ): in `WebSocketConfig` use `registry.enableStompBrokerRelay("/topic", "/queue")` with the broker host / credentials.
3. Add ALB stickiness for `/ws` or rely on the relay.

## Security checklist

- Always run behind HTTPS (Caddy or ALB + ACM).
- Set a unique 64+ character `JWT_SECRET`.
- Keep `SEED_DEMO=false` in production.
- Restrict `CORS_ORIGINS` to your domain(s) plus `capacitor://localhost,https://localhost` for the phone apps.
- Back up the database daily (automatic on both AWS options).
