# Running CommunityNest on AWS

| | Option B: single EC2 | Option C: CloudFormation |
|---|---|---|
| Best for | 1 community, up to ~5,000 residents | Large or multiple communities, managed database |
| Services | EC2 + Docker (PostgreSQL, Caddy HTTPS) | ECS Fargate, ALB, RDS PostgreSQL, S3, Secrets Manager, CloudWatch |
| Typical cost | $15–35 / month | $70–110 / month (single-AZ DB) |
| Setup time | 10 minutes | 20 minutes |

## Option B – single EC2 server

See [SETUP-GUIDE.md → Option B](SETUP-GUIDE.md#option-b--aws-one-command-recommended-15-35month). The script installs Docker, PostgreSQL 16, CommunityNest and Caddy (automatic Let's Encrypt HTTPS), creates random secrets in `/opt/communitynest/.env`, and backs up the database every night to `/opt/communitynest/backups` (14 days).

Sizing for 5,000 residents: `t3.medium` (2 vCPU, 4 GB) is comfortable; `t3.small` works for smaller communities.

Update: `cd /opt/communitynest && sudo docker compose pull && sudo docker compose up -d`

## Option C – CloudFormation (ECS Fargate + RDS)

1. **Container image** – the GitHub Actions workflow publishes `ghcr.io/<owner>/<repo>:latest`. In GitHub → *Packages* → the package → *Package settings*, set visibility to **Public** (or copy the image into Amazon ECR and use that URI).
2. **(Optional) HTTPS** – request a certificate for `community.example.com` in **AWS Certificate Manager** (same region) and copy its ARN.
3. AWS console → **CloudFormation → Create stack → Upload** `infra/aws/cloudformation.yml`.
4. Parameters: `ImageUri`, `DomainName`, `CertificateArn`, database size, optional `SesFromAddress`, Stripe keys.
5. Create (≈15 minutes). Open the **AppUrl** output. If you used a domain, add a **CNAME** from your domain to `LoadBalancerDns`.

What you get:
- RDS PostgreSQL 16, encrypted, 14-day automatic backups, deletion protection, optional Multi-AZ standby.
- Private, encrypted, versioned S3 bucket for photos and documents (served by short-lived signed links).
- Secrets (JWT key, DB password, Stripe keys) in AWS Secrets Manager — never in plain text.
- ECS Fargate service with health checks, automatic restart and rollback on failed deployments.
- CloudWatch logs (30 days) and a CPU alarm.

## Email, SMS and push (optional)

| Feature | Setup |
|---|---|
| Email | Amazon SES → verify your domain or sender → request production access → set `SES_FROM` |
| SMS | Amazon SNS → SMS → register an origination number / toll-free number (US 10DLC rules) → `SNS_ENABLED=true` |
| Mobile push | Amazon SNS → *Push notifications* → create a **Firebase (FCM)** platform app (Android) and an **APNs** app (iOS) → set `SNS_ANDROID_APP_ARN` / `SNS_IOS_APP_ARN` and rebuild the app with push (see [MOBILE.md](MOBILE.md)) |

When these are not configured the app still works — notifications appear in-app and live.

## Stripe (card & ACH payments)

1. Stripe dashboard → *Developers → API keys* → copy the **secret key** → `STRIPE_SECRET_KEY`.
2. *Developers → Webhooks → Add endpoint* `https://YOUR-DOMAIN/api/payments/stripe/webhook`, events `checkout.session.completed` and `checkout.session.async_payment_succeeded` → copy the signing secret → `STRIPE_WEBHOOK_SECRET`.
3. Restart (`docker compose up -d` or update the CloudFormation stack).

## Scaling notes

- One API task handles thousands of residents comfortably (all lists are paged and indexed by community).
- Scheduled jobs (recurring charges, late fees, reminders) run inside the API. If you run more than one API task, set `APP_JOBS_ENABLED=false` on all but one, and switch WebSocket to a shared broker (Amazon MQ for RabbitMQ) – see [ARCHITECTURE.md](ARCHITECTURE.md).
- Database: start with `db.t4g.small`; move to `db.t4g.medium` if CPU stays above 60%.

## AWS deployment service

Prefer us to do it? The optional **AWS deployment add-on** installs CommunityNest on *your* AWS account (Option B, or Option C on request) within 3 business days, with your domain, HTTPS, backups and an administrator account ready.
