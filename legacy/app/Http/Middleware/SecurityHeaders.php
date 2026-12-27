<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Vite;
use Symfony\Component\HttpFoundation\Response;

/**
 * Baseline security headers. New pages (Vue islands) get a strict nonce-based
 * CSP. Legacy pages still need inline handlers, so they get a report-only CSP:
 * the violations it reports are the migration backlog (docs/security.md).
 */
class SecurityHeaders
{
    /**
     * Allow the running Vite dev server, read from the hot file it writes (its address may be
     * localhost, 127.0.0.1 or [::1]; a fixed "localhost" blocked hot reload, R10-04).
     */
    private static function devServerSources(): string
    {
        $hot = Vite::hotFile();
        if (! is_file($hot)) {
            return '';
        }
        $url = rtrim(trim((string) file_get_contents($hot)), '/');
        if (! preg_match('#^https?://[^/\s]+$#', $url)) {
            return '';
        }
        // CSP cannot express IP literals like [::1]; loopback addresses are the same machine as localhost
        $url = preg_replace('#//(\[::1\]|127\.0\.0\.1)(:|$)#', '//localhost$2', $url);

        return ' '.$url.' '.preg_replace('#^http#', 'ws', $url);
    }

    public function handle(Request $request, Closure $next): Response
    {
        $nonce = Vite::useCspNonce();

        /** @var Response $response */
        $response = $next($request);

        $response->headers->set('X-Content-Type-Options', 'nosniff');
        $response->headers->set('X-Frame-Options', 'DENY');
        $response->headers->set('Referrer-Policy', 'strict-origin-when-cross-origin');
        $response->headers->set('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');

        $isHtml = str_contains((string) $response->headers->get('Content-Type'), 'text/html');
        if (! $isHtml) {
            return $response;
        }

        $dev = app()->environment('local') ? self::devServerSources() : '';
        $strict = "default-src 'self'; script-src 'self' 'nonce-$nonce'$dev; style-src 'self' 'unsafe-inline'$dev; img-src 'self' data:; connect-src 'self'$dev; frame-ancestors 'none'; base-uri 'self'; form-action 'self'";

        $legacyPage = $request->is('legacy', 'legacy/*') || ! $request->attributes->get('strict_csp', false);
        $response->headers->set($legacyPage ? 'Content-Security-Policy-Report-Only' : 'Content-Security-Policy', $strict);

        return $response;
    }
}
