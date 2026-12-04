# CommunityNest

**Community, HOA & property management for the USA** — one platform for HOAs, condo associations, apartment communities, gated and 55+ communities, built for **5,000+ residents**.

Runs everywhere from **one codebase**:

| Device | How it installs |
|---|---|
| Windows 10/11 | One-click `.exe` installer |
| macOS 12+ (Apple Silicon & Intel) | `.dmg` – drag to Applications |
| Linux (Ubuntu, Debian, Fedora…) | `.AppImage` (any distro) or `.deb` |
| Android 7+ | `.apk` – tap to install (Play Store build included) |
| iPhone / iPad (iOS 15+) | "Add to Home Screen" from Safari, or TestFlight / App Store with your Apple developer account |
| Any browser | Chrome, Edge, Safari, Firefox |

## Features

**Residents & leasing** – tenant and owner profiles, units, lease terms & renewals (auto-renew, rent increase %), notice to vacate, move-in / move-out checklists, rental applications with tenant-screening workflow (SmartMove / RentPrep / Experian via webhook), inspections with room-by-room condition logs.

**Rent & billing** – recurring rent / dues / parking charges, bulk billing & special assessments, automatic late fees after the grace period, reminders 3 days before due and weekly when overdue, online payments by card and **ACH** (Stripe Checkout), manual check / cash payments, payment history.

**Maintenance** – residents submit issues with photos, Kanban board, route tickets to staff or **vendors** (vendors get their own login), scheduled visits, internal notes, cost tracking (auto-logged as an expense), ratings.

**Accounting & reports** – expenses with receipts, annual budgets, income statement, budget vs actual, receivables aging, rent roll, **owner statements** with management fee, audit log, CSV exports for **QuickBooks Online & Xero** (double-entry journal).

**Documents & inspections** – leases, notices, governing documents, minutes, insurance and compliance records with expiry dates and per-unit / staff-only visibility.

**Messaging & notifications** – announcements (emergency = SMS + email to everyone), community / board / staff / building channels, private chat with the office, in-app bell + push + email (Amazon SES) + SMS (Amazon SNS).

**Visitors, vehicles & parking** – guest passes with **QR codes** (one-time, recurring, permanent, delivery, contractor), gate console with camera QR scanning and check-in/out, licence-plate lookup (resident / authorized visitor / unknown / banned), gate log, LPR & gate-controller API (OPEN / DENY), resident vehicle registry with permit numbers and RFID tags, parking-space map & assignment, visitor and temporary permits with hours / monthly limits, violations (warning → fine billed to the unit → boot / tow), resident appeals and board decisions, EV-charger booking.

**Community** – amenity booking with capacity, hours, fees & approvals; events with RSVP; **e-voting** (one vote per household, weighted, quorum, secret ballot); marketplace & lost-and-found; opt-in resident directory.

**Short-stay / hospitality** – nightly units (guest suites, furnished rentals), availability calendar, reservations from Direct / Airbnb / VRBO / Booking.com, seasonal & weekend rates, lodging tax, check-in / check-out with door codes, automatic housekeeping turnovers.

**Security & roles** – Admin, Manager, Owner (landlord), Staff, Vendor, Security, Resident; JWT auth with refresh, BCrypt passwords, login throttling, tenant isolation per community, audit trail, signed webhooks.

**Integrations** – Stripe, AWS (S3, SES, SNS, RDS, ECS), QuickBooks / Xero exports, e-signature callbacks, smart access / gate hardware, Zapier / Make via webhooks, full REST API with Swagger docs.

## Project layout

```
backend/   Spring Boot 3 (Java 21) REST API + WebSocket, PostgreSQL / H2
web/       React 19 + TypeScript app (also the Android/iOS app via Capacitor)
desktop/   Electron app for Windows / macOS / Linux with a built-in server
infra/aws/ CloudFormation (ECS Fargate + RDS + S3) and one-command EC2 installer
docs/      Setup guide, AWS guide, mobile guide, architecture
.github/   CI that builds every installer automatically
```

**Start here → [docs/SETUP-GUIDE.md](docs/SETUP-GUIDE.md)**

Demo logins (when started with `SEED_DEMO=true`), password `Demo@12345`: `admin@`, `manager@`, `resident@`, `guard@`, `owner@`, `vendor@demo.communitynest.app`.
