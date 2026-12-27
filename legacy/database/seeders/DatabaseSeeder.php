<?php

namespace Database\Seeders;

use App\Models\Customer;
use App\Models\Product;
use App\Models\Quote;
use App\Models\QuoteLine;
use App\Models\User;
use Faker\Factory as FakerFactory;
use Illuminate\Database\Console\Seeds\WithoutModelEvents;
use Illuminate\Database\Seeder;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;

/**
 * Deterministic demo data. Everything here is fictional: generated names,
 * example.test emails and fake +212 6xx numbers. Same seed, same data, every run.
 */
class DatabaseSeeder extends Seeder
{
    use WithoutModelEvents;

    /**
     * Planted demo payload for issue L-012 (XSS through jQuery .html()).
     * It is harmless (an alert) and exists only to show the legacy page executing
     * stored HTML while the Vue rebuild renders the same name as plain text.
     */
    public const XSS_DEMO_PRODUCT_NAME = '<img src=x onerror="alert(\'L-012 planted XSS demo\')"> Demo cable';

    public function run(): void
    {
        // seed the data once: `migrate --seed` runs on every docker compose up (R3-04)
        if (! Customer::query()->exists()) {
            // all or nothing: an interrupted seed must not leave a half-filled database that is then skipped forever
            DB::transaction(fn () => $this->seed());
        }
        // logins on their own, idempotent step: turning DEMO_LOGINS on later must still add them (R14-setup-03)
        $this->seedDemoLogins();
    }

    private function seed(): void
    {

        $faker = FakerFactory::create('fr_FR');
        $faker->seed(2016);

        $cities = ['Casablanca', 'Rabat', 'Marrakech', 'Tanger', 'Fès', 'Agadir', 'Kénitra', 'Oujda'];

        $customers = [];
        for ($i = 1; $i <= 40; $i++) {
            $customers[] = Customer::create([
                'name' => $faker->name(),
                'company' => $faker->company(),
                'email' => sprintf('customer%02d@example.test', $i),
                'phone' => '+2126'.$faker->numerify('########'),
                'city' => $faker->randomElement($cities),
            ]);
        }

        $vatRates = [2000, 2000, 2000, 1400, 1000, 700, 0];
        $catalogue = [
            'Laptop 14"', 'Docking station', 'Office chair', 'Standing desk', 'Monitor 27"',
            'Keyboard', 'Wireless mouse', 'Headset', 'Webcam HD', 'Network switch 24p',
            'Wi-Fi access point', 'UPS 1500VA', 'Printer A4', 'Toner pack', 'Paper ream (5x500)',
            'Projector', 'Meeting room screen', 'Cloud backup (annual)', 'Antivirus licence (annual)', 'Support contract (monthly)',
            'Installation (per hour)', 'Training session (day)', 'Rack cabinet 42U', 'Patch cable 2m', 'External SSD 1TB',
            'Tablet 11"', 'Smartphone pro', 'Phone case', 'Barcode scanner',
        ];

        $products = [];
        foreach ($catalogue as $i => $name) {
            $products[] = Product::create([
                'sku' => sprintf('SKU-%04d', $i + 1),
                'name' => $name,
                // Prices with awkward cents on purpose (x.05, x.15 ...) to expose float rounding bugs.
                'unit_price_minor' => $faker->numberBetween(10, 25000) * 100 + $faker->randomElement([0, 5, 15, 45, 50, 95, 99]),
                'vat_rate_bps' => $vatRates[$i % count($vatRates)],
            ]);
        }
        $products[] = Product::create([
            'sku' => 'SKU-0030',
            'name' => self::XSS_DEMO_PRODUCT_NAME,
            'unit_price_minor' => 1005,
            'vat_rate_bps' => 2000,
        ]);

        $start = Carbon::create(2026, 1, 5, 9);
        for ($q = 1; $q <= 120; $q++) {
            $customer = $customers[$faker->numberBetween(0, count($customers) - 1)];
            $quote = Quote::create([
                'reference' => sprintf('Q-2026-%04d', $q),
                'customer_id' => $customer->id,
                'status' => $faker->randomElement(Quote::STATUSES),
                'discount_bps' => $faker->randomElement([0, 0, 0, 500, 1000, 250]),
                'created_at' => $start->copy()->addHours($q * 61),
                'updated_at' => $start->copy()->addHours($q * 61),
            ]);

            $lines = [];
            $count = $faker->numberBetween(1, 6);
            for ($l = 0; $l < $count; $l++) {
                // Skip the planted XSS product for generated quotes.
                $product = $products[$faker->numberBetween(0, count($products) - 2)];
                $lines[] = [
                    'product_id' => $product->id,
                    'description' => $product->name,
                    'quantity' => $faker->numberBetween(1, 12),
                    'unit_price_minor' => $product->unit_price_minor,
                    'discount_bps' => $faker->randomElement([0, 0, 500, 1000, 1500]),
                    'vat_rate_bps' => $product->vat_rate_bps,
                ];
            }

            $totals = self::totals($lines, $quote->discount_bps);
            foreach ($lines as $line) {
                $net = $line['quantity'] * $line['unit_price_minor'];
                QuoteLine::create($line + [
                    'quote_id' => $quote->id,
                    'line_total_minor' => $net - self::roundDiv($net * $line['discount_bps'], 10000),
                ]);
            }
            // keep the intended created/updated dates: update() would stamp them all with the seeding time (R5-04)
            $quote->timestamps = false;
            $quote->update($totals);
            $quote->timestamps = true;
        }
    }

    /** Integer division rounded half away from zero. */
    private static function roundDiv(int $numerator, int $denominator): int
    {
        $q = intdiv(abs($numerator) * 2 + $denominator, 2 * $denominator);

        return $numerator < 0 ? -$q : $q;
    }

    /**
     * Seed-only totals using the rules in CONTRIBUTING.md (per-line discount,
     * quote discount on the subtotal, VAT per rate group on the discounted net).
     *
     * @param  array<int, array{quantity:int, unit_price_minor:int, discount_bps:int, vat_rate_bps:int}>  $lines
     * @return array{subtotal_minor:int, discount_minor:int, vat_minor:int, total_minor:int}
     */
    private static function totals(array $lines, int $quoteDiscountBps): array
    {
        $afterLine = [];
        foreach ($lines as $i => $line) {
            $net = $line['quantity'] * $line['unit_price_minor'];
            $afterLine[$i] = $net - self::roundDiv($net * $line['discount_bps'], 10000);
        }
        $subtotal = array_sum($afterLine);
        $quoteDiscount = self::roundDiv($subtotal * $quoteDiscountBps, 10000);

        // Allocate the quote discount by largest remainder, proportional to each line.
        $alloc = [];
        $remainders = [];
        $allocated = 0;
        foreach ($afterLine as $i => $amount) {
            $exact = $subtotal > 0 ? $quoteDiscount * $amount : 0;
            $alloc[$i] = $subtotal > 0 ? intdiv($exact, $subtotal) : 0;
            $remainders[$i] = $subtotal > 0 ? $exact % $subtotal : 0;
            $allocated += $alloc[$i];
        }
        arsort($remainders);
        foreach (array_keys($remainders) as $i) {
            if ($allocated >= $quoteDiscount) {
                break;
            }
            $alloc[$i]++;
            $allocated++;
        }

        $groups = [];
        foreach ($lines as $i => $line) {
            $groups[$line['vat_rate_bps']] = ($groups[$line['vat_rate_bps']] ?? 0) + $afterLine[$i] - $alloc[$i];
        }
        $vat = 0;
        foreach ($groups as $rate => $net) {
            $vat += self::roundDiv($net * $rate, 10000);
        }

        return [
            'subtotal_minor' => $subtotal,
            'discount_minor' => $quoteDiscount,
            'vat_minor' => $vat,
            'total_minor' => $subtotal - $quoteDiscount + $vat,
        ];
    }

    private function seedDemoLogins(): void
    {
        // Demo logins with a published password: never on a production host unless explicitly
        // opted in for a private demo (R4-06). Data is fictional; the accounts would be real.
        if (app()->environment('production') && config('features.demo_logins') !== true) {
            // turned off again after a private demo: the published-password accounts must stop working (R15-sec-05)
            User::whereIn('email', ['staff@example.test', 'portal@example.test'])->delete();

            return;
        }
        // Local demo account for the sales quoting tool (staff). Not a real credential.
        $staff = User::firstOrCreate(['email' => 'staff@example.test'], [
            'name' => 'Staff Demo',
            'password' => Hash::make('password'),
            'customer_id' => null,
        ]);
        if (! $staff->is_staff) {
            $staff->forceFill(['is_staff' => true])->save();
        }
        // Local demo account for the customer portal. Not a real credential.
        // only the seeded fictional customer, never whatever real customer has the lowest id (R15-data-01)
        $customerId = Customer::query()->where('email', 'customer01@example.test')->value('id');
        if ($customerId !== null) {
            User::firstOrCreate(['email' => 'portal@example.test'], [
                'name' => 'Portal Demo',
                'password' => Hash::make('password'),
                'customer_id' => $customerId,
            ]);
        }
    }
}
