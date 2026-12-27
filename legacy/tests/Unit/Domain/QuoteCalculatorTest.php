<?php

namespace Tests\Unit\Domain;

use App\Domain\Quoting\QuoteCalculator;
use InvalidArgumentException;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

/** Runs the same hand-computed fixtures as the TypeScript domain (contracts/fixtures/quote-totals.json). */
class QuoteCalculatorTest extends TestCase
{
    private static function fixtures(): array
    {
        return json_decode(file_get_contents(__DIR__.'/../../../../contracts/fixtures/quote-totals.json'), true, flags: JSON_THROW_ON_ERROR);
    }

    public static function validCases(): iterable
    {
        foreach (self::fixtures()['valid'] as $case) {
            yield $case['name'] => [$case];
        }
    }

    public static function invalidCases(): iterable
    {
        foreach (self::fixtures()['invalid'] as $case) {
            yield $case['name'] => [$case];
        }
    }

    #[DataProvider('validCases')]
    public function test_matches_shared_fixture(array $case): void
    {
        $t = QuoteCalculator::compute($case['lines'], $case['quoteDiscountBps']);
        $this->assertSame($case['expected']['subtotal'], $t['subtotal']);
        $this->assertSame($case['expected']['quoteDiscount'], $t['quoteDiscount']);
        $this->assertSame($case['expected']['vat'], $t['vat']);
        $this->assertSame($case['expected']['total'], $t['total']);
        $this->assertSame($case['expected']['vatGroups'], $t['vatGroups']);
    }

    #[DataProvider('invalidCases')]
    public function test_rejects_invalid_input(array $case): void
    {
        $this->expectException(InvalidArgumentException::class);
        QuoteCalculator::compute($case['lines'], $case['quoteDiscountBps']);
    }

    public function test_allocation_always_adds_up(): void
    {
        mt_srand(42);
        for ($n = 0; $n < 500; $n++) {
            $weights = array_map(fn () => mt_rand(0, 100000), range(1, mt_rand(1, 20)));
            $total = mt_rand(-1_000_000, 1_000_000);
            $this->assertSame($total, array_sum(QuoteCalculator::allocate($total, $weights)));
        }
    }
}
