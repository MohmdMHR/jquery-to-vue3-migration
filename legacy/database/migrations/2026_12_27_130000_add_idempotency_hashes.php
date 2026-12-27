<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** New API only: idempotent POSTs remember a hash of the request body. */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('quotes', function (Blueprint $table) {
            $table->char('request_hash', 64)->nullable();
        });
        Schema::table('onboarding_applications', function (Blueprint $table) {
            $table->uuid('idempotency_key')->nullable()->unique();
            $table->char('request_hash', 64)->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('quotes', fn (Blueprint $t) => $t->dropColumn('request_hash'));
        Schema::table('onboarding_applications', function (Blueprint $table) {
            $table->dropUnique(['idempotency_key']);
            $table->dropColumn(['idempotency_key', 'request_hash']);
        });
    }
};
