---
name: D-05-nginx-reverse-proxy
description: 設定 Nginx 反向代理，將 /api/stock/ 導向 stock-api-service:3002、/api/auth/ 導向 auth-service:3001、/ 導向前端、/admin/ 導向 admin。包含 gzip 壓縮、靜態資源快取、rate limiting、SPA 路由支援。需在 D-04 完成後執行。
---

# D-05｜Nginx 反向代理設定

## 角色
DevOps / 基礎設施工程師

## 輸入
- D-04 完成（docker-compose.yml，nginx service 已設定）

## 輸出
- `.docker/nginx/nginx.conf`
- `.docker/nginx/conf.d/default.conf`

---

## 執行步驟

### Step 1｜.docker/nginx/nginx.conf

```nginx
# .docker/nginx/nginx.conf

user  nginx;
worker_processes  auto;
error_log  /var/log/nginx/error.log warn;
pid        /var/run/nginx.pid;

events {
  worker_connections  1024;
  use epoll;
  multi_accept on;
}

http {
  include       /etc/nginx/mime.types;
  default_type  application/octet-stream;

  # ── 日誌格式 ──
  log_format main '$remote_addr - $remote_user [$time_local] '
                   '"$request" $status $body_bytes_sent '
                   '"$http_referer" "$http_user_agent" '
                   '$request_time';

  access_log /var/log/nginx/access.log main;

  # ── 效能 ──
  sendfile        on;
  tcp_nopush      on;
  tcp_nodelay     on;
  keepalive_timeout 65;
  server_tokens   off;   # 不洩露 nginx 版本

  # ── Gzip 壓縮 ──
  gzip              on;
  gzip_vary         on;
  gzip_proxied      any;
  gzip_comp_level   6;
  gzip_min_length   1024;
  gzip_types
    text/plain
    text/css
    text/xml
    application/json
    application/javascript
    application/xml+rss
    application/atom+xml
    image/svg+xml;

  # ── Rate Limiting（防止 API 濫用）──
  limit_req_zone $binary_remote_addr zone=api:10m rate=60r/m;
  limit_req_zone $binary_remote_addr zone=auth:10m rate=20r/m;

  # ── 上游服務 ──
  upstream stock_api {
    server stock-api-service:3002;
    keepalive 32;
  }

  upstream auth_api {
    server auth-service:3001;
    keepalive 16;
  }

  upstream web_app {
    server web:80;
  }

  upstream admin_app {
    server admin:80;
  }

  include /etc/nginx/conf.d/*.conf;
}
```

---

### Step 2｜.docker/nginx/conf.d/default.conf

```nginx
# .docker/nginx/conf.d/default.conf

# ── HTTP → HTTPS 重導向（正式環境）──
# server {
#   listen 80;
#   server_name yourdomain.com;
#   return 301 https://$host$request_uri;
# }

# ── 主要伺服器 ──
server {
  listen 80;
  # listen 443 ssl http2;  # 正式環境啟用
  server_name localhost;

  # SSL 憑證（正式環境啟用）
  # ssl_certificate     /etc/nginx/ssl/fullchain.pem;
  # ssl_certificate_key /etc/nginx/ssl/privkey.pem;
  # ssl_protocols TLSv1.2 TLSv1.3;
  # ssl_ciphers ECDHE-ECDSA-AES128-GCM-SHA256:ECDHE-RSA-AES128-GCM-SHA256;

  # ── 安全 Headers ──
  add_header X-Frame-Options "SAMEORIGIN";
  add_header X-Content-Type-Options "nosniff";
  add_header Referrer-Policy "strict-origin-when-cross-origin";

  # ── Stock API ──
  location /api/stock/ {
    limit_req zone=api burst=30 nodelay;

    proxy_pass         http://stock_api/api/;
    proxy_http_version 1.1;
    proxy_set_header   Connection "";
    proxy_set_header   Host $host;
    proxy_set_header   X-Real-IP $remote_addr;
    proxy_set_header   X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header   X-Forwarded-Proto $scheme;

    # 超時設定
    proxy_connect_timeout 10s;
    proxy_send_timeout    30s;
    proxy_read_timeout    30s;

    # Swagger（只在開發環境對外）
    # location /api/stock/docs {
    #   deny all;  # 正式環境關閉
    # }
  }

  # ── Auth API ──
  location /api/auth/ {
    limit_req zone=auth burst=10 nodelay;

    proxy_pass         http://auth_api/api/;
    proxy_http_version 1.1;
    proxy_set_header   Connection "";
    proxy_set_header   Host $host;
    proxy_set_header   X-Real-IP $remote_addr;
    proxy_set_header   X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header   X-Forwarded-Proto $scheme;

    proxy_connect_timeout 10s;
    proxy_send_timeout    30s;
    proxy_read_timeout    30s;
  }

  # ── Google OAuth Callback（需保留完整路徑）──
  location /api/auth/google/ {
    proxy_pass         http://auth_api/api/auth/google/;
    proxy_set_header   Host $host;
    proxy_set_header   X-Real-IP $remote_addr;
    proxy_set_header   X-Forwarded-Proto $scheme;
  }

  # ── Admin 後台 ──
  location /admin/ {
    # IP 白名單（正式環境建議限制）
    # allow 1.2.3.4;
    # deny all;

    proxy_pass         http://admin_app/;
    proxy_set_header   Host $host;
    proxy_set_header   X-Real-IP $remote_addr;

    # SPA 路由
    proxy_intercept_errors on;
    error_page 404 = /admin/index.html;
  }

  # ── 前端靜態資源（hashed filename 長期快取）──
  location ~* \.(js|css|woff2|woff|ttf|png|jpg|svg|ico)$ {
    proxy_pass         http://web_app;
    proxy_set_header   Host $host;

    proxy_cache_bypass $http_pragma;
    add_header Cache-Control "public, max-age=31536000, immutable";
  }

  # ── 前端 SPA（其他所有路徑）──
  location / {
    proxy_pass         http://web_app;
    proxy_http_version 1.1;
    proxy_set_header   Host $host;
    proxy_set_header   X-Real-IP $remote_addr;
    proxy_set_header   Upgrade $http_upgrade;
    proxy_set_header   Connection "upgrade";

    proxy_connect_timeout 10s;
    proxy_read_timeout    30s;
  }

  # ── 健康檢查端點（不計入 log）──
  location /nginx-health {
    access_log off;
    return 200 'ok';
    add_header Content-Type text/plain;
  }
}
```

---

### Step 3｜路由對照表

| 請求路徑 | 代理目標 | 說明 |
|---------|---------|------|
| `/api/stock/*` | `stock-api:3002/api/*` | 行情 API（rate limit: 60/min）|
| `/api/auth/*` | `auth-service:3001/api/*` | 認證 API（rate limit: 20/min）|
| `/api/auth/google/*` | `auth-service:3001/api/auth/google/*` | Google OAuth（不截斷路徑）|
| `/admin/*` | `admin:80/*` | 後台管理 |
| `/*.js`, `/*.css` | `web:80` | 靜態資源（長期快取）|
| `/*` | `web:80` | 前端 SPA |

---

### Step 4｜測試 nginx 設定

```bash
# 驗證設定語法
docker exec ts_nginx nginx -t

# 重載設定（不重啟）
docker exec ts_nginx nginx -s reload

# 查看 access log
docker logs ts_nginx --follow

# 測試各路徑
curl http://localhost/                          # 前端
curl http://localhost/api/stock/market/overview # Stock API
curl http://localhost/api/auth/health           # Auth Service
curl http://localhost/admin/                    # Admin
curl http://localhost/nginx-health              # Nginx 健康
```

---

## 驗收檢查

| 項目 | 測試方式 | 預期結果 |
|------|---------|---------|
| 語法檢查 | `nginx -t` | `syntax is ok` |
| 前端可訪問 | `curl localhost/` | 回傳 HTML |
| Stock API | `curl localhost/api/stock/health` | `{"status":"ok"}` |
| Auth API | `curl localhost/api/auth/health` | `{"status":"ok"}` |
| Admin | `curl localhost/admin/` | 回傳 HTML |
| Rate limit | 快速呼叫 API 超過 60 次 | 503 Too Many Requests |
| 靜態快取 | 查看回應 header | `Cache-Control: max-age=31536000` |
| gzip | `curl -H "Accept-Encoding: gzip" localhost/api/stock/market/overview` | 回應含 `Content-Encoding: gzip` |

---

## 注意事項
- Auth rate limit 設為 20/min（比 API 更嚴），防止暴力破解
- Google OAuth callback 需獨立 location block，確保路徑不被截斷
- `server_tokens off` 隱藏 nginx 版本號，減少資訊洩露
- 正式環境需開啟 SSL 並將 HTTP 重導向 HTTPS


---