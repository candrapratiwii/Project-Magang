<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Barang;
use App\Models\MutasiStok;
use App\Models\StokOpname;
use App\Models\StokOpnameDetail;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class StokOpnameController extends Controller
{
    /**
     * Membuat periode stok opname baru.
     */
    public function mulai(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'nama' => ['required', 'string', 'max:255'],
            'gudang' => ['required', 'string', 'max:255'],
        ]);

        $tahun = now()->format('Y');
        $lockName = 'stok-opname-nomor-' . $tahun;

        $lock = DB::selectOne(
            'SELECT GET_LOCK(?, 10) AS lock_status',
            [$lockName]
        );

        if (!$lock || (int) $lock->lock_status !== 1) {
            return response()->json([
                'message' => 'Sistem sedang memproses pembuatan nomor opname. Silakan coba kembali.',
            ], 409);
        }

        try {
            $opname = DB::transaction(function () use ($validated, $request, $tahun) {
                $opnameAktif = StokOpname::where(
                    'gudang',
                    $validated['gudang']
                )
                    ->where('status', 'berlangsung')
                    ->lockForUpdate()
                    ->first();

                if ($opnameAktif) {
                    throw ValidationException::withMessages([
                        'gudang' => [
                            'Masih terdapat periode stok opname yang berlangsung pada gudang ini.',
                        ],
                    ]);
                }

                $nomorTerakhir = StokOpname::where(
                    'nomor',
                    'like',
                    "SO-{$tahun}-%"
                )
                    ->orderByDesc('id')
                    ->lockForUpdate()
                    ->first();

                $angkaTerakhir = 0;

                if ($nomorTerakhir) {
                    $bagianNomor = explode('-', $nomorTerakhir->nomor);
                    $angkaTerakhir = (int) end($bagianNomor);
                }

                $nomorBaru = sprintf(
                    'SO-%s-%04d',
                    $tahun,
                    $angkaTerakhir + 1
                );

                return StokOpname::create([
                    'nomor' => $nomorBaru,
                    'nama' => $validated['nama'],
                    'gudang' => $validated['gudang'],
                    'user_id' => $request->user()->id,
                    'dimulai_pada' => now(),
                    'selesai_pada' => null,
                    'status' => 'berlangsung',
                    'total_barang' => 0,
                    'jumlah_selisih' => 0,
                ]);
            });

            return response()->json([
                'message' => 'Periode stok opname berhasil dimulai.',
                'data' => $opname,
            ], 201);

        } finally {
            DB::selectOne(
                'SELECT RELEASE_LOCK(?)',
                [$lockName]
            );
        }
    }

    /**
     * Mengambil periode opname yang masih berlangsung.
     */
    public function aktif(Request $request): JsonResponse
    {
        $gudang = $request->query('gudang');

        $query = StokOpname::with(['details', 'user'])
            ->where('status', 'berlangsung');

        if ($gudang) {
            $query->where('gudang', $gudang);
        }

        $opname = $query
            ->orderByDesc('dimulai_pada')
            ->first();

        return response()->json([
            'data' => $opname,
        ]);
    }

    /**
     * Menyelesaikan periode stok opname.
     */
    public function selesaikan(Request $request): JsonResponse
    {
        // Membersihkan spasi nomor seri.
        $catatan = $request->input('catatan', []);

        if (is_array($catatan)) {
            foreach ($catatan as $index => $baris) {
                if (
                    isset($baris['nomor_seri_ditemukan']) &&
                    is_array($baris['nomor_seri_ditemukan'])
                ) {
                    $catatan[$index]['nomor_seri_ditemukan'] = array_map(
                        static fn ($serial) => is_string($serial)
                            ? trim($serial)
                            : $serial,
                        $baris['nomor_seri_ditemukan']
                    );
                }
            }

            $request->merge([
                'catatan' => $catatan,
            ]);
        }

        // Validasi input.
        $validated = $request->validate([
            'opname_id' => [
                'required',
                'integer',
                'exists:stok_opnames,id',
            ],
            'catatan' => [
                'required',
                'array',
                'min:1',
            ],
            'catatan.*.barang_id' => [
                'required',
                'integer',
                'distinct',
                'exists:barangs,id',
            ],
            'catatan.*.stok_sistem' => [
                'required',
                'numeric',
                'min:0',
                'decimal:0,3',
            ],
            'catatan.*.stok_fisik' => [
                'nullable',
                'numeric',
                'min:0',
                'decimal:0,3',
            ],
            'catatan.*.nomor_seri_ditemukan' => [
                'sometimes',
                'array',
            ],
            'catatan.*.nomor_seri_ditemukan.*' => [
                'required',
                'string',
                'max:255',
                'distinct:ignore_case',
            ],
            'catatan.*.keterangan' => [
                'nullable',
                'string',
            ],
        ]);

        $opname = DB::transaction(function () use ($validated, $request) {

            // Mengunci periode opname.
            $opname = StokOpname::whereKey($validated['opname_id'])
                ->lockForUpdate()
                ->firstOrFail();

            if ($opname->status !== 'berlangsung') {
                throw ValidationException::withMessages([
                    'opname_id' => [
                        'Periode stok opname ini sudah selesai atau tidak dapat diproses.',
                    ],
                ]);
            }

            $jumlahSelisih = 0;

            foreach ($validated['catatan'] as $index => $baris) {

                $barang = Barang::whereKey($baris['barang_id'])
                    ->lockForUpdate()
                    ->firstOrFail();

                if (!$barang->aktif) {
                    throw ValidationException::withMessages([
                        'catatan' => [
                            "Barang {$barang->nama_barang} sudah diarsipkan dan tidak dapat digunakan dalam stok opname.",
                        ],
                    ]);
                }

                // Membandingkan stok dengan presisi 3 angka desimal.
                $stokSistemInput = round((float) $baris['stok_sistem'], 3);
                $stokSekarang = round((float) $barang->stok, 3);

                // Memastikan stok belum berubah.
                if ($stokSekarang !== $stokSistemInput) {
                    throw ValidationException::withMessages([
                        "catatan.$index.stok_sistem" => [
                            "Stok {$barang->nama_barang} sudah berubah. Muat ulang data sebelum menyelesaikan opname.",
                        ],
                    ]);
                }

                $stokSebelum = $stokSekarang;

                $serialDitemukan = [];
                $serialTidakDitemukan = [];

                if ($barang->has_serial_number) {

                    // Barang berseri wajib mengirim daftar serial.
                    if (
                        !array_key_exists('nomor_seri_ditemukan', $baris) ||
                        !is_array($baris['nomor_seri_ditemukan'])
                    ) {
                        throw ValidationException::withMessages([
                            "catatan.$index.nomor_seri_ditemukan" => [
                                "Daftar nomor seri wajib dikirim untuk barang {$barang->nama_barang}. Gunakan array kosong jika tidak ada yang ditemukan.",
                            ],
                        ]);
                    }

                    $serialDitemukan = $baris['nomor_seri_ditemukan'];

                    // Mengambil seluruh nomor seri berstatus tersedia.
                    $serialTersedia = $barang->serials()
                        ->where('status', 'tersedia')
                        ->lockForUpdate()
                        ->get();

                    $daftarSerialTersedia = $serialTersedia
                        ->pluck('nomor_seri')
                        ->all();

                    // Membandingkan nomor seri tanpa membedakan huruf besar/kecil.
                    $daftarSerialTersediaMap = array_fill_keys(
                        array_map('strtolower', $daftarSerialTersedia),
                        true
                    );

                    // Memastikan nomor seri yang ditemukan valid.
                    $serialTidakValid = array_filter(
                        $serialDitemukan,
                        fn ($serial) => !isset(
                            $daftarSerialTersediaMap[strtolower($serial)]
                        )
                    );

                    if (count($serialTidakValid) > 0) {
                        throw ValidationException::withMessages([
                            "catatan.$index.nomor_seri_ditemukan" => [
                                'Terdapat nomor seri yang tidak terdaftar atau tidak berstatus tersedia untuk barang ini.',
                            ],
                        ]);
                    }

                    // Membandingkan nomor seri yang tersedia dengan yang ditemukan.
                    $serialDitemukanMap = array_fill_keys(
                        array_map('strtolower', $serialDitemukan),
                        true
                    );

                    $serialTidakDitemukan = array_values(
                        array_filter(
                            $daftarSerialTersedia,
                            fn ($serial) => !isset(
                                $serialDitemukanMap[strtolower($serial)]
                            )
                        )
                    );

                    // Jumlah fisik dihitung otomatis dari nomor seri.
                    $stokFisik = count($serialDitemukan);

                } else {

                    // Barang nonserial tidak boleh menerima nomor seri.
                    if (!empty($baris['nomor_seri_ditemukan'] ?? [])) {
                        throw ValidationException::withMessages([
                            "catatan.$index.nomor_seri_ditemukan" => [
                                'Barang ini tidak menggunakan nomor seri.',
                            ],
                        ]);
                    }

                    if (!isset($baris['stok_fisik'])) {
                        throw ValidationException::withMessages([
                            "catatan.$index.stok_fisik" => [
                                'Jumlah stok fisik wajib diisi untuk barang tanpa nomor seri.',
                            ],
                        ]);
                    }

                    // Mempertahankan nilai desimal untuk barang nonserial.
                    $stokFisik = round((float) $baris['stok_fisik'], 3);
                }

                // Menghitung selisih dengan presisi 3 angka desimal.
                $selisih = round($stokFisik - $stokSebelum, 3);

                // Menyesuaikan stok jika terdapat selisih.
                if ($selisih != 0.0) {
                    $barang->stok = $stokFisik;
                    $barang->save();

                    MutasiStok::create([
                        'barang_id' => $barang->id,
                        'user_id' => $request->user()->id,
                        'jenis_mutasi' => $selisih > 0 ? 'masuk' : 'keluar',
                        'jumlah' => abs($selisih),
                        'jumlah_transaksi' => abs($selisih),
                        'satuan_transaksi' => $barang->satuan_dasar ?: $barang->satuan,
                        'stok_sebelum' => $stokSebelum,
                        'stok_sesudah' => $stokFisik,
                        'keterangan' => sprintf(
                            'Penyesuaian stok opname %s (%s). %s',
                            $opname->nomor,
                            $opname->nama,
                            $baris['keterangan'] ?? 'Tanpa keterangan'
                        ),
                    ]);

                    $jumlahSelisih++;
                }

                // Menyimpan detail dan riwayat pemeriksaan serial.
                StokOpnameDetail::create([
                    'stok_opname_id' => $opname->id,
                    'barang_id' => $barang->id,
                    'kode_barang' => $barang->kode_barang,
                    'nama_barang' => $barang->nama_barang,
                    'stok_sistem' => $stokSebelum,
                    'stok_fisik' => $stokFisik,
                    'selisih' => $selisih,
                    'keterangan' => $baris['keterangan'] ?? null,
                    'nomor_seri_ditemukan' => $barang->has_serial_number
                        ? $serialDitemukan
                        : null,
                    'nomor_seri_tidak_ditemukan' => $barang->has_serial_number
                        ? $serialTidakDitemukan
                        : null,
                ]);
            }

            // Menyelesaikan periode stok opname.
            $opname->update([
                'selesai_pada' => now(),
                'status' => 'selesai',
                'total_barang' => count($validated['catatan']),
                'jumlah_selisih' => $jumlahSelisih,
            ]);

            return $opname->load(['details', 'user']);
        });

        return response()->json([
            'message' => 'Stok opname berhasil diselesaikan dan riwayatnya telah disimpan.',
            'data' => $opname,
        ]);
    }

    /**
     * Mengambil seluruh riwayat stok opname.
     */
    public function riwayat(): JsonResponse
    {
        $riwayat = StokOpname::with(['details', 'user'])
            ->where('status', 'selesai')
            ->orderByDesc('selesai_pada')
            ->get();

        return response()->json([
            'data' => $riwayat,
        ]);
    }
}
