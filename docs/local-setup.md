# Running it

**In short:** four ways to run the project: Docker (one command), plain PHP, LAMP or WAMP. Pick one; each is a short list of steps.

Requirements for every option: Node 22.22+ (or 24 LTS) with pnpm (`corepack enable`), and for the Laravel app **PHP 8.4+** (the locked Symfony 8 packages need it) with `pdo_mysql` or `pdo_sqlite`, `mbstring`, `intl`, `bcmath`, plus Composer.

## Option A: Docker (whole stack)

```bash
cp .env.docker.example .env.docker
# fill APP_KEY (php artisan key:generate --show, or: echo "base64:$(openssl rand -base64 32)") and DB_PASSWORD
# for a private local demo set DEMO_LOGINS=true to get the demo logins (never on a reachable host)
docker compose --env-file .env.docker up --build
```

Open http://localhost:8080. Services: `web` (nginx), `app` (php-fpm, read-only), `mysql` (8.4), `migrate` (one-shot: migrations + demo seed).

## Option B: plain PHP (fastest for development)

```bash
pnpm install
cd legacy && composer install && cp .env.example .env && php artisan key:generate
php artisan migrate:fresh --seed        # SQLite by default
pnpm --filter @demo/legacy build        # or: pnpm --filter @demo/legacy dev (hot reload)
php artisan serve                        # http://127.0.0.1:8000
```

## Option C: LAMP (Ubuntu/Debian, Apache + MySQL)

```bash
# Ubuntu 24.04 ships PHP 8.3: add PHP 8.4 first (ondrej PPA), Debian 13 / Ubuntu 25.04+ have it built in
sudo add-apt-repository ppa:ondrej/php && sudo apt update
sudo apt install apache2 mysql-server php8.4 php8.4-{mysql,mbstring,intl,xml,curl,zip,bcmath} libapache2-mod-php8.4 composer
sudo mysql -e "CREATE DATABASE demo; CREATE USER 'demo'@'localhost' IDENTIFIED BY 'choose-a-password'; GRANT ALL ON demo.* TO 'demo'@'localhost';"
cd /var/www && sudo git clone <your-fork> jquery-to-vue3 && sudo chown -R "$USER": jquery-to-vue3 && cd jquery-to-vue3
pnpm install && pnpm --filter @demo/legacy build
cd legacy && composer install --no-dev && cp .env.example .env && php artisan key:generate
# .env: DB_CONNECTION=mysql, DB_DATABASE=demo, DB_USERNAME=demo, DB_PASSWORD=..., APP_URL=http://demo.test
#       (portal/quoting API sessions: Sanctum trusts the APP_URL host; for any other host add it to SANCTUM_STATEFUL_DOMAINS)
# on a server others can reach: APP_ENV=production, APP_DEBUG=false (also keeps the demo logins out)
php artisan migrate --seed --force
sudo chown -R www-data:www-data storage bootstrap/cache
```

Apache virtual host (`/etc/apache2/sites-available/demo.conf`), then `sudo a2enmod rewrite && sudo a2ensite demo && sudo systemctl reload apache2`:

```apache
<VirtualHost *:80>
    ServerName demo.test
    DocumentRoot /var/www/jquery-to-vue3/legacy/public
    <Directory /var/www/jquery-to-vue3/legacy/public>
        AllowOverride All
        Require all granted
    </Directory>
</VirtualHost>
```

Laravel's `public/.htaccess` handles the rewrites. Add `127.0.0.1 demo.test` to `/etc/hosts`.

## Option D: WAMP (Windows)

1. Install WampServer with PHP 8.4+ (left-click the tray icon → PHP → Version; add the 8.4 addon from wampserver.aviatechno.net if it is not listed). Enable `intl`, `pdo_mysql`, `mbstring`, `bcmath` in PHP → PHP extensions.
2. Install Composer for Windows (point it at WAMP's `php.exe`) and Node 22 LTS, then `corepack enable`.
3. Clone the repo into `C:\wamp64\www\jquery-to-vue3`.
4. In phpMyAdmin (http://localhost/phpmyadmin) create a database `demo` and a user with rights on it.
5. In a terminal:
   ```bat
   cd C:\wamp64\www\jquery-to-vue3
   pnpm install
   pnpm --filter @demo/legacy build
   cd legacy
   composer install
   copy .env.example .env
   php artisan key:generate
   ```
   Edit `legacy\.env`: `DB_CONNECTION=mysql`, `DB_DATABASE=demo`, `DB_USERNAME`, `DB_PASSWORD`, `APP_URL=http://demo.test`.
6. `php artisan migrate --seed`
7. WAMP tray → Your VirtualHosts → VirtualHost Management: name `demo.test`, path `C:/wamp64/www/jquery-to-vue3/legacy/public`. Restart DNS from the tray menu.
8. Open http://demo.test.

## Useful commands

| Command | What |
|---|---|
| `pnpm test` | All Vitest suites (app + ui) |
| `cd legacy && php artisan test` | PHP tests |
| `pnpm --filter @demo/legacy build && PW_CHANNEL=chrome pnpm test:e2e` | E2E + axe (`PW_CHANNEL` optional: uses installed Chrome) |
| `pnpm storybook` | Component library on http://localhost:6006 |
| `pnpm dev` | Standalone Vue app with in-memory demo data |
| `php artisan flags:set` | Show flags; `php artisan flags:set quotes.vue off` rolls back. `.env` `FEATURE_*` values are defaults only: once read, the stored value wins |
| `php artisan users:create you@company.test --staff` | Create a staff login (or `--customer=<id>` for a portal login) on a host without demo logins; asks for the password |
| `node scripts/metrics.mjs` | Re-measure everything in `metrics/` |
| `pnpm --filter @demo/emails build` | Rebuild the Maizzle email into Blade |

Demo logins (seeded outside production, or with `DEMO_LOGINS=true`): quoting tool `staff@example.test` / `password`; customer portal `portal@example.test` / `password`.
