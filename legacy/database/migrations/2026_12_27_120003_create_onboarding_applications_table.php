<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('onboarding_applications', function (Blueprint $table) {
            $table->id();
            $table->string('reference', 20)->unique();
            $table->string('company_name');
            // Legacy code writes whatever the browser sends here, so the column is
            // wider than the 15-digit ICE the new API enforces.
            $table->string('ice', 32);
            $table->enum('legal_form', ['SARL', 'SA', 'SAS', 'AE']);
            $table->string('contact_name');
            $table->string('email');
            $table->string('phone', 32);
            $table->enum('plan', ['starter', 'business', 'enterprise']);
            $table->boolean('accepted_terms')->default(false);
            $table->string('status', 20)->default('submitted');
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('onboarding_applications');
    }
};
