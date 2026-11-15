<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('stok_opname_details', function (Blueprint $table) {
            $table->decimal('stok_sistem', 15, 3)->unsigned()->change();
            $table->decimal('stok_fisik', 15, 3)->unsigned()->change();
            $table->decimal('selisih', 15, 3)->change();
        });
    }

    public function down(): void
    {
        Schema::table('stok_opname_details', function (Blueprint $table) {
            $table->unsignedInteger('stok_sistem')->change();
            $table->unsignedInteger('stok_fisik')->change();
            $table->integer('selisih')->change();
        });
    }
};
