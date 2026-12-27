<?php

namespace App\Http\Controllers\Api\V1;

use App\Domain\Quoting\QuoteCalculator;
use App\Http\Controllers\Controller;
use App\Http\Resources\ProductResource;
use App\Models\Product;

class ProductController extends Controller
{
    /** One request for the whole (small) catalogue: replaces one AJAX call per line in legacy (L-010, N+1). */
    public function index()
    {
        // products whose VAT rate or price the domain refuses (bad legacy data) are not quotable: keep them out of the contract (R1-04)
        return ProductResource::collection(Product::query()
            ->whereIn('vat_rate_bps', QuoteCalculator::VAT_RATES_BPS)
            ->whereBetween('unit_price_minor', [0, QuoteCalculator::MAX_UNIT_PRICE_MINOR]) // R2-P4
            ->orderBy('name')->get());
    }
}
