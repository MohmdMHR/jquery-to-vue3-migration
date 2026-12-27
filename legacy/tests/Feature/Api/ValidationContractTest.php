<?php

namespace Tests\Feature\Api;

use App\Models\Customer;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Str;
use Laravel\Sanctum\Sanctum;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\TestCase;

/**
 * Runs contracts/fixtures/validation-cases.json against the real Form Requests,
 * the same file the Zod schemas run in Vitest. Legacy had different client and
 * server phone rules (L-0xx); this test makes that impossible to reintroduce.
 */
class ValidationContractTest extends TestCase
{
    use RefreshDatabase;

    private static function cases(string $group): iterable
    {
        $all = json_decode(file_get_contents(__DIR__.'/../../../../contracts/fixtures/validation-cases.json'), true, flags: JSON_THROW_ON_ERROR);
        foreach ($all[$group] as $case) {
            yield $case['name'] => [$case['input'], $case['invalid']];
        }
    }

    public static function profileCases(): iterable
    {
        return self::cases('profile');
    }

    public static function onboardingCases(): iterable
    {
        return self::cases('onboarding');
    }

    #[DataProvider('profileCases')]
    public function test_profile(array $input, array $invalid): void
    {
        $customer = Customer::factory()->create();
        Sanctum::actingAs(User::factory()->create(['customer_id' => $customer->id]));

        $res = $this->putJson('/api/v1/portal/profile', $input);
        $this->assertFields($res, $invalid);
    }

    #[DataProvider('onboardingCases')]
    public function test_onboarding(array $input, array $invalid): void
    {
        $res = $this->postJson('/api/v1/onboarding/applications', $input, ['Idempotency-Key' => (string) Str::uuid()]);
        $this->assertFields($res, $invalid);
    }

    private function assertFields($res, array $invalid): void
    {
        if ($invalid === []) {
            $this->assertContains($res->status(), [200, 201], $res->getContent());

            return;
        }
        $res->assertStatus(422);
        $failing = array_keys($res->json('errors'));
        sort($failing);
        sort($invalid);
        $this->assertSame($invalid, $failing);
    }
}
