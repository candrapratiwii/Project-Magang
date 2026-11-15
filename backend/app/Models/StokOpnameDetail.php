<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class StokOpnameDetail extends Model
{
    protected $fillable = [
        'stok_opname_id',
        'barang_id',
        'kode_barang',
        'nama_barang',
        'stok_sistem',
        'stok_fisik',
        'selisih',
        'keterangan',
        'nomor_seri_ditemukan',
        'nomor_seri_tidak_ditemukan',
    ];

    protected function casts(): array
    {
        return [
            'stok_sistem' => 'decimal:3',
            'stok_fisik' => 'decimal:3',
            'selisih' => 'decimal:3',
            'nomor_seri_ditemukan' => 'array',
            'nomor_seri_tidak_ditemukan' => 'array',
        ];
    }

    public function stokOpname(): BelongsTo
    {
        return $this->belongsTo(StokOpname::class);
    }

    public function barang(): BelongsTo
    {
        return $this->belongsTo(Barang::class);
    }
}
