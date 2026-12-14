import { useEffect, useState } from "react";
import {
  BookOpen,
  CheckCircle2,
  CircleHelp,
  ClipboardCheck,
  FileBarChart,
  PackageMinus,
  PackagePlus,
  Users,
  X,
  Boxes,
  LayoutDashboard,
  Info,
} from "lucide-react";

type GuideRoute =
  | "dashboard"
  | "master"
  | "form"
  | "detail"
  | "incoming"
  | "outgoing"
  | "opname"
  | "report"
  | "users";

type GuideStep = {
  title: string;
  description: string;
};

type GuideContent = {
  title: string;
  subtitle: string;
  icon: typeof BookOpen;
  steps: GuideStep[];
  tip: string;
};

const GUIDE_CONTENT: Record<GuideRoute, GuideContent> = {
  dashboard: {
    title: "Panduan Dashboard",
    subtitle: "Memahami ringkasan persediaan dan aktivitas terbaru.",
    icon: LayoutDashboard,
    steps: [
      {
        title: "Periksa ringkasan persediaan",
        description:
          "Kartu ringkasan menunjukkan jumlah jenis barang, total stok, serta barang dengan stok menipis atau kritis.",
      },
      {
        title: "Perhatikan komposisi stok",
        description:
          "Gunakan ringkasan kategori dan informasi stok untuk melihat kondisi persediaan secara umum.",
      },
      {
        title: "Pantau aktivitas terbaru",
        description:
          "Bagian aktivitas atau mutasi terbaru membantu melihat transaksi barang masuk dan keluar yang baru dicatat.",
      },
    ],
    tip: "Dashboard bersifat ringkasan. Buka Master Barang atau Laporan untuk memeriksa rincian suatu barang.",
  },
  master: {
    title: "Panduan Master Barang",
    subtitle: "Mengelola data induk barang dan melihat status persediaan.",
    icon: Boxes,
    steps: [
      {
        title: "Cari dan filter barang",
        description:
          "Gunakan pencarian nama atau kode barang, filter kategori, jenis barang, dan status persediaan untuk menemukan data.",
      },
      {
        title: "Tambah atau edit barang",
        description:
          "Admin dapat menambahkan atau mengubah nama, kategori, satuan, stok minimum, deskripsi, serta pengaturan nomor seri. Kode barang dibuat otomatis oleh sistem.",
      },
      {
        title: "Pahami status persediaan",
        description:
          "Tersedia, Menipis, dan Kritis menunjukkan kondisi stok layak pakai terhadap batas minimum. Barang inventaris dan habis pakai mengikuti aturan stok masing-masing.",
      },
      {
        title: "Buka detail barang",
        description:
          "Pilih Detail untuk melihat total unit tercatat, stok layak pakai, lokasi barang, penempatan pada petugas, serta riwayat kondisi jika tersedia.",
      },
      {
        title: "Arsipkan barang",
        description:
          "Gunakan Arsipkan untuk menonaktifkan barang yang tidak digunakan lagi. Arsip tidak menghapus riwayat transaksi.",
      },
    ],
    tip: "Total unit tercatat mencakup stok layak pakai, rusak, dan hilang. Rincian kondisi dilihat melalui halaman Detail Barang.",
  },
  form: {
    title: "Panduan Form Barang",
    subtitle: "Mengisi data master barang baru atau memperbarui barang.",
    icon: Boxes,
    steps: [
      {
        title: "Lengkapi identitas barang",
        description:
          "Isi nama barang dan pilih kategori yang sesuai. Kode barang akan dibuat otomatis berdasarkan kategori.",
      },
      {
        title: "Tentukan jenis barang",
        description:
          "Pilih Habis Pakai untuk material yang mengurangi stok saat keluar, atau Inventaris untuk peralatan yang dapat dibawa petugas tanpa mengurangi total stok layak pakai.",
      },
      {
        title: "Atur satuan dan nomor seri",
        description:
          "Pilih satuan dasar dan satuan pembelian. Aktifkan nomor seri hanya untuk jenis barang yang memang dicatat menggunakan serial number.",
      },
      {
        title: "Isi batas minimum dan simpan",
        description:
          "Masukkan stok minimum untuk membantu penentuan status Tersedia, Menipis, atau Kritis, lalu simpan data barang.",
      },
    ],
    tip: "Pastikan jenis barang dan pengaturan nomor seri benar sejak awal. Perubahan setelah barang memiliki transaksi perlu dibatasi.",
  },
  detail: {
    title: "Panduan Detail Barang",
    subtitle: "Melihat saldo, lokasi penguasaan, dan riwayat suatu barang.",
    icon: Boxes,
    steps: [
      {
        title: "Pahami total unit tercatat",
        description:
          "Total unit tercatat adalah gabungan stok layak pakai, jumlah rusak, dan jumlah hilang yang masih tercatat.",
      },
      {
        title: "Periksa stok layak pakai",
        description:
          "Stok layak pakai terdiri dari barang yang berada di gudang dan barang yang sedang dibawa petugas.",
      },
      {
        title: "Periksa penempatan pada petugas",
        description:
          "Bagian penempatan menunjukkan petugas yang bertanggung jawab dan jumlah barang yang masih dibawa. Beberapa transaksi petugas dapat diringkas berdasarkan penanggung jawab.",
      },
      {
        title: "Lihat riwayat kondisi",
        description:
          "Riwayat perubahan kondisi digunakan untuk menelusuri kapan dan berapa jumlah barang yang dicatat rusak, hilang, atau dipulihkan.",
      },
      {
        title: "Periksa serial number",
        description:
          "Untuk barang berserial, periksa nomor seri beserta statusnya sesuai pencatatan barang masuk, keluar, pengembalian, atau stok opname.",
      },
    ],
    tip: "Jika angka stok terlihat tidak sesuai, bandingkan rincian gudang, penempatan aktif, rusak, hilang, dan riwayat mutasinya.",
  },
  incoming: {
    title: "Panduan Barang Masuk",
    subtitle: "Mencatat penerimaan barang ke dalam persediaan.",
    icon: PackagePlus,
    steps: [
      {
        title: "Pilih barang",
        description:
          "Pilih barang dari Master Barang yang masih aktif. Periksa satuan dasar dan satuan pembeliannya.",
      },
      {
        title: "Masukkan jumlah penerimaan",
        description:
          "Isi jumlah sesuai satuan transaksi. Untuk konversi satuan seperti Roll ke Meter, ikuti kolom konversi yang ditampilkan pada form.",
      },
      {
        title: "Isi serial number jika diwajibkan",
        description:
          "Untuk barang yang menggunakan nomor seri, masukkan nomor seri setiap unit sesuai jumlah yang diterima.",
      },
      {
        title: "Tambahkan keterangan dan simpan",
        description:
          "Isi keterangan penerimaan bila diperlukan, periksa kembali data, lalu simpan transaksi.",
      },
    ],
    tip: "Barang Masuk menambah stok. Periksa satuan dan jumlah sebelum menyimpan agar saldo persediaan akurat.",
  },
  outgoing: {
    title: "Panduan Barang Keluar",
    subtitle: "Mencatat pemakaian barang atau penempatan inventaris pada petugas.",
    icon: PackageMinus,
    steps: [
      {
        title: "Pilih barang dan jenis pengeluaran",
        description:
          "Barang habis pakai akan mengurangi stok ketika keluar. Barang inventaris dicatat sebagai penempatan dan tetap menjadi bagian dari stok layak pakai selama masih dibawa petugas.",
      },
      {
        title: "Pilih penanggung jawab inventaris",
        description:
          "Untuk barang inventaris, pilih petugas dari daftar pengguna aktif. Sistem mencatat jumlah yang menjadi tanggung jawab petugas.",
      },
      {
        title: "Pilih klaster dan unit penerima",
        description:
          "Pilih Klaster Lokasi terlebih dahulu. Pilihan Unit Penerima/OPD menyesuaikan klaster yang dipilih.",
      },
      {
        title: "Lengkapi lokasi dan keterangan",
        description:
          "Isi Gedung/Lantai secara manual bila diperlukan. Tambahkan nama penerima, keterangan, dan foto sesuai kebutuhan form.",
      },
      {
        title: "Catat pengembalian inventaris",
        description:
          "Pada bagian peralatan yang sedang dibawa petugas, gunakan Kembalikan untuk mencatat pengembalian sebagian atau seluruh jumlah barang.",
      },
    ],
    tip: "Jangan mencatat peralatan yang hanya dibawa petugas sebagai barang habis pakai. Pastikan jenis barang pada Master Barang sudah benar.",
  },
  opname: {
    title: "Panduan Stok Opname",
    subtitle: "Mencocokkan catatan persediaan dengan hasil pemeriksaan fisik.",
    icon: ClipboardCheck,
    steps: [
      {
        title: "Mulai periode opname",
        description:
          "Buat periode baru dan pilih gudang yang akan diperiksa. Selesaikan pemeriksaan dalam periode yang sedang berlangsung.",
      },
      {
        title: "Periksa barang habis pakai",
        description:
          "Catat jumlah fisik sesuai satuan dasar. Sistem membandingkan jumlah tersebut dengan stok sistem dan menghitung selisih.",
      },
      {
        title: "Periksa inventaris berdasarkan jumlah",
        description:
          "Untuk inventaris tanpa serial number, isi jumlah baik di gudang dan jumlah yang masih dibawa setiap petugas. Catat kerusakan atau kehilangan baru pada periode ini.",
      },
      {
        title: "Periksa inventaris berserial number",
        description:
          "Untuk barang berserial, cocokkan daftar nomor seri dan klasifikasikan statusnya sesuai kondisi yang ditemukan.",
      },
      {
        title: "Perhatikan saldo periode sebelumnya",
        description:
          "Saldo rusak dan hilang sebelumnya dibawa otomatis. Jangan memasukkan ulang saldo lama sebagai kerusakan atau kehilangan baru.",
      },
      {
        title: "Tinjau dan selesaikan opname",
        description:
          "Pastikan jumlah gudang, petugas, rusak, dan hilang sudah benar. Simpan draf bila belum selesai, atau selesaikan periode setelah pemeriksaan final.",
      },
    ],
    tip: "Stok layak pakai = stok di gudang + stok dibawa petugas. Total unit tercatat = stok layak pakai + rusak + hilang.",
  },
  report: {
    title: "Panduan Laporan",
    subtitle: "Melihat rekap dan mencetak informasi persediaan.",
    icon: FileBarChart,
    steps: [
      {
        title: "Atur filter laporan",
        description:
          "Pilih periode, kategori, barang, atau parameter lain yang tersedia untuk membatasi data laporan.",
      },
      {
        title: "Periksa hasil rekap",
        description:
          "Tinjau jumlah persediaan dan pergerakan barang. Untuk inventaris, bedakan stok layak pakai dengan saldo rusak dan hilang.",
      },
      {
        title: "Unduh atau cetak laporan",
        description:
          "Gunakan tombol ekspor atau cetak yang tersedia setelah memastikan filter dan data sudah sesuai.",
      },
    ],
    tip: "Pengembalian inventaris merupakan pergerakan kembali ke gudang, bukan penerimaan barang baru.",
  },
  users: {
    title: "Panduan Manajemen Pengguna",
    subtitle: "Mengelola akun dan hak akses pengguna SIMPERA-NET.",
    icon: Users,
    steps: [
      {
        title: "Lihat daftar pengguna",
        description:
          "Gunakan daftar pengguna untuk memeriksa nama, username, peran, dan status akun.",
      },
      {
        title: "Tambah atau ubah akun",
        description:
          "Isi identitas pengguna dan tetapkan peran sesuai tanggung jawabnya. Pastikan username tidak digunakan akun lain.",
      },
      {
        title: "Pahami hak akses",
        description:
          "Admin mengelola master dan pengguna. Petugas Gudang menjalankan aktivitas operasional sesuai hak akses yang diberikan sistem.",
      },
      {
        title: "Periksa status akun",
        description:
          "Akun nonaktif tidak dapat digunakan untuk mengakses aplikasi. Periksa kembali sebelum mengubah status pengguna.",
      },
    ],
    tip: "Berikan peran sesuai tugas pengguna dan jangan membagikan password atau token akses.",
  },
};

const DEFAULT_GUIDE: GuideContent = {
  title: "Panduan SIMPERA-NET",
  subtitle: "Petunjuk singkat penggunaan aplikasi.",
  icon: BookOpen,
  steps: [
    {
      title: "Gunakan menu navigasi",
      description:
        "Pilih menu di sidebar untuk membuka fitur yang dibutuhkan.",
    },
    {
      title: "Periksa data sebelum menyimpan",
      description:
        "Pastikan barang, jumlah, satuan, lokasi, dan informasi lain sudah benar sebelum menyimpan perubahan.",
    },
  ],
  tip: "Panduan akan menyesuaikan halaman yang sedang dibuka.",
};

interface HelpGuideProps {
  route: string;
}

export default function HelpGuide({ route }: HelpGuideProps) {
  const [isOpen, setIsOpen] = useState(false);
  const guide = GUIDE_CONTENT[route as GuideRoute] ?? DEFAULT_GUIDE;
  const GuideIcon = guide.icon;

  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setIsOpen(false);
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen]);

  return (
    <div
      className="fixed bottom-6 right-6 z-[1200]"
      onClick={(event) => event.stopPropagation()}
    >
      <button
        type="button"
        aria-label="Buka panduan penggunaan"
        aria-haspopup="dialog"
        aria-expanded={isOpen}
        onClick={() => setIsOpen(true)}
        className="flex h-[54px] w-[54px] items-center justify-center rounded-full border border-[#d7e3f1] bg-white text-[#1769e8] shadow-[0_6px_22px_rgba(16,42,67,0.20)] transition-all hover:-translate-y-0.5 hover:bg-[#f4f8ff] hover:shadow-[0_9px_26px_rgba(16,42,67,0.25)] focus:outline-none focus:ring-4 focus:ring-blue-200"
        title="Panduan penggunaan"
      >
        <CircleHelp size={27} strokeWidth={2.1} />
      </button>

      {isOpen && (
        <div className="fixed inset-0 z-[1300] flex items-center justify-center p-4 sm:p-6">
          <button
            type="button"
            aria-label="Tutup panduan"
            className="absolute inset-0 cursor-default bg-[#0b1f33]/55 backdrop-blur-[2px]"
            onClick={() => setIsOpen(false)}
          />

          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="simpera-help-title"
            aria-describedby="simpera-help-subtitle"
            className="relative z-[1] flex max-h-[min(84vh,780px)] w-full max-w-[680px] flex-col overflow-hidden rounded-[18px] border border-[#dbe5f0] bg-white shadow-[0_24px_70px_rgba(8,30,52,0.30)]"
            onClick={(event) => event.stopPropagation()}
          >
            <header className="flex items-start gap-4 border-b border-[#e6edf5] bg-[#f7faff] px-5 py-5 sm:px-7">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-[13px] bg-[#e8f1ff] text-[#1769e8]">
                <GuideIcon size={24} />
              </div>
              <div className="min-w-0 flex-1">
                <div className="mb-1 flex flex-wrap items-center gap-2">
                  <span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#1769e8]">
                    Pusat Bantuan
                  </span>
                  <span className="rounded-full bg-[#e8f1ff] px-2.5 py-1 text-[10px] font-medium text-[#1769e8]">
                    Panduan menu aktif
                  </span>
                </div>
                <h2
                  id="simpera-help-title"
                  className="text-[20px] font-semibold leading-tight text-[#17324f] sm:text-[23px]"
                >
                  {guide.title}
                </h2>
                <p
                  id="simpera-help-subtitle"
                  className="mt-1 text-[13px] leading-relaxed text-[#71839a]"
                >
                  {guide.subtitle}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                aria-label="Tutup panduan"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[#71839a] transition-colors hover:bg-[#eaf0f7] hover:text-[#17324f] focus:outline-none focus:ring-4 focus:ring-blue-100"
              >
                <X size={20} />
              </button>
            </header>

            <div className="overflow-y-auto px-5 py-5 sm:px-7 sm:py-6">
              <div className="mb-4 flex items-center gap-2 text-[12px] font-semibold text-[#42566f]">
                <BookOpen size={16} className="text-[#1769e8]" />
                Langkah penggunaan
              </div>

              <ol className="space-y-4">
                {guide.steps.map((step, index) => (
                  <li key={`${route}-${index}`} className="flex gap-3.5">
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#edf4ff] text-[13px] font-semibold text-[#1769e8]">
                      {index + 1}
                    </div>
                    <div className="min-w-0 flex-1 border-b border-[#edf1f6] pb-4 last:border-b-0 last:pb-0">
                      <h3 className="text-[14px] font-semibold text-[#203a57]">
                        {step.title}
                      </h3>
                      <p className="mt-1 text-[13px] leading-[1.65] text-[#687d95]">
                        {step.description}
                      </p>
                    </div>
                  </li>
                ))}
              </ol>

              <div className="mt-6 flex gap-3 rounded-[12px] border border-[#dce9fb] bg-[#f3f8ff] p-4">
                <Info size={18} className="mt-0.5 shrink-0 text-[#1769e8]" />
                <div>
                  <p className="text-[12px] font-semibold text-[#24486f]">
                    Catatan penting
                  </p>
                  <p className="mt-1 text-[12px] leading-[1.65] text-[#617994]">
                    {guide.tip}
                  </p>
                </div>
              </div>
            </div>

            <footer className="flex items-center justify-between gap-3 border-t border-[#e6edf5] bg-white px-5 py-4 sm:px-7">
              <p className="flex items-center gap-2 text-[11px] text-[#8998aa]">
                <CheckCircle2 size={14} className="text-[#198754]" />
                Panduan sesuai menu yang sedang dibuka
              </p>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="rounded-[9px] bg-[#1769e8] px-5 py-2.5 text-[13px] font-medium text-white transition-colors hover:bg-[#0f59c9] focus:outline-none focus:ring-4 focus:ring-blue-200"
              >
                Mengerti
              </button>
            </footer>
          </section>
        </div>
      )}
    </div>
  );
}
