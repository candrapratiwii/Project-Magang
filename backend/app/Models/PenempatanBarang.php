<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class PenempatanBarang extends Model
{
    protected $fillable = [
        'barang_id',
        'penanggung_jawab_id',
        'mutasi_stok_id',
        'jumlah',
        'jumlah_dikembalikan',
        'jumlah_rusak',
        'jumlah_hilang',
        'status',
        'keterangan',
    ];

    protected $appends = [
        'jumlah_aktif',
    ];

    protected function casts(): array
    {
        return [
            'jumlah' => 'decimal:3',
            'jumlah_dikembalikan' => 'decimal:3',
            'jumlah_rusak' => 'decimal:3',
            'jumlah_hilang' => 'decimal:3',
        ];
    }

    public function barang(): BelongsTo
    {
        return $this->belongsTo(Barang::class);
    }

    public function penanggungJawab(): BelongsTo
    {
        return $this->belongsTo(User::class, 'penanggung_jawab_id');
    }

    public function mutasiStok(): BelongsTo
    {
        return $this->belongsTo(MutasiStok::class);
    }

    public function serials(): HasMany
    {
        return $this->hasMany(BarangSerial::class);
    }

    public function getJumlahAktifAttribute(): string
    {
        $jumlahAktif = (float) $this->jumlah
            - (float) $this->jumlah_dikembalikan
            - (float) $this->jumlah_rusak
            - (float) $this->jumlah_hilang;

        return number_format(max(0, $jumlahAktif), 3, '.', '');
    }
}
