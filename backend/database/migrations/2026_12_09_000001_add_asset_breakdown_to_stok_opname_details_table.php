<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('stok_opname_details', function (Blueprint $table) {
            $table->decimal('stok_rusak_sistem', 15, 3)->unsigned()->nullable()->after('selisih');
            $table->decimal('stok_hilang_sistem', 15, 3)->unsigned()->nullable()->after('stok_rusak_sistem');
            $table->decimal('stok_gudang_fisik', 15, 3)->unsigned()->nullable()->after('stok_hilang_sistem');
            $table->decimal('stok_dibawa', 15, 3)->unsigned()->nullable()->after('stok_gudang_fisik');
            $table->decimal('stok_rusak', 15, 3)->unsigned()->nullable()->after('stok_dibawa');
            $table->decimal('stok_hilang', 15, 3)->unsigned()->nullable()->after('stok_rusak');
            $table->json('rincian_penempatan')->nullable()->after('stok_hilang');
            $table->json('nomor_seri_gudang_ditemukan')->nullable()->after('nomor_seri_tidak_ditemukan');
            $table->json('nomor_seri_dibawa_terverifikasi')->nullable()->after('nomor_seri_gudang_ditemukan');
            $table->json('nomor_seri_dikembalikan')->nullable()->after('nomor_seri_dibawa_terverifikasi');
            $table->json('nomor_seri_rusak')->nullable()->after('nomor_seri_dikembalikan');
            $table->json('nomor_seri_hilang')->nullable()->after('nomor_seri_rusak');
        });
    }

    public function down(): void
    {
        Schema::table('stok_opname_details', function (Blueprint $table) {
            $table->dropColumn([
                'stok_rusak_sistem',
                'stok_hilang_sistem',
                'stok_gudang_fisik',
                'stok_dibawa',
                'stok_rusak',
                'stok_hilang',
                'rincian_penempatan',
                'nomor_seri_gudang_ditemukan',
                'nomor_seri_dibawa_terverifikasi',
                'nomor_seri_dikembalikan',
                'nomor_seri_rusak',
                'nomor_seri_hilang',
            ]);
        });
    }
};
