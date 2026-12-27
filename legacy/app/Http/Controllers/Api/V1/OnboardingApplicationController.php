<?php

namespace App\Http\Controllers\Api\V1;

use App\Domain\Shared\Phone;
use App\Http\Controllers\Controller;
use App\Http\Requests\Api\StoreApplicationRequest;
use App\Models\OnboardingApplication;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class OnboardingApplicationController extends Controller
{
    use Idempotency;

    public function store(StoreApplicationRequest $request)
    {
        $key = $this->idempotencyKey($request);
        $data = $request->validated();
        $hash = $this->requestHash($data);

        $existing = OnboardingApplication::where('idempotency_key', $key)->first();
        if (! $existing) {
            for ($attempt = 1; ; $attempt++) {
                try {
                    $existing = DB::transaction(function () use ($data, $key, $hash) {
                        $app = new OnboardingApplication;
                        $app->forceFill([
                            // temporary unique value, replaced by one derived from the id below (R1-07: no max()+1 race)
                            'reference' => 'T'.Str::random(19), // fits the 20-character column (MySQL strict mode, R8-02)
                            'company_name' => $data['companyName'],
                            'ice' => $data['ice'],
                            'legal_form' => $data['legalForm'],
                            'contact_name' => $data['contactName'],
                            'email' => $data['email'],
                            'phone' => Phone::toE164($data['phone']),
                            'plan' => $data['plan'],
                            'accepted_terms' => true,
                            'status' => 'received',
                            'idempotency_key' => $key,
                            'request_hash' => $hash,
                        ])->save();
                        $app->forceFill(['reference' => 'ONB-'.str_pad((string) $app->id, 6, '0', STR_PAD_LEFT)])->save();

                        return $app;
                    });
                    break;
                } catch (UniqueConstraintViolationException $e) {
                    // a same-key race is a replay; a reference collision is retried; anything else is a real error
                    $existing = OnboardingApplication::where('idempotency_key', $key)->first();
                    if ($existing) {
                        break;
                    }
                    // decide by the data, not the message, which lists every column (R9-01)
                    if ($attempt >= 3) {
                        throw $e;
                    }
                }
            }

            if ($existing->wasRecentlyCreated) {
                return response()->json(['data' => ['reference' => $existing->reference, 'status' => 'received']], 201);
            }
        }

        if ($existing->request_hash && ! hash_equals($existing->request_hash, $hash)) {
            return response()->json(['message' => 'This Idempotency-Key was already used for a different application.'], 409);
        }

        return response()->json(['data' => ['reference' => $existing->reference, 'status' => 'received']], 200);
    }
}
