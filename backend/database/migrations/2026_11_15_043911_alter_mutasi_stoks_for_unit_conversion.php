<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('mutasi_stoks', function (Blueprint $table) {
            $table->decimal('jumlah', 15, 3)->unsigned()->change();

            $table->decimal('stok_sebelum', 15, 3)->unsigned()->change();

            $table->decimal('stok_sesudah', 15, 3)->unsigned()->change();

            $table->decimal('jumlah_transaksi', 15, 3)
                ->nullable()
                ->after('jumlah');

            $table->string('satuan_transaksi', 50)
                ->nullable()
                ->after('jumlah_transaksi');
        });
    }

    public function down(): void
    {
        Schema::table('mutasi_stoks', function (Blueprint $table) {
            $table->dropColumn([
                'jumlah_transaksi',
                'satuan_transaksi',
            ]);

            $table->unsignedInteger('jumlah')->change();

            $table->unsignedInteger('stok_sebelum')->change();

            $table->unsignedInteger('stok_sesudah')->change();
        });
    }
};
