<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('stok_opname_details', function (Blueprint $table) {
            $table->json('nomor_seri_ditemukan')->nullable();
            $table->json('nomor_seri_tidak_ditemukan')->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('stok_opname_details', function (Blueprint $table) {
            $table->dropColumn([
                'nomor_seri_ditemukan',
                'nomor_seri_tidak_ditemukan',
            ]);
        });
    }
};
