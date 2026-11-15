<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('barangs', function (Blueprint $table) {
            // Satuan dasar dan satuan pembelian.
            $table->string('satuan_dasar', 50)
                ->default('Unit')
                ->after('satuan');

            $table->string('satuan_pembelian', 50)
                ->nullable()
                ->after('satuan_dasar');

            // Penanda barang menggunakan nomor seri.
            $table->boolean('has_serial_number')
                ->default(false)
                ->after('satuan_pembelian');
        });

        // Salin satuan lama ke satuan dasar.
        DB::table('barangs')->update([
            'satuan_dasar' => DB::raw('satuan'),
        ]);

        // Ubah stok agar mendukung angka desimal.
        Schema::table('barangs', function (Blueprint $table) {
            $table->decimal('stok', 15, 3)
                ->default(0)
                ->change();

            $table->decimal('stok_minimum', 15, 3)
                ->default(0)
                ->change();
        });

        // Ubah relasi kategori agar barang tetap tersimpan
        // ketika kategori dihapus.
        Schema::table('barangs', function (Blueprint $table) {
            $table->dropForeign(['kategori_barang_id']);

            $table->foreignId('kategori_barang_id')
                ->nullable()
                ->change();

            $table->foreign('kategori_barang_id')
                ->references('id')
                ->on('kategori_barangs')
                ->nullOnDelete();
        });
    }

    public function down(): void
    {
        // Kembalikan aturan foreign key kategori.
        Schema::table('barangs', function (Blueprint $table) {
            $table->dropForeign(['kategori_barang_id']);

            $table->foreignId('kategori_barang_id')
                ->nullable(false)
                ->change();

            $table->foreign('kategori_barang_id')
                ->references('id')
                ->on('kategori_barangs')
                ->restrictOnDelete();
        });

        // Kembalikan tipe stok ke bilangan bulat.
        Schema::table('barangs', function (Blueprint $table) {
            $table->unsignedInteger('stok')
                ->default(0)
                ->change();

            $table->unsignedInteger('stok_minimum')
                ->default(0)
                ->change();

            $table->dropColumn([
                'satuan_dasar',
                'satuan_pembelian',
                'has_serial_number',
            ]);
        });
    }
};
