<?php

namespace App\Http\Requests\Api;

use App\Domain\Quoting\QuoteCalculator;
use Illuminate\Foundation\Http\FormRequest;

/**
 * Only ids, quantities and discounts are accepted. Prices and VAT rates come
 * from the catalogue on the server (legacy L-014 trusted client totals).
 */
class StoreQuoteRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'customer_id' => ['required', 'integer:strict', 'exists:customers,id'],
            'discount_bps' => ['required', 'integer:strict', 'between:0,10000'],
            'lines' => ['required', 'list', 'min:1', 'max:'.QuoteCalculator::MAX_LINES],
            'lines.*' => ['required', 'array:product_id,quantity,discount_bps'],
            'lines.*.product_id' => ['required', 'integer:strict', 'exists:products,id'],
            'lines.*.quantity' => ['required', 'integer:strict', 'between:1,'.QuoteCalculator::MAX_QUANTITY],
            'lines.*.discount_bps' => ['required', 'integer:strict', 'between:0,10000'],
        ];
    }
}
