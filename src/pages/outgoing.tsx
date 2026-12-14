import { useCallback, useEffect, useState } from "react";
import {
  Save,
  Download,
  ArrowRight,
  PackageCheck,
  Plus,
  X,
  LoaderCircle,
  RefreshCw,
} from "lucide-react";
import Sidebar from "../Components/Sidebar";
import { useAuth } from "../auth";
import { apiRequest } from "../api";

/* ------------------------------ Tipe Data ------------------------------ */

interface BarangApi {
  id: number;
  kode_barang: string;
  nama_barang: string;
  satuan: string;
  stok: number;
  stok_minimum: number;
  has_serial_number?: boolean;
  satuan_dasar?: string;
  jenis_barang?: "habis_pakai" | "inventaris";
  stok_dibawa?: number | string;
  stok_di_gudang?: number | string;
  stok_rusak?: number | string;
  stok_hilang?: number | string;
}

interface ResponsBarang {
  message: string;
  data: BarangApi[];
}

interface BarangSerialApi {
  id: number;
  barang_id: number;
  nomor_seri: string;
  status: string;
}

interface ResponsDetailBarang {
  message: string;
  data: BarangApi & { serials?: BarangSerialApi[] };
}

interface MutasiApi {
  id: number;
  barang_id: number;
  user_id: number;
  jenis_mutasi: "masuk" | "keluar";
  jumlah: number;
  stok_sebelum: number;
  stok_sesudah: number;
  keterangan: string | null;
  klaster_lokasi?: string | null;
  unit_penerima?: string | null;
  gedung_lantai?: string | null;
  foto?: string | null;
  foto_url?: string | null;
  created_at: string;
  barang?: BarangApi;
}

interface ResponsMutasi {
  message: string;
  data: MutasiApi[];
}

interface PenanggungJawabApi {
  id: number;
  name: string;
  username: string;
  role: string;
}

interface ResponsPenanggungJawab {
  message: string;
  data: PenanggungJawabApi[];
}

interface PenempatanApi {
  id: number;
  barang_id: number;
  penanggung_jawab_id: number;
  jumlah: number | string;
  jumlah_dikembalikan: number | string;
  jumlah_rusak: number | string;
  jumlah_hilang: number | string;
  jumlah_aktif: number | string;
  status: "aktif" | "selesai";
  keterangan?: string | null;
  barang?: {
    id: number;
    kode_barang: string;
    nama_barang: string;
    satuan?: string;
    satuan_dasar?: string;
    has_serial_number?: boolean;
  };
  penanggung_jawab?: PenanggungJawabApi;
  serials?: BarangSerialApi[];
}

interface ResponsPenempatan {
  message: string;
  data: PenempatanApi[];
}

interface Item {
  barangId: number;
  nama: string;
  satuan: string;
  jumlah: number;
  nomorSeri?: string[];
}

interface Transaksi {
  id: number;
  nomor: string;
  tanggal: string;
  klaster: string;
  pihak: string;
  gedungLantai: string;
  jumlah: string;
  namaBarang: string;
  penerima: string;
  keterangan: string;
  fotoUrl: string | null;
}

interface Draf {
  klaster: string;
  unit: string;
  gedungLantai: string;
  penerima: string;
  keterangan: string;
  penanggungJawabId?: string;
  items: Item[];
}

interface Errors {
  klaster?: string;
  unit?: string;
  penerima?: string;
  penanggungJawab?: string;
  items?: string;
}

const daftarKlaster = [
  "Kecamatan Abiansemal",
  "Kecamatan Kuta",
  "Kecamatan Kuta Selatan",
  "Kecamatan Kuta Utara",
  "Kecamatan Mengwi",
  "Kecamatan Petang",
  "Pusat Pemerintahan Kabupaten Badung",
];

const daftarInstansiPuspem = [
  "SEKRETARIAT DEWAN PERWAKILAN RAKYAT DAERAH KABUPATEN BADUNG",
  "SEKRETARIAT DAERAH KABUPATEN BADUNG",
  "DINAS PEKERJAAN UMUM DAN PENATAAN RUANG KABUPATEN BADUNG",
  "DINAS PERUMAHAN RAKYAT DAN KAWASAN PERMUKIMAN KABUPATEN BADUNG",
  "DINAS KOPERASI, USAHA KECIL MENENGAH DAN PERDAGANGAN KABUPATEN BADUNG",
  "DINAS PERHUBUNGAN KABUPATEN BADUNG",
  "DINAS PERTANIAN DAN PANGAN KABUPATEN BADUNG",
  "DINAS PERIKANAN KABUPATEN BADUNG",
  "BADAN PENGELOLA KEUANGAN DAN ASET DAERAH KABUPATEN BADUNG",
  "DINAS KESEHATAN KABUPATEN BADUNG",
  "DINAS SOSIAL KABUPATEN BADUNG",
  "DINAS PENGENDALIAN PENDUDUK, KELUARGA BERENCANA, PEMBERDAYAAN PEREMPUAN DAN PERLINDUNGAN ANAK KABUPATEN BADUNG",
  "BADAN KEPEGAWAIAN DAN PENGEMBANGAN SUMBER DAYA MANUSIA KABUPATEN BADUNG",
  "BADAN PERENCANAAN PEMBANGUNAN DAERAH KABUPATEN BADUNG",
  "INSPEKTORAT KABUPATEN BADUNG",
  "BADAN PENELITIAN DAN PENGEMBANGAN KABUPATEN BADUNG",
  "BADAN KESATUAN BANGSA DAN POLITIK KABUPATEN BADUNG",
  "SATUAN POLISI PAMONG PRAJA KABUPATEN BADUNG",
  "DINAS LINGKUNGAN HIDUP DAN KEBERSIHAN KABUPATEN BADUNG",
  "DINAS PERINDUSTRIAN DAN TENAGA KERJA KABUPATEN BADUNG",
  "DINAS PEMBERDAYAAN MASYARAKAT DAN DESA KABUPATEN BADUNG",
  "DINAS PENDIDIKAN, KEPEMUDAAN DAN OLAH RAGA KABUPATEN BADUNG",
  "DINAS KEBUDAYAAN KABUPATEN BADUNG",
  "DINAS PARIWISATA KABUPATEN BADUNG",
  "DINAS KEPENDUDUKAN DAN PENCATATAN SIPIL KABUPATEN BADUNG",
  "BADAN PENDAPATAN DAERAH / PASEDAHAN AGUNG KABUPATEN BADUNG",
  "DINAS KEARSIPAN DAN PERPUSTAKAAN KABUPATEN BADUNG",
  "DINAS PENANAMAN MODAL DAN PELAYANAN TERPADU SATU PINTU KABUPATEN BADUNG",
  "DINAS KOMUNIKASI DAN INFORMATIKA KABUPATEN BADUNG",
  "DINAS KEBAKARAN DAN PENYELAMATAN KABUPATEN BADUNG",
  "BADAN PENANGGULANGAN BENCANA DAERAH KABUPATEN BADUNG",
  "BALAI BUDAYA",
  "RUMAH JABATAN BUPATI",
  "RUMAH JABATAN WAKIL BUPATI",
];

const daftarUnitKecamatan = [
  "Kantor Camat",
  "Desa/Kelurahan",
  "Sekolah",
  "Puskesmas / Puskesmas Pembantu",
  "Obyek Wisata",
  "Banjar",
];

const DRAF_KEY = "simpera-draf-barang-keluar";

/* ------------------------------ Utilitas ------------------------------ */
function formatJumlah(value: number): string {
  return new Intl.NumberFormat("id-ID", {
    maximumFractionDigits: 3,
  }).format(value);
}
function bacaDraf(): Draf | null {
  try {
    const raw = localStorage.getItem(DRAF_KEY);
    if (!raw) return null;

    const data = JSON.parse(raw) as Draf;
    const klaster = data.klaster ?? "";
    const opsiUnit = klaster === "Pusat Pemerintahan Kabupaten Badung"
      ? daftarInstansiPuspem
      : daftarUnitKecamatan;
    const unit = opsiUnit.includes(data.unit ?? "") ? data.unit : "";

    return {
      klaster,
      unit,
      gedungLantai: data.gedungLantai ?? "",
      penerima: data.penerima ?? "",
      keterangan: data.keterangan ?? "",
      penanggungJawabId: data.penanggungJawabId ?? "",
      items: Array.isArray(data.items) ? data.items : [],
    };
  } catch {
    return null;
  }
}

function formatTanggal(value: string): string {
  const tanggal = new Date(value);

  if (Number.isNaN(tanggal.getTime())) return "-";

  return tanggal.toLocaleDateString("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function formatNomor(id: number, createdAt: string): string {
  const tanggal = new Date(createdAt);
  const tahun = Number.isNaN(tanggal.getTime())
    ? new Date().getFullYear()
    : tanggal.getFullYear();

  return `BK-${tahun}-${String(id).padStart(4, "0")}`;
}

function ambilKeterangan(
  keterangan: string | null,
  label: string,
): string {
  if (!keterangan) return "-";

  const cocok = keterangan.match(
    new RegExp(`(?:^|\\|\\s*)${label}:\\s*([^|]+)`, "i"),
  );

  return cocok?.[1]?.trim() || "-";
}

function ringkasJumlah(items: Item[]): string {
  const total = items.reduce((sum, item) => sum + item.jumlah, 0);
  const satuan = [...new Set(items.map((item) => item.satuan))];

  return satuan.length === 1
    ? `${total} ${satuan[0]}`
    : `${total} item`;
}

function unduhCsv(rows: Transaksi[]) {
  const header = [
    "Nomor",
    "Tanggal",
    "Klaster lokasi",
    "Unit Penerima/OPD",
    "Gedung/Lantai",
    "Nama Penerima",
    "Nama barang",
    "Jumlah",
    "Keterangan",
    "Foto dokumentasi",
  ];

  const esc = (value: string) =>
    `"${String(value).replace(/"/g, '""')}"`;

  const isi = [
    header,
    ...rows.map((row) => [
      row.nomor,
      row.tanggal,
      row.klaster,
      row.pihak,
      row.gedungLantai,
      row.penerima,
      row.namaBarang,
      row.jumlah,
      row.keterangan,
      row.fotoUrl ?? "",
    ]),
  ]
    .map((row) => row.map(esc).join(";"))
    .join("\r\n");

  const blob = new Blob(["\uFEFF" + isi], {
    type: "text/csv;charset=utf-8;",
  });

  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");

  link.href = url;
  link.download = `barang-keluar-${new Date()
    .toISOString()
    .slice(0, 10)}.csv`;

  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

/* ------------------------------ Komponen ------------------------------ */

function Field({
  label,
  value,
  onChange,
  placeholder,
  error,
  readOnly = false,
}: {
  label: string;
  value: string;
  onChange?: (value: string) => void;
  placeholder?: string;
  error?: string;
  readOnly?: boolean;
}) {
  return (
    <div className="flex w-full min-w-0 flex-1 flex-col items-start gap-[7px]">
      <p className="text-[12px] text-[#172b4d]">{label}</p>

      <input
        value={value}
        readOnly={readOnly}
        placeholder={placeholder}
        onChange={(event) => onChange?.(event.target.value)}
        aria-invalid={!!error}
        className={`h-[42px] w-full rounded-[8px] border px-[12px] text-[14px] outline-none placeholder:text-[#94a3b8] ${
          readOnly
            ? "border-[#dce4ee] bg-[#f8fafc] text-[#64748b]"
            : error
              ? "border-[#c2413a] bg-white text-[#172b4d]"
              : "border-[#dce4ee] bg-white text-[#172b4d] focus:border-[#1769e0]"
        }`}
      />

      {error && (
        <p className="text-[11px] text-[#c2413a]">{error}</p>
      )}
    </div>
  );
}

function SelectField({
  label,
  value,
  onChange,
  options,
  placeholder,
  error,
  disabled = false,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: string[];
  placeholder: string;
  error?: string;
  disabled?: boolean;
}) {
  return (
    <div className="flex w-full flex-col items-start gap-[7px]">
      <p className="text-[12px] text-[#172b4d]">{label}</p>

      <select
        value={value}
        onChange={(event) => onChange(event.target.value)}
        aria-invalid={!!error}
        disabled={disabled}
        className={`h-[42px] w-full rounded-[8px] border bg-white px-[10px] text-[14px] outline-none disabled:opacity-60 ${
          value ? "text-[#172b4d]" : "text-[#94a3b8]"
        } ${
          error
            ? "border-[#c2413a]"
            : "border-[#dce4ee] focus:border-[#1769e0]"
        }`}
      >
        <option value="">{placeholder}</option>

        {options.map((option) => (
          <option key={option} value={option}>
            {option}
          </option>
        ))}
      </select>

      {error && (
        <p className="text-[11px] text-[#c2413a]">{error}</p>
      )}
    </div>
  );
}

function StatusDiserahkan() {
  return (
    <div className="flex shrink-0 items-center gap-[5px] rounded-full bg-[#eaf2ff] px-[9px] py-[5px]">
      <PackageCheck size={12} className="text-[#1769e0]" />
      <span className="text-[12px] text-[#1769e0]">Diserahkan</span>
    </div>
  );
}

/* ------------------------------ Halaman ------------------------------ */

export default function BarangKeluarScreen() {
  const { user } = useAuth();

  const [barang, setBarang] = useState<BarangApi[]>([]);
  const [riwayat, setRiwayat] = useState<Transaksi[]>([]);

  const [memuatBarang, setMemuatBarang] = useState(true);
  const [memuatRiwayat, setMemuatRiwayat] = useState(true);
  const [menyimpan, setMenyimpan] = useState(false);

  const [semua, setSemua] = useState(false);
  const [detailTerpilih, setDetailTerpilih] = useState<Transaksi | null>(null);

  const [klaster, setKlaster] = useState(() => bacaDraf()?.klaster ?? "");
  const [unit, setUnit] = useState(() => bacaDraf()?.unit ?? "");
  const [gedungLantai, setGedungLantai] = useState(() => bacaDraf()?.gedungLantai ?? "");
  const [penerima, setPenerima] = useState(
    () => bacaDraf()?.penerima ?? "",
  );
  const [keterangan, setKeterangan] = useState(
    () => bacaDraf()?.keterangan ?? "",
  );
  const [foto, setFoto] = useState<File | null>(null);
  const [items, setItems] = useState<Item[]>(
    () => bacaDraf()?.items ?? [],
  );
  const [adaDraf, setAdaDraf] = useState(
    () => bacaDraf() !== null,
  );

  const [pilihBarangId, setPilihBarangId] = useState("");
  const [pilihJumlah, setPilihJumlah] = useState("");
  const [daftarSerial, setDaftarSerial] = useState<BarangSerialApi[]>([]);
  const [serialTerpilih, setSerialTerpilih] = useState<string[]>([]);
  const [memuatSerial, setMemuatSerial] = useState(false);
  const [errItem, setErrItem] = useState("");
  const [errors, setErrors] = useState<Errors>({});
  const [toast, setToast] = useState("");

  const [daftarPenanggungJawab, setDaftarPenanggungJawab] = useState<PenanggungJawabApi[]>([]);
  const [memuatPenanggungJawab, setMemuatPenanggungJawab] = useState(false);
  const [penanggungJawabId, setPenanggungJawabId] = useState(() => bacaDraf()?.penanggungJawabId ?? "");
  const [penempatanAktif, setPenempatanAktif] = useState<PenempatanApi[]>([]);
  const [memuatPenempatan, setMemuatPenempatan] = useState(false);
  const [penempatanDipilih, setPenempatanDipilih] = useState<PenempatanApi | null>(null);
  const [jumlahKembali, setJumlahKembali] = useState("1");
  const [serialKembali, setSerialKembali] = useState<string[]>([]);
  const [keteranganKembali, setKeteranganKembali] = useState("");
  const [menyimpanPengembalian, setMenyimpanPengembalian] = useState(false);

  const sekarang = new Date();

  const tanggalPanjang = sekarang.toLocaleDateString("id-ID", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  });

  const waktu =
    sekarang.toLocaleTimeString("id-ID", {
      hour: "2-digit",
      minute: "2-digit",
    }) + " WITA";

  const daftarUnitAktif = klaster === "Pusat Pemerintahan Kabupaten Badung"
    ? daftarInstansiPuspem
    : daftarUnitKecamatan;

  const totalJumlah = items.reduce(
    (sum, item) => sum + item.jumlah,
    0,
  );

  const tampilRiwayat = semua ? riwayat : riwayat.slice(0, 4);
  const perluPenanggungJawab = items.some((item) =>
    barang.find((b) => b.id === item.barangId)?.jenis_barang === "inventaris"
  );

  useEffect(() => {
    if (!toast) return;

    const timer = window.setTimeout(() => setToast(""), 4500);
    return () => window.clearTimeout(timer);
  }, [toast]);


  /* ------------------------------ Ambil Barang ------------------------------ */

  const muatBarang = useCallback(async () => {
    setMemuatBarang(true);

    try {
      const response =
        await apiRequest<ResponsBarang>("/barang");

      const daftar = Array.isArray(response.data)
        ? response.data
        : [];

      setBarang(daftar);

      // Cocokkan draf dengan barang di database.
      setItems((sebelumnya) =>
        sebelumnya.flatMap((item): Item[] => {
          const cocok = daftar.find(
            (b) =>
              b.id === item.barangId ||
              b.nama_barang === item.nama,
          );

          // Hapus item draf yang sudah tidak ditemukan di database.
          if (!cocok) return [];

          return [{
            barangId: cocok.id,
            nama: cocok.nama_barang,
            satuan: cocok.satuan,
            jumlah: item.jumlah,
            nomorSeri: item.nomorSeri ?? [],
          }];
        }),
      );
    } catch (error) {
      setToast(
        error instanceof Error
          ? `Gagal memuat barang: ${error.message}`
          : "Gagal memuat daftar barang.",
      );
    } finally {
      setMemuatBarang(false);
    }
  }, []);

  /* ------------------------------ Ambil Riwayat ------------------------------ */

  const muatRiwayat = useCallback(async () => {
    setMemuatRiwayat(true);

    try {
      const response =
        await apiRequest<ResponsMutasi>("/mutasi-stok");

      const daftar = (response.data ?? [])
        .filter((mutasi) => mutasi.jenis_mutasi === "keluar")
        .sort(
          (a, b) =>
            new Date(b.created_at).getTime() -
            new Date(a.created_at).getTime(),
        );

      setRiwayat(
        daftar.map((mutasi) => ({
          id: mutasi.id,
          nomor: formatNomor(mutasi.id, mutasi.created_at),
          tanggal: formatTanggal(mutasi.created_at),
          klaster: mutasi.klaster_lokasi ?? "-",
          pihak: mutasi.unit_penerima ?? ambilKeterangan(mutasi.keterangan, "Unit"),
          gedungLantai: mutasi.gedung_lantai ?? ambilKeterangan(mutasi.keterangan, "Gedung/Lantai"),
          penerima: ambilKeterangan(
            mutasi.keterangan,
            "Penerima",
          ),
          jumlah: `${formatJumlah(Number(mutasi.jumlah) || 0)} ${
            mutasi.barang?.satuan ?? "item"
          }`,
          namaBarang:
            mutasi.barang?.nama_barang ??
            `Barang ID ${mutasi.barang_id}`,
            keterangan:
            ambilKeterangan(mutasi.keterangan, "Keterangan") !== "-"
              ? ambilKeterangan(mutasi.keterangan, "Keterangan")
              : mutasi.keterangan ?? "-",
          fotoUrl: mutasi.foto_url ?? null,
        })),
      );
    } catch (error) {
      setToast(
        error instanceof Error
          ? `Gagal memuat riwayat: ${error.message}`
          : "Gagal memuat riwayat barang keluar.",
      );
    } finally {
      setMemuatRiwayat(false);
    }
  }, []);

  const muatDaftarPenanggungJawab = useCallback(async () => {
    setMemuatPenanggungJawab(true);
    try {
      const response = await apiRequest<ResponsPenanggungJawab>("/daftar-penanggung-jawab");
      setDaftarPenanggungJawab(Array.isArray(response.data) ? response.data : []);
    } catch (error) {
      setToast(error instanceof Error ? `Daftar penanggung jawab gagal dimuat: ${error.message}` : "Daftar penanggung jawab gagal dimuat.");
    } finally {
      setMemuatPenanggungJawab(false);
    }
  }, []);

  const muatPenempatan = useCallback(async () => {
    setMemuatPenempatan(true);
    try {
      const response = await apiRequest<ResponsPenempatan>("/penempatan-barang");
      setPenempatanAktif(Array.isArray(response.data) ? response.data : []);
    } catch (error) {
      setToast(error instanceof Error ? `Data penempatan gagal dimuat: ${error.message}` : "Data penempatan gagal dimuat.");
    } finally {
      setMemuatPenempatan(false);
    }
  }, []);

  useEffect(() => {
    void muatBarang();
    void muatRiwayat();
    void muatDaftarPenanggungJawab();
    void muatPenempatan();
  }, [muatBarang, muatRiwayat, muatDaftarPenanggungJawab, muatPenempatan]);

  // Ambil daftar nomor seri tersedia dari detail barang yang dipilih.
  useEffect(() => {
    const terpilih = barang.find(
      (item) => String(item.id) === pilihBarangId,
    );

    setDaftarSerial([]);
    setSerialTerpilih([]);

    if (!terpilih?.has_serial_number) return;

    let aktif = true;

    const muatSerial = async () => {
      setMemuatSerial(true);
      try {
        const response = await apiRequest<ResponsDetailBarang>(
          `/barang/${terpilih.id}`,
        );
        if (!aktif) return;

        const serials = response.data.serials ?? [];
        const serialSudahDiForm =
          items.find((item) => item.barangId === terpilih.id)?.nomorSeri ?? [];

        setDaftarSerial(
          serials.filter(
            (serial) =>
              serial.status === "tersedia" &&
              !serialSudahDiForm.includes(serial.nomor_seri),
          ),
        );
      } catch (error) {
        if (aktif) {
          setErrItem(
            error instanceof Error
              ? `Gagal memuat nomor seri: ${error.message}`
              : "Gagal memuat nomor seri barang.",
          );
        }
      } finally {
        if (aktif) setMemuatSerial(false);
      }
    };

    void muatSerial();

    return () => {
      aktif = false;
    };
  }, [barang, items, pilihBarangId]);

  /* ------------------------------ Kelola Item ------------------------------ */

  const tambahItem = () => {
    const terpilih = barang.find(
      (item) => String(item.id) === pilihBarangId,
    );

    const jumlah = Number(pilihJumlah);

    if (
      !terpilih ||
      !Number.isFinite(jumlah) ||
      jumlah <= 0
    ) {
      setErrItem(
        "Pilih barang dan isi jumlah lebih dari 0.",
      );
      return;
    }

    if (terpilih.has_serial_number) {
      if (!Number.isInteger(jumlah)) {
        setErrItem("Jumlah barang dengan nomor seri harus berupa bilangan bulat.");
        return;
      }

      if (serialTerpilih.length !== jumlah) {
        setErrItem(`Pilih tepat ${jumlah} nomor seri yang akan dikeluarkan.`);
        return;
      }
    }

    const sudahDiForm =
      items.find((item) => item.barangId === terpilih.id)
        ?.jumlah ?? 0;

    const stokDapatDikeluarkan = terpilih.jenis_barang === "inventaris"
      ? Number(terpilih.stok_di_gudang ?? (Number(terpilih.stok) - Number(terpilih.stok_dibawa ?? 0)))
      : Number(terpilih.stok);
    const tersedia = stokDapatDikeluarkan - sudahDiForm;

    if (jumlah > tersedia) {
      setErrItem(
        `Stok tidak cukup. Tersedia ${Math.max(
          tersedia,
          0,
        )} ${terpilih.satuan}.`,
      );
      return;
    }

    setErrItem("");
    setErrors((previous) => ({
      ...previous,
      items: undefined,
    }));

    setItems((previous) => {
      const sudahAda = previous.find(
        (item) => item.barangId === terpilih.id,
      );

      if (sudahAda) {
        return previous.map((item) =>
          item.barangId === terpilih.id
            ? { ...item, jumlah: item.jumlah + jumlah, nomorSeri: [...(item.nomorSeri ?? []), ...serialTerpilih] }
            : item,
        );
      }

      return [
        ...previous,
        {
          barangId: terpilih.id,
          nama: terpilih.nama_barang,
          satuan: terpilih.satuan,
          jumlah,
          nomorSeri: terpilih.has_serial_number ? [...serialTerpilih] : [],
        },
      ];
    });

    setPilihBarangId("");
    setPilihJumlah("");
    setDaftarSerial([]);
    setSerialTerpilih([]);
  };

  const hapusItem = (barangId: number) => {
    setItems((previous) =>
      previous.filter((item) => item.barangId !== barangId),
    );
    setErrItem("");
  };

  const resetForm = () => {
    setKlaster("");
    setUnit("");
    setGedungLantai("");
    setPenerima("");
    setPenanggungJawabId("");
    setFoto(null);
    setKeterangan("");
    setItems([]);
    setPilihBarangId("");
    setPilihJumlah("");
    setDaftarSerial([]);
    setSerialTerpilih([]);
    setErrItem("");
    setErrors({});
  };

  /* ------------------------------ Draf ------------------------------ */

  const simpanDraf = () => {
    if (
      !klaster &&
      !unit &&
      !gedungLantai.trim() &&
      !penerima.trim() &&
      !penanggungJawabId &&
      !keterangan.trim() &&
      items.length === 0
    ) {
      setToast("Belum ada isian yang bisa disimpan sebagai draf.");
      return;
    }

    try {
      localStorage.setItem(
        DRAF_KEY,
        JSON.stringify({ klaster, unit, gedungLantai, penerima, penanggungJawabId, keterangan, items }),
      );

      setAdaDraf(true);
      setErrors({});
      setToast("Draf tersimpan di perangkat ini.");
    } catch {
      setToast("Draf gagal disimpan.");
    }
  };

  const hapusDraf = () => {
    try {
      localStorage.removeItem(DRAF_KEY);
    } catch {
      // Abaikan kegagalan penghapusan draf.
    }

    setAdaDraf(false);
    setToast("Draf dihapus.");
  };

  /* ------------------------------ Simpan Transaksi ------------------------------ */

  const simpanTransaksi = async () => {
    const errorBaru: Errors = {};

    if (!klaster) {
      errorBaru.klaster = "Klaster lokasi wajib dipilih.";
    }

    if (!unit) {
      errorBaru.unit = "Unit penerima/OPD wajib dipilih.";
    }

    if (!penerima.trim()) {
      errorBaru.penerima = "Nama penerima wajib diisi.";
    }

    if (items.length === 0) {
      errorBaru.items = "Tambahkan minimal satu barang.";
    }

    const memerlukanPenanggungJawab = items.some((item) =>
      barang.find((b) => b.id === item.barangId)?.jenis_barang === "inventaris"
    );
    if (memerlukanPenanggungJawab && !penanggungJawabId) {
      errorBaru.penanggungJawab = "Pilih pengguna yang bertanggung jawab atas peralatan.";
    }

    // Periksa stok yang benar-benar berada di gudang untuk inventaris.
    for (const item of items) {
      const terbaru = barang.find(
        (b) => b.id === item.barangId,
      );
      const stokDapatDikeluarkan = terbaru?.jenis_barang === "inventaris"
        ? Number(terbaru.stok_di_gudang ?? (Number(terbaru.stok) - Number(terbaru.stok_dibawa ?? 0)))
        : Number(terbaru?.stok ?? 0);

      if (!terbaru || item.jumlah > stokDapatDikeluarkan) {
        errorBaru.items = terbaru
          ? `Stok fisik di gudang untuk ${item.nama} tidak mencukupi. Tersedia ${formatJumlah(Math.max(stokDapatDikeluarkan, 0))} ${terbaru.satuan}.`
          : `Barang ${item.nama} tidak ditemukan di database.`;
        break;
      }

      if (
        terbaru.has_serial_number &&
        (!Number.isInteger(item.jumlah) ||
          (item.nomorSeri ?? []).length !== item.jumlah)
      ) {
        errorBaru.items = `Nomor seri untuk ${item.nama} belum sesuai dengan jumlah barang.`;
        break;
      }
    }

    setErrors(errorBaru);

    if (Object.keys(errorBaru).length > 0) return;

    setMenyimpan(true);

    const berhasil: number[] = [];
    const gagal: string[] = [];

    try {
      for (const item of items) {
        try {
          const keteranganMutasi = [
            `Unit: ${unit}`,
            `Penerima: ${penerima.trim()}`,
            keterangan.trim()
              ? `Keterangan: ${keterangan.trim()}`
              : "",
          ]
            .filter(Boolean)
            .join(" | ");

          const formData = new FormData();
          formData.append("barang_id", String(item.barangId));
          formData.append("jumlah", String(item.jumlah));
          formData.append("klaster_lokasi", klaster);
          formData.append("unit_penerima", unit);
          formData.append("gedung_lantai", gedungLantai.trim());
          formData.append("keterangan", keteranganMutasi);
          const dataBarang = barang.find((entry) => entry.id === item.barangId);
          if (dataBarang?.jenis_barang === "inventaris") {
            formData.append("penanggung_jawab_id", penanggungJawabId);
          }
          (item.nomorSeri ?? []).forEach((serial, index) => {
            formData.append(`nomor_seri[${index}]`, serial);
          });
          if (foto) formData.append("foto", foto);

          await apiRequest("/barang-keluar", {
            method: "POST",
            body: formData,
          });

          berhasil.push(item.barangId);
        } catch (error) {
          gagal.push(
            `${item.nama}: ${
              error instanceof Error
                ? error.message
                : "Gagal menyimpan"
            }`,
          );

          // Berhenti agar kegagalan tidak diteruskan ke barang berikutnya.
          break;
        }
      }

      await Promise.all([muatBarang(), muatRiwayat(), muatPenempatan()]);

      if (gagal.length > 0) {
        const sisaItems = items.filter(
          (item) => !berhasil.includes(item.barangId),
        );

        setItems(sisaItems);

        if (berhasil.length > 0) {
          try {
            localStorage.setItem(
              DRAF_KEY,
              JSON.stringify({
                klaster,
                unit,
                gedungLantai,
                penerima,
                penanggungJawabId,
                keterangan,
                items: sisaItems,
              }),
            );

            setAdaDraf(true);
          } catch {
            // Transaksi yang sudah berhasil tetap tersimpan.
          }
        }

        setToast(
          berhasil.length > 0
            ? `${berhasil.length} barang berhasil dicatat. Penyimpanan berikutnya gagal: ${gagal[0]}`
            : `Transaksi gagal: ${gagal[0]}`,
        );

        return;
      }

      try {
        localStorage.removeItem(DRAF_KEY);
      } catch {
        // Abaikan kegagalan penghapusan draf.
      }

      setAdaDraf(false);
      resetForm();
      setSemua(false);

      setToast(
        `${berhasil.length} barang berhasil dicatat. Stok telah diperbarui.`,
      );
    } finally {
      setMenyimpan(false);
    }
  };

  const simpanPengembalian = async () => {
    if (!penempatanDipilih) return;
    const memakaiSerial = Boolean(penempatanDipilih.barang?.has_serial_number);
    const jumlah = memakaiSerial ? serialKembali.length : Number(jumlahKembali);
    const jumlahAktif = Number(penempatanDipilih.jumlah_aktif);

    if (!Number.isFinite(jumlah) || jumlah <= 0 || jumlah > jumlahAktif) {
      setToast("Jumlah pengembalian tidak valid atau melebihi jumlah yang masih dibawa.");
      return;
    }
    if (memakaiSerial && serialKembali.length === 0) {
      setToast("Pilih minimal satu nomor seri yang akan dikembalikan.");
      return;
    }

    setMenyimpanPengembalian(true);
    try {
      const body: { jumlah: number; nomor_seri?: string[]; keterangan?: string } = {
        jumlah,
        ...(memakaiSerial ? { nomor_seri: serialKembali } : {}),
        ...(keteranganKembali.trim() ? { keterangan: keteranganKembali.trim() } : {}),
      };
      await apiRequest(`/penempatan-barang/${penempatanDipilih.id}/kembalikan`, {
        method: "POST",
        body: JSON.stringify(body),
      });
      setPenempatanDipilih(null);
      setToast("Pengembalian peralatan berhasil dicatat.");
      await Promise.all([muatBarang(), muatPenempatan(), muatRiwayat()]);
    } catch (error) {
      setToast(error instanceof Error ? `Pengembalian gagal: ${error.message}` : "Pengembalian peralatan gagal.");
    } finally {
      setMenyimpanPengembalian(false);
    }
  };

  /* ------------------------------ Tampilan ------------------------------ */

  return (
    <div className="relative flex size-full items-start bg-[#f3f6fa]">
      <Sidebar active="Barang Keluar" />

      <div className="relative flex min-h-[1080px] min-w-0 flex-1 flex-col items-start">
        {/* Top bar */}
        <div className="flex h-[76px] w-full shrink-0 items-center justify-between border-b border-[#dce4ee] bg-white px-[32px]">
          <p className="text-[16px] font-bold text-[#172b4d]">
            Sistem Persediaan Infrastruktur TIK
          </p>

          <p className="text-[12px] text-[#64748b]">
            {user?.nama} · {user?.role}
          </p>
        </div>

        {/* Konten halaman */}
        <div className="flex w-full flex-col gap-[24px] p-[32px]">
          <div className="flex w-full items-center justify-between gap-4">
            <div>
              <h1 className="text-[26px] text-[#172b4d]">
                Barang Keluar
              </h1>

              <p className="mt-[5px] text-[14px] text-[#64748b]">
                Catat penyerahan barang dan pantau riwayat stok keluar
              </p>
            </div>

            <div className="flex shrink-0 gap-2">

              <button
                type="button"
                onClick={() => {
                  void muatBarang();
                  void muatRiwayat();
                  void muatPenempatan();
                  void muatDaftarPenanggungJawab();
                }}
                className="flex h-[40px] items-center gap-[8px] rounded-[8px] border border-[#dce4ee] bg-white px-[15px] text-[#1769e0] hover:bg-[#f8fafc]"
              >
                <RefreshCw size={15} />
                Muat ulang
              </button>
            </div>
          </div>

          <div className="flex w-full flex-col items-start gap-[18px] xl:flex-row">
            {/* Form transaksi */}
            <div className="flex w-full shrink-0 flex-col gap-[16px] rounded-[12px] border border-[#dce4ee] bg-white p-[20px] shadow-sm xl:w-[430px]">
              <div className="flex w-full flex-col gap-[5px] rounded-[8px] bg-[#f2ecff] p-[15px]">
                <p className="text-[15px] text-[#7c3aed]">
                  Transaksi keluar baru
                </p>
                <p className="text-[11px] text-[#64748b]">
                  {tanggalPanjang} · {waktu}
                </p>
              </div>

              {adaDraf && (
                <div className="flex w-full items-center justify-between gap-2 rounded-[8px] bg-[#eaf2ff] px-[12px] py-[8px]">
                  <p className="text-[11px] text-[#0e4fab]">
                    Draf tersimpan di perangkat ini
                  </p>

                  <button
                    type="button"
                    onClick={hapusDraf}
                    className="text-[11px] text-[#1769e0] hover:underline"
                  >
                    Hapus draf
                  </button>
                </div>
              )}

              <div className="flex w-full items-start gap-[10px]">
                <Field label="Tanggal" value={tanggalPanjang} readOnly />
                <Field label="Waktu" value={waktu} readOnly />
              </div>

              
              <SelectField
                label="Klaster lokasi *"
                value={klaster}
                onChange={(value) => {
                  setKlaster(value);
                  setUnit("");
                  setErrors((previous) => ({
                    ...previous,
                    klaster: undefined,
                    unit: undefined,
                  }));
                }}
                options={daftarKlaster}
                placeholder="Pilih klaster lokasi..."
                error={errors.klaster}
                disabled={menyimpan}
              />
              <SelectField
                label="Unit Penerima/OPD *"
                value={unit}
                onChange={(value) => {
                  setUnit(value);
                  setErrors((previous) => ({
                    ...previous,
                    unit: undefined,
                  }));
                }}
                options={daftarUnitAktif}
                placeholder={klaster
                  ? klaster === "Pusat Pemerintahan Kabupaten Badung"
                    ? "Pilih instansi di Puspem..."
                    : "Pilih jenis unit di kecamatan..."
                  : "Pilih klaster lokasi terlebih dahulu..."}
                error={errors.unit}
                disabled={!klaster || menyimpan}
              />
              <Field
                label="Gedung/Lantai"
                value={gedungLantai}
                onChange={setGedungLantai}
                placeholder="Contoh: Gedung Utama, Lantai 2"
                readOnly={menyimpan}
              />
              <Field
                label="Nama Penerima *"
                value={penerima}
                onChange={(value) => {
                  setPenerima(value);
                  setErrors((previous) => ({
                    ...previous,
                    penerima: undefined,
                  }));
                }}
                placeholder="Contoh: I Putu Gede Wirawan"
                error={errors.penerima}
              />

              {perluPenanggungJawab && (
                <div className="flex w-full flex-col gap-[7px]">
                  <p className="text-[12px] text-[#172b4d]">Penanggung jawab peralatan *</p>
                  <select
                    value={penanggungJawabId}
                    onChange={(event) => {
                      setPenanggungJawabId(event.target.value);
                      setErrors((previous) => ({ ...previous, penanggungJawab: undefined }));
                    }}
                    disabled={memuatPenanggungJawab || menyimpan}
                    className={`h-[42px] w-full rounded-[8px] border bg-white px-[12px] text-[14px] outline-none ${errors.penanggungJawab ? "border-[#c2413a]" : "border-[#dce4ee] focus:border-[#1769e0]"}`}
                  >
                    <option value="">{memuatPenanggungJawab ? "Memuat pengguna..." : "Pilih petugas penanggung jawab"}</option>
                    {daftarPenanggungJawab.map((item) => (
                      <option key={item.id} value={String(item.id)}>
                        {item.name} — {item.role === "admin" ? "Admin" : "Petugas Gudang"}
                      </option>
                    ))}
                  </select>
                  {errors.penanggungJawab && <p className="text-[11px] text-[#c2413a]">{errors.penanggungJawab}</p>}
                  <p className="text-[10px] text-[#64748b]">Hanya diperlukan ketika barang inventaris dibawa oleh petugas.</p>
                </div>
              )}

              {/* Barang terpilih */}
              <div
                className={`flex w-full flex-col gap-[10px] rounded-[8px] bg-[#f8fafc] p-[14px] ${
                  errors.items ? "border border-[#c2413a]" : ""
                }`}
              >
                <p className="text-[11px] text-[#172b4d]">
                  BARANG TERPILIH
                </p>

                {items.length === 0 ? (
                  <p className="text-[12px] text-[#94a3b8]">
                    Belum ada barang. Pilih barang di bawah ini.
                  </p>
                ) : (
                  <div className="flex w-full flex-col gap-[8px]">
                    {items.map((item) => {
                      const dataBarang = barang.find(
                        (b) => b.id === item.barangId,
                      );

                      return (
                        <div
                          key={item.barangId}
                          className="flex w-full items-center justify-between gap-[8px]"
                        >
                          <div className="min-w-0 flex-1">
                            <p className="text-[12px] leading-[1.5] text-[#172b4d]">
                            {item.nama} — {formatJumlah(item.jumlah)} {item.satuan}
                            </p>

                            <p className="text-[10px] text-[#64748b]">
                              {dataBarang?.jenis_barang === "inventaris"
                                ? `Di gudang: ${formatJumlah(Number(dataBarang.stok_di_gudang ?? (Number(dataBarang.stok) - Number(dataBarang.stok_dibawa ?? 0))))} ${item.satuan} · Dibawa: ${formatJumlah(Number(dataBarang.stok_dibawa ?? 0))} ${item.satuan}`
                                : `Stok tersedia: ${formatJumlah(Number(dataBarang?.stok ?? 0))} ${item.satuan}`}
                            </p>
                            {dataBarang?.jenis_barang === "inventaris" && (
                              <p className="text-[10px] text-[#1769e0]">Barang inventaris — total stok tetap dihitung saat dibawa</p>
                            )}
                            {dataBarang?.has_serial_number && (
                              <p className="text-[10px] text-[#64748b]">
                                {item.nomorSeri?.length ?? 0} nomor seri dipilih
                              </p>
                            )}
                          </div>

                          <button
                            type="button"
                            aria-label={`Hapus ${item.nama}`}
                            onClick={() => hapusItem(item.barangId)}
                            disabled={menyimpan}
                            className="flex size-[24px] shrink-0 items-center justify-center rounded-[6px] text-[#64748b] hover:bg-[#fef0ef] hover:text-[#c2413a]"
                          >
                            <X size={13} />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}

                <div className="flex w-full flex-wrap items-center gap-[6px]">
                  <select
                    value={pilihBarangId}
                    onChange={(event) => {
                      setPilihBarangId(event.target.value);
                      setPilihJumlah("");
                      setSerialTerpilih([]);
                      setErrItem("");
                    }}
                    aria-label="Pilih barang"
                    disabled={memuatBarang || menyimpan}
                    className="h-[36px] min-w-0 flex-1 rounded-[8px] border border-[#dce4ee] bg-white px-[8px] text-[12px] text-[#172b4d] outline-none focus:border-[#1769e0]"
                  >
                    <option value="">
                      {memuatBarang
                        ? "Memuat barang..."
                        : "Pilih barang..."}
                    </option>

                    {barang.map((item) => {
                      const jumlahTerpilih =
                        items.find((i) => i.barangId === item.id)
                          ?.jumlah ?? 0;

                      const stokDapatDikeluarkan = item.jenis_barang === "inventaris"
                        ? Number(item.stok_di_gudang ?? (Number(item.stok) - Number(item.stok_dibawa ?? 0)))
                        : Number(item.stok);
                      const sisa = stokDapatDikeluarkan - jumlahTerpilih;

                      return (
                        <option
                          key={item.id}
                          value={String(item.id)}
                          disabled={sisa <= 0}
                        >
                          {item.kode_barang} — {item.nama_barang} ({item.jenis_barang === "inventaris" ? "gudang" : "stok"} {formatJumlah(Math.max(sisa, 0))} {item.satuan})
                        </option>
                      );
                    })}
                  </select>

                  {barang.find((item) => String(item.id) === pilihBarangId)
                    ?.has_serial_number && (
                    <div className="flex w-full flex-col gap-[7px] rounded-[8px] border border-[#dce4ee] bg-white p-[10px]">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-[11px] font-medium text-[#172b4d]">
                          Pilih nomor seri tersedia
                        </p>
                        <span className="text-[10px] text-[#64748b]">
                          {serialTerpilih.length} dipilih
                        </span>
                      </div>
                      {memuatSerial ? (
                        <p className="text-[11px] text-[#64748b]">Memuat nomor seri...</p>
                      ) : daftarSerial.length === 0 ? (
                        <p className="text-[11px] text-[#c2413a]">
                          Tidak ada nomor seri berstatus tersedia.
                        </p>
                      ) : (
                        <div className="max-h-[130px] overflow-y-auto">
                          {daftarSerial.map((serial) => (
                            <label
                              key={serial.id}
                              className="flex cursor-pointer items-center gap-[8px] py-[4px] text-[11px] text-[#172b4d]"
                            >
                              <input
                                type="checkbox"
                                checked={serialTerpilih.includes(serial.nomor_seri)}
                                disabled={
                                  menyimpan ||
                                  (!serialTerpilih.includes(serial.nomor_seri) &&
                                    Number(pilihJumlah) > 0 &&
                                    serialTerpilih.length >= Number(pilihJumlah))
                                }
                                onChange={(event) => {
                                  setSerialTerpilih((previous) =>
                                    event.target.checked
                                      ? [...previous, serial.nomor_seri]
                                      : previous.filter((value) => value !== serial.nomor_seri),
                                  );
                                  setErrItem("");
                                }}
                              />
                              {serial.nomor_seri}
                            </label>
                          ))}
                        </div>
                      )}
                      <p className="text-[10px] text-[#64748b]">
                        Pilih nomor seri sebanyak jumlah barang yang akan dikeluarkan.
                      </p>
                    </div>
                  )}

                  <input
                    type="number"
                    min={1}
                    step={
                      barang.find((item) => String(item.id) === pilihBarangId)
                        ?.has_serial_number
                        ? "1"
                        : "0.001"
                    }
                    value={pilihJumlah}
                    onChange={(event) =>
                      setPilihJumlah(event.target.value)
                    }
                    onKeyDown={(event) => {
                      if (event.key === "Enter") {
                        event.preventDefault();
                        tambahItem();
                      }
                    }}
                    placeholder="Jml"
                    aria-label="Jumlah"
                    disabled={menyimpan}
                    className="h-[36px] w-[64px] rounded-[8px] border border-[#dce4ee] bg-white px-[8px] text-[12px] text-[#172b4d] outline-none focus:border-[#1769e0]"
                  />

                  <button
                    type="button"
                    onClick={tambahItem}
                    disabled={memuatBarang || menyimpan || memuatSerial}
                    className="flex h-[36px] shrink-0 items-center gap-[4px] rounded-[8px] border border-[#1769e0] bg-white px-[10px] text-[12px] text-[#1769e0] hover:bg-[#eaf2ff] disabled:opacity-50"
                  >
                    <Plus size={13} />
                    Tambah item
                  </button>
                </div>

                {!memuatBarang && barang.length === 0 && (
                  <p className="text-[11px] text-[#c2413a]">
                    Belum ada barang di database. Tambahkan barang di
                    Master Barang terlebih dahulu.
                  </p>
                )}

                {errItem && (
                  <p className="text-[11px] text-[#c2413a]">
                    {errItem}
                  </p>
                )}

                {errors.items && (
                  <p className="text-[11px] text-[#c2413a]">
                    {errors.items}
                  </p>
                )}
              </div>

              <div className="flex w-full flex-col gap-[7px]">
                <p className="text-[12px] text-[#172b4d]">
                  Foto Barang Keluar
                </p>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={(event) => {
                    const file = event.target.files?.[0] ?? null;
                    if (file && file.size > 5 * 1024 * 1024) {
                      setToast("Ukuran foto maksimal 5 MB.");
                      event.target.value = "";
                      setFoto(null);
                      return;
                    }
                    setFoto(file);
                  }}
                  disabled={menyimpan}
                  className="w-full rounded-[8px] border border-[#dce4ee] bg-white px-[10px] py-[9px] text-[12px] text-[#172b4d] file:mr-[10px] file:rounded-[6px] file:border-0 file:bg-[#eaf2ff] file:px-[10px] file:py-[6px] file:text-[#1769e0]"
                />
                <p className="text-[10px] text-[#64748b]">
                  Format JPG, PNG, atau WEBP. Maksimal 5 MB.
                  {foto ? ` Foto dipilih: ${foto.name}` : ""}
                </p>
              </div>

              <div className="flex w-full flex-col gap-[7px]">
                <p className="text-[12px] text-[#172b4d]">
                  Keterangan
                </p>

                <input
                  value={keterangan}
                  onChange={(event) =>
                    setKeterangan(event.target.value)
                  }
                  placeholder="Contoh: Untuk instalasi gedung"
                  disabled={menyimpan}
                  className="h-[42px] w-full rounded-[8px] border border-[#dce4ee] bg-white px-[12px] text-[14px] text-[#172b4d] outline-none placeholder:text-[#94a3b8] focus:border-[#1769e0]"
                />
              </div>

              <div className="flex w-full items-center justify-between gap-3 rounded-[8px] bg-[#f2ecff] p-[12px]">
                <p className="text-[11px] text-[#64748b]">
                  Total transaksi
                </p>
                <p className="text-[13px] text-[#7c3aed]">
                  {formatJumlah(totalJumlah)} unit dasar · {items.length} jenis
                </p>
              </div>

              <div className="flex w-full flex-wrap items-center gap-[8px]">
                <button
                  type="button"
                  onClick={simpanDraf}
                  disabled={menyimpan}
                  className="flex h-[40px] min-w-0 flex-1 items-center justify-center rounded-[8px] border border-[#dce4ee] bg-white px-[12px] text-[14px] text-[#1769e0] hover:bg-[#f3f6fa] disabled:opacity-50"
                >
                  Simpan draf
                </button>

                <button
                  type="button"
                  onClick={() => void simpanTransaksi()}
                  disabled={menyimpan || memuatBarang}
                  className="flex h-[40px] min-w-0 flex-1 items-center justify-center gap-[8px] rounded-[8px] border border-[#1769e0] bg-[#1769e0] px-[12px] text-[14px] text-white hover:bg-[#0e4fab] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {menyimpan ? (
                    <LoaderCircle size={16} className="animate-spin" />
                  ) : (
                    <Save size={16} />
                  )}
                  {menyimpan ? "Menyimpan..." : "Simpan transaksi"}
                </button>
              </div>
            </div>

            {/* Riwayat transaksi */}
            <div className="flex min-w-0 w-full flex-1 flex-col rounded-[12px] border border-[#dce4ee] bg-white shadow-sm">
              <div className="flex w-full items-center justify-between gap-3 p-[18px]">
                <div>
                  <p className="text-[15px] text-[#172b4d]">
                    Riwayat barang keluar
                  </p>

                  <p className="mt-[3px] text-[11px] text-[#64748b]">
                    Data mutasi dari database
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => unduhCsv(riwayat)}
                  disabled={riwayat.length === 0}
                  title={`Unduh ${riwayat.length} transaksi (CSV)`}
                  className="flex h-[40px] shrink-0 items-center gap-[8px] rounded-[8px] border border-[#dce4ee] bg-white px-[15px] text-[#1769e0] hover:bg-[#f3f6fa] disabled:opacity-50"
                >
                  <Download size={16} />
                  <span className="text-[14px]">Ekspor</span>
                </button>
              </div>

              <div className="flex h-[42px] w-full items-center gap-[12px] border-b border-[#dce4ee] bg-[#f8fafc] px-[16px] text-[11px] uppercase text-[#64748b]">
                <p className="min-w-0 flex-1">
                  Nomor · tanggal · barang · unit penerima
                </p>
                <p className="w-[100px] shrink-0">Status</p>
              </div>

              {memuatRiwayat ? (
                <div className="flex min-h-[120px] items-center justify-center gap-2 text-[13px] text-[#64748b]">
                  <LoaderCircle size={16} className="animate-spin" />
                  Memuat riwayat...
                </div>
              ) : tampilRiwayat.length === 0 ? (
                <div className="flex min-h-[120px] items-center justify-center px-4 text-center text-[13px] text-[#94a3b8]">
                  Belum ada riwayat barang keluar di database.
                </div>
              ) : (
                tampilRiwayat.map((row) => (
                  <div
                    key={row.id}
                    className="flex min-h-[70px] w-full items-center gap-[12px] border-b border-[#dce4ee] px-[16px] py-[10px]"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="break-words text-[11px] leading-[1.6] text-[#172b4d]">
                        {row.nomor} · {row.tanggal}
                      </p>

                      <p className="break-words text-[12px] font-medium text-[#172b4d]">
                        {row.namaBarang} — {row.jumlah}
                      </p>

                      <p className="break-words text-[11px] text-[#64748b]">
                        {row.klaster} · {row.pihak}{row.gedungLantai ? ` · ${row.gedungLantai}` : ""} · {row.penerima}
                      </p>
                    </div>

                    <div className="flex shrink-0 flex-col items-end gap-[7px]">
                      <StatusDiserahkan />
                      <button
                        type="button"
                        onClick={() => setDetailTerpilih(row)}
                        className="text-[11px] font-medium text-[#1769e0] hover:underline"
                      >
                        Lihat detail
                      </button>
                    </div>
                  </div>
                ))
              )}

              <div className="flex w-full items-center justify-between gap-3 p-[16px] text-[10px]">
                <p className="text-[#64748b]">
                  {memuatRiwayat
                    ? "Memuat data..."
                    : semua
                      ? `${riwayat.length} catatan mutasi`
                      : `${tampilRiwayat.length} catatan terbaru`}
                </p>

                {riwayat.length > 4 && (
                  <button
                    type="button"
                    onClick={() => setSemua((value) => !value)}
                    className="flex shrink-0 items-center gap-[4px] font-bold text-[#7c3aed] hover:underline"
                  >
                    {semua ? "Lihat lebih sedikit" : "Lihat semua"}
                    {!semua && <ArrowRight size={12} />}
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Penempatan inventaris tetap ditampilkan di menu Barang Keluar, tanpa menu baru. */}
          <section className="w-full rounded-[12px] border border-[#dce4ee] bg-white p-[20px] shadow-sm">
            <div className="mb-[14px] flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-[15px] font-semibold text-[#172b4d]">Peralatan yang sedang dibawa petugas</h2>
                <p className="mt-1 text-[11px] text-[#64748b]">Barang inventaris tetap masuk dalam total stok. Pengembalian dicatat dari bagian ini.</p>
              </div>
              <button type="button" onClick={() => void muatPenempatan()} disabled={memuatPenempatan} className="flex h-[36px] items-center gap-2 rounded-[8px] border border-[#dce4ee] bg-white px-3 text-[12px] text-[#1769e0] disabled:opacity-50">
                <RefreshCw size={14} className={memuatPenempatan ? "animate-spin" : ""} /> Muat ulang penempatan
              </button>
            </div>

            {memuatPenempatan ? (
              <div className="flex min-h-[80px] items-center justify-center gap-2 text-[12px] text-[#64748b]"><LoaderCircle size={15} className="animate-spin" /> Memuat penempatan...</div>
            ) : penempatanAktif.length === 0 ? (
              <p className="rounded-[8px] bg-[#f8fafc] p-4 text-center text-[12px] text-[#94a3b8]">Tidak ada peralatan yang sedang dibawa petugas.</p>
            ) : (
              <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
                {penempatanAktif.map((penempatan) => {
                  const jumlahAktif = Number(penempatan.jumlah_aktif ?? (Number(penempatan.jumlah) - Number(penempatan.jumlah_dikembalikan) - Number(penempatan.jumlah_rusak) - Number(penempatan.jumlah_hilang)));
                  return (
                    <div key={penempatan.id} className="rounded-[9px] border border-[#dce4ee] p-3">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-[12px] font-semibold text-[#172b4d]">{penempatan.barang?.nama_barang ?? `Barang ID ${penempatan.barang_id}`}</p>
                          <p className="mt-1 text-[10px] text-[#64748b]">{penempatan.barang?.kode_barang ?? "-"} · Penanggung jawab: {penempatan.penanggung_jawab?.name ?? "-"}</p>
                          <p className="mt-1 text-[11px] text-[#1769e0]">Masih dibawa: {formatJumlah(jumlahAktif)} {penempatan.barang?.satuan_dasar ?? penempatan.barang?.satuan ?? "unit"}</p>
                          {(Number(penempatan.jumlah_rusak) > 0 || Number(penempatan.jumlah_hilang) > 0) && (
                            <p className="mt-1 text-[10px] text-[#b45309]">Rusak: {formatJumlah(Number(penempatan.jumlah_rusak))} · Hilang: {formatJumlah(Number(penempatan.jumlah_hilang))}</p>
                          )}
                        </div>
                        <button type="button" onClick={() => { setPenempatanDipilih(penempatan); setJumlahKembali("1"); setSerialKembali([]); setKeteranganKembali(""); }} className="shrink-0 rounded-[7px] border border-[#1769e0] px-3 py-2 text-[11px] text-[#1769e0] hover:bg-[#eaf2ff]">Kembalikan</button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      </div>

      {/* Modal pengembalian inventaris */}
      {penempatanDipilih && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#172b4d]/40 p-4" onClick={() => !menyimpanPengembalian && setPenempatanDipilih(null)} role="dialog" aria-modal="true" aria-label="Pengembalian inventaris">
          <div className="w-full max-w-[520px] rounded-[12px] bg-white p-[22px] shadow-xl" onClick={(event) => event.stopPropagation()}>
            <div className="mb-4 flex items-center justify-between gap-3">
              <div>
                <h3 className="text-[16px] font-semibold text-[#172b4d]">Pengembalian peralatan</h3>
                <p className="mt-1 text-[11px] text-[#64748b]">{penempatanDipilih.barang?.nama_barang ?? "Barang"} · {penempatanDipilih.penanggung_jawab?.name ?? "Petugas"}</p>
              </div>
              <button type="button" onClick={() => setPenempatanDipilih(null)} disabled={menyimpanPengembalian} className="flex size-8 items-center justify-center rounded-md hover:bg-[#f3f6fa]"><X size={17} /></button>
            </div>

            {penempatanDipilih.barang?.has_serial_number ? (
              <div className="flex flex-col gap-2">
                <label className="text-[12px] text-[#172b4d]">Pilih nomor seri yang dikembalikan *</label>
                <select multiple size={5} value={serialKembali} onChange={(event) => setSerialKembali(Array.from(event.currentTarget.selectedOptions, (option) => option.value))} className="w-full rounded-[8px] border border-[#dce4ee] bg-white p-2 text-[12px] text-[#172b4d]">
                  {(penempatanDipilih.serials ?? []).filter((serial) => serial.status === "dibawa").map((serial) => <option key={serial.id} value={serial.nomor_seri}>{serial.nomor_seri}</option>)}
                </select>
                <p className="text-[10px] text-[#64748b]">Jumlah pengembalian mengikuti nomor seri yang dipilih: {serialKembali.length} unit.</p>
              </div>
            ) : (
              <div className="flex flex-col gap-2">
                <label className="text-[12px] text-[#172b4d]">Jumlah yang dikembalikan *</label>
                <input type="number" min="0.001" max={Number(penempatanDipilih.jumlah_aktif)} step="0.001" value={jumlahKembali} onChange={(event) => setJumlahKembali(event.target.value)} className="h-[42px] w-full rounded-[8px] border border-[#dce4ee] px-3 text-[14px] outline-none focus:border-[#1769e0]" />
                <p className="text-[10px] text-[#64748b]">Maksimal {formatJumlah(Number(penempatanDipilih.jumlah_aktif))} {penempatanDipilih.barang?.satuan_dasar ?? penempatanDipilih.barang?.satuan ?? "unit"}.</p>
              </div>
            )}

            <div className="mt-4 flex flex-col gap-2">
              <label className="text-[12px] text-[#172b4d]">Keterangan (opsional)</label>
              <textarea value={keteranganKembali} onChange={(event) => setKeteranganKembali(event.target.value)} rows={3} className="w-full resize-y rounded-[8px] border border-[#dce4ee] p-3 text-[12px] outline-none focus:border-[#1769e0]" placeholder="Catatan pengembalian peralatan..." />
            </div>

            <div className="mt-5 flex justify-end gap-2">
              <button type="button" onClick={() => setPenempatanDipilih(null)} disabled={menyimpanPengembalian} className="h-[38px] rounded-[8px] border border-[#dce4ee] px-4 text-[12px] text-[#64748b]">Batal</button>
              <button type="button" disabled={menyimpanPengembalian} onClick={() => void simpanPengembalian()} className="flex h-[38px] items-center gap-2 rounded-[8px] bg-[#1769e0] px-4 text-[12px] text-white disabled:opacity-60">
                {menyimpanPengembalian ? <LoaderCircle size={14} className="animate-spin" /> : <PackageCheck size={14} />}
                {menyimpanPengembalian ? "Menyimpan..." : "Simpan pengembalian"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal detail transaksi */}
      {detailTerpilih && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#172b4d]/40 p-4"
          onClick={() => setDetailTerpilih(null)}
          role="dialog"
          aria-modal="true"
          aria-label="Detail transaksi barang keluar"
        >
          <div
            className="max-h-[85vh] w-full max-w-[560px] overflow-auto rounded-[12px] bg-white p-[22px] shadow-xl"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="mb-[18px] flex items-center justify-between gap-3">
              <div>
                <p className="text-[17px] font-medium text-[#172b4d]">Detail barang keluar</p>
                <p className="mt-[3px] text-[11px] text-[#64748b]">{detailTerpilih.nomor} · {detailTerpilih.tanggal}</p>
              </div>
              <button
                type="button"
                onClick={() => setDetailTerpilih(null)}
                aria-label="Tutup detail"
                className="flex size-[30px] items-center justify-center rounded-[6px] hover:bg-[#f3f6fa]"
              >
                <X size={18} className="text-[#64748b]" />
              </button>
            </div>

            <div className="grid grid-cols-1 gap-[12px] sm:grid-cols-2">
              {[
                ["Klaster lokasi", detailTerpilih.klaster],
                ["Unit Penerima/OPD", detailTerpilih.pihak],
                ["Gedung/Lantai", detailTerpilih.gedungLantai || "-"],
                ["Nama Penerima", detailTerpilih.penerima],
                ["Nama barang", detailTerpilih.namaBarang],
                ["Jumlah", detailTerpilih.jumlah],
                ["Keterangan", detailTerpilih.keterangan],
              ].map(([label, value]) => (
                <div key={label} className="min-w-0 rounded-[8px] bg-[#f8fafc] p-[11px]">
                  <p className="mb-[4px] text-[10px] uppercase text-[#64748b]">{label}</p>
                  <p className="break-words text-[13px] text-[#172b4d]">{value || "-"}</p>
                </div>
              ))}
            </div>

            <div className="mt-[18px]">
              <p className="mb-[8px] text-[12px] font-medium text-[#172b4d]">Foto dokumentasi</p>
              {detailTerpilih.fotoUrl ? (
                <a href={detailTerpilih.fotoUrl} target="_blank" rel="noreferrer" className="inline-block">
                  <img
                    src={detailTerpilih.fotoUrl}
                    alt={`Foto dokumentasi ${detailTerpilih.nomor}`}
                    className="max-h-[320px] max-w-full rounded-[8px] border border-[#dce4ee] object-contain"
                  />
                  <span className="mt-[6px] block text-[11px] text-[#1769e0] hover:underline">Buka foto ukuran penuh</span>
                </a>
              ) : (
                <p className="rounded-[8px] bg-[#f8fafc] p-[12px] text-[12px] text-[#94a3b8]">Tidak ada foto dokumentasi pada transaksi ini.</p>
              )}
            </div>

            <div className="mt-[20px] flex justify-end">
              <button
                type="button"
                onClick={() => setDetailTerpilih(null)}
                className="h-[38px] rounded-[8px] border border-[#1769e0] bg-[#1769e0] px-[16px] text-[13px] text-white hover:bg-[#0e4fab]"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}


      {/* Notifikasi */}
      {toast && (
        <div
          role="status"
          className="fixed bottom-[24px] right-[24px] z-50 max-w-[420px] rounded-[10px] bg-[#172b4d] px-[16px] py-[12px] shadow-lg"
        >
          <p className="text-[13px] leading-[1.5] text-white">
            {toast}
          </p>
        </div>
      )}
    </div>
  );
}
