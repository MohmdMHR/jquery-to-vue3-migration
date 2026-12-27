<?php

namespace App\Http\Controllers\Api\V1;

use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

/**
 * Idempotency-Key handling for POSTs that create things (double clicks,
 * retries after a timeout, refresh mid-request). Same key + same body replays
 * the first result; same key + different body is refused with 409.
 */
trait Idempotency
{
    protected function idempotencyKey(Request $request): string
    {
        $key = (string) $request->header('Idempotency-Key', '');
        if (! Str::isUuid($key)) {
            throw ValidationException::withMessages(['idempotency_key' => 'An Idempotency-Key header (UUID) is required.']);
        }

        return strtolower($key);
    }

    protected function requestHash(array $validated): string
    {
        return hash('sha256', json_encode($this->sortRecursive($validated), JSON_THROW_ON_ERROR));
    }

    private function sortRecursive(array $a): array
    {
        if (! array_is_list($a)) {
            ksort($a);
        }

        return array_map(fn ($v) => is_array($v) ? $this->sortRecursive($v) : $v, $a);
    }
}
