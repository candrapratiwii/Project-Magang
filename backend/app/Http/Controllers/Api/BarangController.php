<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Barang;
use App\Models\KategoriBarang;
use App\Models\MutasiStok;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Illuminate\Support\Str;

class BarangController extends Controller
{
    private const SATUAN = [
        'Unit',
        'Pcs',
        'Meter',
        'Roll',
        'Box',
        'Set',
        'Buah',
        'Batang',
        'Lembar',
    ];

    /**
     * Menampilkan daftar barang.
     */
    public function index(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'search' => ['sometimes', 'nullable', 'string', 'max:255'],
            'status' => [
                'sometimes',
                'nullable',
                Rule::in(['aktif', 'arsip', 'semua']),
            ],
        ]);

        $status = $validated['status'] ?? 'aktif';

        if (
            $request->user()->role !== 'admin'
            && $status !== 'aktif'
        ) {
            return response()->json([
                'message' => 'Anda tidak memiliki akses untuk melihat barang yang diarsipkan.',
            ], 403);
        }

        $query = Barang::with('kategoriBarang')->addSelect([
            'stok_dibawa' => DB::table('penempatan_barangs')
                ->selectRaw('COALESCE(SUM(GREATEST(jumlah - jumlah_dikembalikan - jumlah_rusak - jumlah_hilang, 0)), 0)')
                ->whereColumn('barang_id', 'barangs.id')
                ->where('status', 'aktif'),
        ]);

        if ($status === 'aktif') {
            $query->where('aktif', true);
        } elseif ($status === 'arsip') {
            $query->where('aktif', false);
        }

        if (!empty($validated['search'])) {
            $search = $validated['search'];

            $query->where(function ($q) use ($search) {
                $q->where('kode_barang', 'like', "%{$search}%")
                    ->orWhere('nama_barang', 'like', "%{$search}%");
            });
        }

        return response()->json([
            'message' => 'Data barang berhasil diambil.',
            'data' => $query->orderBy('nama_barang')->get(),
        ]);
    }

    /**
     * Menambahkan barang dengan kode otomatis berdasarkan kategori.
     */
    public function store(Request $request): JsonResponse
    {
        $this->normalisasiSatuan($request);

        $validated = $request->validate([
            'nama_barang' => ['required', 'string', 'max:255'],

            'kategori_barang_id' => [
                'required',
                'integer',
                'exists:kategori_barangs,id',
            ],

            'satuan_dasar' => [
                'required_without:satuan',
                'string',
                Rule::in(self::SATUAN),
            ],

            'satuan' => [
                'required_without:satuan_dasar',
                'nullable',
                'string',
                Rule::in(self::SATUAN),
            ],

            'satuan_pembelian' => [
                'nullable',
                'string',
                Rule::in(self::SATUAN),
            ],

            'has_serial_number' => ['sometimes', 'boolean'],

            'jenis_barang' => ['sometimes', Rule::in(['habis_pakai', 'inventaris'])],

            'stok_minimum' => [
                'required',
                'numeric',
                'min:0',
                'decimal:0,3',
            ],

            'deskripsi' => ['nullable', 'string'],
        ]);

        $satuanDasar = $validated['satuan_dasar']
            ?? $validated['satuan'];

        $satuanPembelian = $validated['satuan_pembelian']
            ?? $satuanDasar;

        $hasSerialNumber = $validated['has_serial_number'] ?? false;
        $jenisBarang = $validated['jenis_barang'] ?? 'habis_pakai';

        $this->validasiKombinasiSatuan(
            $satuanDasar,
            $satuanPembelian,
            $hasSerialNumber
        );

        $kategori = KategoriBarang::findOrFail(
            $validated['kategori_barang_id']
        );

        $prefix = $this->buatPrefixKodeKategori($kategori);

        // Lock per prefix kategori dan tahan sampai transaksi selesai.
        $lockName = 'kode-barang-' . substr(
            hash('sha256', $prefix),
            0,
            40
        );

        $lock = DB::selectOne(
            'SELECT GET_LOCK(?, 10) AS lock_status',
            [$lockName]
        );

        if (!$lock || (int) $lock->lock_status !== 1) {
            throw ValidationException::withMessages([
                'kategori_barang_id' => [
                    'Sistem sedang membuat kode barang. Silakan coba kembali.',
                ],
            ]);
        }

        try {
            $barang = DB::transaction(function () use (
                $validated,
                $satuanDasar,
                $satuanPembelian,
                $hasSerialNumber,
                $jenisBarang,
                $prefix
            ) {
                $kodeBarang = $this->buatKodeBarang($prefix);

                return Barang::create([
                    'kode_barang' => $kodeBarang,
                    'nama_barang' => $validated['nama_barang'],
                    'kategori_barang_id' => $validated['kategori_barang_id'],
                    'satuan' => $satuanDasar,
                    'satuan_dasar' => $satuanDasar,
                    'satuan_pembelian' => $validated['satuan_pembelian']
                        ?? null,
                    'has_serial_number' => $hasSerialNumber,
                    'jenis_barang' => $jenisBarang,
                    'stok' => 0,
                    'stok_rusak' => 0,
                    'stok_hilang' => 0,
                    'stok_minimum' => $validated['stok_minimum'],
                    'deskripsi' => $validated['deskripsi'] ?? null,
                    'aktif' => true,
                ]);
            });
        } finally {
            DB::selectOne(
                'SELECT RELEASE_LOCK(?)',
                [$lockName]
            );
        }

        $barang->load('kategoriBarang');

        return response()->json([
            'message' => 'Master barang berhasil ditambahkan dengan kode otomatis berdasarkan kategori.',
            'data' => $barang,
        ], 201);
    }

    /**
     * Membuat prefix kode dari kategori.
     *
     * Kata penghubung "dan", "atau", "of", "and" diabaikan.
     * Singkatan diambil dari tiga huruf pertama kata utama terakhir.
     * Jika singkatan sama dengan kategori lain, ID kategori ditambahkan
     * agar prefix tetap unik.
     */
    private function buatPrefixKodeKategori(KategoriBarang $kategori): string
    {
        $nama = strtoupper(Str::ascii($kategori->nama_kategori));

        $kata = preg_split(
            '/[^A-Z0-9]+/',
            $nama,
            -1,
            PREG_SPLIT_NO_EMPTY
        );

        $kataPenghubung = ['DAN', 'ATAU', 'OF', 'AND'];

        $kataUtama = array_values(array_filter(
            $kata ?: [],
            fn ($item) => !in_array($item, $kataPenghubung, true)
        ));

        if (empty($kataUtama)) {
            throw ValidationException::withMessages([
                'kategori_barang_id' => [
                    'Nama kategori tidak dapat digunakan untuk membuat singkatan kode.',
                ],
            ]);
        }

        $kataTerakhir = end($kataUtama);
        $singkatan = substr($kataTerakhir, 0, 3);

        // Cegah dua kategori berbeda menghasilkan prefix yang sama.
        $kategoriLainDenganSingkatanSama = KategoriBarang::query()
            ->where('id', '!=', $kategori->id)
            ->get()
            ->contains(function ($item) use ($singkatan, $kataPenghubung) {
                $namaLain = strtoupper(Str::ascii($item->nama_kategori));

                $kataLain = preg_split(
                    '/[^A-Z0-9]+/',
                    $namaLain,
                    -1,
                    PREG_SPLIT_NO_EMPTY
                );

                $kataLain = array_values(array_filter(
                    $kataLain ?: [],
                    fn ($word) => !in_array($word, $kataPenghubung, true)
                ));

                if (empty($kataLain)) {
                    return false;
                }

                return substr(end($kataLain), 0, 3) === $singkatan;
            });

        if ($kategoriLainDenganSingkatanSama) {
            $singkatan .= $kategori->id;
        }

        return 'TIK-' . $singkatan . '-';
    }

    /**
     * Mengambil nomor urut berikutnya.
     * Barang aktif maupun arsip tetap diperhitungkan.
     */
    private function buatKodeBarang(string $prefix): string
    {
        $kodeLama = Barang::where(
            'kode_barang',
            'like',
            $prefix . '%'
        )->pluck('kode_barang');

        $nomorTerakhir = 0;

        foreach ($kodeLama as $kode) {
            if (
                preg_match(
                    '/^' . preg_quote($prefix, '/') . '(\d+)$/',
                    $kode,
                    $matches
                )
            ) {
                $nomorTerakhir = max(
                    $nomorTerakhir,
                    (int) $matches[1]
                );
            }
        }

        return $prefix . sprintf('%03d', $nomorTerakhir + 1);
    }

    /**
     * Normalisasi satuan agar tidak peka huruf besar/kecil.
     */
    private function normalisasiSatuan(Request $request): void
    {
        foreach (['satuan', 'satuan_dasar', 'satuan_pembelian'] as $field) {
            if (!$request->filled($field)) {
                continue;
            }

            $nilai = trim((string) $request->input($field));

            foreach (self::SATUAN as $satuan) {
                if (strcasecmp($nilai, $satuan) === 0) {
                    $request->merge([$field => $satuan]);
                    break;
                }
            }
        }
    }

    /**
     * Memastikan kombinasi satuan sesuai aturan konversi.
     *
     * Kombinasi yang diperbolehkan:
     * 1. Satuan pembelian sama dengan satuan dasar.
     * 2. Roll sebagai satuan pembelian dan Meter sebagai satuan dasar.
     *
     * Barang dengan nomor seri wajib menggunakan satuan yang sama.
     */
    private function validasiKombinasiSatuan(
        string $satuanDasar,
        string $satuanPembelian,
        bool $hasSerialNumber
    ): void {
        $satuanSama = $satuanDasar === $satuanPembelian;

        $konversiRollKeMeter = (
            $satuanPembelian === 'Roll'
            && $satuanDasar === 'Meter'
        );

        if (!$satuanSama && !$konversiRollKeMeter) {
            throw ValidationException::withMessages([
                'satuan_pembelian' => [
                    'Kombinasi satuan tidak didukung. Satuan pembelian harus sama dengan satuan dasar, atau Roll dengan satuan dasar Meter.',
                ],
            ]);
        }

        if ($hasSerialNumber && !$satuanSama) {
            throw ValidationException::withMessages([
                'satuan_pembelian' => [
                    'Barang yang menggunakan nomor seri wajib memiliki satuan pembelian yang sama dengan satuan dasar.',
                ],
            ]);
        }
    }

    /**
     * Menampilkan detail barang.
     */
    public function show(Barang $barang): JsonResponse
    {
        $barang->setAttribute('stok_dibawa', $this->hitungStokDibawa($barang));
        $barang->load([
            'kategoriBarang',
            'serials',
            'penempatans.penanggungJawab',
        ]);

        return response()->json([
            'message' => 'Data barang berhasil diambil.',
            'data' => $barang,
        ]);
    }

    /**
     * Memperbarui master barang.
     * Kode barang tidak berubah meskipun nama atau kategori diedit.
     */
    public function update(
        Request $request,
        Barang $barang
    ): JsonResponse {
        if (!$barang->aktif) {
            return response()->json([
                'message' => 'Barang diarsipkan. Aktifkan kembali sebelum mengedit.',
            ], 422);
        }

        $this->normalisasiSatuan($request);

        $validated = $request->validate([
            'nama_barang' => ['required', 'string', 'max:255'],

            'kategori_barang_id' => [
                'required',
                'integer',
                'exists:kategori_barangs,id',
            ],

            'satuan_dasar' => [
                'required_without:satuan',
                'string',
                Rule::in(self::SATUAN),
            ],

            'satuan' => [
                'required_without:satuan_dasar',
                'nullable',
                'string',
                Rule::in(self::SATUAN),
            ],

            'satuan_pembelian' => [
                'nullable',
                'string',
                Rule::in(self::SATUAN),
            ],

            'has_serial_number' => ['sometimes', 'boolean'],

            'jenis_barang' => ['sometimes', Rule::in(['habis_pakai', 'inventaris'])],

            'stok_minimum' => [
                'required',
                'numeric',
                'min:0',
                'decimal:0,3',
            ],

            'deskripsi' => ['nullable', 'string'],
        ]);

        $satuanDasarBaru = $validated['satuan_dasar']
            ?? $validated['satuan'];

        $satuanPembelianBaru = $validated['satuan_pembelian']
            ?? $satuanDasarBaru;

        $hasSerialNumberBaru = $validated['has_serial_number']
            ?? $barang->has_serial_number;

        $jenisBarangBaru = $validated['jenis_barang'] ?? $barang->jenis_barang ?? 'habis_pakai';

        if (
            $jenisBarangBaru !== ($barang->jenis_barang ?? 'habis_pakai')
            && $barang->penempatans()->where('status', 'aktif')->exists()
        ) {
            throw ValidationException::withMessages([
                'jenis_barang' => [
                    'Jenis barang tidak dapat diubah selama masih ada penempatan aktif pada petugas.',
                ],
            ]);
        }

        $this->validasiKombinasiSatuan(
            $satuanDasarBaru,
            $satuanPembelianBaru,
            $hasSerialNumberBaru
        );

        $satuanDasarLama = $barang->satuan_dasar
            ?: $barang->satuan;

        $satuanPembelianLama = $barang->satuan_pembelian
            ?: $satuanDasarLama;

        $adaRiwayatTransaksi = MutasiStok::where(
            'barang_id',
            $barang->id
        )->exists();

        $satuanDasarBerubah = (
            $satuanDasarBaru !== $satuanDasarLama
        );

        $satuanPembelianBerubah = (
            $satuanPembelianBaru !== $satuanPembelianLama
        );

        if (
            ($satuanDasarBerubah || $satuanPembelianBerubah)
            && (
                (float) $barang->stok > 0
                || $adaRiwayatTransaksi
            )
        ) {
            throw ValidationException::withMessages([
                'satuan_dasar' => [
                    'Satuan dasar atau satuan pembelian tidak dapat diubah karena barang sudah memiliki stok atau riwayat transaksi.',
                ],
            ]);
        }

        $barang->update([
            'nama_barang' => $validated['nama_barang'],
            'kategori_barang_id' => $validated['kategori_barang_id'],
            'satuan' => $satuanDasarBaru,
            'satuan_dasar' => $satuanDasarBaru,
            'satuan_pembelian' => $validated['satuan_pembelian'] ?? null,
            'has_serial_number' => $hasSerialNumberBaru,
            'jenis_barang' => $jenisBarangBaru,
            'stok_minimum' => $validated['stok_minimum'],
            'deskripsi' => $validated['deskripsi'] ?? null,
        ]);

        $barang->refresh();
        $barang->load('kategoriBarang');

        return response()->json([
            'message' => 'Barang berhasil diperbarui. Kode barang tetap.',
            'data' => $barang,
        ]);
    }


    /**
     * Menghitung kuantitas barang yang masih berada pada petugas.
     */
    private function hitungStokDibawa(Barang $barang): float
    {
        $nilai = DB::table('penempatan_barangs')
            ->where('barang_id', $barang->id)
            ->where('status', 'aktif')
            ->selectRaw('COALESCE(SUM(GREATEST(jumlah - jumlah_dikembalikan - jumlah_rusak - jumlah_hilang, 0)), 0) AS total')
            ->value('total');

        return round((float) $nilai, 3);
    }

    /**
     * Mengarsipkan barang tanpa menghapus riwayat transaksi.
     */
    public function destroy(Barang $barang): JsonResponse
    {
        if (!$barang->aktif) {
            return response()->json([
                'message' => 'Barang sudah diarsipkan.',
            ], 422);
        }

        $barang->aktif = false;
        $barang->save();

        return response()->json([
            'message' => 'Barang berhasil diarsipkan.',
            'data' => $barang,
        ]);
    }

    /**
     * Mengaktifkan kembali barang.
     */
    public function restore(Barang $barang): JsonResponse
    {
        if ($barang->aktif) {
            return response()->json([
                'message' => 'Barang sudah dalam status aktif.',
            ], 422);
        }

        $barang->aktif = true;
        $barang->save();
        $barang->load('kategoriBarang');

        return response()->json([
            'message' => 'Barang berhasil diaktifkan kembali.',
            'data' => $barang,
        ]);
    }
}
