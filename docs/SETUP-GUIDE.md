# CommunityNest – Setup Guide (start here)

Pick the option that fits you. Every option uses the same apps on phones and laptops.

---

## Option A – One click on a laptop or office PC (no hosting)

1. Download the installer for your computer:
   - Windows: `CommunityNest-1.0.0-win-x64.exe`
   - Mac with Apple chip (M1–M4): `CommunityNest-1.0.0-mac-arm64.dmg`  ·  Intel Mac: `…-mac-x64.dmg`
   - Linux: `CommunityNest-1.0.0-linux-x86_64.AppImage` (or `.deb`)
2. Open it. (Windows SmartScreen: *More info → Run anyway*. macOS: right-click the app → *Open* the first time.)
3. Choose **Run my community on this computer**. The built-in server starts (Java is included — nothing else to install).
4. Fill in **Create your community** — you become the administrator.
5. Optional: menu **CommunityNest → Allow phones on my Wi-Fi to connect**, then **Show my network address** and give that address to phones on the same Wi-Fi.

Data is stored in your user folder (menu → *Open data folder*). Use menu → **Back up data…** regularly.

> Good for an office with up to a few hundred active users on the same network. For 5,000 residents using phones from anywhere, use Option B or C.

## Option B – AWS, one command (recommended, ~$15–35/month)

1. In the AWS console, launch an **Ubuntu 24.04** EC2 instance (`t3.small` or larger, 20 GB disk). Security group: allow ports 22, 80, 443.
2. (Optional) point your domain, e.g. `community.example.com`, to the instance's Elastic IP with an **A record**.
3. Connect (EC2 → *Connect*) and run:
   ```bash
   curl -fsSL https://raw.githubusercontent.com/niran345/communitynest-1/main/infra/aws/ec2-quickstart.sh -o ec2-quickstart.sh
   sudo bash ec2-quickstart.sh community.example.com you@example.com
   ```
   (Leave out the domain and email to use plain HTTP on the IP address.)
4. Open your address → **Create your community**.

HTTPS certificates, PostgreSQL, auto-restart and daily backups are all set up for you. See [AWS.md](AWS.md).

## Option C – AWS production stack (ECS Fargate + RDS)

For large communities or several communities on one platform: [AWS.md → CloudFormation](AWS.md#option-c--cloudformation-ecs-fargate--rds).

## Option D – Any server with Docker

```bash
cp .env.example .env        # fill in JWT_SECRET and DB_PASSWORD
docker compose up -d        # PostgreSQL + CommunityNest on http://localhost:8080
```

---

## Phones

- **Android** – send residents `CommunityNest-1.0.0-android.apk` (or publish it on Google Play, see [MOBILE.md](MOBILE.md)). Tap to install, enter your server address once, sign in.
- **iPhone / iPad** – open your community address in Safari → *Share* → **Add to Home Screen**. It opens full-screen like an app. For the App Store / TestFlight, see [MOBILE.md](MOBILE.md).
- Residents join with the **invite code** shown in *Settings → Community* (or you invite them under *People*).

## First steps after sign-in

1. **Settings → Community**: address, time zone, office contact, brand color.
2. **Units**: add homes (or ask us to import a spreadsheet). Tick **Short-stay unit** for guest suites.
3. **People**: invite board members, managers, guards (*Security* role), vendors and residents.
4. **Billing → Recurring charges**: monthly dues / rent per unit — invoices, reminders and late fees then run automatically.
5. **Settings → Parking & billing rules**: vehicles per home, visitor-permit hours, fine amount.
6. **Settings → Integrations**: add Stripe keys on the server to accept card & ACH payments.

## Developers

| | Command |
|---|---|
| API (H2 database, demo data) | `cd backend && mvn spring-boot:run` → http://localhost:8080/swagger-ui.html |
| Web app | `cd web && npm install && npm run dev` → http://localhost:5173 |
| Self-contained web demo | `cd web && npm run build:demo` (opens without a server) |
| Desktop app | build `backend` jar + web demo, then `cd desktop && npm install && npm start` |
| Android / iOS | `cd web && npm run build && npx cap add android && npx cap open android` |
| All installers | push to GitHub – `.github/workflows/build.yml` builds them; push a tag `v1.0.0` to publish a Release |

Requirements: Java 21, Maven 3.9, Node.js 20+.

## Support

Lifetime support and free updates are included. Reply to your Gumroad receipt email with any question.
