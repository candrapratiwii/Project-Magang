<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Barang;
use App\Models\BarangSerial;
use App\Models\MutasiStok;
use App\Models\PenempatanBarang;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class PenempatanBarangController extends Controller
{
    /**
     * Menampilkan penempatan inventaris yang masih aktif.
     */
    public function index(): JsonResponse
    {
        $data = PenempatanBarang::query()
            ->where('status', 'aktif')
            ->with([
                'barang:id,kode_barang,nama_barang,satuan,satuan_dasar,has_serial_number',
                'penanggungJawab:id,name,username,role,status',
                'serials:id,barang_id,penempatan_barang_id,nomor_seri,status',
            ])
            ->orderByDesc('id')
            ->get();

        return response()->json([
            'message' => 'Data penempatan inventaris aktif berhasil diambil.',
            'data' => $data,
        ]);
    }

    /**
     * Mencatat pengembalian sebagian atau seluruh inventaris ke gudang.
     * Total stok layak pakai tidak berubah; yang berubah hanya lokasi penguasaannya.
     */
    public function kembalikan(Request $request, PenempatanBarang $penempatanBarang): JsonResponse
    {
        $validated = $request->validate([
            'jumlah' => ['required', 'numeric', 'gt:0', 'decimal:0,3'],
            'nomor_seri' => ['sometimes', 'array'],
            'nomor_seri.*' => ['required', 'string', 'max:255', 'distinct:ignore_case'],
            'keterangan' => ['nullable', 'string', 'max:2000'],
        ]);

        foreach ($validated['nomor_seri'] ?? [] as $index => $serial) {
            if (trim($serial) === '') {
                throw ValidationException::withMessages([
                    "nomor_seri.$index" => ['Nomor seri tidak boleh kosong.'],
                ]);
            }
        }

        $hasil = DB::transaction(function () use ($validated, $request, $penempatanBarang) {
            $penempatan = PenempatanBarang::query()
                ->whereKey($penempatanBarang->id)
                ->lockForUpdate()
                ->firstOrFail();

            if ($penempatan->status !== 'aktif') {
                throw ValidationException::withMessages([
                    'penempatan' => ['Penempatan ini sudah selesai dan tidak memiliki barang yang masih dibawa.'],
                ]);
            }

            // Petugas hanya boleh memproses pengembalian penempatan miliknya.
            // Admin tetap dapat memproses penempatan milik semua petugas.
            if (
                $request->user()->role !== 'admin'
                && (int) $penempatan->penanggung_jawab_id !== (int) $request->user()->id
            ) {
                abort(403, 'Anda hanya dapat memproses pengembalian barang yang menjadi tanggung jawab Anda.');
            }

            $barang = Barang::query()
                ->whereKey($penempatan->barang_id)
                ->lockForUpdate()
                ->firstOrFail();

            if (($barang->jenis_barang ?? 'habis_pakai') !== 'inventaris') {
                throw ValidationException::withMessages([
                    'penempatan' => ['Pengembalian melalui endpoint ini hanya berlaku untuk barang inventaris.'],
                ]);
            }

            $jumlah = round((float) $validated['jumlah'], 3);
            $jumlahAktif = round(
                (float) $penempatan->jumlah
                - (float) $penempatan->jumlah_dikembalikan
                - (float) $penempatan->jumlah_rusak
                - (float) $penempatan->jumlah_hilang,
                3
            );

            if ($jumlah > $jumlahAktif) {
                throw ValidationException::withMessages([
                    'jumlah' => ["Jumlah pengembalian melebihi barang yang masih dibawa ({$jumlahAktif})."],
                ]);
            }

            $nomorSeri = $validated['nomor_seri'] ?? [];
            $serials = collect();

            if ($barang->has_serial_number) {
                if ($jumlah != (int) $jumlah) {
                    throw ValidationException::withMessages([
                        'jumlah' => ['Jumlah barang berserial number harus berupa bilangan bulat.'],
                    ]);
                }

                if (count($nomorSeri) !== (int) $jumlah) {
                    throw ValidationException::withMessages([
                        'nomor_seri' => ['Jumlah nomor seri harus sama dengan jumlah barang yang dikembalikan.'],
                    ]);
                }

                $serials = BarangSerial::query()
                    ->where('barang_id', $barang->id)
                    ->where('penempatan_barang_id', $penempatan->id)
                    ->where('status', 'dibawa')
                    ->whereIn('nomor_seri', $nomorSeri)
                    ->lockForUpdate()
                    ->get();

                if ($serials->count() !== (int) $jumlah) {
                    throw ValidationException::withMessages([
                        'nomor_seri' => ['Satu atau lebih nomor seri bukan bagian dari penempatan ini atau sudah tidak berstatus dibawa.'],
                    ]);
                }
            } elseif (count($nomorSeri) > 0) {
                throw ValidationException::withMessages([
                    'nomor_seri' => ['Barang ini tidak menggunakan nomor seri.'],
                ]);
            }

            $stokSekarang = round((float) $barang->stok, 3);
            $jumlahDikembalikanBaru = round(
                (float) $penempatan->jumlah_dikembalikan + $jumlah,
                3
            );

            $penempatan->jumlah_dikembalikan = $jumlahDikembalikanBaru;

            $sisaPenempatan = round(
                (float) $penempatan->jumlah
                - $jumlahDikembalikanBaru
                - (float) $penempatan->jumlah_rusak
                - (float) $penempatan->jumlah_hilang,
                3
            );

            $penempatan->status = $sisaPenempatan <= 0 ? 'selesai' : 'aktif';
            $penempatan->save();

            if ($barang->has_serial_number) {
                BarangSerial::query()
                    ->whereIn('id', $serials->pluck('id'))
                    ->update([
                        'status' => 'tersedia',
                        'penempatan_barang_id' => null,
                    ]);
            }

            $mutasi = MutasiStok::create([
                'barang_id' => $barang->id,
                'user_id' => $request->user()->id,
                'penempatan_barang_id' => $penempatan->id,
                'jenis_mutasi' => 'kembali',
                'jumlah' => $jumlah,
                'jumlah_transaksi' => $jumlah,
                'satuan_transaksi' => $barang->satuan_dasar ?: $barang->satuan,
                // Pengembalian hanya memindahkan lokasi penguasaan, bukan menambah total stok.
                'stok_sebelum' => $stokSekarang,
                'stok_sesudah' => $stokSekarang,
                'keterangan' => $validated['keterangan']
                    ?? 'Pengembalian inventaris dari ' . $penempatan->penanggungJawab()->value('name'),
            ]);

            return [
                'penempatan' => $penempatan->load([
                    'barang:id,kode_barang,nama_barang,stok,stok_rusak,stok_hilang',
                    'penanggungJawab:id,name,username,role',
                    'serials:id,barang_id,penempatan_barang_id,nomor_seri,status',
                ]),
                'mutasi' => $mutasi->load(['barang', 'user']),
            ];
        });

        return response()->json([
            'message' => 'Pengembalian barang berhasil dicatat.',
            'data' => $hasil,
        ], 201);
    }
}
