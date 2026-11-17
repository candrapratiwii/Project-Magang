<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::table('mutasi_stoks', function (Blueprint $table) {
            $table->string('klaster_lokasi', 150)->nullable()->after('keterangan');
            $table->string('unit_penerima', 150)->nullable()->after('klaster_lokasi');
            $table->string('foto', 255)->nullable()->after('unit_penerima');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('mutasi_stoks', function (Blueprint $table) {
            $table->dropColumn([
                'klaster_lokasi',
                'unit_penerima',
                'foto',
            ]);
        });
    }
};
