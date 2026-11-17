<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Barang;
use App\Models\BarangSerial;
use App\Models\MutasiStok;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\ValidationException;

class BarangKeluarController extends Controller
{
    public function store(Request $request): JsonResponse
    {
        // Membersihkan spasi pada nomor seri.
        $nomorSeri = $request->input('nomor_seri');

        if (is_array($nomorSeri)) {
            $request->merge([
                'nomor_seri' => array_map(
                    static fn ($serial) => is_string($serial)
                        ? trim($serial)
                        : $serial,
                    $nomorSeri
                ),
            ]);
        }

        $validated = $request->validate([
            'barang_id' => [
                'required',
                'integer',
                'exists:barangs,id',
            ],
            'jumlah' => [
                'required',
                'numeric',
                'gt:0',
            ],
            'nomor_seri' => [
                'nullable',
                'array',
            ],
            'nomor_seri.*' => [
                'required',
                'string',
                'max:255',
                'distinct:ignore_case',
            ],
            'keterangan' => [
                'nullable',
                'string',
            ],
            'klaster_lokasi' => [
                'required',
                'string',
                'max:150',
            ],
            'unit_penerima' => [
                'required',
                'string',
                'max:150',
            ],
            'foto' => [
                'nullable',
                'image',
                'mimes:jpg,jpeg,png,webp',
                'max:5120',
            ],
        ]);

        // Memastikan nomor seri tidak kosong.
        foreach ($validated['nomor_seri'] ?? [] as $index => $serial) {
            if ($serial === '') {
                throw ValidationException::withMessages([
                    "nomor_seri.$index" => [
                        'Nomor seri tidak boleh kosong.',
                    ],
                ]);
            }
        }

        // Simpan foto ke storage/app/public/barang-keluar.
        $fotoPath = $request->file('foto')?->store('barang-keluar', 'public');

        try {
            $mutasi = DB::transaction(function () use ($validated, $request, $fotoPath) {
            $barang = Barang::whereKey($validated['barang_id'])
                ->lockForUpdate()
                ->firstOrFail();

            if (!$barang->aktif) {
                throw ValidationException::withMessages([
                    'barang_id' => [
                        'Barang sudah diarsipkan dan tidak dapat digunakan untuk transaksi baru.',
                    ],
                ]);
            }

            $jumlah = round((float) $validated['jumlah'], 3);
            $nomorSeri = $validated['nomor_seri'] ?? [];

            $satuanDasar = trim(
                $barang->satuan_dasar ?: $barang->satuan
            );

            // Barang dengan nomor seri harus menggunakan jumlah bulat.
            if ($barang->has_serial_number) {
                if ($jumlah != (int) $jumlah) {
                    throw ValidationException::withMessages([
                        'jumlah' => [
                            'Jumlah barang dengan nomor seri harus berupa bilangan bulat.',
                        ],
                    ]);
                }

                if (count($nomorSeri) !== (int) $jumlah) {
                    throw ValidationException::withMessages([
                        'nomor_seri' => [
                            'Jumlah nomor seri harus sama dengan jumlah barang yang dikeluarkan.',
                        ],
                    ]);
                }
            } elseif (count($nomorSeri) > 0) {
                throw ValidationException::withMessages([
                    'nomor_seri' => [
                        'Barang ini tidak menggunakan nomor seri.',
                    ],
                ]);
            }

            // Periksa kecukupan stok dalam satuan dasar.
            $stokSebelum = round((float) $barang->stok, 3);

            if ($stokSebelum < $jumlah) {
                throw ValidationException::withMessages([
                    'jumlah' => [
                        'Stok barang tidak mencukupi untuk pengeluaran.',
                    ],
                ]);
            }

            // Periksa nomor seri.
            if ($barang->has_serial_number) {
                $serials = BarangSerial::where('barang_id', $barang->id)
                    ->whereIn('nomor_seri', $nomorSeri)
                    ->lockForUpdate()
                    ->get();

                if ($serials->count() !== (int) $jumlah) {
                    throw ValidationException::withMessages([
                        'nomor_seri' => [
                            'Satu atau lebih nomor seri tidak ditemukan untuk barang ini.',
                        ],
                    ]);
                }

                if ($serials->contains(
                    fn ($serial) => $serial->status !== 'tersedia'
                )) {
                    throw ValidationException::withMessages([
                        'nomor_seri' => [
                            'Satu atau lebih nomor seri sudah berstatus keluar.',
                        ],
                    ]);
                }
            }

            // Hitung stok setelah pengeluaran.
            $stokSesudah = round($stokSebelum - $jumlah, 3);

            $barang->stok = $stokSesudah;
            $barang->save();

            // Ubah status nomor seri menjadi keluar.
            if ($barang->has_serial_number) {
                BarangSerial::whereIn(
                    'id',
                    $serials->pluck('id')
                )->update([
                    'status' => 'keluar',
                ]);
            }

            // Catat mutasi dalam satuan dasar.
            return MutasiStok::create([
                'barang_id' => $barang->id,
                'user_id' => $request->user()->id,
                'jenis_mutasi' => 'keluar',
                'jumlah' => $jumlah,
                'jumlah_transaksi' => $jumlah,
                'satuan_transaksi' => $satuanDasar,
                'stok_sebelum' => $stokSebelum,
                'stok_sesudah' => $stokSesudah,
                'keterangan' => $validated['keterangan'] ?? null,
                'klaster_lokasi' => $validated['klaster_lokasi'],
                'unit_penerima' => $validated['unit_penerima'],
                'foto' => $fotoPath,
            ]);
            });
        } catch (\Throwable $exception) {
            if ($fotoPath) {
                Storage::disk('public')->delete($fotoPath);
            }

            throw $exception;
        }

        return response()->json([
            'message' => 'Barang keluar berhasil dicatat.',
            'data' => $mutasi->load([
                'barang.kategoriBarang',
                'user',
            ]),
        ], 201);
    }
}
