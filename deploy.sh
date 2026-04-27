#!/bin/bash
set -euo pipefail

# ============================================================
#  Chef Sbucie — Server-Side Deployment Script
#  Run directly on: srv943370 (Ubuntu 24.04, Nginx, Certbot)
#
#  Deploys:
#    - Root (/): "coming soon" construction page (default)
#                OR full marketing site (when --full-site flag used)
#    - /bloom-evolve: Next.js ticketing subapp (proxied to PM2)
#
#  Usage:
#    bash deploy.sh                          # HTTP only, no domain, construction page
#    bash deploy.sh -d sbuciechef.net        # HTTP with domain, construction page
#    bash deploy.sh -d sbuciechef.net -s     # HTTPS with SSL, construction page
#    bash deploy.sh -d sbuciechef.net -s -f  # HTTPS, full marketing site at /
# ============================================================

REPO_URL="https://github.com/DeeMajor/sbucie_chef.git"
SITE_NAME="chefsbucie"
SITE_DIR="/var/www/${SITE_NAME}"
EVENT_DIR="${SITE_DIR}/event"
EVENT_PORT="3041"
PM2_NAME="bloom-evolve"
NGINX_CONF="/etc/nginx/sites-available/${SITE_NAME}"
DOMAIN=""
SETUP_SSL=false
FULL_SITE=false

# --- COLORS ---
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
CYAN='\033[0;36m'
NC='\033[0m'

info()  { echo -e "${CYAN}[INFO]${NC}  $1"; }
ok()    { echo -e "${GREEN}[OK]${NC}    $1"; }
warn()  { echo -e "${YELLOW}[WARN]${NC}  $1"; }
fail()  { echo -e "${RED}[ERROR]${NC} $1"; exit 1; }

# --- PARSE ARGS ---
while [[ $# -gt 0 ]]; do
    case $1 in
        -d|--domain) DOMAIN="$2"; shift 2 ;;
        -s|--ssl)    SETUP_SSL=true; shift ;;
        -f|--full-site) FULL_SITE=true; shift ;;
        -h|--help)
            echo "Usage: bash deploy.sh [-d domain] [-s] [-f]"
            echo "  -d  Domain name (e.g. sbuciechef.net)"
            echo "  -s  Request SSL via Certbot (requires domain)"
            echo "  -f  Serve full marketing site at / instead of construction page"
            exit 0 ;;
        *) fail "Unknown option: $1" ;;
    esac
done

SERVER_NAME="${DOMAIN:-_}"

echo ""
echo "============================================"
echo "  Chef Sbucie — Site Deployment"
echo "============================================"
echo ""
info "Repo:       ${REPO_URL}"
info "Site dir:   ${SITE_DIR}"
info "Event app:  ${EVENT_DIR} (PM2 ${PM2_NAME} on :${EVENT_PORT})"
info "Domain:     ${DOMAIN:-'(none — IP-based access)'}"
info "SSL:        ${SETUP_SSL}"
info "Site mode:  $([[ "${FULL_SITE}" == true ]] && echo "FULL marketing site" || echo "Coming-soon construction page (default)")"
echo ""

# --- STEP 1: Clone or pull the repo ---
# git refuses to operate on a repo owned by another user (e.g. www-data).
# Mark the site dir as a safe directory for git's current user.
git config --global --add safe.directory "${SITE_DIR}" 2>/dev/null || true

if [[ -d "${SITE_DIR}/.git" ]]; then
    info "Site directory exists, pulling latest changes..."
    cd "${SITE_DIR}"
    git pull origin main || git pull origin master
    cd -
    ok "Repository updated"
else
    if [[ -d "${SITE_DIR}" ]]; then
        info "Removing existing non-git site directory..."
        rm -rf "${SITE_DIR}"
    fi
    info "Cloning repository..."
    git clone "${REPO_URL}" "${SITE_DIR}"
    ok "Repository cloned to ${SITE_DIR}"
fi

# --- STEP 2: Site mode (construction vs full marketing) ---
# Repo ships index.html = construction page, index.full.html = full marketing.
# `-f` flag swaps the two so / serves the full site.
if [[ "${FULL_SITE}" == true ]]; then
    if [[ -f "${SITE_DIR}/index.full.html" ]]; then
        info "Activating full marketing site (-f flag)"
        cp -f "${SITE_DIR}/index.full.html" "${SITE_DIR}/index.html"
        ok "index.html now = full marketing site"
    else
        warn "index.full.html not found — leaving index.html as-is"
    fi
else
    info "Construction page mode (default) — index.html unchanged"
fi

# --- STEP 3: Set permissions ---
info "Setting file permissions..."
chown -R www-data:www-data "${SITE_DIR}"
chmod -R 755 "${SITE_DIR}"
ok "Permissions set"

# --- STEP 4: Build Next.js subapp (event/) ---
if [[ -d "${EVENT_DIR}" ]]; then
    info "Building Next.js subapp at ${EVENT_DIR}..."

    if ! command -v node >/dev/null 2>&1; then
        fail "Node.js not installed. Install Node 20+ (e.g. via nvm or NodeSource)."
    fi
    if ! command -v pm2 >/dev/null 2>&1; then
        info "Installing PM2 globally..."
        npm install -g pm2 || fail "PM2 install failed"
    fi

    if [[ ! -f "${EVENT_DIR}/.env.local" && ! -f "${EVENT_DIR}/.env.production" ]]; then
        warn "${EVENT_DIR}/.env.production not found."
        warn "Create it from event/.env.example before the app can serve real traffic."
    fi

    cd "${EVENT_DIR}"
    info "Installing event/ dependencies (including dev — needed for build)..."
    npm ci --include=dev
    info "Running production build..."
    npm run build
    cd -
    ok "Event subapp built"

    # PM2: restart if running, else start
    if pm2 describe "${PM2_NAME}" >/dev/null 2>&1; then
        info "Restarting PM2 process ${PM2_NAME}..."
        PORT="${EVENT_PORT}" pm2 restart "${PM2_NAME}" --update-env
    else
        info "Starting PM2 process ${PM2_NAME}..."
        cd "${EVENT_DIR}"
        PORT="${EVENT_PORT}" pm2 start npm --name "${PM2_NAME}" -- start
        cd -
    fi
    pm2 save || warn "pm2 save failed (run 'pm2 startup' once to enable boot persistence)"
    ok "Event subapp running on :${EVENT_PORT}"
else
    warn "No event/ subdir found — skipping Next.js build."
fi

# --- STEP 5: Create Nginx config ---
info "Configuring Nginx..."

cat > "${NGINX_CONF}" << NGINXEOF
server {
    listen 80;
    listen [::]:80;
    server_name ${SERVER_NAME};

    root ${SITE_DIR};
    index index.html;

    # Security headers
    add_header X-Frame-Options "SAMEORIGIN" always;
    add_header X-Content-Type-Options "nosniff" always;
    add_header X-XSS-Protection "1; mode=block" always;
    add_header Referrer-Policy "strict-origin-when-cross-origin" always;

    # Cache static assets (root site only)
    location ~* ^(?!/bloom-evolve).+\.(css|js|jpg|jpeg|png|gif|ico|svg|webp|woff|woff2|ttf|eot)$ {
        expires 30d;
        add_header Cache-Control "public, immutable";
    }

    # Paystack webhook needs raw body for HMAC sig verification
    location = /bloom-evolve/api/webhooks/paystack {
        proxy_pass http://127.0.0.1:${EVENT_PORT};
        proxy_http_version 1.1;
        proxy_set_header Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto \$scheme;
        proxy_request_buffering off;
        proxy_buffering off;
        client_max_body_size 1m;
    }

    # Bloom & Evolve subapp (Next.js on PM2)
    location /bloom-evolve {
        proxy_pass http://127.0.0.1:${EVENT_PORT};
        proxy_http_version 1.1;
        proxy_set_header Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto \$scheme;
        proxy_set_header Upgrade \$http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_read_timeout 60s;
    }

    # Static marketing site (root)
    location / {
        try_files \$uri \$uri/ /index.html;
    }

    # Block dotfiles
    location ~ /\. {
        deny all;
        access_log off;
    }

    access_log /var/log/nginx/${SITE_NAME}_access.log;
    error_log  /var/log/nginx/${SITE_NAME}_error.log;
}
NGINXEOF

ok "Nginx config written to ${NGINX_CONF}"

# --- STEP 6: Enable site & test config ---
info "Enabling site..."
ln -sf "${NGINX_CONF}" "/etc/nginx/sites-enabled/${SITE_NAME}"
nginx -t || fail "Nginx config test failed!"
ok "Nginx config is valid"

# --- STEP 7: Reload Nginx ---
info "Reloading Nginx..."
systemctl reload nginx
ok "Nginx reloaded"

# --- STEP 8: SSL (optional) ---
if [[ "${SETUP_SSL}" == true ]]; then
    if [[ -z "${DOMAIN}" ]]; then
        warn "SSL requested but no domain provided. Skipping."
        warn "Re-run with: bash deploy.sh -d yourdomain.com -s"
    else
        info "Requesting SSL certificate for ${DOMAIN}..."
        certbot --nginx \
            -d "${DOMAIN}" \
            --non-interactive \
            --agree-tos \
            --redirect \
            -m andilebshange@gmail.com
        ok "SSL certificate installed and HTTPS redirect enabled"
    fi
fi

# --- DONE ---
echo ""
echo "============================================"
echo -e "  ${GREEN}Deployment complete!${NC}"
echo "============================================"
echo ""

SCHEME="http"
if [[ "${SETUP_SSL}" == true ]]; then SCHEME="https"; fi
HOST="${DOMAIN:-$(curl -s4 ifconfig.me 2>/dev/null || echo "your-server-ip")}"

if [[ "${FULL_SITE}" == true ]]; then
    echo -e "  Marketing site: ${CYAN}${SCHEME}://${HOST}${NC}"
else
    echo -e "  Coming-soon page: ${CYAN}${SCHEME}://${HOST}${NC}"
fi
echo -e "  Bloom event:    ${CYAN}${SCHEME}://${HOST}/bloom-evolve${NC}"
echo -e "  Admin:          ${CYAN}${SCHEME}://${HOST}/bloom-evolve/admin${NC}"
echo -e "  Door scanner:   ${CYAN}${SCHEME}://${HOST}/bloom-evolve/scan${NC}"

echo ""
echo "  Next steps:"
if [[ -z "${DOMAIN}" ]]; then
    echo "  - Point your domain's DNS to this server"
    echo "  - Re-run: bash deploy.sh -d ${DOMAIN:-sbuciechef.net} -s"
fi
echo "  - Populate ${EVENT_DIR}/.env.production from event/.env.example"
echo "  - Run Supabase SQL: ${EVENT_DIR}/supabase/schema.sql"
echo "  - Set Paystack webhook URL: ${SCHEME}://${HOST}/bloom-evolve/api/webhooks/paystack"
echo "  - 'pm2 startup' once to persist PM2 across reboots"
echo ""
echo "  Toggle marketing site live:"
echo "    bash ${SITE_DIR}/deploy.sh -d ${DOMAIN:-sbuciechef.net} -s -f"
echo ""
echo "  To update later, push to repo then re-run deploy.sh."
echo ""
