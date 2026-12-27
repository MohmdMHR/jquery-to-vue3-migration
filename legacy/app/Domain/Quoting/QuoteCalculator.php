<?php

declare(strict_types=1);

namespace App\Domain\Quoting;

use InvalidArgumentException;

/**
 * Server-side quote totals. Same rules as app/src/contexts/quoting/domain/totals.ts
 * (CONTRIBUTING.md "Domain rules"); both run contracts/fixtures/quote-totals.json.
 * Integers only: amounts in minor units, rates in basis points.
 */
final class QuoteCalculator
{
    public const VAT_RATES_BPS = [0, 700, 1000, 1400, 2000];

    public const MAX_QUANTITY = 9999;

    public const MAX_UNIT_PRICE_MINOR = 100_000_000;

    public const MAX_LINES = 200;

    private const SCALE = 10_000;

    /**
     * @param  list<array{quantity:int, unitPriceMinor:int, discountBps:int, vatRateBps:int}>  $lines
     * @return array{subtotal:int, quoteDiscount:int, vat:int, total:int,
     *               vatGroups:list<array{rateBps:int, taxable:int, vat:int}>,
     *               lines:list<array{net:int, lineDiscount:int, afterLineDiscount:int, quoteDiscountShare:int, taxable:int}>}
     */
    public static function compute(array $lines, int $quoteDiscountBps): array
    {
        if (count($lines) > self::MAX_LINES) {
            throw new InvalidArgumentException('A quote holds at most '.self::MAX_LINES.' lines');
        }
        self::assertBps($quoteDiscountBps, 'quote discount');

        $partial = [];
        foreach ($lines as $i => $line) {
            self::assertLine($line, $i);
            $net = $line['quantity'] * $line['unitPriceMinor'];
            $lineDiscount = self::mulDivRound($net, $line['discountBps'], self::SCALE);
            $partial[] = [
                'net' => $net,
                'lineDiscount' => $lineDiscount,
                'afterLineDiscount' => $net - $lineDiscount,
                'vatRateBps' => $line['vatRateBps'],
            ];
        }

        $subtotal = array_sum(array_column($partial, 'afterLineDiscount'));
        $quoteDiscount = self::mulDivRound($subtotal, $quoteDiscountBps, self::SCALE);
        $shares = self::allocate($quoteDiscount, array_column($partial, 'afterLineDiscount'));

        $groups = [];
        $outLines = [];
        foreach ($partial as $i => $p) {
            $taxable = $p['afterLineDiscount'] - $shares[$i];
            $groups[$p['vatRateBps']] = ($groups[$p['vatRateBps']] ?? 0) + $taxable;
            $outLines[] = [
                'net' => $p['net'],
                'lineDiscount' => $p['lineDiscount'],
                'afterLineDiscount' => $p['afterLineDiscount'],
                'quoteDiscountShare' => $shares[$i],
                'taxable' => $taxable,
            ];
        }
        ksort($groups);

        $vatGroups = [];
        foreach ($groups as $rate => $taxable) {
            $vatGroups[] = ['rateBps' => $rate, 'taxable' => $taxable, 'vat' => self::mulDivRound($taxable, $rate, self::SCALE)];
        }
        $vat = array_sum(array_column($vatGroups, 'vat'));

        return [
            'subtotal' => $subtotal,
            'quoteDiscount' => $quoteDiscount,
            'vat' => $vat,
            'total' => $subtotal - $quoteDiscount + $vat,
            'vatGroups' => $vatGroups,
            'lines' => $outLines,
        ];
    }

    /** round($a * $b / $d), half away from zero, integers only. */
    public static function mulDivRound(int $a, int $b, int $d): int
    {
        $num = $a * $b;
        $negative = ($num < 0) !== ($d < 0);
        $absNum = abs($num);
        $absD = abs($d);
        $q = intdiv($absNum, $absD);
        if (2 * ($absNum % $absD) >= $absD) {
            $q++;
        }

        return $negative ? -$q : $q;
    }

    /**
     * Largest remainder allocation: parts add up exactly to $total.
     *
     * @param  list<int>  $weights
     * @return list<int>
     */
    public static function allocate(int $total, array $weights): array
    {
        if ($weights === []) {
            return [];
        }
        $sum = array_sum($weights);
        if ($sum === 0) {
            return array_map(fn ($i) => $i === 0 ? $total : 0, array_keys($weights));
        }
        $sign = $total < 0 ? -1 : 1;
        $abs = abs($total);
        $parts = [];
        $remainders = [];
        foreach ($weights as $i => $w) {
            // abs * w can exceed int64 for in-range quotes (R1-01): do the product in arbitrary precision
            $product = bcmul((string) $abs, (string) $w);
            $parts[$i] = (int) bcdiv($product, (string) $sum, 0);
            $remainders[] = ['i' => $i, 'r' => (int) bcmod($product, (string) $sum)];
        }
        $left = $abs - array_sum($parts);
        usort($remainders, fn ($a, $b) => $a['r'] === $b['r'] ? $a['i'] <=> $b['i'] : $b['r'] <=> $a['r']);
        foreach ($remainders as $rem) {
            if ($left === 0) {
                break;
            }
            $parts[$rem['i']]++;
            $left--;
        }

        return array_map(fn ($p) => $p * $sign, $parts);
    }

    private static function assertBps(mixed $v, string $label): void
    {
        if (! is_int($v) || $v < 0 || $v > self::SCALE) {
            throw new InvalidArgumentException("$label must be an integer between 0 and 10000 bps");
        }
    }

    /** @param array<string, mixed> $line */
    private static function assertLine(array $line, int $i): void
    {
        $where = 'line '.($i + 1);
        $q = $line['quantity'] ?? null;
        if (! is_int($q) || $q < 1 || $q > self::MAX_QUANTITY) {
            throw new InvalidArgumentException("$where: quantity must be a whole number between 1 and ".self::MAX_QUANTITY);
        }
        $p = $line['unitPriceMinor'] ?? null;
        if (! is_int($p) || $p < 0 || $p > self::MAX_UNIT_PRICE_MINOR) {
            throw new InvalidArgumentException("$where: unit price out of range");
        }
        self::assertBps($line['discountBps'] ?? null, "$where: discount");
        if (! in_array($line['vatRateBps'] ?? null, self::VAT_RATES_BPS, true)) {
            throw new InvalidArgumentException("$where: unsupported VAT rate");
        }
    }
}
