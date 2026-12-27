<?php

namespace Tests\Feature\Hardening;

use App\Models\Customer;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

/** Hardening round 10: each test proves a defect in the new code. They fail on purpose until fixed. */
class Round10Test extends TestCase
{
    use RefreshDatabase;

    /** Status codes listed under one operation of contracts/openapi.yaml (plain text slice: no YAML parser in the app). */
    private function documentedStatuses(string $path, string $method): array
    {
        $yaml = file_get_contents(base_path('../contracts/openapi.yaml'));
        $head = "\n  {$path}:\n";
        $start = strpos($yaml, $head);
        $this->assertNotFalse($start, "path $path not in the contract");
        $rest = substr($yaml, $start + strlen($head));
        $block = preg_match('/^  [\/a-z]/m', $rest, $m, PREG_OFFSET_CAPTURE) ? substr($rest, 0, $m[0][1]) : $rest;
        $opStart = strpos($block, "    {$method}:\n");
        $this->assertNotFalse($opStart, "$method $path not in the contract");
        $op = substr($block, $opStart + strlen("    {$method}:\n"));
        $op = preg_match('/^    [a-z]+:\n/m', $op, $n, PREG_OFFSET_CAPTURE) ? substr($op, 0, $n[0][1]) : $op;
        preg_match_all("/^        '(\d{3})':/m", $op, $codes);

        return $codes[1];
    }

    /**
     * R10-05 contracts/openapi.yaml is "the typed contract" the TS types are generated from, and it lists the
     * other statuses these routes return (401, 403, 429). But the three paged GETs validate their query
     * (search max 100, page >= 1, sort/dir enums) and answer 422, which their operations never document.
     */
    public function test_r10_05_paged_get_routes_return_422_that_the_contract_does_not_document(): void
    {
        Sanctum::actingAs(User::factory()->staff()->create());
        $real = [
            '/customers' => $this->getJson('/api/v1/customers?page=0')->status(),
            '/quotes' => $this->getJson('/api/v1/quotes?sort=customer_name')->status(),
        ];
        Sanctum::actingAs(User::factory()->create(['customer_id' => Customer::factory()->create()->id]));
        $real['/portal/quotes'] = $this->getJson('/api/v1/portal/quotes?page=0')->status();
        $this->assertSame(['/customers' => 422, '/quotes' => 422, '/portal/quotes' => 422], $real, 'precondition: the API answers 422');

        $sanity = $this->documentedStatuses('/quotes', 'post');
        $this->assertContains('422', $sanity, 'parser sanity: POST /quotes documents 422');

        $undocumented = [];
        foreach (array_keys($real) as $path) {
            if (! in_array('422', $this->documentedStatuses($path, 'get'), true)) {
                $undocumented[] = "GET $path";
            }
        }
        $this->assertSame([], $undocumented, 'operations that return 422 but do not document it');
    }
}
