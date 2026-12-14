<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Barang;
use App\Models\BarangSerial;
use App\Models\MutasiStok;
use App\Models\PenempatanBarang;
use App\Models\StokOpname;
use App\Models\StokOpnameDetail;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class StokOpnameController extends Controller
{
    /** Membuat periode stok opname baru. */
    public function mulai(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'nama' => ['required', 'string', 'max:255'],
            'gudang' => ['required', 'string', 'max:255'],
        ]);

        $tahun = now()->format('Y');
        $lockName = 'stok-opname-nomor-' . $tahun;
        $lock = DB::selectOne('SELECT GET_LOCK(?, 10) AS lock_status', [$lockName]);

        if (!$lock || (int) $lock->lock_status !== 1) {
            return response()->json([
                'message' => 'Sistem sedang memproses pembuatan nomor opname. Silakan coba kembali.',
            ], 409);
        }

        try {
            $opname = DB::transaction(function () use ($validated, $request, $tahun) {
                $opnameAktif = StokOpname::where('gudang', $validated['gudang'])
                    ->where('status', 'berlangsung')
                    ->lockForUpdate()
                    ->first();

                if ($opnameAktif) {
                    throw ValidationException::withMessages([
                        'gudang' => ['Masih terdapat periode stok opname yang berlangsung pada gudang ini.'],
                    ]);
                }

                $nomorTerakhir = StokOpname::where('nomor', 'like', "SO-{$tahun}-%")
                    ->orderByDesc('id')
                    ->lockForUpdate()
                    ->first();

                $angkaTerakhir = 0;
                if ($nomorTerakhir) {
                    $bagianNomor = explode('-', $nomorTerakhir->nomor);
                    $angkaTerakhir = (int) end($bagianNomor);
                }

                return StokOpname::create([
                    'nomor' => sprintf('SO-%s-%04d', $tahun, $angkaTerakhir + 1),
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
            DB::selectOne('SELECT RELEASE_LOCK(?)', [$lockName]);
        }
    }

    /** Mengambil periode opname yang masih berlangsung. */
    public function aktif(Request $request): JsonResponse
    {
        $gudang = $request->query('gudang');
        $query = StokOpname::with(['details', 'user'])->where('status', 'berlangsung');

        if ($gudang) {
            $query->where('gudang', $gudang);
        }

        return response()->json([
            'data' => $query->orderByDesc('dimulai_pada')->first(),
        ]);
    }

    /**
     * Menyelesaikan periode opname.
     * Barang habis pakai mempertahankan kontrak lama: stok_fisik adalah stok baik fisik.
     * Barang inventaris mengirim saldo fisik gudang dan kejadian rusak/hilang baru pada periode ini; saldo sebelumnya dibawa otomatis.
     */
    public function selesaikan(Request $request): JsonResponse
    {
        $catatan = $request->input('catatan', []);
        $serialFields = [
            'nomor_seri_ditemukan',
            'nomor_seri_gudang_ditemukan',
            'nomor_seri_dibawa_terverifikasi',
            'nomor_seri_dikembalikan',
            'nomor_seri_rusak',
            'nomor_seri_hilang',
        ];

        if (is_array($catatan)) {
            foreach ($catatan as $index => $baris) {
                foreach ($serialFields as $field) {
                    if (isset($baris[$field]) && is_array($baris[$field])) {
                        $catatan[$index][$field] = array_map(
                            static fn ($serial) => is_string($serial) ? trim($serial) : $serial,
                            $baris[$field]
                        );
                    }
                }
            }
            $request->merge(['catatan' => $catatan]);
        }

        $validated = $request->validate([
            'opname_id' => ['required', 'integer', 'exists:stok_opnames,id'],
            'catatan' => ['required', 'array', 'min:1'],
            'catatan.*.barang_id' => ['required', 'integer', 'distinct', 'exists:barangs,id'],
            'catatan.*.stok_sistem' => ['required', 'numeric', 'min:0', 'decimal:0,3'],
            'catatan.*.stok_fisik' => ['nullable', 'numeric', 'min:0', 'decimal:0,3'],
            'catatan.*.stok_gudang_fisik' => ['sometimes', 'numeric', 'min:0', 'decimal:0,3'],
            'catatan.*.stok_rusak_baru' => ['sometimes', 'numeric', 'min:0', 'decimal:0,3'],
            'catatan.*.stok_hilang_baru' => ['sometimes', 'numeric', 'min:0', 'decimal:0,3'],
            // Inventaris non-serial dicatat per petugas, bukan per transaksi penempatan.
            'catatan.*.petugas' => ['sometimes', 'array'],
            'catatan.*.petugas.*.penanggung_jawab_id' => ['required', 'integer', 'distinct', 'exists:users,id'],
            'catatan.*.petugas.*.jumlah_dibawa' => ['required', 'numeric', 'min:0', 'decimal:0,3'],
            'catatan.*.petugas.*.jumlah_rusak_baru' => ['required', 'numeric', 'min:0', 'decimal:0,3'],
            'catatan.*.petugas.*.jumlah_hilang_baru' => ['required', 'numeric', 'min:0', 'decimal:0,3'],
            'catatan.*.nomor_seri_ditemukan' => ['sometimes', 'array'],
            'catatan.*.nomor_seri_ditemukan.*' => ['required', 'string', 'max:255', 'distinct:ignore_case'],
            'catatan.*.nomor_seri_gudang_ditemukan' => ['sometimes', 'array'],
            'catatan.*.nomor_seri_gudang_ditemukan.*' => ['required', 'string', 'max:255', 'distinct:ignore_case'],
            'catatan.*.nomor_seri_dibawa_terverifikasi' => ['sometimes', 'array'],
            'catatan.*.nomor_seri_dibawa_terverifikasi.*' => ['required', 'string', 'max:255', 'distinct:ignore_case'],
            'catatan.*.nomor_seri_dikembalikan' => ['sometimes', 'array'],
            'catatan.*.nomor_seri_dikembalikan.*' => ['required', 'string', 'max:255', 'distinct:ignore_case'],
            'catatan.*.nomor_seri_rusak' => ['sometimes', 'array'],
            'catatan.*.nomor_seri_rusak.*' => ['required', 'string', 'max:255', 'distinct:ignore_case'],
            'catatan.*.nomor_seri_hilang' => ['sometimes', 'array'],
            'catatan.*.nomor_seri_hilang.*' => ['required', 'string', 'max:255', 'distinct:ignore_case'],
            'catatan.*.keterangan' => ['nullable', 'string'],
        ]);

        $opname = DB::transaction(function () use ($validated, $request) {
            $opname = StokOpname::whereKey($validated['opname_id'])
                ->lockForUpdate()
                ->firstOrFail();

            if ($opname->status !== 'berlangsung') {
                throw ValidationException::withMessages([
                    'opname_id' => ['Periode stok opname ini sudah selesai atau tidak dapat diproses.'],
                ]);
            }

            $jumlahSelisih = 0;

            foreach ($validated['catatan'] as $index => $baris) {
                $barang = Barang::whereKey($baris['barang_id'])
                    ->lockForUpdate()
                    ->firstOrFail();

                if (!$barang->aktif) {
                    throw ValidationException::withMessages([
                        "catatan.$index.barang_id" => ["Barang {$barang->nama_barang} sudah diarsipkan."],
                    ]);
                }

                $stokSebelum = round((float) $barang->stok, 3);
                $stokSistemInput = round((float) $baris['stok_sistem'], 3);

                if ($stokSistemInput !== $stokSebelum) {
                    throw ValidationException::withMessages([
                        "catatan.$index.stok_sistem" => [
                            "Stok {$barang->nama_barang} sudah berubah. Muat ulang data sebelum menyelesaikan opname.",
                        ],
                    ]);
                }

                $rusakSebelum = round((float) ($barang->stok_rusak ?? 0), 3);
                $hilangSebelum = round((float) ($barang->stok_hilang ?? 0), 3);
                $hasil = null;

                if (($barang->jenis_barang ?? 'habis_pakai') === 'inventaris') {
                    $hasil = $barang->has_serial_number
                        ? $this->opnameInventarisSerial($barang, $baris, $index)
                        : $this->opnameInventarisNonSerial($barang, $baris, $index);

                    $stokFisik = $hasil['stok'];
                    // Fungsi inventaris serial mengembalikan key serial_*, sedangkan
                    // inventaris non-serial tidak memiliki daftar serial. Gunakan array
                    // kosong sebagai default agar penyelesaian opname tidak gagal.
                    $serialDitemukan = $hasil['serial_ditemukan']
                        ?? $hasil['nomor_seri_ditemukan']
                        ?? [];
                    $serialTidakDitemukan = $hasil['serial_tidak_ditemukan']
                        ?? $hasil['nomor_seri_tidak_ditemukan']
                        ?? [];
                } else {
                    // Alur barang habis pakai tetap kompatibel dengan frontend lama.
                    [$stokFisik, $serialDitemukan, $serialTidakDitemukan] =
                        $this->opnameHabisPakai($barang, $baris, $index);
                    $barang->stok = $stokFisik;
                    $barang->save();

                    $hasil = [
                        'stok' => $stokFisik,
                        'stok_gudang_fisik' => $stokFisik,
                        'stok_dibawa' => 0,
                        'stok_rusak' => $rusakSebelum,
                        'stok_hilang' => $hilangSebelum,
                        'stok_rusak_baru' => 0,
                        'stok_hilang_baru' => 0,
                        'rincian_penempatan' => null,
                        'nomor_seri_gudang_ditemukan' => null,
                        'nomor_seri_dibawa_terverifikasi' => null,
                        'nomor_seri_dikembalikan' => null,
                        'nomor_seri_rusak' => null,
                        'nomor_seri_hilang' => null,
                        'ada_perubahan_status' => false,
                    ];
                }

                $selisih = round($stokFisik - $stokSebelum, 3);
                $rusakSesudah = round((float) $hasil['stok_rusak'], 3);
                $hilangSesudah = round((float) $hasil['stok_hilang'], 3);
                $rusakBaru = round((float) ($hasil['stok_rusak_baru'] ?? max(0, $rusakSesudah - $rusakSebelum)), 3);
                $hilangBaru = round((float) ($hasil['stok_hilang_baru'] ?? max(0, $hilangSesudah - $hilangSebelum)), 3);
                $totalUnitSistem = round($stokSebelum + $rusakSebelum + $hilangSebelum, 3);
                $totalUnitSetelah = round($stokFisik + $rusakSesudah + $hilangSesudah, 3);

                // Riwayat mutasi hanya merekam perubahan stok layak pakai. Saldo rusak
                // dan hilang disimpan terpisah pada detail periode opname.
                if ($selisih != 0.0) {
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
                            'Penyesuaian stok layak pakai melalui stok opname %s (%s). %s',
                            $opname->nomor,
                            $opname->nama,
                            $baris['keterangan'] ?? 'Tanpa keterangan'
                        ),
                    ]);
                }

                $adaPerubahan = $selisih != 0.0
                    || $rusakBaru > 0.0001
                    || $hilangBaru > 0.0001
                    || (bool) ($hasil['ada_perubahan_status'] ?? false);

                if ($adaPerubahan) {
                    $jumlahSelisih++;
                }

                StokOpnameDetail::create([
                    'stok_opname_id' => $opname->id,
                    'barang_id' => $barang->id,
                    'kode_barang' => $barang->kode_barang,
                    'nama_barang' => $barang->nama_barang,
                    'stok_sistem' => $stokSebelum,
                    'stok_fisik' => $stokFisik,
                    'selisih' => $selisih,
                    'total_unit_sistem' => $totalUnitSistem,
                    'total_unit_setelah' => $totalUnitSetelah,
                    'stok_rusak_sistem' => $rusakSebelum,
                    'stok_hilang_sistem' => $hilangSebelum,
                    'stok_rusak_baru' => $rusakBaru,
                    'stok_hilang_baru' => $hilangBaru,
                    'stok_gudang_fisik' => $hasil['stok_gudang_fisik'],
                    'stok_dibawa' => $hasil['stok_dibawa'],
                    'stok_rusak' => $rusakSesudah,
                    'stok_hilang' => $hilangSesudah,
                    'rincian_penempatan' => $hasil['rincian_penempatan'],
                    'keterangan' => $baris['keterangan'] ?? null,
                    'nomor_seri_ditemukan' => $serialDitemukan,
                    'nomor_seri_tidak_ditemukan' => $serialTidakDitemukan,
                    'nomor_seri_gudang_ditemukan' => $hasil['nomor_seri_gudang_ditemukan'],
                    'nomor_seri_dibawa_terverifikasi' => $hasil['nomor_seri_dibawa_terverifikasi'],
                    'nomor_seri_dikembalikan' => $hasil['nomor_seri_dikembalikan'],
                    'nomor_seri_rusak' => $hasil['nomor_seri_rusak'],
                    'nomor_seri_hilang' => $hasil['nomor_seri_hilang'],
                ]);
            }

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

    /** Alur lama untuk barang habis pakai. */
    private function opnameHabisPakai(Barang $barang, array $baris, int $index): array
    {
        if ($barang->has_serial_number) {
            if (!array_key_exists('nomor_seri_ditemukan', $baris) || !is_array($baris['nomor_seri_ditemukan'])) {
                throw ValidationException::withMessages([
                    "catatan.$index.nomor_seri_ditemukan" => [
                        "Daftar nomor seri wajib dikirim untuk barang {$barang->nama_barang}. Gunakan array kosong jika tidak ada yang ditemukan.",
                    ],
                ]);
            }

            $serialDitemukan = $baris['nomor_seri_ditemukan'];
            $serialTersedia = $barang->serials()->where('status', 'tersedia')->lockForUpdate()->get();
            $tersediaMap = array_fill_keys(
                array_map('strtolower', $serialTersedia->pluck('nomor_seri')->all()),
                true
            );

            $tidakValid = array_filter(
                $serialDitemukan,
                fn ($serial) => !isset($tersediaMap[strtolower($serial)])
            );

            if (count($tidakValid) > 0) {
                throw ValidationException::withMessages([
                    "catatan.$index.nomor_seri_ditemukan" => [
                        'Terdapat nomor seri yang tidak terdaftar atau tidak berstatus tersedia untuk barang ini.',
                    ],
                ]);
            }

            $ditemukanMap = array_fill_keys(array_map('strtolower', $serialDitemukan), true);
            $tidakDitemukan = array_values(array_filter(
                $serialTersedia->pluck('nomor_seri')->all(),
                fn ($serial) => !isset($ditemukanMap[strtolower($serial)])
            ));

            return [count($serialDitemukan), $serialDitemukan, $tidakDitemukan];
        }

        if (!empty($baris['nomor_seri_ditemukan'] ?? [])) {
            throw ValidationException::withMessages([
                "catatan.$index.nomor_seri_ditemukan" => ['Barang ini tidak menggunakan nomor seri.'],
            ]);
        }

        if (!array_key_exists('stok_fisik', $baris)) {
            throw ValidationException::withMessages([
                "catatan.$index.stok_fisik" => ['Jumlah stok fisik wajib diisi untuk barang tanpa nomor seri.'],
            ]);
        }

        return [round((float) $baris['stok_fisik'], 3), [], []];
    }

    /**
     * Opname inventaris tanpa serial number.
     * Setiap penempatan aktif harus dibagi menjadi: dikembalikan, rusak, hilang,
     * atau sisanya tetap terverifikasi dibawa petugas.
     */
    private function opnameInventarisNonSerial(Barang $barang, array $baris, int $index): array
    {
        foreach (['stok_gudang_fisik', 'stok_rusak_baru', 'stok_hilang_baru', 'petugas'] as $field) {
            if (!array_key_exists($field, $baris)) {
                throw ValidationException::withMessages([
                    "catatan.$index.$field" => ["Field {$field} wajib dikirim untuk opname inventaris."],
                ]);
            }
        }

        if (!is_array($baris['petugas'])) {
            throw ValidationException::withMessages([
                "catatan.$index.petugas" => ['Data petugas harus berupa array. Gunakan array kosong jika tidak ada penempatan aktif.'],
            ]);
        }

        $allPlacements = PenempatanBarang::where('barang_id', $barang->id)
            ->lockForUpdate()
            ->orderBy('id')
            ->get();

        $placementGroups = $allPlacements->groupBy('penanggung_jawab_id');
        $expectedUserIds = $allPlacements
            ->filter(fn ($placement) => (float) $placement->jumlah_aktif > 0.0001)
            ->pluck('penanggung_jawab_id')
            ->map(fn ($id) => (int) $id)
            ->unique()
            ->sort()
            ->values()
            ->all();

        $submitted = collect($baris['petugas'])->keyBy(
            fn ($row) => (int) ($row['penanggung_jawab_id'] ?? 0)
        );
        $submittedUserIds = $submitted->keys()
            ->map(fn ($id) => (int) $id)
            ->sort()
            ->values()
            ->all();

        if ($expectedUserIds !== $submittedUserIds) {
            throw ValidationException::withMessages([
                "catatan.$index.petugas" => [
                    'Daftar petugas harus memuat setiap petugas yang masih memiliki penempatan aktif tepat satu kali. Muat ulang data sebelum menyelesaikan opname.',
                ],
            ]);
        }

        $stokGudang = round((float) $baris['stok_gudang_fisik'], 3);
        $rusakDiGudangBaru = round((float) $baris['stok_rusak_baru'], 3);
        $hilangDiGudangBaru = round((float) $baris['stok_hilang_baru'], 3);
        $rusakSebelum = round((float) ($barang->stok_rusak ?? 0), 3);
        $hilangSebelum = round((float) ($barang->stok_hilang ?? 0), 3);

        if ($stokGudang < 0 || $rusakDiGudangBaru < 0 || $hilangDiGudangBaru < 0) {
            throw ValidationException::withMessages([
                "catatan.$index.stok_gudang_fisik" => ['Jumlah pemeriksaan tidak boleh negatif.'],
            ]);
        }

        $stokDibawaSesudah = 0.0;
        $rusakDariPetugasBaru = 0.0;
        $hilangDariPetugasBaru = 0.0;
        $rincianPetugas = [];

        foreach ($expectedUserIds as $userId) {
            $group = $placementGroups->get($userId, collect())->sortBy('id')->values();
            $input = $submitted->get($userId);

            $aktifSebelum = round((float) $group->sum(fn ($row) => (float) $row->jumlah_aktif), 3);
            $rusakSebelumPetugas = round((float) $group->sum('jumlah_rusak'), 3);
            $hilangSebelumPetugas = round((float) $group->sum('jumlah_hilang'), 3);

            $dibawaSekarang = round((float) $input['jumlah_dibawa'], 3);
            $rusakBaruPetugas = round((float) $input['jumlah_rusak_baru'], 3);
            $hilangBaruPetugas = round((float) $input['jumlah_hilang_baru'], 3);

            if ($dibawaSekarang < 0 || $rusakBaruPetugas < 0 || $hilangBaruPetugas < 0) {
                throw ValidationException::withMessages([
                    "catatan.$index.petugas" => ["Jumlah untuk petugas ID {$userId} tidak boleh negatif."],
                ]);
            }

            // Input kerusakan/kehilangan adalah TAMBAHAN pada periode ini, bukan saldo
            // kumulatif. Sisa unit aktif yang tidak lagi dibawa/rusak/hilang dianggap kembali.
            $jumlahDikembalikanBaru = round(
                $aktifSebelum - $dibawaSekarang - $rusakBaruPetugas - $hilangBaruPetugas,
                3
            );

            if ($jumlahDikembalikanBaru < -0.0001) {
                throw ValidationException::withMessages([
                    "catatan.$index.petugas" => [
                        "Jumlah dibawa, rusak baru, dan hilang baru untuk petugas ID {$userId} melebihi jumlah yang masih tercatat dibawa ({$aktifSebelum}).",
                    ],
                ]);
            }

            $jumlahDikembalikanBaru = max(0, $jumlahDikembalikanBaru);
            $activeRows = $group->filter(fn ($row) => (float) $row->jumlah_aktif > 0.0001)->values();

            // Alokasikan perubahan ke riwayat penempatan tertua (FIFO), tanpa meminta
            // admin memilih ID transaksi atau identitas unit.
            $this->alokasikanKlasifikasiPenempatan(
                $activeRows,
                'jumlah_dikembalikan',
                $jumlahDikembalikanBaru,
                $index,
                $userId
            );
            $this->alokasikanKlasifikasiPenempatan(
                $activeRows,
                'jumlah_rusak',
                $rusakBaruPetugas,
                $index,
                $userId
            );
            $this->alokasikanKlasifikasiPenempatan(
                $activeRows,
                'jumlah_hilang',
                $hilangBaruPetugas,
                $index,
                $userId
            );

            foreach ($group as $placement) {
                $placement->status = (float) $placement->jumlah_aktif > 0.0001 ? 'aktif' : 'selesai';
                $placement->save();
            }

            $rusakSesudahPetugas = round($rusakSebelumPetugas + $rusakBaruPetugas, 3);
            $hilangSesudahPetugas = round($hilangSebelumPetugas + $hilangBaruPetugas, 3);
            $stokDibawaSesudah = round($stokDibawaSesudah + $dibawaSekarang, 3);
            $rusakDariPetugasBaru = round($rusakDariPetugasBaru + $rusakBaruPetugas, 3);
            $hilangDariPetugasBaru = round($hilangDariPetugasBaru + $hilangBaruPetugas, 3);

            $rincianPetugas[] = [
                'penanggung_jawab_id' => (int) $userId,
                'nama_penanggung_jawab' => $group->first()->penanggungJawab()->value('name'),
                'jumlah_sebelumnya_dibawa' => $aktifSebelum,
                'jumlah_dibawa' => $dibawaSekarang,
                'jumlah_dikembalikan_tambahan' => $jumlahDikembalikanBaru,
                'jumlah_rusak_sebelumnya' => $rusakSebelumPetugas,
                'jumlah_rusak_baru' => $rusakBaruPetugas,
                'jumlah_rusak' => $rusakSesudahPetugas,
                'jumlah_hilang_sebelumnya' => $hilangSebelumPetugas,
                'jumlah_hilang_baru' => $hilangBaruPetugas,
                'jumlah_hilang' => $hilangSesudahPetugas,
            ];
        }

        $rusakBaru = round($rusakDiGudangBaru + $rusakDariPetugasBaru, 3);
        $hilangBaru = round($hilangDiGudangBaru + $hilangDariPetugasBaru, 3);
        $rusakSesudah = round($rusakSebelum + $rusakBaru, 3);
        $hilangSesudah = round($hilangSebelum + $hilangBaru, 3);
        $stokBaru = round($stokGudang + $stokDibawaSesudah, 3);

        $barang->stok = $stokBaru;
        $barang->stok_rusak = $rusakSesudah;
        $barang->stok_hilang = $hilangSesudah;
        $barang->save();

        $perubahanPenempatan = false;
        foreach ($rincianPetugas as $rincian) {
            if (
                $rincian['jumlah_dikembalikan_tambahan'] > 0.0001
                || $rincian['jumlah_rusak_baru'] > 0.0001
                || $rincian['jumlah_hilang_baru'] > 0.0001
                || abs($rincian['jumlah_dibawa'] - $rincian['jumlah_sebelumnya_dibawa']) > 0.0001
            ) {
                $perubahanPenempatan = true;
                break;
            }
        }

        return [
            'stok' => $stokBaru,
            'stok_gudang_fisik' => $stokGudang,
            'stok_dibawa' => round($stokDibawaSesudah, 3),
            'stok_rusak' => $rusakSesudah,
            'stok_hilang' => $hilangSesudah,
            'stok_rusak_baru' => $rusakBaru,
            'stok_hilang_baru' => $hilangBaru,
            'rincian_penempatan' => $rincianPetugas,
            'nomor_seri_ditemukan' => [],
            'nomor_seri_tidak_ditemukan' => [],
            'nomor_seri_gudang_ditemukan' => null,
            'nomor_seri_dibawa_terverifikasi' => null,
            'nomor_seri_dikembalikan' => null,
            'nomor_seri_rusak' => null,
            'nomor_seri_hilang' => null,
            'ada_perubahan_status' => $perubahanPenempatan || $rusakBaru > 0.0001 || $hilangBaru > 0.0001,
        ];
    }

    /**
     * Mengalokasikan perubahan jumlah ke catatan penempatan lama secara otomatis (FIFO).
     * ID penempatan hanya dipakai internal; tidak perlu dikirim oleh frontend.
     */
    private function alokasikanKlasifikasiPenempatan(
        $activeRows,
        string $column,
        float $jumlah,
        int $index,
        int $userId
    ): void {
        $remaining = round($jumlah, 3);
        if ($remaining <= 0) {
            return;
        }

        foreach ($activeRows as $placement) {
            if ($remaining <= 0.0001) {
                break;
            }

            $aktif = round((float) $placement->jumlah_aktif, 3);
            if ($aktif <= 0) {
                continue;
            }

            $ambil = min($aktif, $remaining);
            $placement->{$column} = round((float) $placement->{$column} + $ambil, 3);
            $placement->status = (float) $placement->jumlah_aktif > 0.0001 ? 'aktif' : 'selesai';
            $placement->save();
            $remaining = round($remaining - $ambil, 3);
        }

        if ($remaining > 0.0001) {
            throw ValidationException::withMessages([
                "catatan.$index.petugas" => ["Jumlah yang dialokasikan untuk petugas ID {$userId} melebihi penempatan aktif."],
            ]);
        }
    }

    /**
     * Opname inventaris berserial number. Setiap nomor seri harus diklasifikasikan
     * tepat satu kali: di gudang, tetap dibawa, dikembalikan, rusak, atau hilang.
     */
    private function opnameInventarisSerial(Barang $barang, array $baris, int $index): array
    {
        $fields = [
            'nomor_seri_gudang_ditemukan',
            'nomor_seri_dibawa_terverifikasi',
            'nomor_seri_dikembalikan',
            'nomor_seri_rusak',
            'nomor_seri_hilang',
        ];

        foreach ($fields as $field) {
            if (!array_key_exists($field, $baris) || !is_array($baris[$field])) {
                throw ValidationException::withMessages([
                    "catatan.$index.$field" => ["Field {$field} wajib dikirim sebagai array. Gunakan array kosong bila tidak ada nomor seri pada kondisi tersebut."],
                ]);
            }
        }

        $serials = BarangSerial::where('barang_id', $barang->id)
            ->lockForUpdate()
            ->get();

        $serialKeluarLama = $serials->where('status', 'keluar');
        if ($serialKeluarLama->isNotEmpty()) {
            throw ValidationException::withMessages([
                "catatan.$index.nomor_seri_dibawa_terverifikasi" => [
                    'Ditemukan nomor seri berstatus keluar dari mekanisme lama tanpa penempatan petugas. Perlu rekonsiliasi serial sebelum opname inventaris.',
                ],
            ]);
        }

        $map = $serials->keyBy(fn ($serial) => strtolower($serial->nomor_seri));
        $groups = [];
        $combined = [];

        foreach ($fields as $field) {
            $groups[$field] = $baris[$field];
            foreach ($baris[$field] as $serialNumber) {
                $key = strtolower($serialNumber);
                if (isset($combined[$key])) {
                    throw ValidationException::withMessages([
                        "catatan.$index.$field" => ['Satu nomor seri tidak boleh dimasukkan ke lebih dari satu kondisi.'],
                    ]);
                }
                if (!$map->has($key)) {
                    throw ValidationException::withMessages([
                        "catatan.$index.$field" => ["Nomor seri {$serialNumber} tidak terdaftar pada barang ini."],
                    ]);
                }
                $combined[$key] = $field;
            }
        }

        if (count($combined) !== $serials->count()) {
            $belumDiklasifikasikan = $serials
                ->filter(fn ($serial) => !isset($combined[strtolower($serial->nomor_seri)]))
                ->pluck('nomor_seri')
                ->values()
                ->all();
            throw ValidationException::withMessages([
                "catatan.$index.nomor_seri_gudang_ditemukan" => [
                    'Semua nomor seri harus diklasifikasikan tepat satu kali. Belum diklasifikasikan: ' . implode(', ', $belumDiklasifikasikan),
                ],
            ]);
        }

        $allPlacements = PenempatanBarang::where('barang_id', $barang->id)
            ->lockForUpdate()
            ->orderBy('id')
            ->get();
        $activePlacements = $allPlacements->where('status', 'aktif')->values();
        $activePlacementIds = $activePlacements->pluck('id')->map(fn ($id) => (int) $id)->all();

        foreach ($serials->where('status', 'dibawa') as $serial) {
            if (!$serial->penempatan_barang_id || !in_array((int) $serial->penempatan_barang_id, $activePlacementIds, true)) {
                throw ValidationException::withMessages([
                    "catatan.$index.nomor_seri_dibawa_terverifikasi" => [
                        "Nomor seri {$serial->nomor_seri} berstatus dibawa tetapi tidak terhubung ke penempatan aktif. Perlu rekonsiliasi data terlebih dahulu.",
                    ],
                ]);
            }
        }

        foreach ($activePlacements as $placement) {
            $serialCountBefore = $serials->where('status', 'dibawa')
                ->where('penempatan_barang_id', $placement->id)
                ->count();
            if (abs($serialCountBefore - (float) $placement->jumlah_aktif) > 0.0001) {
                throw ValidationException::withMessages([
                    "catatan.$index.nomor_seri_dibawa_terverifikasi" => [
                        "Jumlah serial yang terhubung ke penempatan #{$placement->id} tidak sesuai dengan jumlah aktif penempatan. Perlu rekonsiliasi data terlebih dahulu.",
                    ],
                ]);
            }
        }

        $countsByPlacement = [];
        foreach (['nomor_seri_dikembalikan', 'nomor_seri_rusak', 'nomor_seri_hilang'] as $field) {
            foreach ($groups[$field] as $serialNumber) {
                $serial = $map->get(strtolower($serialNumber));
                if ($serial->status === 'dibawa' && $serial->penempatan_barang_id) {
                    $placementId = (int) $serial->penempatan_barang_id;
                    $countsByPlacement[$placementId][$field] = ($countsByPlacement[$placementId][$field] ?? 0) + 1;
                }
            }
        }

        $rincianPenempatan = [];
        $perubahanPenempatan = false;
        foreach ($activePlacements as $placement) {
            $counts = $countsByPlacement[$placement->id] ?? [];
            $dikembalikan = (int) ($counts['nomor_seri_dikembalikan'] ?? 0);
            $rusak = (int) ($counts['nomor_seri_rusak'] ?? 0);
            $hilang = (int) ($counts['nomor_seri_hilang'] ?? 0);
            $aktifSebelum = (int) $placement->jumlah_aktif;
            $dibawaSesudah = $aktifSebelum - $dikembalikan - $rusak - $hilang;
            $dibawaTerverifikasi = collect($groups['nomor_seri_dibawa_terverifikasi'])
                ->filter(fn ($number) => (int) $map->get(strtolower($number))->penempatan_barang_id === (int) $placement->id)
                ->count();

            if ($dibawaSesudah < 0 || $dibawaSesudah !== $dibawaTerverifikasi) {
                throw ValidationException::withMessages([
                    "catatan.$index.nomor_seri_dibawa_terverifikasi" => [
                        "Nomor seri yang diverifikasi untuk penempatan #{$placement->id} tidak sesuai dengan pembagian kembali/rusak/hilang.",
                    ],
                ]);
            }

            $placement->jumlah_dikembalikan = round((float) $placement->jumlah_dikembalikan + $dikembalikan, 3);
            $placement->jumlah_rusak = round((float) $placement->jumlah_rusak + $rusak, 3);
            $placement->jumlah_hilang = round((float) $placement->jumlah_hilang + $hilang, 3);
            $placement->status = $dibawaSesudah > 0 ? 'aktif' : 'selesai';
            $placement->save();

            $perubahanPenempatan = $perubahanPenempatan || $dikembalikan > 0 || $rusak > 0 || $hilang > 0;
            $rincianPenempatan[] = [
                'penempatan_barang_id' => $placement->id,
                'penanggung_jawab_id' => $placement->penanggung_jawab_id,
                'nama_penanggung_jawab' => $placement->penanggungJawab()->value('name'),
                'jumlah_aktif_sebelum' => $aktifSebelum,
                'jumlah_dikembalikan' => $dikembalikan,
                'jumlah_rusak' => $rusak,
                'jumlah_hilang' => $hilang,
                'jumlah_dibawa_setelah_opname' => $dibawaSesudah,
            ];
        }

        $gudangBaik = $groups['nomor_seri_gudang_ditemukan'];
        $dibawaBaik = $groups['nomor_seri_dibawa_terverifikasi'];
        $dikembalikan = $groups['nomor_seri_dikembalikan'];
        $rusak = $groups['nomor_seri_rusak'];
        $hilang = $groups['nomor_seri_hilang'];

        foreach ($gudangBaik as $number) {
            $serial = $map->get(strtolower($number));
            if ($serial->status !== 'tersedia' || $serial->penempatan_barang_id !== null) {
                throw ValidationException::withMessages([
                    "catatan.$index.nomor_seri_gudang_ditemukan" => ["Nomor seri {$number} bukan serial tersedia di gudang."],
                ]);
            }
        }
        foreach ($dibawaBaik as $number) {
            $serial = $map->get(strtolower($number));
            if ($serial->status !== 'dibawa' || !$serial->penempatan_barang_id) {
                throw ValidationException::withMessages([
                    "catatan.$index.nomor_seri_dibawa_terverifikasi" => ["Nomor seri {$number} bukan serial yang sedang dibawa petugas."],
                ]);
            }
        }
        foreach ($dikembalikan as $number) {
            $serial = $map->get(strtolower($number));
            if ($serial->status !== 'dibawa' || !$serial->penempatan_barang_id) {
                throw ValidationException::withMessages([
                    "catatan.$index.nomor_seri_dikembalikan" => ["Nomor seri {$number} tidak sedang berada dalam penempatan aktif."],
                ]);
            }
        }
        foreach ($rusak as $number) {
            $serial = $map->get(strtolower($number));
            if (!in_array($serial->status, ['tersedia', 'dibawa', 'rusak'], true)) {
                throw ValidationException::withMessages([
                    "catatan.$index.nomor_seri_rusak" => ["Nomor seri {$number} tidak dapat diklasifikasikan sebagai rusak dari status saat ini."],
                ]);
            }
        }
        foreach ($hilang as $number) {
            $serial = $map->get(strtolower($number));
            if (!in_array($serial->status, ['tersedia', 'dibawa', 'hilang'], true)) {
                throw ValidationException::withMessages([
                    "catatan.$index.nomor_seri_hilang" => ["Nomor seri {$number} tidak dapat diklasifikasikan sebagai hilang dari status saat ini."],
                ]);
            }
        }

        // Hitung perubahan baru pada periode ini. Serial yang sudah berstatus rusak/hilang
        // dari periode sebelumnya tetap menjadi saldo, tidak dihitung ulang sebagai kejadian baru.
        $rusakTambahPeriode = collect($rusak)->filter(
            fn ($number) => $map->get(strtolower($number))->status !== 'rusak'
        )->count();
        $hilangTambahPeriode = collect($hilang)->filter(
            fn ($number) => $map->get(strtolower($number))->status !== 'hilang'
        )->count();

        // Perubahan status serial dilakukan setelah seluruh validasi selesai.
        if (!empty($gudangBaik) || !empty($dikembalikan)) {
            BarangSerial::where('barang_id', $barang->id)
                ->whereIn('nomor_seri', array_merge($gudangBaik, $dikembalikan))
                ->update(['status' => 'tersedia', 'penempatan_barang_id' => null]);
        }
        if (!empty($dibawaBaik)) {
            BarangSerial::where('barang_id', $barang->id)
                ->whereIn('nomor_seri', $dibawaBaik)
                ->update(['status' => 'dibawa']);
        }
        if (!empty($rusak)) {
            BarangSerial::where('barang_id', $barang->id)
                ->whereIn('nomor_seri', $rusak)
                ->update(['status' => 'rusak']);
        }
        if (!empty($hilang)) {
            BarangSerial::where('barang_id', $barang->id)
                ->whereIn('nomor_seri', $hilang)
                ->update(['status' => 'hilang']);
        }

        $stokGudang = count($gudangBaik) + count($dikembalikan);
        $stokDibawa = count($dibawaBaik);
        $stokBaru = $stokGudang + $stokDibawa;
        $rusakTotal = count($rusak);
        $hilangTotal = count($hilang);

        $barang->stok = $stokBaru;
        $barang->stok_rusak = $rusakTotal;
        $barang->stok_hilang = $hilangTotal;
        $barang->save();

        return [
            'stok' => $stokBaru,
            'stok_gudang_fisik' => $stokGudang,
            'stok_dibawa' => $stokDibawa,
            'stok_rusak' => $rusakTotal,
            'stok_hilang' => $hilangTotal,
            'stok_rusak_baru' => $rusakTambahPeriode,
            'stok_hilang_baru' => $hilangTambahPeriode,
            'rincian_penempatan' => $rincianPenempatan,
            'serial_ditemukan' => array_merge($gudangBaik, $dikembalikan, $dibawaBaik),
            'serial_tidak_ditemukan' => $hilang,
            'nomor_seri_gudang_ditemukan' => $gudangBaik,
            'nomor_seri_dibawa_terverifikasi' => $dibawaBaik,
            'nomor_seri_dikembalikan' => $dikembalikan,
            'nomor_seri_rusak' => $rusak,
            'nomor_seri_hilang' => $hilang,
            'ada_perubahan_status' => $perubahanPenempatan,
        ];
    }

    /** Mengambil seluruh riwayat stok opname. */
    public function riwayat(): JsonResponse
    {
        $riwayat = StokOpname::with(['details', 'user'])
            ->where('status', 'selesai')
            ->orderByDesc('selesai_pada')
            ->get();

        return response()->json(['data' => $riwayat]);
    }
}
