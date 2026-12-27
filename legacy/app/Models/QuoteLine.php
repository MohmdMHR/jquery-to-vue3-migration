<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class QuoteLine extends Model
{
    protected $fillable = [
        'quote_id', 'product_id', 'description', 'quantity', 'unit_price_minor',
        'discount_bps', 'vat_rate_bps', 'line_total_minor',
    ];

    protected function casts(): array
    {
        return [
            'quote_id' => 'integer',
            'product_id' => 'integer',
            'quantity' => 'integer',
            'unit_price_minor' => 'integer',
            'discount_bps' => 'integer',
            'vat_rate_bps' => 'integer',
            'line_total_minor' => 'integer',
        ];
    }

    /** @return BelongsTo<Quote, $this> */
    public function quote(): BelongsTo
    {
        return $this->belongsTo(Quote::class);
    }

    /** @return BelongsTo<Product, $this> */
    public function product(): BelongsTo
    {
        return $this->belongsTo(Product::class);
    }
}
