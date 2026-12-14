import { useEffect, useState, type ReactNode } from "react";
import {
  ChevronLeft,
  Pencil,
  Archive,
  PackageSearch,
  Warehouse,
  CircleAlert,
  CircleCheck,
  History,
} from "lucide-react";
import Sidebar from "../Components/Sidebar";
import { useAuth } from "../auth";
import { apiRequest } from "../api";
import { useNotification } from "../Components/Notification";

const HASH_MASTER = "master";
const KEY_TERPILIH = "simpera-barang-terpilih";

interface DataBarang {
  id: string;
  kode: string;
  nama: string;
  kategori: string;
  kategoriId: string;
  satuan: string;
  satuanPembelian: string;
  hasSerialNumber: boolean;
  lokasi: string;
  stok: number;
  minimum: number;
  deskripsi: string;
  aktif: boolean;
  jenisBarang: "habis_pakai" | "inventaris";
  stokDibawa: number;
  stokGudang: number;
  stokRusak: number;
  stokHilang: number;
  totalUnitTercatat: number;
  penempatans: Array<{
    id: number;
    jumlah: number | string;
    jumlah_aktif: number | string;
    status: string;
    keterangan?: string | null;
    penanggung_jawab?: { id: number; name: string; username: string } | null;
  }>;
}

type StatusMuat = "memuat" | "siap" | "gagal";

type RiwayatPerubahanKondisi = {
  id: string;
  tanggal: string;
  nomor: string;
  periode: string;
  rusakBaru: number;
  hilangBaru: number;
  saldoRusakAkhir: number;
  saldoHilangAkhir: number;
  keterangan: string;
};

function formatTanggalRiwayat(value: unknown): string {
  if (!value) return "Tanggal tidak tersedia";
  const tanggal = new Date(String(value));
  if (Number.isNaN(tanggal.getTime())) return "Tanggal tidak tersedia";
  return tanggal.toLocaleDateString("id-ID", {
    day: "2-digit", month: "long", year: "numeric",
  });
}

const bukaData = <T,>(raw: unknown): T =>
  (raw && typeof raw === "object" && "data" in raw
    ? (raw as { data: T }).data
    : raw) as T;

function ambil(o: Record<string, unknown>, ...keys: string[]): string {
  for (const key of keys) {
    if (o[key] !== undefined && o[key] !== null) {
      return String(o[key]);
    }
  }
  return "";
}

function formatStok(stok: number, satuan: string) {
  return `${stok} ${satuan || "unit"}`;
}

function kembaliKeMaster() {
  try {
    sessionStorage.removeItem(KEY_TERPILIH);
  } catch {
    // Abaikan jika sessionStorage tidak tersedia.
  }

  window.location.hash = HASH_MASTER;
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function Card({ children }: { children: ReactNode }) {
  return (
    <div className="relative flex w-full shrink-0 flex-col items-start gap-[18px] rounded-[12px] border border-solid border-[#dce4ee] bg-white p-[22px] drop-shadow-[0px_8px_12px_rgba(18,49,79,0.07)]">
      {children}
    </div>
  );
}

function Heading({
  title,
  icon: Icon,
}: {
  title: string;
  icon: typeof PackageSearch;
}) {
  return (
    <div className="flex items-center gap-[10px]">
      <div className="flex size-[34px] items-center justify-center rounded-[8px] bg-[#eaf2ff] text-[#1769e0]">
        <Icon size={16} />
      </div>
      <p className="text-[15px] font-normal not-italic text-[#172b4d]">
        {title}
      </p>
    </div>
  );
}

function Info({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="flex min-w-px flex-[1_0_0] flex-col gap-[4px] font-normal not-italic leading-[normal]">
      <p className="text-[11px] text-[#64748b]">{label}</p>
      <p className="break-words text-[14px] text-[#172b4d]">{value}</p>
    </div>
  );
}

function Row({ children }: { children: ReactNode }) {
  return <div className="flex w-full items-start gap-[16px]">{children}</div>;
}

export default function DetailBarangScreen() {
  const { user } = useAuth();
  const { success, error } = useNotification();
  const isAdmin = String(user?.role ?? "").toLowerCase() === "admin";

  const [barang, setBarang] = useState<DataBarang | null>(null);
  const [status, setStatus] = useState<StatusMuat>("memuat");
  const [pesanError, setPesanError] = useState("");
  const [konfirmasi, setKonfirmasi] = useState(false);
  const [mengarsipkan, setMengarsipkan] = useState(false);
  const [riwayatKondisi, setRiwayatKondisi] = useState<RiwayatPerubahanKondisi[]>([]);
  const [gagalMuatRiwayat, setGagalMuatRiwayat] = useState(false);

  useEffect(() => {
    let batal = false;

    async function muatBarang() {
      setStatus("memuat");
      setPesanError("");

      let kodeTerpilih: string | null = null;
      try {
        kodeTerpilih = sessionStorage.getItem(KEY_TERPILIH);
      } catch {
        // Abaikan jika sessionStorage tidak tersedia.
      }

      if (!kodeTerpilih) {
        if (!batal) {
          setBarang(null);
          setStatus("gagal");
          setPesanError(
            "Barang belum dipilih. Kembali ke Master Barang dan pilih Detail.",
          );
        }
        return;
      }

      try {
        // Endpoint index mendukung pencarian kode barang. Ambil ID dari hasil
        // pencarian, lalu gunakan endpoint show untuk memuat detail dan serial.
        const rawDaftar = await apiRequest<unknown>(
          `/barang?search=${encodeURIComponent(kodeTerpilih)}`,
        );
        const daftar = bukaData<unknown>(rawDaftar);
        const ringkas = Array.isArray(daftar) ? daftar : [];
        const terpilih = ringkas.find(
          (value) =>
            value &&
            typeof value === "object" &&
            (value as Record<string, unknown>).kode_barang === kodeTerpilih,
        ) as Record<string, unknown> | undefined;

        if (!terpilih?.id) {
          throw new Error("Barang tidak ditemukan pada data backend.");
        }

        const rawDetail = await apiRequest<unknown>(
          `/barang/${encodeURIComponent(String(terpilih.id))}`,
        );
        const item = bukaData<Record<string, unknown>>(rawDetail);

        const kategoriRelasi =
          item.kategori_barang && typeof item.kategori_barang === "object"
            ? (item.kategori_barang as Record<string, unknown>)
            : {};

        const namaKategori =
          typeof kategoriRelasi.nama_kategori === "string"
            ? kategoriRelasi.nama_kategori
            : "Kategori sudah tidak tersedia";

        const dataBarang: DataBarang = {
          id: String(item.id),
          kode: String(item.kode_barang ?? ""),
          nama: String(item.nama_barang ?? ""),
          kategori: namaKategori,
          kategoriId: item.kategori_barang_id == null
            ? ""
            : String(item.kategori_barang_id),
          satuan: String(item.satuan_dasar ?? item.satuan ?? "Unit"),
          satuanPembelian: String(
            item.satuan_pembelian ?? item.satuan_dasar ?? item.satuan ?? "Unit",
          ),
          hasSerialNumber: item.has_serial_number === true || item.has_serial_number === 1,
          lokasi: String(item.lokasi ?? "Tempat Penyimpanan"),
          stok: Number(item.stok ?? 0),
          minimum: Number(item.stok_minimum ?? 0),
          deskripsi: String(item.deskripsi ?? ""),
          aktif: item.aktif === true || item.aktif === 1,
          jenisBarang: item.jenis_barang === "inventaris" ? "inventaris" : "habis_pakai",
          stokDibawa: Number(item.stok_dibawa ?? 0),
          stokGudang: Number(item.stok_di_gudang ?? item.stok ?? 0),
          stokRusak: Number(item.stok_rusak ?? 0),
          stokHilang: Number(item.stok_hilang ?? 0),
          totalUnitTercatat: Number(
            item.total_unit_tercatat ??
            (Number(item.stok ?? 0) + Number(item.stok_rusak ?? 0) + Number(item.stok_hilang ?? 0)),
          ),
          penempatans: Array.isArray(item.penempatans)
            ? (item.penempatans as Array<Record<string, unknown>>).map((entry) => {
                const pj = entry.penanggung_jawab && typeof entry.penanggung_jawab === "object"
                  ? entry.penanggung_jawab as Record<string, unknown>
                  : null;
                return {
                  id: Number(entry.id),
                  jumlah: (entry.jumlah ?? 0) as number | string,
                  jumlah_aktif: (entry.jumlah_aktif ?? 0) as number | string,
                  status: String(entry.status ?? ""),
                  keterangan: typeof entry.keterangan === "string" ? entry.keterangan : null,
                  penanggung_jawab: pj ? {
                    id: Number(pj.id),
                    name: String(pj.name ?? ""),
                    username: String(pj.username ?? ""),
                  } : null,
                };
              })
            : [],
        };

        // Riwayat kondisi dibaca dari detail setiap periode Stok Opname.
        // Kegagalan endpoint riwayat tidak boleh membuat Detail Barang gagal dibuka.
        let riwayat: RiwayatPerubahanKondisi[] = [];
        try {
          const rawRiwayat = await apiRequest<unknown>("/stok-opname/riwayat");
          const daftarPeriode = bukaData<unknown>(rawRiwayat);
          if (Array.isArray(daftarPeriode)) {
            riwayat = daftarPeriode.flatMap((periodeRaw, index) => {
              if (!periodeRaw || typeof periodeRaw !== "object") return [];
              const periode = periodeRaw as Record<string, unknown>;
              const details = Array.isArray(periode.details) ? periode.details : [];
              return details.flatMap((detailRaw, detailIndex) => {
                if (!detailRaw || typeof detailRaw !== "object") return [];
                const detail = detailRaw as Record<string, unknown>;
                if (Number(detail.barang_id) !== Number(item.id)) return [];

                const rusakAwal = Number(detail.stok_rusak_sistem ?? 0);
                const hilangAwal = Number(detail.stok_hilang_sistem ?? 0);
                const rusakAkhir = Number(detail.stok_rusak ?? rusakAwal);
                const hilangAkhir = Number(detail.stok_hilang ?? hilangAwal);
                const rusakBaru = Number(
                  detail.stok_rusak_baru ?? Math.max(0, rusakAkhir - rusakAwal),
                );
                const hilangBaru = Number(
                  detail.stok_hilang_baru ?? Math.max(0, hilangAkhir - hilangAwal),
                );

                // Tampilkan hanya periode yang benar-benar mencatat perubahan kondisi.
                if (rusakBaru <= 0 && hilangBaru <= 0) return [];

                return [{
                  id: String(detail.id ?? `${periode.id ?? index}-${detailIndex}`),
                  tanggal: formatTanggalRiwayat(periode.selesai_pada ?? periode.dimulai_pada ?? detail.created_at),
                  nomor: String(periode.nomor ?? "-"),
                  periode: String(periode.nama ?? "Periode Stok Opname"),
                  rusakBaru,
                  hilangBaru,
                  saldoRusakAkhir: rusakAkhir,
                  saldoHilangAkhir: hilangAkhir,
                  keterangan: String(detail.keterangan ?? "-"),
                }];
              });
            }).sort((a, b) => b.id.localeCompare(a.id));
          }
        } catch {
          setGagalMuatRiwayat(true);
        }

        if (!batal) {
          setBarang(dataBarang);
          setRiwayatKondisi(riwayat);
          setStatus("siap");
        }
      } catch (err) {
        if (batal) return;
        setBarang(null);
        setStatus("gagal");
        setPesanError(
          err instanceof Error
            ? err.message
            : "Data barang gagal dimuat. Periksa koneksi backend.",
        );
      }
    }

    void muatBarang();
    return () => {
      batal = true;
    };
  }, []);

  useEffect(() => {
    if (!konfirmasi) return;

    const esc = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !mengarsipkan) setKonfirmasi(false);
    };

    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [konfirmasi, mengarsipkan]);

  const edit = () => {
    if (!barang || !isAdmin || !barang.aktif) return;

    try {
      sessionStorage.setItem(KEY_TERPILIH, barang.kode);
    } catch {
      error("Pilihan barang tidak dapat disimpan. Silakan coba kembali.");
      return;
    }

    window.location.hash = "form";
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const arsipkan = async () => {
    if (!barang || !isAdmin || !barang.aktif || mengarsipkan) return;

    setMengarsipkan(true);
    try {
      // Endpoint DELETE pada backend SIMPERANET menjalankan arsip/nonaktif,
      // bukan menghapus data barang secara permanen.
      await apiRequest(
        `/barang/${encodeURIComponent(barang.id)}`,
        { method: "DELETE" },
      );

      setKonfirmasi(false);
      success(`Barang "${barang.nama}" berhasil diarsipkan.`);
      kembaliKeMaster();
    } catch {
      error("Barang gagal diarsipkan. Silakan coba kembali.");
      setMengarsipkan(false);
    }
  };

  const satuanTampil = barang?.satuan
    ? barang.satuan.charAt(0).toUpperCase() + barang.satuan.slice(1)
    : "-";

  const lokasi = barang?.lokasi || "";
  const [gudang, rak] = lokasi.split(" · ");
  const menipis = !!barang && barang.stok <= barang.minimum;
  const penempatanAktifPerPetugas: Array<{ nama: string; username: string; jumlah: number }> = barang
    ? (Object.values(
        barang.penempatans
          .filter((item) => item.status === "aktif" && Number(item.jumlah_aktif) > 0)
          .reduce<Record<string, { nama: string; username: string; jumlah: number }>>((hasil, item) => {
            const idPetugas = String(item.penanggung_jawab?.id ?? "tanpa-id");
            if (!hasil[idPetugas]) {
              hasil[idPetugas] = {
                nama: item.penanggung_jawab?.name ?? "Pengguna tidak tersedia",
                username: item.penanggung_jawab?.username ?? "-",
                jumlah: 0,
              };
            }
            hasil[idPetugas].jumlah += Number(item.jumlah_aktif ?? 0);
            return hasil;
          }, {}),
      ) as Array<{ nama: string; username: string; jumlah: number }>)
    : [];

  return (
    <div className="relative flex size-full items-start bg-[#f3f6fa]">
      <Sidebar active="Master Barang" />

      <div className="relative flex min-h-[1040px] min-w-px flex-[1_0_0] flex-col items-start overflow-clip">
        <div className="flex h-[76px] w-full shrink-0 items-center justify-between overflow-clip whitespace-nowrap border-b border-solid border-[#dce4ee] bg-white px-[32px] not-italic leading-[normal]">
          <p className="shrink-0 text-[16px] font-bold text-[#172b4d]">
            Sistem Persediaan Infrastruktur TIK
          </p>
          <p className="shrink-0 text-[12px] font-normal text-[#64748b]">
            {user?.nama} · {user?.role}
          </p>
        </div>

        <div className="flex w-full shrink-0 flex-col items-start gap-[24px] overflow-clip p-[32px]">
          <div className="flex w-full shrink-0 items-center justify-between gap-[16px] font-normal not-italic">
            <div className="flex min-w-px flex-[1_0_0] flex-col gap-[5px] leading-[normal]">
              <p className="text-[26px] text-[#172b4d]">Detail Barang</p>
              <p className="text-[14px] text-[#64748b]">
                Lihat informasi lengkap dan kelola data barang.
              </p>
            </div>

            <div className="flex shrink-0 items-center gap-[9px]">
              <button
                type="button"
                onClick={kembaliKeMaster}
                className="flex h-[40px] cursor-pointer items-center justify-center gap-[8px] rounded-[8px] border border-solid border-[#dce4ee] bg-white px-[15px] text-[#64748b] hover:bg-[#f8fafc]"
              >
                <ChevronLeft size={16} />
                <span className="whitespace-nowrap text-[14px]">Kembali</span>
              </button>

              {barang && isAdmin && barang.aktif && (
                <>
                  <button
                    type="button"
                    onClick={edit}
                    className="flex h-[40px] cursor-pointer items-center justify-center gap-[8px] rounded-[8px] border border-solid border-[#1769e0] bg-[#1769e0] px-[15px] text-white hover:bg-[#0e4fab]"
                  >
                    <Pencil size={16} />
                    <span className="whitespace-nowrap text-[14px]">Edit</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setKonfirmasi(true)}
                    className="flex h-[40px] cursor-pointer items-center justify-center gap-[8px] rounded-[8px] border border-solid border-[#c2413a] bg-white px-[15px] text-[#c2413a] hover:bg-[#fef0ef]"
                  >
                    <Archive size={16} />
                    <span className="whitespace-nowrap text-[14px]">
                      Arsipkan
                    </span>
                  </button>
                </>
              )}
            </div>
          </div>

          {status === "memuat" ? (
            <Card>
              <p className="text-[14px] text-[#172b4d]">
                Memuat detail barang dari server...
              </p>
            </Card>
          ) : !barang ? (
            <Card>
              <p className="text-[14px] font-normal text-[#172b4d]">
                Barang tidak ditemukan.
              </p>
              <p className="text-[12px] text-[#64748b]">
                {pesanError ||
                  "Kembali ke Master Barang dan pilih barang yang ingin dilihat."}
              </p>
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="text-[12px] text-[#1769e0] hover:underline"
              >
                Coba muat ulang
              </button>
            </Card>
          ) : (
            <>
              <Card>
                <div className="flex w-full items-center justify-between gap-[12px] font-normal not-italic">
                  <div className="flex min-w-0 flex-col gap-[4px] leading-[normal]">
                    <p className="text-[11px] text-[#1769e0]">{barang.kode}</p>
                    <p className="break-words text-[20px] text-[#172b4d]">
                      {barang.nama}
                    </p>
                  </div>

                  <div className="flex shrink-0 items-center gap-[8px]">
                    <div
                      className={`flex items-center gap-[5px] rounded-[999px] px-[10px] py-[5px] text-[12px] ${
                        menipis
                          ? "bg-[#fef0ef] text-[#c2413a]"
                          : "bg-[#eaf8ef] text-[#15803d]"
                      }`}
                    >
                      {menipis ? (
                        <CircleAlert size={12} />
                      ) : (
                        <CircleCheck size={12} />
                      )}
                      {menipis ? "Stok menipis" : "Stok tersedia"}
                    </div>

                    <div
                      className={`rounded-[999px] px-[10px] py-[5px] text-[12px] ${
                        barang.aktif
                          ? "bg-[#eaf2ff] text-[#1769e0]"
                          : "bg-[#f1f5f9] text-[#64748b]"
                      }`}
                    >
                      {barang.aktif ? "Aktif" : "Nonaktif"}
                    </div>
                  </div>
                </div>
              </Card>

              <Card>
                <Heading title="Informasi barang" icon={PackageSearch} />
                <Row>
                  <Info label="Kategori" value={barang.kategori} />
                  <Info label="Satuan dasar" value={satuanTampil} />
                  <Info label="Satuan pembelian" value={barang.satuanPembelian} />
                </Row>
                <Row>
                  <Info label="Kode barang" value={barang.kode} />
                  <Info label="Nama barang" value={barang.nama} />
                </Row>
                <Row>
                  <Info label="Nomor seri" value={barang.hasSerialNumber ? "Digunakan" : "Tidak digunakan"} />
                  <Info label="Jenis barang" value={barang.jenisBarang === "inventaris" ? "Inventaris / peralatan" : "Barang habis pakai"} />
                </Row>
                <Row>
                  <Info label="Deskripsi" value={barang.deskripsi || "-"} />
                </Row>
              </Card>

              <Card>
                <Heading title="Ringkasan jumlah barang" icon={Warehouse} />
                <div className="grid w-full grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="rounded-[10px] border border-[#dce4ee] bg-[#f8fafc] p-4">
                    <p className="text-[11px] text-[#64748b]">Total unit tercatat</p>
                    <p className="mt-1 text-[24px] font-semibold text-[#172b4d]">{formatStok(barang.totalUnitTercatat, barang.satuan)}</p>
                    <p className="mt-1 text-[10px] text-[#64748b]">Termasuk unit layak pakai, rusak, dan hilang.</p>
                  </div>
                  <div className="rounded-[10px] border border-[#cfe8d7] bg-[#f0faf3] p-4">
                    <p className="text-[11px] text-[#15803d]">Stok layak pakai</p>
                    <p className="mt-1 text-[24px] font-semibold text-[#166534]">{formatStok(barang.stok, barang.satuan)}</p>
                    <p className="mt-1 text-[10px] text-[#64748b]">Jumlah yang masih dapat digunakan.</p>
                  </div>
                </div>
                <Row>
                  <Info label="Di gudang" value={formatStok(barang.stokGudang, barang.satuan)} />
                  <Info label="Dibawa petugas" value={formatStok(barang.stokDibawa, barang.satuan)} />
                </Row>
                <Row>
                  <Info label="Rusak (saldo saat ini)" value={formatStok(barang.stokRusak, barang.satuan)} />
                  <Info label="Hilang (saldo saat ini)" value={formatStok(barang.stokHilang, barang.satuan)} />
                </Row>
                <Row>
                  <Info label="Stok minimum" value={formatStok(barang.minimum, barang.satuan)} />
                  <Info label="Lokasi penyimpanan" value={`${gudang || "-"}${rak ? ` · ${rak}` : ""}`} />
                </Row>
              </Card>

              {barang.jenisBarang === "inventaris" && (
                <Card>
                  <Heading title="Penempatan pada petugas" icon={PackageSearch} />
                  {penempatanAktifPerPetugas.length === 0 ? (
                    <p className="text-[12px] text-[#64748b]">Tidak ada peralatan yang sedang dibawa petugas.</p>
                  ) : (
                    <div className="flex w-full flex-col gap-[10px]">
                      {penempatanAktifPerPetugas.map((item, index) => (
                        <div key={`${item.username}-${index}`} className="flex w-full flex-wrap items-center justify-between gap-2 rounded-[8px] border border-[#dce4ee] p-3">
                          <div className="min-w-0">
                            <p className="text-[12px] font-medium text-[#172b4d]">{item.nama}</p>
                            <p className="mt-1 text-[10px] text-[#64748b]">{item.username}</p>
                          </div>
                          <p className="text-[12px] font-semibold text-[#1769e0]">{formatStok(item.jumlah, barang.satuan)}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </Card>
              )}

              <Card>
                <Heading title="Riwayat perubahan kondisi" icon={History} />
                <p className="-mt-2 text-[11px] text-[#64748b]">Riwayat penambahan barang rusak dan hilang pada setiap periode Stok Opname. Angka pada ringkasan di atas merupakan saldo terkini.</p>
                {gagalMuatRiwayat ? (
                  <p className="text-[12px] text-[#b45309]">Riwayat kondisi belum dapat dimuat. Coba muat ulang halaman.</p>
                ) : riwayatKondisi.length === 0 ? (
                  <p className="text-[12px] text-[#64748b]">Belum ada penambahan jumlah barang rusak atau hilang yang tercatat pada Stok Opname.</p>
                ) : (
                  <div className="w-full overflow-x-auto">
                    <table className="w-full min-w-[760px] border-collapse text-left text-[11px]">
                      <thead>
                        <tr className="bg-[#f8fafc] text-[#64748b]">
                          <th className="border border-[#dce4ee] px-3 py-2">Tanggal</th>
                          <th className="border border-[#dce4ee] px-3 py-2">Periode</th>
                          <th className="border border-[#dce4ee] px-3 py-2 text-right">Rusak baru</th>
                          <th className="border border-[#dce4ee] px-3 py-2 text-right">Hilang baru</th>
                          <th className="border border-[#dce4ee] px-3 py-2 text-right">Saldo rusak</th>
                          <th className="border border-[#dce4ee] px-3 py-2 text-right">Saldo hilang</th>
                          <th className="border border-[#dce4ee] px-3 py-2">Keterangan</th>
                        </tr>
                      </thead>
                      <tbody>
                        {riwayatKondisi.map((item) => (
                          <tr key={item.id}>
                            <td className="border border-[#dce4ee] px-3 py-2 text-[#64748b]">{item.tanggal}</td>
                            <td className="border border-[#dce4ee] px-3 py-2"><span className="font-medium text-[#1769e0]">{item.nomor}</span><br />{item.periode}</td>
                            <td className="border border-[#dce4ee] px-3 py-2 text-right">{item.rusakBaru > 0 ? `+${formatStok(item.rusakBaru, barang.satuan)}` : "-"}</td>
                            <td className="border border-[#dce4ee] px-3 py-2 text-right">{item.hilangBaru > 0 ? `+${formatStok(item.hilangBaru, barang.satuan)}` : "-"}</td>
                            <td className="border border-[#dce4ee] px-3 py-2 text-right">{formatStok(item.saldoRusakAkhir, barang.satuan)}</td>
                            <td className="border border-[#dce4ee] px-3 py-2 text-right">{formatStok(item.saldoHilangAkhir, barang.satuan)}</td>
                            <td className="border border-[#dce4ee] px-3 py-2">{item.keterangan}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </Card>
            </>
          )}
        </div>
      </div>

      {konfirmasi && barang && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#172b4d]/40 p-4"
          onClick={() => !mengarsipkan && setKonfirmasi(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Konfirmasi arsip barang"
        >
          <div
            className="w-full max-w-[420px] rounded-[12px] bg-white p-[24px] shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <p className="text-[18px] text-[#172b4d]">Arsipkan barang ini?</p>
            <p className="mt-[8px] text-[13px] leading-[1.5] text-[#64748b]">
              Barang "{barang.nama}" akan dinonaktifkan dan tidak dapat
              digunakan untuk transaksi stok baru. Data serta riwayat
              transaksinya tetap tersimpan.
            </p>

            <div className="mt-[20px] flex justify-end gap-[8px]">
              <button
                type="button"
                disabled={mengarsipkan}
                onClick={() => setKonfirmasi(false)}
                className="h-[40px] rounded-[8px] border border-solid border-[#dce4ee] bg-white px-[15px] text-[14px] text-[#64748b] hover:bg-[#f3f6fa] disabled:opacity-60"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={mengarsipkan}
                onClick={() => void arsipkan()}
                className="h-[40px] rounded-[8px] border border-solid border-[#c2413a] bg-[#c2413a] px-[15px] text-[14px] text-white hover:bg-[#a8352f] disabled:opacity-60"
              >
                {mengarsipkan ? "Mengarsipkan..." : "Ya, arsipkan"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
