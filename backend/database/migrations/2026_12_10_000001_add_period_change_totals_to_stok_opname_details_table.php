<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('stok_opname_details', function (Blueprint $table) {
            $table->decimal('total_unit_sistem', 15, 3)
                ->unsigned()
                ->nullable()
                ->after('selisih');

            $table->decimal('total_unit_setelah', 15, 3)
                ->unsigned()
                ->nullable()
                ->after('total_unit_sistem');

            $table->decimal('stok_rusak_baru', 15, 3)
                ->unsigned()
                ->nullable()
                ->after('stok_rusak_sistem');

            $table->decimal('stok_hilang_baru', 15, 3)
                ->unsigned()
                ->nullable()
                ->after('stok_hilang_sistem');
        });

        // Backfill riwayat lama agar total awal/akhir tetap dapat ditampilkan.
        // Untuk catatan lama, kejadian baru diturunkan dari selisih saldo sebelum dan sesudah.
        DB::statement(<<<'SQL'
            UPDATE stok_opname_details
            SET
                total_unit_sistem = COALESCE(stok_sistem, 0)
                    + COALESCE(stok_rusak_sistem, 0)
                    + COALESCE(stok_hilang_sistem, 0),
                total_unit_setelah = COALESCE(stok_fisik, 0)
                    + COALESCE(stok_rusak, 0)
                    + COALESCE(stok_hilang, 0),
                stok_rusak_baru = GREATEST(COALESCE(stok_rusak, 0) - COALESCE(stok_rusak_sistem, 0), 0),
                stok_hilang_baru = GREATEST(COALESCE(stok_hilang, 0) - COALESCE(stok_hilang_sistem, 0), 0)
        SQL);
    }

    public function down(): void
    {
        Schema::table('stok_opname_details', function (Blueprint $table) {
            $table->dropColumn([
                'total_unit_sistem',
                'total_unit_setelah',
                'stok_rusak_baru',
                'stok_hilang_baru',
            ]);
        });
    }
};
