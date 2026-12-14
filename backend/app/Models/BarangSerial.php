<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class BarangSerial extends Model
{
    protected $fillable = [
        'barang_id',
        'nomor_seri',
        'status',
        'penempatan_barang_id',
    ];

    public function barang(): BelongsTo
    {
        return $this->belongsTo(Barang::class);
    }

    public function penempatanBarang(): BelongsTo
    {
        return $this->belongsTo(PenempatanBarang::class);
    }
}
