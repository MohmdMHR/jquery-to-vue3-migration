<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Resources\CustomerSummaryResource;
use App\Models\Customer;
use Illuminate\Http\Request;

class CustomerController extends Controller
{
    public function index(Request $request)
    {
        $data = $request->validate([
            'search' => ['nullable', 'string', 'max:100'],
            'page' => ['nullable', 'integer', 'min:1', 'max:100000'],
        ]);
        $search = trim($data['search'] ?? '');
        $like = '%'.self::escapeLike($search).'%'; // '!' as escape: plain in both SQLite and MySQL strings (R8-01)

        $customers = Customer::query()
            ->when($search !== '', fn ($q) => $q->where(fn ($w) => $w
                ->whereRaw("name LIKE ? ESCAPE '!'", [$like])
                ->orWhereRaw("company LIKE ? ESCAPE '!'", [$like])))
            ->orderBy('name')
            ->orderBy('id')
            ->paginate(20);

        return response()->json([
            'data' => CustomerSummaryResource::collection($customers->items())->resolve(),
            'meta' => self::meta($customers),
        ]);
    }

    /** LIKE pattern escape with '!' (a backslash would break MySQL's default string syntax, R8-01). */
    public static function escapeLike(string $value): string
    {
        return str_replace(['!', '%', '_'], ['!!', '!%', '!_'], $value);
    }

    public static function meta($p): array
    {
        return ['current_page' => $p->currentPage(), 'last_page' => $p->lastPage(), 'per_page' => $p->perPage(), 'total' => $p->total()];
    }
}
