<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('mutasi_stoks', function (Blueprint $table) {
            $table->foreignId('penempatan_barang_id')
                ->nullable()
                ->after('user_id')
                ->constrained('penempatan_barangs')
                ->nullOnDelete();
        });

        DB::statement("ALTER TABLE mutasi_stoks MODIFY jenis_mutasi ENUM('masuk','keluar','kembali') NOT NULL");
    }

    public function down(): void
    {
        // Pertahankan data transaksi sebelum mengembalikan enum ke nilai lama.
        DB::table('mutasi_stoks')
            ->where('jenis_mutasi', 'kembali')
            ->update(['jenis_mutasi' => 'masuk']);

        DB::statement("ALTER TABLE mutasi_stoks MODIFY jenis_mutasi ENUM('masuk','keluar') NOT NULL");

        Schema::table('mutasi_stoks', function (Blueprint $table) {
            $table->dropConstrainedForeignId('penempatan_barang_id');
        });
    }
};
