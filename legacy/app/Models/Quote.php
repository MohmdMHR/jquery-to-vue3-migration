<?php

namespace App\Models;

use Database\Factories\QuoteFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Facades\DB;

class Quote extends Model
{
    /** @use HasFactory<QuoteFactory> */
    use HasFactory;

    public const STATUSES = ['draft', 'sent', 'accepted'];

    /** Business timezone for the year in a reference; the front end uses the same (business-time.ts). */
    public const BUSINESS_TIMEZONE = 'Africa/Casablanca';

    protected $fillable = [
        'reference', 'customer_id', 'status', 'discount_bps',
        'subtotal_minor', 'discount_minor', 'vat_minor', 'total_minor', 'idempotency_key',
    ];

    protected function casts(): array
    {
        return [
            'customer_id' => 'integer',
            'discount_bps' => 'integer',
            'subtotal_minor' => 'integer',
            'discount_minor' => 'integer',
            'vat_minor' => 'integer',
            'total_minor' => 'integer',
        ];
    }

    /** @return BelongsTo<Customer, $this> */
    public function customer(): BelongsTo
    {
        return $this->belongsTo(Customer::class);
    }

    /** @return HasMany<QuoteLine, $this> */
    public function lines(): HasMany
    {
        return $this->hasMany(QuoteLine::class);
    }

    /** Next reference for the given year, e.g. Q-2026-0042. */
    public static function businessYear(): int
    {
        return (int) now(self::BUSINESS_TIMEZONE)->format('Y'); // the year people see on the date (R14-data-05)
    }

    /** Highest number already used this year, whoever wrote it (the legacy page still uses COUNT()+1, L-025). */
    private static function lastUsed(int $year): int
    {
        $prefix = sprintf('Q-%d-', $year);
        // order by length first: as strings "9999" > "10000" (R1-06)
        $last = static::query()->where('reference', 'like', $prefix.'%')
            ->orderByRaw('LENGTH(reference) DESC')->orderByDesc('reference')->value('reference');

        return $last ? (int) substr($last, strlen($prefix)) : 0;
    }

    /** Create the year's counter row if missing. Call outside the save transaction (no gap-lock deadlock). */
    public static function ensureCounter(int $year): void
    {
        DB::table('quote_counters')->insertOrIgnore(['year' => $year, 'last' => static::lastUsed($year)]);
    }

    /**
     * Next reference for the year. Call inside the save transaction: the counter row stays locked until
     * commit, so concurrent saves take numbers one after another (R15-data-02).
     */
    public static function nextReference(?int $year = null): string
    {
        $year ??= static::businessYear();
        // no insert here: INSERT IGNORE on an existing row takes a shared lock, and two saves holding it
        // while both wait for the exclusive one deadlock. The caller creates the row before the transaction.
        $row = DB::table('quote_counters')->where('year', $year)->lockForUpdate()->first();
        if ($row === null) {
            static::ensureCounter($year); // only if a caller skipped ensureCounter (e.g. a test on a fresh year)
            $row = DB::table('quote_counters')->where('year', $year)->lockForUpdate()->first();
        }
        $n = max((int) $row->last, static::lastUsed($year)) + 1;
        DB::table('quote_counters')->where('year', $year)->update(['last' => $n]);

        return sprintf('Q-%d-', $year).str_pad((string) $n, 4, '0', STR_PAD_LEFT);
    }
}
