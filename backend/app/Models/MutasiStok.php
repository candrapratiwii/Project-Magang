<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class MutasiStok extends Model
{
    protected $fillable = [
        'barang_id',
        'user_id',
        'jenis_mutasi',
        'jumlah',
        'jumlah_transaksi',
        'satuan_transaksi',
        'stok_sebelum',
        'stok_sesudah',
        'keterangan',
    ];

    protected function casts(): array
    {
        return [
            'jumlah' => 'decimal:3',
            'jumlah_transaksi' => 'decimal:3',
            'stok_sebelum' => 'decimal:3',
            'stok_sesudah' => 'decimal:3',
        ];
    }

    public function barang(): BelongsTo
    {
        return $this->belongsTo(Barang::class);
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
