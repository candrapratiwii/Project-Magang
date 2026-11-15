<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('barang_serials', function (Blueprint $table) {
            $table->id();

            $table->foreignId('barang_id')
                ->constrained('barangs')
                ->restrictOnDelete();

            // Nomor seri harus unik secara global, tidak hanya per barang.
            $table->string('nomor_seri')->unique();

            // Status awal setiap unit berserial adalah tersedia di gudang.
            $table->enum('status', ['tersedia', 'keluar'])
                ->default('tersedia');

            $table->timestamps();

            $table->index(['barang_id', 'status']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('barang_serials');
    }
};
