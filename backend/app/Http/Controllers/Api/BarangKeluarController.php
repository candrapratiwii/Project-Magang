<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Barang;
use App\Models\BarangSerial;
use App\Models\MutasiStok;
use App\Models\PenempatanBarang;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class BarangKeluarController extends Controller
{
    private const KLASTER_LOKASI = [
        'Kecamatan Abiansemal',
        'Kecamatan Kuta',
        'Kecamatan Kuta Selatan',
        'Kecamatan Kuta Utara',
        'Kecamatan Mengwi',
        'Kecamatan Petang',
        'Pusat Pemerintahan Kabupaten Badung',
    ];

    private const INSTANSI_PUSPEM = [
        'SEKRETARIAT DEWAN PERWAKILAN RAKYAT DAERAH KABUPATEN BADUNG',
        'SEKRETARIAT DAERAH KABUPATEN BADUNG',
        'DINAS PEKERJAAN UMUM DAN PENATAAN RUANG KABUPATEN BADUNG',
        'DINAS PERUMAHAN RAKYAT DAN KAWASAN PERMUKIMAN KABUPATEN BADUNG',
        'DINAS KOPERASI, USAHA KECIL MENENGAH DAN PERDAGANGAN KABUPATEN BADUNG',
        'DINAS PERHUBUNGAN KABUPATEN BADUNG',
        'DINAS PERTANIAN DAN PANGAN KABUPATEN BADUNG',
        'DINAS PERIKANAN KABUPATEN BADUNG',
        'BADAN PENGELOLA KEUANGAN DAN ASET DAERAH KABUPATEN BADUNG',
        'DINAS KESEHATAN KABUPATEN BADUNG',
        'DINAS SOSIAL KABUPATEN BADUNG',
        'DINAS PENGENDALIAN PENDUDUK, KELUARGA BERENCANA, PEMBERDAYAAN PEREMPUAN DAN PERLINDUNGAN ANAK KABUPATEN BADUNG',
        'BADAN KEPEGAWAIAN DAN PENGEMBANGAN SUMBER DAYA MANUSIA KABUPATEN BADUNG',
        'BADAN PERENCANAAN PEMBANGUNAN DAERAH KABUPATEN BADUNG',
        'INSPEKTORAT KABUPATEN BADUNG',
        'BADAN PENELITIAN DAN PENGEMBANGAN KABUPATEN BADUNG',
        'BADAN KESATUAN BANGSA DAN POLITIK KABUPATEN BADUNG',
        'SATUAN POLISI PAMONG PRAJA KABUPATEN BADUNG',
        'DINAS LINGKUNGAN HIDUP DAN KEBERSIHAN KABUPATEN BADUNG',
        'DINAS PERINDUSTRIAN DAN TENAGA KERJA KABUPATEN BADUNG',
        'DINAS PEMBERDAYAAN MASYARAKAT DAN DESA KABUPATEN BADUNG',
        'DINAS PENDIDIKAN, KEPEMUDAAN DAN OLAH RAGA KABUPATEN BADUNG',
        'DINAS KEBUDAYAAN KABUPATEN BADUNG',
        'DINAS PARIWISATA KABUPATEN BADUNG',
        'DINAS KEPENDUDUKAN DAN PENCATATAN SIPIL KABUPATEN BADUNG',
        'BADAN PENDAPATAN DAERAH / PASEDAHAN AGUNG KABUPATEN BADUNG',
        'DINAS KEARSIPAN DAN PERPUSTAKAAN KABUPATEN BADUNG',
        'DINAS PENANAMAN MODAL DAN PELAYANAN TERPADU SATU PINTU KABUPATEN BADUNG',
        'DINAS KOMUNIKASI DAN INFORMATIKA KABUPATEN BADUNG',
        'DINAS KEBAKARAN DAN PENYELAMATAN KABUPATEN BADUNG',
        'BADAN PENANGGULANGAN BENCANA DAERAH KABUPATEN BADUNG',
        'BALAI BUDAYA',
        'RUMAH JABATAN BUPATI',
        'RUMAH JABATAN WAKIL BUPATI',
    ];

    private const UNIT_KECAMATAN = [
        'Kantor Camat',
        'Desa/Kelurahan',
        'Sekolah',
        'Puskesmas / Puskesmas Pembantu',
        'Obyek Wisata',
        'Banjar',
    ];

    public function store(Request $request): JsonResponse
    {
        // Rapikan nomor seri sebelum validasi.
        $nomorSeri = $request->input('nomor_seri');

        if (is_array($nomorSeri)) {
            $request->merge([
                'nomor_seri' => array_map(
                    static fn ($serial) => is_string($serial) ? trim($serial) : $serial,
                    $nomorSeri
                ),
            ]);
        }

        $klasterDiminta = (string) $request->input('klaster_lokasi', '');
        $opsiUnitPenerima = $klasterDiminta === 'Pusat Pemerintahan Kabupaten Badung'
            ? self::INSTANSI_PUSPEM
            : self::UNIT_KECAMATAN;

        $validated = $request->validate([
            'barang_id' => ['required', 'integer', 'exists:barangs,id'],
            'jumlah' => ['required', 'numeric', 'gt:0'],
            'nomor_seri' => ['nullable', 'array'],
            'nomor_seri.*' => ['required', 'string', 'max:255', 'distinct:ignore_case'],
            'penanggung_jawab_id' => ['nullable', 'integer', 'exists:users,id'],
            'keterangan' => ['nullable', 'string'],
            'klaster_lokasi' => ['required', 'string', Rule::in(self::KLASTER_LOKASI)],
            'unit_penerima' => ['required', 'string', Rule::in($opsiUnitPenerima)],
            'gedung_lantai' => ['nullable', 'string', 'max:255'],
            'foto' => ['nullable', 'image', 'mimes:jpg,jpeg,png,webp', 'max:5120'],
        ]);

        foreach ($validated['nomor_seri'] ?? [] as $index => $serial) {
            if ($serial === '') {
                throw ValidationException::withMessages([
                    "nomor_seri.$index" => ['Nomor seri tidak boleh kosong.'],
                ]);
            }
        }

        $fotoPath = $request->file('foto')?->store('barang-keluar', 'public');

        try {
            $mutasi = DB::transaction(function () use ($validated, $request, $fotoPath) {
                $barang = Barang::whereKey($validated['barang_id'])
                    ->lockForUpdate()
                    ->firstOrFail();

                if (!$barang->aktif) {
                    throw ValidationException::withMessages([
                        'barang_id' => ['Barang sudah diarsipkan dan tidak dapat digunakan untuk transaksi baru.'],
                    ]);
                }

                $jumlah = round((float) $validated['jumlah'], 3);
                $nomorSeri = $validated['nomor_seri'] ?? [];
                $isInventaris = ($barang->jenis_barang ?? 'habis_pakai') === 'inventaris';
                $satuanDasar = trim($barang->satuan_dasar ?: $barang->satuan);
                $stokSebelum = round((float) $barang->stok, 3);
                $penanggungJawab = null;
                $serials = collect();

                if ($isInventaris) {
                    if (empty($validated['penanggung_jawab_id'])) {
                        throw ValidationException::withMessages([
                            'penanggung_jawab_id' => ['Pilih petugas yang bertanggung jawab atas peralatan ini.'],
                        ]);
                    }

                    $penanggungJawab = User::query()
                        ->whereKey($validated['penanggung_jawab_id'])
                        ->where('status', 'aktif')
                        ->whereIn('role', ['admin', 'petugas_gudang'])
                        ->first();

                    if (!$penanggungJawab) {
                        throw ValidationException::withMessages([
                            'penanggung_jawab_id' => ['Pengguna tidak ditemukan atau sudah nonaktif. Pilih pengguna aktif.'],
                        ]);
                    }
                } elseif (!empty($validated['penanggung_jawab_id'])) {
                    throw ValidationException::withMessages([
                        'penanggung_jawab_id' => ['Penanggung jawab hanya perlu dipilih untuk barang inventaris/peralatan.'],
                    ]);
                }

                // Barang berserial number selalu dihitung per unit.
                if ($barang->has_serial_number) {
                    if ($jumlah != (int) $jumlah) {
                        throw ValidationException::withMessages([
                            'jumlah' => ['Jumlah barang dengan nomor seri harus berupa bilangan bulat.'],
                        ]);
                    }

                    if (count($nomorSeri) !== (int) $jumlah) {
                        throw ValidationException::withMessages([
                            'nomor_seri' => ['Jumlah nomor seri harus sama dengan jumlah barang yang dikeluarkan.'],
                        ]);
                    }

                    $serials = BarangSerial::query()
                        ->where('barang_id', $barang->id)
                        ->whereIn('nomor_seri', $nomorSeri)
                        ->lockForUpdate()
                        ->get();

                    if ($serials->count() !== (int) $jumlah) {
                        throw ValidationException::withMessages([
                            'nomor_seri' => ['Satu atau lebih nomor seri tidak ditemukan untuk barang ini.'],
                        ]);
                    }

                    if ($serials->contains(fn ($serial) => $serial->status !== 'tersedia')) {
                        throw ValidationException::withMessages([
                            'nomor_seri' => ['Satu atau lebih nomor seri tidak tersedia di gudang.'],
                        ]);
                    }
                } elseif (count($nomorSeri) > 0) {
                    throw ValidationException::withMessages([
                        'nomor_seri' => ['Barang ini tidak menggunakan nomor seri.'],
                    ]);
                }

                if ($isInventaris) {
                    // Stok barang inventaris adalah total barang layak pakai,
                    // termasuk barang yang sedang menjadi tanggung jawab petugas.
                    $jumlahSudahDibawa = DB::table('penempatan_barangs')
                        ->where('barang_id', $barang->id)
                        ->where('status', 'aktif')
                        ->selectRaw('COALESCE(SUM(GREATEST(jumlah - jumlah_dikembalikan - jumlah_rusak - jumlah_hilang, 0)), 0) AS total')
                        ->value('total');

                    $stokDiGudang = round($stokSebelum - (float) $jumlahSudahDibawa, 3);

                    if ($stokDiGudang < $jumlah) {
                        throw ValidationException::withMessages([
                            'jumlah' => ['Stok fisik di gudang tidak mencukupi. Periksa jumlah yang masih dibawa petugas.'],
                        ]);
                    }

                    // Mutasi keluar gudang, tetapi total stok inventaris tidak berkurang.
                    $stokSesudah = $stokSebelum;
                } else {
                    if ($stokSebelum < $jumlah) {
                        throw ValidationException::withMessages([
                            'jumlah' => ['Stok barang tidak mencukupi untuk pengeluaran.'],
                        ]);
                    }

                    $stokSesudah = round($stokSebelum - $jumlah, 3);
                    $barang->stok = $stokSesudah;
                    $barang->save();
                }

                $mutasi = MutasiStok::create([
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
                    'gedung_lantai' => $validated['gedung_lantai'] ?? null,
                    'foto' => $fotoPath,
                ]);

                if ($isInventaris) {
                    $penempatan = PenempatanBarang::create([
                        'barang_id' => $barang->id,
                        'penanggung_jawab_id' => $penanggungJawab->id,
                        'mutasi_stok_id' => $mutasi->id,
                        'jumlah' => $jumlah,
                        'jumlah_dikembalikan' => 0,
                        'jumlah_rusak' => 0,
                        'jumlah_hilang' => 0,
                        'status' => 'aktif',
                        'keterangan' => $validated['keterangan'] ?? null,
                    ]);

                    if ($barang->has_serial_number) {
                        BarangSerial::whereIn('id', $serials->pluck('id'))
                            ->update([
                                'status' => 'dibawa',
                                'penempatan_barang_id' => $penempatan->id,
                            ]);
                    }
                } elseif ($barang->has_serial_number) {
                    // Barang habis pakai berserial tetap mengikuti alur keluar lama.
                    BarangSerial::whereIn('id', $serials->pluck('id'))
                        ->update([
                            'status' => 'keluar',
                            'penempatan_barang_id' => null,
                        ]);
                }

                return $mutasi;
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
                'penempatan.penanggungJawab',
            ]),
        ], 201);
    }
}
