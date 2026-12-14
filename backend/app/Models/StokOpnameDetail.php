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
        'total_unit_sistem',
        'total_unit_setelah',
        'stok_rusak_sistem',
        'stok_rusak_baru',
        'stok_hilang_baru',
        'stok_hilang_sistem',
        'stok_gudang_fisik',
        'stok_dibawa',
        'stok_rusak',
        'stok_hilang',
        'rincian_penempatan',
        'keterangan',
        'nomor_seri_ditemukan',
        'nomor_seri_tidak_ditemukan',
        'nomor_seri_gudang_ditemukan',
        'nomor_seri_dibawa_terverifikasi',
        'nomor_seri_dikembalikan',
        'nomor_seri_rusak',
        'nomor_seri_hilang',
    ];

    protected function casts(): array
    {
        return [
            'stok_sistem' => 'decimal:3',
            'stok_fisik' => 'decimal:3',
            'selisih' => 'decimal:3',
            'total_unit_sistem' => 'decimal:3',
            'total_unit_setelah' => 'decimal:3',
            'stok_rusak_baru' => 'decimal:3',
            'stok_hilang_baru' => 'decimal:3',
            'stok_rusak_sistem' => 'decimal:3',
            'stok_hilang_sistem' => 'decimal:3',
            'stok_gudang_fisik' => 'decimal:3',
            'stok_dibawa' => 'decimal:3',
            'stok_rusak' => 'decimal:3',
            'stok_hilang' => 'decimal:3',
            'rincian_penempatan' => 'array',
            'nomor_seri_ditemukan' => 'array',
            'nomor_seri_tidak_ditemukan' => 'array',
            'nomor_seri_gudang_ditemukan' => 'array',
            'nomor_seri_dibawa_terverifikasi' => 'array',
            'nomor_seri_dikembalikan' => 'array',
            'nomor_seri_rusak' => 'array',
            'nomor_seri_hilang' => 'array',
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
