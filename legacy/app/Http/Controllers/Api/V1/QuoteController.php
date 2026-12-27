<?php

namespace App\Http\Controllers\Api\V1;

use App\Domain\Quoting\QuoteCalculator;
use App\Http\Controllers\Controller;
use App\Http\Requests\Api\StoreQuoteRequest;
use App\Http\Resources\QuoteResource;
use App\Http\Resources\QuoteSummaryResource;
use App\Models\Product;
use App\Models\Quote;
use Illuminate\Contracts\Database\ConcurrencyErrorDetector;
use Illuminate\Database\QueryException;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use InvalidArgumentException;

class QuoteController extends Controller
{
    use Idempotency;

    public function index(Request $request)
    {
        $data = $request->validate([
            'search' => ['nullable', 'string', 'max:100'],
            'status' => ['nullable', Rule::in(Quote::STATUSES)],
            'sort' => ['nullable', Rule::in(['reference', 'total_minor', 'created_at'])],
            'dir' => ['nullable', Rule::in(['asc', 'desc'])],
            'page' => ['nullable', 'integer', 'min:1', 'max:100000'],
        ]);
        $search = trim($data['search'] ?? '');
        $like = '%'.CustomerController::escapeLike($search).'%'; // '!' as escape: plain in both SQLite and MySQL strings (R8-01)

        $quotes = Quote::query()
            ->with('customer:id,name') // eager load: no N+1 (legacy L-011)
            ->when(isset($data['status']), fn ($q) => $q->where('status', $data['status']))
            ->when($search !== '', fn ($q) => $q->where(fn ($w) => $w
                ->whereRaw("reference LIKE ? ESCAPE '!'", [$like])
                ->orWhereHas('customer', fn ($c) => $c->whereRaw("name LIKE ? ESCAPE '!'", [$like]))))
            // references "Q-YYYY-N…": year, then number length, then value (R6-08, R7-04)
            ->when(($data['sort'] ?? null) === 'reference', function ($q) use ($data) {
                $dir = ($data['dir'] ?? 'desc') === 'asc' ? 'asc' : 'desc';
                $q->orderByRaw("SUBSTR(reference, 3, 4) $dir")->orderByRaw("LENGTH(reference) $dir");
            })
            ->orderBy($data['sort'] ?? 'created_at', $data['dir'] ?? 'desc')
            ->orderBy('id', $data['dir'] ?? 'desc')
            ->paginate(20);

        return response()->json([
            'data' => QuoteSummaryResource::collection($quotes->items())->resolve(),
            'meta' => CustomerController::meta($quotes),
        ]);
    }

    public function show(Quote $quote)
    {
        return new QuoteResource($quote->load(['customer:id,name', 'lines']));
    }

    public function store(StoreQuoteRequest $request)
    {
        $key = $this->idempotencyKey($request);
        $validated = $request->validated();
        $hash = $this->requestHash($validated);

        if ($existing = Quote::where('idempotency_key', $key)->first()) {
            return $this->replay($existing, $hash);
        }

        $products = Product::whereIn('id', array_column($validated['lines'], 'product_id'))->get()->keyBy('id');
        $lines = array_map(fn ($l) => [
            'product' => $products[$l['product_id']],
            'quantity' => $l['quantity'],
            'discountBps' => $l['discount_bps'],
        ], $validated['lines']);

        foreach ($lines as $i => $l) {
            // a product edited by a legacy screen can carry data the domain refuses (R1-04): 422, not 500
            if (! in_array((int) $l['product']->vat_rate_bps, QuoteCalculator::VAT_RATES_BPS, true)) {
                throw ValidationException::withMessages(["lines.$i.product_id" => 'This product has an unsupported VAT rate and cannot be quoted.']);
            }
        }

        try {
            $totals = QuoteCalculator::compute(array_map(fn ($l) => [
                'quantity' => $l['quantity'],
                'unitPriceMinor' => (int) $l['product']->unit_price_minor,
                'discountBps' => $l['discountBps'],
                'vatRateBps' => (int) $l['product']->vat_rate_bps,
            ], $lines), $validated['discount_bps']);
        } catch (InvalidArgumentException $e) {
            throw ValidationException::withMessages(['lines' => $e->getMessage()]);
        }

        try {
            $quote = $this->persist($validated, $lines, $totals, $key, $hash);
        } catch (UniqueConstraintViolationException $e) {
            // a concurrent request with the same key won the race
            $existing = Quote::where('idempotency_key', $key)->first();
            if ($existing) {
                return $this->replay($existing, $hash);
            }
            throw $e;
        }

        return (new QuoteResource($quote->load(['customer:id,name', 'lines'])))->response()->setStatusCode(201);
    }

    private function persist(array $validated, array $lines, array $totals, string $key, string $hash): Quote
    {
        // the reference is unique: retry if something outside the counter (the legacy page) took the number
        for ($attempt = 1; ; $attempt++) {
            // one year per attempt, and its counter row created before the transaction locks it: a save that
            // crosses midnight on 31 December must not insert the row inside the transaction (R15-data-02, R16-data-01)
            $year = Quote::businessYear();
            Quote::ensureCounter($year);
            try {
                return DB::transaction(function () use ($validated, $lines, $totals, $key, $hash, $year) {
                    $quote = Quote::create([
                        'reference' => Quote::nextReference($year),
                        'customer_id' => $validated['customer_id'],
                        'status' => 'draft',
                        'discount_bps' => $validated['discount_bps'],
                        'subtotal_minor' => $totals['subtotal'],
                        'discount_minor' => $totals['quoteDiscount'],
                        'vat_minor' => $totals['vat'],
                        'total_minor' => $totals['total'],
                        'idempotency_key' => $key,
                    ]);
                    $quote->forceFill(['request_hash' => $hash])->save();
                    foreach ($lines as $i => $l) {
                        $quote->lines()->create([
                            'product_id' => $l['product']->id,
                            'description' => $l['product']->name,
                            'quantity' => $l['quantity'],
                            'unit_price_minor' => (int) $l['product']->unit_price_minor,
                            'discount_bps' => $l['discountBps'],
                            'vat_rate_bps' => (int) $l['product']->vat_rate_bps,
                            'line_total_minor' => $totals['lines'][$i]['afterLineDiscount'],
                        ]);
                    }

                    return $quote;
                });
            } catch (UniqueConstraintViolationException $e) {
                // Decide by the data, not the message (the message always lists every column, R9-01):
                // a row with our key means a same-key race (the caller replays it); otherwise the
                // reference number was taken by a concurrent save, so take the next one.
                // With k staff saving at once one wins per round, so 3 tries was not enough (R14-data-01):
                // up to 10 tries with a little jitter so the losers do not collide again in lockstep.
                if ($attempt >= 10 || Quote::where('idempotency_key', $key)->exists()) {
                    throw $e;
                }
                usleep(random_int(1_000, 20_000) * $attempt);
            } catch (QueryException $e) {
                // a deadlock (MySQL 40001) or a lock conflict (SQLite "database is locked") rolled the transaction
                // back: nothing was saved, so try again (R16-data-01, R17-data-01)
                if (! app(ConcurrencyErrorDetector::class)->causedByConcurrencyError($e) || $attempt >= 10) {
                    throw $e;
                }
                usleep(random_int(1_000, 20_000) * $attempt);
            }
        }
    }

    private function replay(Quote $existing, string $hash)
    {
        if ($existing->request_hash !== null && ! hash_equals($existing->request_hash, $hash)) {
            return response()->json(['message' => 'This Idempotency-Key was already used for a different quote.'], 409);
        }

        return (new QuoteResource($existing->load(['customer:id,name', 'lines'])))->response()->setStatusCode(200);
    }
}
