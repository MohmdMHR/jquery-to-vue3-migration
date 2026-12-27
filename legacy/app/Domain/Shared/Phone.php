<?php

declare(strict_types=1);

namespace App\Domain\Shared;

/** Mirrors app/src/shared/domain/validation.ts. */
final class Phone
{
    public const MOROCCAN = '/^(?:\+212|0)[5-7]\d{8}$/';

    public static function normalise(mixed $raw): mixed
    {
        // \p{Z} with /u also strips no-break spaces (U+00A0, U+202F) like JS \s does (R2-P2)
        return is_string($raw) ? preg_replace('/[\s\p{Z}\x{FEFF}.\-()]/u', '', $raw) : $raw;
    }

    public static function toE164(string $normalised): string
    {
        return str_starts_with($normalised, '0') ? '+212'.substr($normalised, 1) : $normalised;
    }
}
