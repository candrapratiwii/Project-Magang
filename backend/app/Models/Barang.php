<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Barang extends Model
{
    protected $fillable = [
        'kode_barang',
        'nama_barang',
        'kategori_barang_id',
        'satuan',
        'satuan_dasar',
        'satuan_pembelian',
        'has_serial_number',
        'lokasi',
        'stok',
        'stok_minimum',
        'deskripsi',
        'aktif',
    ];

    protected function casts(): array
    {
        return [
            'stok' => 'decimal:3',
            'stok_minimum' => 'decimal:3',
            'has_serial_number' => 'boolean',
            'aktif' => 'boolean',
        ];
    }

    public function kategoriBarang(): BelongsTo
    {
        return $this->belongsTo(
            KategoriBarang::class,
            'kategori_barang_id'
        );
    }
    public function serials(): HasMany
    {
    return $this->hasMany(BarangSerial::class);
    }
}
