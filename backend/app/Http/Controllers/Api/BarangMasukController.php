<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Barang;
use App\Models\MutasiStok;
use Illuminate\Database\QueryException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class BarangMasukController extends Controller
{
    public function store(Request $request): JsonResponse
    {
        // Rapikan nomor seri sebelum validasi.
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
                'min:0.001',
            ],
            'isi_per_satuan' => [
                'nullable',
                'array',
            ],
            'isi_per_satuan.*' => [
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
                Rule::unique('barang_serials', 'nomor_seri'),
            ],
            'keterangan' => [
                'nullable',
                'string',
            ],
        ]);

        foreach ($validated['nomor_seri'] ?? [] as $index => $serial) {
            if ($serial === '') {
                throw ValidationException::withMessages([
                    "nomor_seri.$index" => [
                        'Nomor seri tidak boleh kosong.',
                    ],
                ]);
            }
        }

        try {
            $mutasi = DB::transaction(function () use ($validated, $request) {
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

                $nomorSeri = $validated['nomor_seri'] ?? [];
                $jumlahTransaksi = (float) $validated['jumlah'];

                $satuanDasar = trim(
                    $barang->satuan_dasar ?: $barang->satuan
                );

                $satuanPembelian = trim(
                    $barang->satuan_pembelian ?: $satuanDasar
                );

                $satuanDasarNormal = strtolower($satuanDasar);
                $satuanPembelianNormal = strtolower($satuanPembelian);

                // Jumlah stok yang akan ditambahkan dalam satuan dasar.
                $jumlahMasuk = $jumlahTransaksi;

                // Informasi jumlah dan satuan transaksi asli.
                $jumlahTransaksiTercatat = $jumlahTransaksi;
                $satuanTransaksiTercatat = $satuanPembelian;

                // Konversi khusus Roll ke Meter.
                if (
                    $satuanPembelianNormal === 'roll'
                    && $satuanDasarNormal === 'meter'
                ) {
                    $isiPerSatuan = $validated['isi_per_satuan'] ?? [];

                    if (count($isiPerSatuan) !== (int) $jumlahTransaksi
                        || $jumlahTransaksi != (int) $jumlahTransaksi) {
                        throw ValidationException::withMessages([
                            'isi_per_satuan' => [
                                'Jumlah data isi per Roll harus sama dengan jumlah Roll yang diterima.',
                            ],
                        ]);
                    }

                    $jumlahMasuk = round(
                        array_sum(array_map('floatval', $isiPerSatuan)),
                        3
                    );

                    if ($jumlahMasuk <= 0) {
                        throw ValidationException::withMessages([
                            'isi_per_satuan' => [
                                'Total isi Meter harus lebih dari nol.',
                            ],
                        ]);
                    }
                } elseif ($satuanPembelianNormal !== $satuanDasarNormal) {
                    throw ValidationException::withMessages([
                        'jumlah' => [
                            "Konversi dari {$satuanPembelian} ke {$satuanDasar} belum didukung.",
                        ],
                    ]);
                }

                // Validasi nomor seri.
                if ($barang->has_serial_number) {
                    if ($jumlahTransaksi != (int) $jumlahTransaksi) {
                        throw ValidationException::withMessages([
                            'jumlah' => [
                                'Jumlah barang dengan nomor seri harus berupa bilangan bulat.',
                            ],
                        ]);
                    }

                    if (count($nomorSeri) !== (int) $jumlahTransaksi) {
                        throw ValidationException::withMessages([
                            'nomor_seri' => [
                                'Jumlah nomor seri harus sama dengan jumlah barang yang diterima.',
                            ],
                        ]);
                    }

                    if ($satuanPembelianNormal !== $satuanDasarNormal) {
                        throw ValidationException::withMessages([
                            'jumlah' => [
                                'Barang dengan nomor seri harus menggunakan satuan pembelian yang sama dengan satuan dasar.',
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

                $stokSebelum = round((float) $barang->stok, 3);
                $stokSesudah = round($stokSebelum + $jumlahMasuk, 3);

                $barang->stok = $stokSesudah;
                $barang->save();

                foreach ($nomorSeri as $serial) {
                    $barang->serials()->create([
                        'nomor_seri' => $serial,
                        'status' => 'tersedia',
                    ]);
                }

                return MutasiStok::create([
                    'barang_id' => $barang->id,
                    'user_id' => $request->user()->id,
                    'jenis_mutasi' => 'masuk',

                    // Jumlah pergerakan stok dalam satuan dasar.
                    'jumlah' => $jumlahMasuk,

                    // Jumlah transaksi asli dan satuannya.
                    'jumlah_transaksi' => $jumlahTransaksiTercatat,
                    'satuan_transaksi' => $satuanTransaksiTercatat,

                    'stok_sebelum' => $stokSebelum,
                    'stok_sesudah' => $stokSesudah,
                    'keterangan' => $validated['keterangan'] ?? null,
                ]);
            });
        } catch (QueryException $exception) {
            // Pengaman jika nomor seri yang sama dikirim bersamaan.
            $errorInfo = $exception->errorInfo ?? [];

            if (
                ($errorInfo[0] ?? null) === '23000'
                && (int) ($errorInfo[1] ?? 0) === 1062
            ) {
                throw ValidationException::withMessages([
                    'nomor_seri' => [
                        'Salah satu nomor seri sudah pernah terdaftar. Periksa kembali nomor seri yang dimasukkan.',
                    ],
                ]);
            }

            throw $exception;
        }

        return response()->json([
            'message' => 'Barang masuk berhasil dicatat.',
            'data' => $mutasi->load([
                'barang.kategoriBarang',
                'user',
            ]),
        ], 201);
    }
}
