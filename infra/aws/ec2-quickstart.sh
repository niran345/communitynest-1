#!/usr/bin/env bash
# CommunityNest – one-command install on a single Amazon EC2 server (or any Ubuntu 22.04/24.04 server).
# Cheapest AWS option (~$15–35/month). Includes PostgreSQL, automatic HTTPS (Let's Encrypt via Caddy),
# daily database backups, and auto-restart.
#
# Usage on a fresh Ubuntu EC2 instance (t3.small or larger, ports 22/80/443 open):
#   curl -fsSL <raw link to this file> -o ec2-quickstart.sh
#   sudo bash ec2-quickstart.sh community.example.com you@example.com
# Or with no domain (HTTP only, uses the server's public IP):
#   sudo bash ec2-quickstart.sh
set -euo pipefail

DOMAIN="${1:-}"
EMAIL="${2:-admin@example.com}"
IMAGE="${COMMUNITYNEST_IMAGE:-ghcr.io/niran345/communitynest-1:latest}"
DIR=/opt/communitynest

if [ "$(id -u)" != "0" ]; then echo "Please run with sudo"; exit 1; fi

echo "==> Installing Docker"
if ! command -v docker >/dev/null; then
  apt-get update -y
  apt-get install -y ca-certificates curl
  curl -fsSL https://get.docker.com | sh
fi
systemctl enable --now docker

mkdir -p "$DIR/backups"
cd "$DIR"

if [ ! -f .env ]; then
  echo "==> Creating secrets"
  JWT=$(openssl rand -base64 64 | tr -d '\n')
  DBP=$(openssl rand -hex 24)
  HOST="${DOMAIN:-$(curl -fs http://checkip.amazonaws.com || hostname -I | awk '{print $1}')}"
  SCHEME=$([ -n "$DOMAIN" ] && echo https || echo http)
  cat > .env <<EOF
JWT_SECRET=$JWT
DB_PASSWORD=$DBP
PUBLIC_URL=$SCHEME://$HOST
CORS_ORIGINS=$SCHEME://$HOST,capacitor://localhost,https://localhost,http://localhost
SEED_DEMO=false
STRIPE_SECRET_KEY=
STRIPE_WEBHOOK_SECRET=
AWS_REGION=us-east-1
S3_BUCKET=
SES_FROM=
SNS_ENABLED=false
EOF
  chmod 600 .env
fi

SITE="${DOMAIN:-:80}"
cat > Caddyfile <<EOF
{
  email $EMAIL
}
$SITE {
  encode gzip
  reverse_proxy app:8080
}
EOF

cat > docker-compose.yml <<EOF
services:
  db:
    image: postgres:16-alpine
    restart: always
    environment:
      POSTGRES_DB: communitynest
      POSTGRES_USER: communitynest
      POSTGRES_PASSWORD: \${DB_PASSWORD}
    volumes: [pgdata:/var/lib/postgresql/data]
    healthcheck: { test: ["CMD-SHELL", "pg_isready -U communitynest"], interval: 10s, retries: 10 }
  app:
    image: $IMAGE
    restart: always
    env_file: .env
    environment:
      SPRING_PROFILES_ACTIVE: prod
      DB_URL: jdbc:postgresql://db:5432/communitynest
      DB_USER: communitynest
    depends_on: { db: { condition: service_healthy } }
    volumes: [uploads:/app/data]
  caddy:
    image: caddy:2
    restart: always
    ports: ["80:80", "443:443"]
    volumes: [./Caddyfile:/etc/caddy/Caddyfile, caddy:/data]
    depends_on: [app]
volumes: { pgdata: {}, uploads: {}, caddy: {} }
EOF

echo "==> Starting CommunityNest"
docker compose pull
docker compose up -d

echo "==> Daily backups at 02:30 (kept 14 days) in $DIR/backups"
cat > /etc/cron.d/communitynest-backup <<EOF
30 2 * * * root cd $DIR && docker compose exec -T db pg_dump -U communitynest communitynest | gzip > backups/db-\$(date +\%F).sql.gz && find backups -name 'db-*.sql.gz' -mtime +14 -delete
EOF

echo
echo "✅ CommunityNest is starting (allow ~60 seconds)."
echo "   Open: $(grep PUBLIC_URL .env | cut -d= -f2)"
echo "   The first visit shows 'Create your community' – that account becomes the administrator."
echo "   Update later with:  cd $DIR && docker compose pull && docker compose up -d"
