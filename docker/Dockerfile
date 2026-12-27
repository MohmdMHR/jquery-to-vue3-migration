# syntax=docker/dockerfile:1.7
# One Dockerfile, three targets: assets (node build), app (php-fpm), web (nginx).

FROM node:22-alpine AS assets
WORKDIR /repo
RUN corepack enable
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml tsconfig.base.json ./
COPY app/package.json app/
COPY legacy/package.json legacy/
COPY packages/ui/package.json packages/ui/
COPY showcase/package.json showcase/
COPY emails/package.json emails/
RUN pnpm install --frozen-lockfile --ignore-scripts
COPY contracts contracts
COPY app app
COPY packages/ui packages/ui
COPY legacy/vite.config.js legacy/
COPY legacy/resources/js legacy/resources/js
# Tailwind scans the Blade views for classes (R3-08)
COPY legacy/resources/views legacy/resources/views
RUN pnpm --filter @demo/legacy build

FROM composer:2 AS vendor
WORKDIR /app
COPY legacy/composer.json legacy/composer.lock ./
# the build image lacks bcmath; the runtime image below installs it (checked by composer.json ext-bcmath)
RUN composer install --no-dev --no-scripts --no-autoloader --prefer-dist --no-interaction --ignore-platform-req=ext-bcmath
COPY legacy/ ./
RUN mkdir -p storage/framework/cache storage/framework/sessions storage/framework/views storage/logs bootstrap/cache \
 # never ship a package manifest cached on a dev machine (R12-02); the next artisan call rebuilds it for --no-dev
 && rm -f bootstrap/cache/packages.php bootstrap/cache/services.php bootstrap/cache/config.php bootstrap/cache/routes-*.php \
 && composer dump-autoload --optimize --no-dev --ignore-platform-req=ext-bcmath

FROM php:8.4-fpm-alpine AS app
RUN apk add --no-cache icu-libs \
 && apk add --no-cache --virtual .build icu-dev \
 && docker-php-ext-install pdo_mysql intl opcache bcmath \
 && apk del .build
COPY docker/php/php.ini /usr/local/etc/php/conf.d/zz-app.ini
WORKDIR /var/www/html
COPY --from=vendor --chown=www-data:www-data /app ./
COPY --from=assets --chown=www-data:www-data /repo/legacy/public/build ./public/build
COPY --chown=www-data:www-data contracts /var/www/contracts
RUN rm -f .env .env.* public/hot && mkdir -p storage/framework/cache storage/framework/sessions storage/framework/views storage/logs bootstrap/cache \
 && chown -R www-data:www-data storage bootstrap/cache
USER www-data
HEALTHCHECK --interval=10s --timeout=3s --retries=5 CMD php-fpm -t >/dev/null 2>&1 || exit 1

FROM nginx:1.27-alpine AS web
COPY docker/nginx/default.conf /etc/nginx/conf.d/default.conf
COPY legacy/public /var/www/html/public
COPY --from=assets /repo/legacy/public/build /var/www/html/public/build
RUN rm -f /var/www/html/public/hot
