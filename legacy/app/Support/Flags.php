<?php

namespace App\Support;

use Illuminate\Support\Facades\Request;
use InvalidArgumentException;
use Laravel\Pennant\Feature;

/**
 * Global (not per-user) feature flags on top of Laravel Pennant.
 * One fixed scope so a flip applies to every visitor at once.
 */
final class Flags
{
    public const SCOPE = '__global__';

    /** @return list<string> */
    public static function names(): array
    {
        return array_keys(config('features.flags'));
    }

    public static function define(): void
    {
        foreach (config('features.flags') as $name => $default) {
            Feature::define($name, fn () => $default);
        }
    }

    public static function active(string $name): bool
    {
        self::assertKnown($name);
        if (config('features.allow_query_override') && Request::query('flags') === 'legacy') {
            return false;
        }

        return Feature::for(self::SCOPE)->active($name);
    }

    public static function set(string $name, bool $on): void
    {
        self::assertKnown($name);
        $on ? Feature::for(self::SCOPE)->activate($name) : Feature::for(self::SCOPE)->deactivate($name);
    }

    /** @return array<string, bool> */
    public static function all(): array
    {
        return collect(self::names())->mapWithKeys(fn ($n) => [$n => Feature::for(self::SCOPE)->active($n)])->all();
    }

    private static function assertKnown(string $name): void
    {
        if (! in_array($name, self::names(), true)) {
            throw new InvalidArgumentException("Unknown flag [$name]");
        }
    }
}
