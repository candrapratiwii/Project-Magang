<?php

use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\BarangController;
use App\Http\Controllers\Api\BarangKeluarController;
use App\Http\Controllers\Api\BarangMasukController;
use App\Http\Controllers\Api\DashboardController;
use App\Http\Controllers\Api\KategoriBarangController;
use App\Http\Controllers\Api\MutasiStokController;
use App\Http\Controllers\Api\PenempatanBarangController;
use App\Http\Controllers\Api\StokOpnameController;
use App\Http\Controllers\Api\UserManagementController;
use App\Http\Controllers\Api\ActivityLogController;
use App\Http\Middleware\EnsureUserIsActive;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;

// ==========================================
// LOGIN
// ==========================================

Route::post('/login', [AuthController::class, 'login'])
    ->middleware('throttle:5,1');

// ==========================================
// SEMUA ROUTE MEMBUTUHKAN AUTENTIKASI
// ==========================================

Route::middleware([
    'auth:sanctum',
    EnsureUserIsActive::class,
])->group(function () {

    // ==========================================
    // AUTENTIKASI
    // ==========================================

    Route::post('/logout', [AuthController::class, 'logout']);

    Route::get('/me', [AuthController::class, 'me']);

    Route::get('/user', function (Request $request) {
        return $request->user();
    });


    // ==========================================
    // KATEGORI BARANG
    // Admin dan Petugas Gudang: melihat
    // Admin: mengelola
    // ==========================================

    Route::middleware('role:admin,petugas_gudang')
        ->group(function () {
            Route::get('/kategori-barang', [
                KategoriBarangController::class,
                'index',
            ]);

            Route::get('/kategori-barang/{kategoriBarang}', [
                KategoriBarangController::class,
                'show',
            ]);
        });

    Route::middleware('role:admin')->group(function () {
        Route::post('/kategori-barang', [
            KategoriBarangController::class,
            'store',
        ]);

        Route::put('/kategori-barang/{kategoriBarang}', [
            KategoriBarangController::class,
            'update',
        ]);

        Route::delete('/kategori-barang/{kategoriBarang}', [
            KategoriBarangController::class,
            'destroy',
        ]);

        Route::get('/activity-logs', [
            ActivityLogController::class,
            'index',
        ]);
    });


    // ==========================================
    // BARANG
    // Admin dan Petugas Gudang: melihat
    // Admin: mengelola dan memulihkan
    // ==========================================

    Route::middleware('role:admin,petugas_gudang')
        ->group(function () {
            Route::get('/barang', [
                BarangController::class,
                'index',
            ]);

            Route::get('/barang/{barang}', [
                BarangController::class,
                'show',
            ]);
        });

    Route::middleware('role:admin')->group(function () {
        Route::post('/barang', [
            BarangController::class,
            'store',
        ]);

        Route::put('/barang/{barang}', [
            BarangController::class,
            'update',
        ]);

        Route::delete('/barang/{barang}', [
            BarangController::class,
            'destroy',
        ]);

        Route::patch('/barang/{barang}/restore', [
            BarangController::class,
            'restore',
        ]);
    });


    // ==========================================
    // TRANSAKSI BARANG MASUK DAN BARANG KELUAR
    // Admin dan Petugas Gudang
    // ==========================================

    Route::middleware('role:admin,petugas_gudang')
        ->group(function () {

            Route::post('/barang-masuk', [
                BarangMasukController::class,
                'store',
            ]);

            Route::post('/barang-keluar', [
                BarangKeluarController::class,
                'store',
            ]);

            Route::get('/daftar-penanggung-jawab', [
                UserManagementController::class,
                'daftarPenanggungJawab',
            ]);

            Route::get('/penempatan-barang', [
                PenempatanBarangController::class,
                'index',
            ]);

            Route::post('/penempatan-barang/{penempatanBarang}/kembalikan', [
                PenempatanBarangController::class,
                'kembalikan',
            ]);
        });


    // ==========================================
    // MUTASI STOK
    // Admin dan Petugas Gudang
    // ==========================================

    Route::middleware('role:admin,petugas_gudang')
        ->group(function () {
            Route::get('/mutasi-stok', [
                MutasiStokController::class,
                'index',
            ]);

            Route::post('/mutasi-stok', [
                MutasiStokController::class,
                'store',
            ]);
        });


    // ==========================================
    // STOK OPNAME
    // Admin dan Petugas Gudang
    // ==========================================

    Route::middleware('role:admin,petugas_gudang')
        ->group(function () {

            Route::post('/stok-opname/mulai', [
                StokOpnameController::class,
                'mulai',
            ]);

            Route::get('/stok-opname/aktif', [
                StokOpnameController::class,
                'aktif',
            ]);

            Route::post('/stok-opname/selesaikan', [
                StokOpnameController::class,
                'selesaikan',
            ]);

            Route::get('/stok-opname/riwayat', [
                StokOpnameController::class,
                'riwayat',
            ]);
        });


    // ==========================================
    // DASHBOARD
    // Admin dan Petugas Gudang
    // ==========================================

    Route::get('/dashboard', [
        DashboardController::class,
        'index',
    ])->middleware('role:admin,petugas_gudang');


    // ==========================================
    // MANAJEMEN PENGGUNA
    // Khusus Admin
    // ==========================================

    Route::middleware('role:admin')->group(function () {

        Route::get('/users', [
            UserManagementController::class,
            'index',
        ]);

        Route::post('/users', [
            UserManagementController::class,
            'store',
        ]);

        Route::get('/users/{user}', [
            UserManagementController::class,
            'show',
        ]);

        Route::put('/users/{user}', [
            UserManagementController::class,
            'update',
        ]);
    });

});
