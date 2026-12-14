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
        'jenis_barang',
        'lokasi',
        'stok',
        'stok_rusak',
        'stok_hilang',
        'stok_minimum',
        'deskripsi',
        'aktif',
    ];

    protected $appends = [
        'stok_di_gudang',
        'total_unit_tercatat',
    ];

    protected function casts(): array
    {
        return [
            'stok' => 'decimal:3',
            'stok_rusak' => 'decimal:3',
            'stok_hilang' => 'decimal:3',
            'stok_minimum' => 'decimal:3',
            'has_serial_number' => 'boolean',
            'aktif' => 'boolean',
        ];
    }

    public function kategoriBarang(): BelongsTo
    {
        return $this->belongsTo(KategoriBarang::class, 'kategori_barang_id');
    }

    public function serials(): HasMany
    {
        return $this->hasMany(BarangSerial::class);
    }

    public function penempatans(): HasMany
    {
        return $this->hasMany(PenempatanBarang::class);
    }

    public function getStokDiGudangAttribute(): string
    {
        $stokDibawa = (float) ($this->attributes['stok_dibawa'] ?? 0);
        $stokGudang = max(0, (float) $this->stok - $stokDibawa);

        return number_format($stokGudang, 3, '.', '');
    }

    /** Total seluruh unit yang masih tercatat: layak pakai + rusak + hilang. */
    public function getTotalUnitTercatatAttribute(): string
    {
        $total = (float) $this->stok
            + (float) ($this->stok_rusak ?? 0)
            + (float) ($this->stok_hilang ?? 0);

        return number_format($total, 3, '.', '');
    }
}
