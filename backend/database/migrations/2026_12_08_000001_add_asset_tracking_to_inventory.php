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
            $table->string('jenis_barang', 30)
                ->default('habis_pakai')
                ->after('has_serial_number');

            $table->decimal('stok_rusak', 15, 3)
                ->unsigned()
                ->default(0)
                ->after('stok');

            $table->decimal('stok_hilang', 15, 3)
                ->unsigned()
                ->default(0)
                ->after('stok_rusak');
        });

        Schema::create('penempatan_barangs', function (Blueprint $table) {
            $table->id();

            $table->foreignId('barang_id')
                ->constrained('barangs')
                ->restrictOnDelete();

            $table->foreignId('penanggung_jawab_id')
                ->constrained('users')
                ->restrictOnDelete();

            $table->foreignId('mutasi_stok_id')
                ->nullable()
                ->unique()
                ->constrained('mutasi_stoks')
                ->nullOnDelete();

            $table->decimal('jumlah', 15, 3)->unsigned();
            $table->decimal('jumlah_dikembalikan', 15, 3)->unsigned()->default(0);
            $table->decimal('jumlah_rusak', 15, 3)->unsigned()->default(0);
            $table->decimal('jumlah_hilang', 15, 3)->unsigned()->default(0);

            $table->string('status', 20)->default('aktif');
            $table->text('keterangan')->nullable();
            $table->timestamps();

            $table->index(['barang_id', 'status']);
            $table->index(['penanggung_jawab_id', 'status']);
        });

        Schema::table('barang_serials', function (Blueprint $table) {
            $table->foreignId('penempatan_barang_id')
                ->nullable()
                ->after('status')
                ->constrained('penempatan_barangs')
                ->nullOnDelete();
        });

        // Pertahankan status lama "keluar" dan tambahkan status inventaris.
        DB::statement("ALTER TABLE barang_serials MODIFY status ENUM('tersedia','keluar','dibawa','rusak','hilang') NOT NULL DEFAULT 'tersedia'");
    }

    public function down(): void
    {
        // Pemetaan ini hanya diperlukan jika migrasi di-rollback setelah ada
        // serial yang berstatus dibawa/rusak/hilang.
        DB::table('barang_serials')->where('status', 'dibawa')->update(['status' => 'tersedia']);
        DB::table('barang_serials')->whereIn('status', ['rusak', 'hilang'])->update(['status' => 'keluar']);

        DB::statement("ALTER TABLE barang_serials MODIFY status ENUM('tersedia','keluar') NOT NULL DEFAULT 'tersedia'");

        Schema::table('barang_serials', function (Blueprint $table) {
            $table->dropConstrainedForeignId('penempatan_barang_id');
        });

        Schema::dropIfExists('penempatan_barangs');

        Schema::table('barangs', function (Blueprint $table) {
            $table->dropColumn([
                'jenis_barang',
                'stok_rusak',
                'stok_hilang',
            ]);
        });
    }
};
