<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Support\Facades\Storage;

class MutasiStok extends Model
{
    protected $fillable = [
        'barang_id',
        'user_id',
        'penempatan_barang_id',
        'jenis_mutasi',
        'jumlah',
        'jumlah_transaksi',
        'satuan_transaksi',
        'stok_sebelum',
        'stok_sesudah',
        'keterangan',
        'klaster_lokasi',
        'unit_penerima',
        'gedung_lantai',
        'foto',
    ];

    protected $appends = [
        'foto_url',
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

    public function getFotoUrlAttribute(): ?string
    {
        if (!$this->foto) {
            return null;
        }

        return url(Storage::disk('public')->url($this->foto));
    }

    public function barang(): BelongsTo
    {
        return $this->belongsTo(Barang::class);
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function penempatan(): HasOne
    {
        return $this->hasOne(PenempatanBarang::class);
    }

    public function penempatanBarang(): BelongsTo
    {
        return $this->belongsTo(PenempatanBarang::class);
    }
}
