<?php

namespace App\Http\Controllers\Legacy;

use App\Http\Controllers\Controller;
use App\Models\Customer;
use App\Models\Product;
use App\Models\Quote;
use App\Models\QuoteLine;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

/**
 * Quote screens. Started as a single page in 2014, the AJAX actions were added
 * one by one when the screen moved to jQuery.
 */
class QuoteController extends Controller
{
    public function index()
    {
        // first page is rendered server side, sorting is done with ajaxList()
        $quotes = Quote::orderBy('id', 'desc')->take(50)->get();

        return view('legacy.quotes.index', ['quotes' => $quotes]);
    }

    public function create()
    {
        $products = Product::orderBy('name')->get(['id', 'name', 'sku']);

        return view('legacy.quotes.create', ['products' => $products]);
    }

    // GET /legacy/ajax/customers?q=
    public function ajaxCustomers(Request $request)
    {
        $this->demoLatency();

        $q = $request->get('q');
        $rows = Customer::where('name', 'like', '%'.$q.'%')
            ->orWhere('company', 'like', '%'.$q.'%')
            ->take(10)->get();

        $out = [];
        foreach ($rows as $c) {
            $out[] = [
                'id' => $c->id,
                // R15 containment: customers edit these fields (new profile API) and this page injects them with .html()
                'label' => e($c->name.' ('.$c->company.')'),
                'quotes' => $c->quotes()->count(), // L-011: one COUNT query per customer
                'q' => $q, // echoed back, the page does not use it to drop stale answers (L-009)
            ];
        }

        return response()->json($out);
    }

    // GET /legacy/ajax/product-price/{id}   (called once per line, L-010)
    public function ajaxProductPrice($id)
    {
        $p = Product::find($id);
        if (! $p) {
            return response()->json(['price' => 0]);
        }

        // money sent as a decimal string, the page parses it with parseFloat (L-002)
        return response()->json([
            'id' => $p->id,
            'name' => $p->name,
            'price' => number_format($p->unit_price_minor / 100, 2, '.', ''),
            'vat' => $p->vat_rate_bps / 100,
        ]);
    }

    // POST /legacy/ajax/products  (quick-create from the quote screen)
    public function ajaxStoreProduct(Request $request)
    {
        $data = $request->all(); // L-015: whatever the browser sends
        $data['unit_price_minor'] = (int) round(((float) ($data['price'] ?? 0)) * 100);
        $data['sku'] = $data['sku'] ?? 'SKU-'.rand(1000, 9999);
        $p = Product::forceCreate(array_intersect_key($data, array_flip([
            'sku', 'name', 'unit_price_minor', 'vat_rate_bps',
        ])) + ['vat_rate_bps' => 2000]);

        return response()->json(['id' => $p->id, 'name' => $p->name]);
    }

    // POST /legacy/ajax/quotes
    public function ajaxStore(Request $request)
    {
        if (! $request->get('customer_id')) {
            return response()->json(['ok' => false, 'msg' => 'Client obligatoire'], 200); // errors come back as 200
        }

        // L-025: reference from a COUNT, two saves at the same time get the same number
        $reference = 'Q-'.date('Y').'-'.str_pad(Quote::count() + 1, 4, '0', STR_PAD_LEFT);

        $quote = new Quote;
        $quote->reference = $reference;
        $quote->customer_id = $request->get('customer_id');
        $quote->status = $request->get('status', 'Draft'); // L-020: 'Draft' here, 'draft' in the list filter
        $quote->discount_bps = (int) round(((float) $request->get('discount')) * 100);
        // L-014: totals computed by the browser are stored as is
        $quote->subtotal_minor = (int) round(((float) $request->get('subtotal')) * 100);
        $quote->vat_minor = (int) round(((float) $request->get('vat')) * 100);
        $quote->discount_minor = (int) round(((float) $request->get('discount_amount')) * 100);
        $quote->total_minor = (int) round(((float) $request->get('total')) * 100);
        if (! in_array($quote->status, Quote::STATUSES)) {
            $quote->status = 'draft';
        }
        $quote->save();

        foreach ((array) $request->get('lines', []) as $line) {
            $ql = new QuoteLine;
            $ql->quote_id = $quote->id;
            $ql->product_id = $line['product_id'] ?? null;
            $ql->description = $line['name'] ?? '';
            $ql->quantity = (int) ($line['qty'] ?? 1); // L-006: -3 is cast and saved... into an unsigned column
            $ql->unit_price_minor = (int) round(((float) ($line['price'] ?? 0)) * 100);
            $ql->discount_bps = (int) round(((float) ($line['discount'] ?? 0)) * 100);
            $ql->vat_rate_bps = 2000; // L-005
            $ql->line_total_minor = (int) round(((float) ($line['total'] ?? 0)) * 100); // L-014
            $ql->save();
        }

        return response()->json(['ok' => true, 'msg' => 'Devis <b>'.$reference.'</b> enregistré', 'id' => $quote->id]);
    }

    // GET /legacy/ajax/quotes?sort=&dir=
    public function ajaxList(Request $request)
    {
        $sort = $request->get('sort', 'id');
        $dir = $request->get('dir') == 'asc' ? 'asc' : 'desc';
        if (! in_array($sort, ['id', 'reference', 'total_minor', 'created_at'])) {
            $sort = 'id';
        }

        $out = [];
        foreach (Quote::orderBy($sort, $dir)->get() as $q) { // every quote, every time (L-016)
            $customer = DB::table('customers')->where('id', $q->customer_id)->first(); // L-011
            $out[] = [
                'id' => $q->id,
                'reference' => $q->reference,
                // R15 containment: customer-controlled text, injected by the staff page with .html() (L-012 class)
                'customer' => $customer ? e($customer->name) : '?',
                'company' => $customer ? e((string) $customer->company) : '',
                'status' => strtoupper($q->status), // L-020
                'total' => number_format($q->total_minor / 100, 2, '.', ''),
                'date' => $q->created_at ? $q->created_at->format('d/m/Y') : '',
            ];
        }

        return response()->json($out);
    }

    /**
     * Demo only: random latency in local/debug so the autocomplete race (L-009)
     * can be reproduced by typing quickly. Not part of the "original" code.
     */
    private function demoLatency(): void
    {
        if (config('app.debug') && ! app()->runningUnitTests()) {
            usleep(random_int(50, 700) * 1000);
        }
    }
}
