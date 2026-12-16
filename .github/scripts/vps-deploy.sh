#!/usr/bin/env bash
# Deploy the bobal-online monorepo on the VPS. Touches only this app's
# directory, PM2 processes, and nginx site. Other apps are left alone.
set -euo pipefail

APP_PATH="${1:?app path required}"
cd "$APP_PATH"

set_env() {
  local key="$1"
  local value="$2"
  local file="$APP_PATH/.env"
  touch "$file"
  chmod 600 "$file"
  if grep -q "^${key}=" "$file"; then
    sed -i "s|^${key}=.*|${key}=${value}|" "$file"
  else
    printf '%s=%s\n' "$key" "$value" >>"$file"
  fi
}

set_env API_PORT 3111
set_env WEB_ORIGIN "https://dev.bobal.online"
set_env NEXT_PUBLIC_API_URL "https://dev.bobal.online/api/v1"
set_env EXPO_PUBLIC_API_URL "https://dev.bobal.online/api/v1"
# Card images request https://dev.bobal.online/uploads/<file>. That public host
# is also the Next server, so the rewrite must target the API process directly.
# Using the public origin here makes Next proxy back to itself until nginx
# returns 400 Request Header Or Cookie Too Large.
set_env API_ORIGIN "http://127.0.0.1:3111"

if ! grep -q '^JWT_SECRET=.' "$APP_PATH/.env" || grep -q '^JWT_SECRET=.*replace-with' "$APP_PATH/.env"; then
  set_env JWT_SECRET "$(openssl rand -hex 32)"
fi
if ! grep -q '^JWT_ACCESS_TTL=' "$APP_PATH/.env"; then
  set_env JWT_ACCESS_TTL 15m
fi

export PATH="/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin:${PATH:-}"
command -v node >/dev/null
command -v pm2 >/dev/null
command -v nginx >/dev/null

corepack enable
corepack prepare pnpm@10.24.0 --activate
pnpm install --frozen-lockfile

set -a
# shellcheck disable=SC1091
source "$APP_PATH/.env"
set +a
export API_PORT=3111
export WEB_ORIGIN="https://dev.bobal.online"
export NEXT_PUBLIC_API_URL="https://dev.bobal.online/api/v1"
export EXPO_PUBLIC_API_URL="https://dev.bobal.online/api/v1"
export API_ORIGIN="http://127.0.0.1:3111"

pnpm --filter @bobal/api build
pnpm --filter @bobal/web build
pnpm --filter @bobal/api migration:run

pm2 delete bobal-online-api >/dev/null 2>&1 || true
pm2 delete bobal-online-web >/dev/null 2>&1 || true

pm2 start "$APP_PATH/apps/api/dist/main.js" \
  --name bobal-online-api \
  --cwd "$APP_PATH" \
  --update-env

pm2 start "$APP_PATH/apps/web/node_modules/next/dist/bin/next" \
  --name bobal-online-web \
  --cwd "$APP_PATH/apps/web" \
  --update-env \
  -- start -H 127.0.0.1 -p 3110

wait_http() {
  local url="$1"
  local attempt
  for attempt in $(seq 1 20); do
    if curl -fsS "$url" >/dev/null; then
      curl -fsS "$url"
      echo
      return 0
    fi
    sleep 2
  done
  echo "timed out waiting for $url" >&2
  pm2 logs bobal-online-api --lines 80 --nostream || true
  pm2 logs bobal-online-web --lines 80 --nostream || true
  return 1
}

wait_http "http://127.0.0.1:3111/api/v1/health"
wait_http "http://127.0.0.1:3110/"

if [ ! -s /etc/letsencrypt/live/dev.bobal.online/fullchain.pem ]; then
  certbot certonly --nginx -d dev.bobal.online \
    --non-interactive --agree-tos --keep-until-expiring
fi

cat >/etc/nginx/sites-available/bobal-online <<'NGINX'
server {
    listen 80;
    server_name dev.bobal.online;
    return 301 https://$host$request_uri;
}

server {
    listen 443 ssl;
    server_name dev.bobal.online;

    ssl_certificate /etc/letsencrypt/live/dev.bobal.online/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/dev.bobal.online/privkey.pem;
    include /etc/letsencrypt/options-ssl-nginx.conf;
    ssl_dhparam /etc/letsencrypt/ssl-dhparams.pem;

    client_max_body_size 20m;

    # Show cover files are written under apps/api/uploads and served by Nest
    # at /uploads, outside the /api/v1 prefix. No URI on proxy_pass, so
    # /uploads/<file> reaches the API unchanged.
    location /uploads/ {
        proxy_pass http://127.0.0.1:3111;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }

    location /api/ {
        proxy_pass http://127.0.0.1:3111;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }

    location / {
        proxy_pass http://127.0.0.1:3110;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
NGINX

ln -sfn /etc/nginx/sites-available/bobal-online /etc/nginx/sites-enabled/bobal-online
nginx -t
systemctl reload nginx

pm2 delete bobal-online >/dev/null 2>&1 || true
pm2 save
