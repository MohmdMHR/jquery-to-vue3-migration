<?php

namespace App\Support;

/** Display helper for minor units, same output as formatMoney() in the Vue app: "1.234,50 MAD". */
final class Money
{
    public static function format(int $minor, string $currency = 'MAD'): string
    {
        $sign = $minor < 0 ? '-' : '';
        $abs = abs($minor);

        return $sign.number_format(intdiv($abs, 100), 0, ',', '.').','.str_pad((string) ($abs % 100), 2, '0', STR_PAD_LEFT).' '.$currency;
    }
}
