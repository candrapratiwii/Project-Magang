<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Barang;
use App\Models\KategoriBarang;
use App\Models\MutasiStok;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\DB;

class DashboardController extends Controller
{
    public function index(): JsonResponse
    {
        $totalBarang = Barang::count();

        $totalKategori = KategoriBarang::count();

        $totalStok = round((float) Barang::sum('stok'), 3);

        $stokMenipis = Barang::whereColumn('stok', '<=', 'stok_minimum')
            ->count();

        $totalBarangMasuk = round((float) MutasiStok::where(
            'jenis_mutasi',
            'masuk'
        )->sum('jumlah'), 3);

        $totalBarangKeluar = round((float) MutasiStok::where(
            'jenis_mutasi',
            'keluar'
        )->sum('jumlah'), 3);

        $mutasiTerbaru = MutasiStok::with([
            'barang',
            'user',
        ])
            ->latest()
            ->limit(5)
            ->get();

        $stokPerKategori = KategoriBarang::query()
            ->leftJoin(
                'barangs',
                'kategori_barangs.id',
                '=',
                'barangs.kategori_barang_id'
            )
            ->select(
                'kategori_barangs.id',
                'kategori_barangs.nama_kategori',
                DB::raw(
                    'COALESCE(SUM(barangs.stok), 0) as total_stok'
                )
            )
            ->groupBy(
                'kategori_barangs.id',
                'kategori_barangs.nama_kategori'
            )
            ->orderBy('kategori_barangs.nama_kategori')
            ->get()
            ->map(function ($kategori) {
                $kategori->total_stok = round((float) $kategori->total_stok, 3);

                return $kategori;
            });

        return response()->json([
            'message' => 'Data dashboard berhasil diambil.',
            'data' => [
                'total_barang' => $totalBarang,
                'total_kategori' => $totalKategori,
                'total_stok' => $totalStok,
                'jumlah_barang_stok_menipis' => $stokMenipis,
                'total_barang_masuk' => $totalBarangMasuk,
                'total_barang_keluar' => $totalBarangKeluar,
                'stok_per_kategori' => $stokPerKategori,
                'mutasi_terbaru' => $mutasiTerbaru,
            ],
        ]);
    }
}
