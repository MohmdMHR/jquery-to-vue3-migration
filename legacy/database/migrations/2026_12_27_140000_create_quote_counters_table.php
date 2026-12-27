<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * One counter row per year for quote references (R15-data-02). A save locks its year's row inside the
 * transaction, so concurrent saves queue for a number instead of all colliding on the unique index.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('quote_counters', function (Blueprint $table) {
            $table->unsignedSmallInteger('year')->primary();
            $table->unsignedInteger('last');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('quote_counters');
    }
};
