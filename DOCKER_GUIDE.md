# 🐳 Vectyra — Production VM & Docker Deployment Guide

This guide covers everything required to deploy **Vectyra** securely on a Virtual Machine (VM) using **Docker & Docker Compose** with persistent PostgreSQL storage.

---

## 🏗️ Architecture Overview

- **Unified App Container (`vectyra-app`)**: Node.js 20 Express server (`server.js`) serving both the REST API (`/api/*`) and public frontend assets (`/js`, `/styles`, `/index.html`).
- **PostgreSQL Container (`vectyra-postgres`)**: `postgres:16-alpine` with persistent storage volume (`vectyra_pgdata`), automatic schema initialization (`schema.sql`), and localhost-only port binding (`127.0.0.1:5432`) for security.
- **Production Safety Guards**:
  - Server refuses to start in `NODE_ENV=production` if `JWT_SECRET` is missing, shorter than 24 characters, or using a default secret.
  - Server refuses to silently fall back to in-memory storage in production if PostgreSQL is unreachable.
  - Built-in security headers, login brute-force rate limiting, strict RBAC & team isolation, and `/api/health` healthcheck.

---

## 1. VM Prerequisites

- **Recommended VM Specs:** 2 vCPU, 2–4 GB RAM, 20+ GB disk (Ubuntu 22.04/24.04 LTS, Debian, or RHEL).
- **Install Docker Engine & Docker Compose v2:**
  ```bash
  curl -fsSL https://get.docker.com | sh
  sudo usermod -aG docker $USER
  # Log out and log back in, then verify:
  docker --version
  docker compose version
  ```

---

## 2. Clone Code & Configure `.env` (Required)

Copy the repository onto your VM, then create `.env` from the production template:

```bash
cd /opt/vectyra-portal   # or your preferred directory
cp .env.docker.example .env
```

Generate a strong 64-character `JWT_SECRET`:
```bash
openssl rand -hex 32
```

Edit `.env` and set strong, unique values:

```env
BIND_IP=0.0.0.0
APP_PORT=3000

# REQUIRED (minimum 24 chars — paste output of `openssl rand -hex 32`)
JWT_SECRET=<your-64-char-random-secret>

# Optional: Restrict CORS to your production domain(s), comma-separated
CORS_ORIGIN=https://vectyra.yourcompany.com

# Initial Super Admin Account (created only on first boot with empty DB)
SUPERADMIN_EMAIL=admin@yourcompany.com
SUPERADMIN_PASSWORD=<strong-superadmin-password>

# REQUIRED: PostgreSQL Credentials
DB_USER=vectyra
DB_PASSWORD=<strong-db-password>
DB_NAME=vectyra
DB_PORT=5432
```

| Variable | Required | Description |
| :--- | :---: | :--- |
| `BIND_IP` | No (`0.0.0.0`) | Host interface IP (`0.0.0.0` for LAN access, `127.0.0.1` if behind Nginx/Caddy) |
| `APP_PORT` | No (`3000`) | Host port mapped to container port `3000` |
| `JWT_SECRET` | **Yes** | Random 24+ character secret key for signing JWT auth tokens |
| `CORS_ORIGIN` | Recommended | Allowed browser origin(s), comma-separated |
| `SUPERADMIN_EMAIL` | Recommended | Initial Super Admin email created on first empty DB startup |
| `SUPERADMIN_PASSWORD` | Recommended | Initial Super Admin password (can be changed later in **My Profile**) |
| `DB_USER` | No (`vectyra`) | PostgreSQL username |
| `DB_PASSWORD` | **Yes** | Strong PostgreSQL password |
| `DB_NAME` | No (`vectyra`) | PostgreSQL database name |
| `DB_PORT` | No (`5432`) | Localhost PostgreSQL port (`127.0.0.1:${DB_PORT}:5432`) |

---

## 3. Build, Launch & Verify

```bash
# Build and start containers in background
docker compose up -d --build

# Check container status & healthchecks
docker compose ps

# Follow startup logs (confirm PostgreSQL connected)
docker compose logs -f app

# Verify health endpoint
curl http://localhost:3000/api/health
```

Expected healthcheck response:
```json
{"status":"ok","mode":"postgresql","timestamp":"..."}
```

---

## 4. Firewall & Network Access

Open **only** the web port on the VM firewall (and your Cloud Security Group / NSG if on AWS, Azure, GCP, or Proxmox). **Never expose PostgreSQL port `5432` publicly.**

### Ubuntu / Debian (UFW)
```bash
# Direct access on port 3000:
sudo ufw allow 3000/tcp
# Or if using Nginx/Caddy with HTTPS (recommended):
sudo ufw allow 80/tcp
sudo ufw allow 443/tcp
sudo ufw reload
```

### CentOS / RHEL / AlmaLinux (Firewalld)
```bash
sudo firewall-cmd --permanent --add-port=3000/tcp
sudo firewall-cmd --reload
```

### Finding Your VM IP
- **Linux:** `hostname -I` or `ip addr show`
- **Windows:** `ipconfig`
- Open in browser: `http://<YOUR_VM_IP>:3000` (or `https://vectyra.yourcompany.com` with reverse proxy).

---

## 5. HTTPS Reverse Proxy (Strongly Recommended for Production)

Always terminate TLS/HTTPS in front of Vectyra so passwords and JWT tokens are encrypted in transit.

1. Set `BIND_IP=127.0.0.1` and `CORS_ORIGIN=https://vectyra.yourcompany.com` in `.env`, then restart:
   ```bash
   docker compose up -d
   ```
2. **Option A — Caddy (`/etc/caddy/Caddyfile`, automatic Let's Encrypt SSL):**
   ```caddy
   vectyra.yourcompany.com {
       reverse_proxy 127.0.0.1:3000
   }
   ```
3. **Option B — Nginx (`/etc/nginx/sites-available/vectyra`):**
   ```nginx
   server {
       listen 443 ssl http2;
       server_name vectyra.yourcompany.com;

       ssl_certificate     /etc/letsencrypt/live/vectyra.yourcompany.com/fullchain.pem;
       ssl_certificate_key /etc/letsencrypt/live/vectyra.yourcompany.com/privkey.pem;

       location / {
           proxy_pass http://127.0.0.1:3000;
           proxy_http_version 1.1;
           proxy_set_header Host $host;
           proxy_set_header X-Real-IP $remote_addr;
           proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
           proxy_set_header X-Forwarded-Proto $scheme;
       }
   }
   ```

---

## 6. Using an External PostgreSQL Server (Standalone Container)

If you already manage an external PostgreSQL database and do not need the bundled `postgres` container:

```bash
docker build -t vectyra-portal .

docker run -d \
  --name vectyra-app \
  --restart unless-stopped \
  -p 0.0.0.0:3000:3000 \
  -e NODE_ENV=production \
  -e PORT=3000 \
  -e HOST=0.0.0.0 \
  -e JWT_SECRET="<your-64-char-random-secret>" \
  -e CORS_ORIGIN="https://vectyra.yourcompany.com" \
  -e SUPERADMIN_EMAIL="admin@yourcompany.com" \
  -e SUPERADMIN_PASSWORD="<strong-password>" \
  -e DATABASE_URL="postgres://user:password@your-db-host:5432/vectyra" \
  -e PGSSL="false" \
  vectyra-portal
```

---

## 7. Day-2 Operations: Backups, Updates & First-Login Checklist

### Automated Daily PostgreSQL Backup (Cron)
```bash
mkdir -p /backups
# Add to crontab (`crontab -e`) to run daily at 2:00 AM:
0 2 * * * docker exec vectyra-postgres pg_dump -U vectyra vectyra > /backups/vectyra_$(date +\%F).sql
```

### Restoring from a Backup
```bash
cat /backups/vectyra_2026-12-16.sql | docker exec -i vectyra-postgres psql -U vectyra -d vectyra
```

### Safe App Updates (Preserves Database)
```bash
git pull
docker compose up -d --build app
```
> **Warning:** Never run `docker compose down -v` on a production server — the `-v` flag permanently deletes the `vectyra_pgdata` database volume.

### First-Login Checklist
1. Sign in with `SUPERADMIN_EMAIL` and `SUPERADMIN_PASSWORD`.
2. Go to **My Profile → Security & Password** to verify password updates work.
3. Go to **Departments** & **Teams** to set up your organization and assign team managers.
4. Go to **User Management** to provision **HR (`admin`)**, **Manager**, and **Employee** accounts.
5. Go to **Company Feedback** (HR / Super Admin) to control when **Annual Feedback** forms are enabled or locked.
