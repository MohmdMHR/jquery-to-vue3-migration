<?php

namespace App\Models;

use Database\Factories\ProductFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class Product extends Model
{
    /** @use HasFactory<ProductFactory> */
    use HasFactory;

    protected $fillable = ['sku', 'name', 'unit_price_minor', 'vat_rate_bps'];

    protected function casts(): array
    {
        return [
            'unit_price_minor' => 'integer',
            'vat_rate_bps' => 'integer',
        ];
    }
}
