import { Fragment, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  ClipboardList,
  ClipboardCheck,
  TriangleAlert,
  Gauge,
  Save,
  CheckCheck,
  Printer,
  CircleCheck,
  History,
  ChevronDown,
  Plus,
  Search,
  Loader,
  X,
  type LucideIcon,
} from "lucide-react";
import { useAuth } from "../auth";
import Sidebar from "../Components/Sidebar";
import { apiRequest } from "../api";
/* ------------------------------ Data ------------------------------ */

type JenisBarang = "habis_pakai" | "inventaris";
type StatusSerial = "tersedia" | "keluar" | "dibawa" | "rusak" | "hilang";
type KondisiSerialOpname = "gudang" | "dibawa" | "dikembalikan" | "rusak" | "hilang" | "perlu_rekonsiliasi";

interface ApiBarang {
  id: number;
  kode_barang: string;
  nama_barang: string;
  stok: number | string;
  satuan?: string | null;
  satuan_dasar?: string | null;
  stok_dibawa?: number | string;
  stok_di_gudang?: number | string;
  stok_rusak?: number | string;
  stok_hilang?: number | string;
  jenis_barang?: JenisBarang | null;
  has_serial_number?: boolean;
  kategori_barang?: { nama?: string; nama_kategori?: string; nama_barang?: string } | null;
  kategori?: { nama?: string; nama_kategori?: string } | string | null;
}

interface ApiPenempatan {
  id: number;
  barang_id: number;
  penanggung_jawab_id: number;
  jumlah: number | string;
  jumlah_dikembalikan: number | string;
  jumlah_rusak: number | string;
  jumlah_hilang: number | string;
  jumlah_aktif?: number | string;
  status: "aktif" | "selesai";
  penanggung_jawab?: { id: number; name?: string; username?: string } | null;
}

interface ApiSerial {
  id: number;
  barang_id: number;
  nomor_seri: string;
  status: StatusSerial;
  penempatan_barang_id?: number | null;
}

interface BarisPetugas {
  penanggungJawabId: number;
  nama: string;
  jumlahDiterima: number;
  jumlahDibawaSistem: number;
  jumlahRusakSistem: number;
  jumlahHilangSistem: number;
  jumlahDibawa: string;
  jumlahRusak: string;
  jumlahHilang: string;
}

interface BarisSerial {
  nomorSeri: string;
  statusAsal: StatusSerial;
  kondisi: KondisiSerialOpname;
  penanggungJawabId: number | null;
  namaPenanggungJawab: string | null;
}

interface Katalog {
  id: number;
  nama: string;
  kode: string;
  kategori: string;
  gudang: string;
  sistem: number;
  satuan: string;
  jenisBarang: JenisBarang;
  hasSerialNumber: boolean;
  nomorSeriTersedia: string[];
  serialsLoaded: boolean;
  stokDiGudang: number;
  stokDibawa: number;
  stokRusak: number;
  stokHilang: number;
  stokRusakDiLuarPenempatan: number;
  stokHilangDiLuarPenempatan: number;
  petugas: BarisPetugas[];
  serialInventaris: BarisSerial[];
  detailInventarisLoaded: boolean;
}

interface ApiBarangDetail extends ApiBarang {
  serials?: ApiSerial[];
  penempatans?: ApiPenempatan[];
}

const daftarGudang = ["Gudang Utama"];

interface Baris {
  barangId: number;
  nama: string;
  kode: string;
  kategori: string;
  sistem: number;
  satuan: string;
  jenisBarang: JenisBarang;
  hasSerialNumber: boolean;
  nomorSeriTersedia: string[];
  serialsLoaded: boolean;
  nomorSeriDitemukan: string[];
  fisik: string;
  stokGudangAwal: number;
  stokDibawaAwal: number;
  stokRusakAwal: number;
  stokHilangAwal: number;
  stokGudangFisik: string;
  stokRusakDiLuarPenempatan: string;
  stokHilangDiLuarPenempatan: string;
  petugas: BarisPetugas[];
  serialInventaris: BarisSerial[];
  detailInventarisLoaded: boolean;
  sudahDiperiksa: boolean;
  catatan: string;
}

interface Aktif {
  id: number;
  nomor: string;
  nama: string;
  gudang: string;
  dibuka: string;
  baris: Baris[];
  lastSaved?: string;
}

interface DetailOpname {
  id: number;
  barang_id: number;
  kode_barang: string;
  nama_barang: string;
  stok_sistem: number | string;
  stok_fisik: number | string;
  selisih: number | string;
  total_unit_sistem?: number | string | null;
  total_unit_setelah?: number | string | null;
  stok_rusak_sistem?: number | string | null;
  stok_hilang_sistem?: number | string | null;
  stok_rusak_baru?: number | string | null;
  stok_hilang_baru?: number | string | null;
  stok_gudang_fisik?: number | string | null;
  stok_dibawa?: number | string | null;
  stok_rusak?: number | string | null;
  stok_hilang?: number | string | null;
  rincian_penempatan?: Array<{
    penanggung_jawab_id: number;
    nama_penanggung_jawab?: string | null;
    jumlah_sebelumnya_dibawa?: number | string;
    jumlah_dibawa?: number | string;
    jumlah_dikembalikan_tambahan?: number | string;
    jumlah_rusak_sebelumnya?: number | string;
    jumlah_rusak_baru?: number | string;
    jumlah_rusak?: number | string;
    jumlah_rusak_tambahan?: number | string;
    jumlah_hilang_sebelumnya?: number | string;
    jumlah_hilang_baru?: number | string;
    jumlah_hilang?: number | string;
    jumlah_hilang_tambahan?: number | string;
  }> | null;
  keterangan?: string | null;
  nomor_seri_ditemukan?: string[] | null;
  nomor_seri_tidak_ditemukan?: string[] | null;
}

interface Periode {
  id: number;
  nomor: string;
  periode: string;
  tanggal: string;
  diperiksa: string;
  selisih: number;
  petugas: string;
  gudang: string;
  dimulaiPada?: string | null;
  selesaiPada?: string | null;
  details: DetailOpname[];
}

interface ApiStokOpname {

  id: number;

  nomor: string;

  nama: string;

  gudang?: string;

  user_id?: number | null;

  dimulai_pada?: string | null;

  selesai_pada?: string | null;

  total_barang?: number;

  jumlah_selisih?: number;

  details?: DetailOpname[];

  user?: { nama?: string; name?: string } | null;

  petugas?: string | null;

}

function petakanRiwayat(data: ApiStokOpname[]): Periode[] {

  return data.map((item) => {

    const mulai = item.dimulai_pada ? new Date(item.dimulai_pada) : null;

    const selesai = item.selesai_pada ? new Date(item.selesai_pada) : null;

    const tanggal =

      mulai && selesai && !Number.isNaN(mulai.getTime()) && !Number.isNaN(selesai.getTime())

        ? rentang(mulai, selesai)

        : selesai && !Number.isNaN(selesai.getTime())

          ? tglPendek(selesai)

          : "-";

    return {

      id: item.id,
      nomor: item.nomor,

      periode: item.nama?.replace(/^Opname\s+/i, "") || item.nama || "-",

      tanggal,

      diperiksa: `${Number(item.total_barang ?? item.details?.length ?? 0)} jenis`,

      selisih: Number(item.jumlah_selisih ?? 0),

      petugas: item.user?.nama ?? item.user?.name ?? item.petugas ?? "-",
      gudang: item.gudang ?? "Gudang Utama",
      dimulaiPada: item.dimulai_pada,
      selesaiPada: item.selesai_pada,
      details: item.details ?? [],

    };

  });

}

function buatBaris(gudang: string, sumber: Katalog[]): Baris[] {
  return sumber.filter((barang) => barang.gudang === gudang).map((barang) => ({
    barangId: barang.id,
    nama: barang.nama,
    kode: barang.kode,
    kategori: barang.kategori,
    sistem: barang.sistem,
    satuan: barang.satuan,
    jenisBarang: barang.jenisBarang,
    hasSerialNumber: barang.hasSerialNumber,
    nomorSeriTersedia: barang.nomorSeriTersedia,
    serialsLoaded: barang.serialsLoaded,
    nomorSeriDitemukan: [],
    fisik: "",
    stokGudangAwal: barang.stokDiGudang,
    stokDibawaAwal: barang.stokDibawa,
    stokRusakAwal: barang.stokRusak,
    stokHilangAwal: barang.stokHilang,
    stokGudangFisik: String(barang.stokDiGudang),
    // Kolom ini mencatat kejadian baru pada periode berjalan, bukan saldo lama.
    stokRusakDiLuarPenempatan: "0",
    stokHilangDiLuarPenempatan: "0",
    petugas: barang.petugas.map((item) => ({
      ...item,
      jumlahRusak: "0",
      jumlahHilang: "0",
    })),
    serialInventaris: barang.serialInventaris.map((item) => ({ ...item })),
    detailInventarisLoaded: barang.detailInventarisLoaded,
    sudahDiperiksa: false,
    catatan: "",
  }));
}

const DRAF_KEY = "simpera-opname-aktif-v2";

function bacaDraf(): Aktif | null {

  try {

    const raw = localStorage.getItem(DRAF_KEY);

    if (!raw) return null;

    const parsed = JSON.parse(raw) as Aktif;

    if (!Array.isArray(parsed.baris) || !parsed.baris.every((b) => Number.isInteger(b.barangId))) {

      return null;

    }

    return parsed;

  } catch {

    return null;

  }

}

const opsiHasil = ["Belum dihitung", "Sesuai", "Selisih stok", "Perubahan kondisi/lokasi"];

/* ------------------------------ Util ------------------------------ */

const TZ = "Asia/Makassar";

function formatAngka(value: number | string): string {
  const angka = Number(value);

  if (!Number.isFinite(angka)) return "0";

  return new Intl.NumberFormat("id-ID", {
    maximumFractionDigits: 3,
  }).format(angka);
}

const tglPanjang = (d: Date) =>

  d.toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric", timeZone: TZ });

const tglPendek = (d: Date) =>

  d.toLocaleDateString("id-ID", { day: "2-digit", month: "short", year: "numeric", timeZone: TZ });

const jam = (d: Date) =>

  d.toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit", timeZone: TZ }) + " WITA";

function rentang(a: Date, b: Date) {

  const sama =

    a.getMonth() === b.getMonth() && a.getFullYear() === b.getFullYear();

  if (sama) {

    const dd = (x: Date) => String(x.getDate()).padStart(2, "0");

    return `${dd(a)}–${dd(b)} ${tglPendek(b).slice(3)}`;

  }

  return `${tglPendek(a)} – ${tglPendek(b)}`;

}

type Hasil = "belum" | "sesuai" | "selisih" | "perubahan";

const jumlahFisikBaris = (b: Baris): number | null => {
  if (b.jenisBarang === "inventaris") {
    if (!b.detailInventarisLoaded || !b.sudahDiperiksa) return null;
    if (b.hasSerialNumber) {
      return b.serialInventaris.filter((serial) => ["gudang", "dibawa", "dikembalikan"].includes(serial.kondisi)).length;
    }
    if (b.stokGudangFisik.trim() === "") return null;
    return Number(b.stokGudangFisik) + b.petugas.reduce((total, item) => total + Number(item.jumlahDibawa || 0), 0);
  }
  return b.hasSerialNumber ? (b.serialsLoaded ? b.nomorSeriDitemukan.length : null) : b.fisik === "" ? null : Number(b.fisik);
};

const hampirSama = (a: number, b: number) => Math.abs(Math.round(a * 1000) / 1000 - Math.round(b * 1000) / 1000) < 0.0001;

const hasilDari = (b: Baris): Hasil => {
  const fisik = jumlahFisikBaris(b);
  if (fisik === null) return "belum";
  if (!hampirSama(fisik, b.sistem)) return "selisih";

  if (b.jenisBarang === "inventaris") {
    if (b.hasSerialNumber) {
      const statusAwal = (status: StatusSerial): KondisiSerialOpname => status === "tersedia"
        ? "gudang"
        : status === "dibawa"
          ? "dibawa"
          : status === "rusak"
            ? "rusak"
            : status === "hilang"
              ? "hilang"
              : "perlu_rekonsiliasi";
      if (b.serialInventaris.some((serial) => serial.kondisi !== statusAwal(serial.statusAsal))) return "perubahan";
    } else {
      const dibawa = b.petugas.reduce((total, item) => total + Number(item.jumlahDibawa || 0), 0);
      const rusakBaru = Number(b.stokRusakDiLuarPenempatan || 0)
        + b.petugas.reduce((total, item) => total + Number(item.jumlahRusak || 0), 0);
      const hilangBaru = Number(b.stokHilangDiLuarPenempatan || 0)
        + b.petugas.reduce((total, item) => total + Number(item.jumlahHilang || 0), 0);
      if (
        !hampirSama(Number(b.stokGudangFisik), b.stokGudangAwal)
        || !hampirSama(dibawa, b.stokDibawaAwal)
        || rusakBaru > 0.0001
        || hilangBaru > 0.0001
      ) return "perubahan";
    }
  }
  return "sesuai";
};

const labelHasil: Record<Hasil, string> = {
  belum: "Belum dihitung",
  sesuai: "Sesuai",
  selisih: "Selisih stok",
  perubahan: "Perubahan kondisi/lokasi",
};

const esc = (v: string) =>

  v.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const KOP_BADUNG = "data:image/png;base64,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";

function cetakLaporanOpname(p: Periode) {
  const tanggal = p.selesaiPada ? tglPanjang(new Date(p.selesaiPada)) : p.tanggal;
  const html = `<!doctype html><html lang="id"><head><meta charset="utf-8"><title>Hasil Stok Opname ${esc(p.nomor)}</title>
  <style>
    @page{size:A4 landscape;margin:12mm}
    body{font-family:Arial,Helvetica,sans-serif;color:#172b4d;font-size:10px}
    .kop{display:block;width:100%;height:auto;max-height:none;object-fit:contain;margin:0 auto 14px}
    h1{font-size:16px;text-align:center;margin:8px 0 12px}
    .meta{line-height:1.65;margin:0 0 12px}
    table{width:100%;border-collapse:collapse}
    th,td{border:1px solid #64748b;padding:4px;text-align:left;vertical-align:top;font-size:8px}
    th{background:#f1f5f9;text-align:center}
    td.num{text-align:right;white-space:nowrap}
    tr{page-break-inside:avoid}
    .signature{margin:28px 8px 0 auto;width:260px;text-align:center;page-break-inside:avoid;line-height:1.5}
    .signature .sign-space{height:58px}
    .signature .name-wrap{display:flex;justify-content:space-between;width:210px;margin:0 auto}
    @media print{body{-webkit-print-color-adjust:exact;print-color-adjust:exact}}
  </style></head><body>
    <img class="kop" src="${KOP_BADUNG}" alt="Kop Pemerintah Kabupaten Badung">
    <h1>LAPORAN HASIL STOK OPNAME</h1>
    <p class="meta">
      <b>Nomor Opname:</b> ${esc(p.nomor)} &nbsp; <b>Periode:</b> ${esc(p.periode)}<br>
      <b>Tanggal:</b> ${esc(p.tanggal)} &nbsp; <b>Tanggal selesai:</b> ${esc(tanggal)}<br>
      <b>Gudang:</b> ${esc(p.gudang)} &nbsp; <b>Petugas:</b> ${esc(p.petugas)}
    </p>
    <table><thead><tr><th>No.</th><th>Kode Barang</th><th>Nama Barang</th><th>Stok Layak Pakai Awal</th><th>Saldo Rusak Awal</th><th>Saldo Hilang Awal</th><th>Total Unit Awal</th><th>Stok Layak Pakai Akhir</th><th>Di Gudang</th><th>Dibawa</th><th>Rusak Baru</th><th>Hilang Baru</th><th>Saldo Rusak Akhir</th><th>Saldo Hilang Akhir</th><th>Total Unit Akhir</th><th>Selisih</th><th>Keterangan</th></tr></thead>
    <tbody>${p.details.map((d,i)=>`<tr><td class="num">${i+1}</td><td>${esc(d.kode_barang)}</td><td>${esc(d.nama_barang)}</td><td class="num">${formatAngka(Number(d.stok_sistem))}</td><td class="num">${d.stok_rusak_sistem == null ? "-" : formatAngka(Number(d.stok_rusak_sistem))}</td><td class="num">${d.stok_hilang_sistem == null ? "-" : formatAngka(Number(d.stok_hilang_sistem))}</td><td class="num">${d.total_unit_sistem == null ? "-" : formatAngka(Number(d.total_unit_sistem))}</td><td class="num">${formatAngka(Number(d.stok_fisik))}</td><td class="num">${d.stok_gudang_fisik == null ? "-" : formatAngka(Number(d.stok_gudang_fisik))}</td><td class="num">${d.stok_dibawa == null ? "-" : formatAngka(Number(d.stok_dibawa))}</td><td class="num">${d.stok_rusak_baru == null ? "-" : formatAngka(Number(d.stok_rusak_baru))}</td><td class="num">${d.stok_hilang_baru == null ? "-" : formatAngka(Number(d.stok_hilang_baru))}</td><td class="num">${d.stok_rusak == null ? "-" : formatAngka(Number(d.stok_rusak))}</td><td class="num">${d.stok_hilang == null ? "-" : formatAngka(Number(d.stok_hilang))}</td><td class="num">${d.total_unit_setelah == null ? "-" : formatAngka(Number(d.total_unit_setelah))}</td><td class="num">${formatAngka(Number(d.selisih))}</td><td>${esc(d.keterangan || "-")}</td></tr>`).join("")}</tbody></table>
    <div class="signature">
      <div>Mangupura, ${new Date().toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Makassar" })}</div>
      <b>Bidang TIK</b>
      <div class="sign-space"></div>
      <div class="name-wrap"><span>(</span><span>)</span></div>
    </div>
  </body></html>`;
  const frame=document.createElement("iframe");
  frame.style.cssText="position:fixed;right:0;bottom:0;width:0;height:0;border:0";
  document.body.appendChild(frame);
  const doc=frame.contentDocument; const win=frame.contentWindow;
  if(!doc||!win){frame.remove();return false;}
  doc.open();doc.write(html);doc.close();
  win.addEventListener("afterprint",()=>frame.remove(),{once:true});
  window.setTimeout(()=>{win.focus();win.print();window.setTimeout(()=>frame.remove(),120000);},300);
  return true;
}

/* Cetak lewat iframe tersembunyi: tidak diblokir pop-up dan tidak ikut mencetak halaman */

function cetakLembar(a: Aktif) {
  const html = `<!doctype html><html lang="id"><head><meta charset="utf-8"><title>Lembar ${esc(a.nomor)}</title>
  <style>
    @page{size:A4 landscape;margin:12mm}
    body{font-family:Arial,Helvetica,sans-serif;color:#172b4d;margin:0;font-size:11px}
    .kop{display:block;width:100%;height:auto;max-height:none;object-fit:contain;margin:0 auto 14px}
    h1{font-size:16px;text-align:center;margin:8px 0 12px}
    .meta{line-height:1.6;margin:0 0 14px}
    table{width:100%;border-collapse:collapse}
    th,td{border:1px solid #64748b;padding:7px;text-align:left;vertical-align:middle}
    th{background:#f1f5f9;font-size:10px;text-transform:uppercase}
  </style></head><body>
  <img class="kop" src="${KOP_BADUNG}" alt="Kop Pemerintah Kabupaten Badung">
  <h1>LEMBAR PERHITUNGAN FISIK</h1>
  <p class="meta">${esc(a.nama)} · ${esc(a.nomor)}<br>${esc(a.gudang)} · Dibuka ${esc(tglPanjang(new Date(a.dibuka)))}</p>
  <table><thead><tr><th>No</th><th>Kode</th><th>Nama barang</th><th>Kategori</th><th>Stok sistem</th><th>Baik di gudang</th><th>Dibawa petugas</th><th>Rusak</th><th>Hilang</th><th>Stok layak pakai</th><th>Keterangan</th></tr></thead>
  <tbody>${a.baris.map((b,i)=>`<tr><td>${i+1}</td><td>${esc(b.kode)}</td><td>${esc(b.nama)}</td><td>${esc(b.kategori)}</td><td>${formatAngka(b.sistem)}</td><td>${b.jenisBarang === "inventaris" ? "" : "-"}</td><td>${b.jenisBarang === "inventaris" ? "" : "-"}</td><td>${b.jenisBarang === "inventaris" ? "" : "-"}</td><td>${b.jenisBarang === "inventaris" ? "" : "-"}</td><td>${b.jenisBarang === "inventaris" ? "" : ""}</td><td></td></tr>`).join("")}</tbody></table>
  </body></html>`;
  const iframe=document.createElement("iframe");
  iframe.style.cssText="position:fixed;right:0;bottom:0;width:0;height:0;border:0";
  document.body.appendChild(iframe);
  const doc=iframe.contentDocument; const win=iframe.contentWindow;
  if(!doc||!win){iframe.remove();return false;}
  doc.open();doc.write(html);doc.close();
  win.addEventListener("afterprint",()=>iframe.remove(),{once:true});
  setTimeout(()=>{win.focus();win.print();setTimeout(()=>iframe.remove(),120000);},250);
  return true;
}
/* --------------------------- Komponen kecil --------------------------- */

function StatusBadge({ label, tone }: { label: string; tone: "ok" | "warn" | "none" }) {

  const gaya = {

    ok: { bg: "bg-[#eaf8ef]", teks: "text-[#15803d]", icon: <CircleCheck size={12} /> },

    warn: { bg: "bg-[#fff7e6]", teks: "text-[#b45309]", icon: <TriangleAlert size={12} /> },

    none: { bg: "bg-[#f1f5f9]", teks: "text-[#64748b]", icon: <Loader size={12} /> },

  }[tone];

  return (

    <div

      className={`flex shrink-0 items-center gap-[5px] overflow-clip rounded-[999px] px-[9px] py-[5px] ${gaya.bg}`}

    >

      <div className={`flex size-[12px] shrink-0 items-center justify-center ${gaya.teks}`}>

        {gaya.icon}

      </div>

      <p

        className={`shrink-0 whitespace-nowrap text-[12px] font-normal not-italic leading-[normal] ${gaya.teks}`}

      >

        {label}

      </p>

    </div>

  );

}

interface Ringkasan {

  nilai: string;

  label: string;

  icon: LucideIcon;

  bg: string;

  color: string;

}

function SummaryCard({ r }: { r: Ringkasan }) {

  const Icon = r.icon;

  return (

    <div className="relative flex min-w-px flex-[1_0_0] items-center gap-[11px] overflow-clip rounded-[8px] border border-solid border-[#dce4ee] bg-white p-[15px]">

      <div

        className="flex size-[36px] shrink-0 items-center justify-center overflow-clip rounded-[8px]"

        style={{ backgroundColor: r.bg }}

      >

        <div

          className="flex size-[17px] shrink-0 items-center justify-center"

          style={{ color: r.color }}

        >

          <Icon size={17} />

        </div>

      </div>

      <div className="flex shrink-0 flex-col items-start gap-[2px] overflow-clip whitespace-nowrap font-normal not-italic leading-[normal]">

        <p className="shrink-0 text-[19px] text-[#172b4d]">{r.nilai}</p>

        <p className="shrink-0 text-[10px] text-[#64748b]">{r.label}</p>

      </div>

    </div>

  );

}

function OutlineButton({

  icon: Icon,

  label,

  onClick,

  disabled,

}: {

  icon: LucideIcon;

  label: string;

  onClick?: () => void;

  disabled?: boolean;

}) {

  return (

    <button

      type="button"

      onClick={onClick}

      disabled={disabled}

      className="flex h-[40px] shrink-0 cursor-pointer items-center justify-center gap-[8px] overflow-clip rounded-[8px] border border-solid border-[#dce4ee] bg-white px-[15px] text-[#1769e0] hover:bg-[#f3f6fa] disabled:cursor-not-allowed disabled:opacity-50"

    >

      <Icon size={16} className="shrink-0" />

      <span className="shrink-0 whitespace-nowrap text-[14px] leading-[normal]">

        {label}

      </span>

    </button>

  );

}

function Modal({

  title,

  onClose,

  children,

}: {

  title: string;

  onClose: () => void;

  children: ReactNode;

}) {

  useEffect(() => {

    const h = (e: KeyboardEvent) => e.key === "Escape" && onClose();

    window.addEventListener("keydown", h);

    return () => window.removeEventListener("keydown", h);

  }, [onClose]);

  return (

    <div

      className="fixed inset-0 z-50 flex items-center justify-center bg-[#172b4d]/40 p-4"

      onClick={onClose}

      role="dialog"

      aria-modal="true"

      aria-label={title}

    >

      <div

        className="max-h-[85vh] w-full max-w-[460px] overflow-auto rounded-[12px] bg-white p-[24px] shadow-xl"

        onClick={(e) => e.stopPropagation()}

      >

        <div className="mb-[16px] flex items-center justify-between">

          <p className="text-[18px] text-[#172b4d]">{title}</p>

          <button

            type="button"

            onClick={onClose}

            aria-label="Tutup"

            className="flex size-[28px] items-center justify-center rounded-[6px] hover:bg-[#f3f6fa]"

          >

            <X size={18} className="text-[#64748b]" />

          </button>

        </div>

        {children}

      </div>

    </div>

  );

}

/* Dropdown filter. value "" = semua */

function FilterSelect({

  label,

  value,

  options,

  onChange,

}: {

  label: string;

  value: string;

  options: string[];

  onChange: (v: string) => void;

}) {

  const [buka, setBuka] = useState(false);

  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {

    if (!buka) return;

    const klikLuar = (e: MouseEvent) => {

      if (ref.current && !ref.current.contains(e.target as Node)) setBuka(false);

    };

    const esc = (e: KeyboardEvent) => e.key === "Escape" && setBuka(false);

    document.addEventListener("mousedown", klikLuar);

    document.addEventListener("keydown", esc);

    return () => {

      document.removeEventListener("mousedown", klikLuar);

      document.removeEventListener("keydown", esc);

    };

  }, [buka]);

  const aktif = value !== "";

  const semua = [label, ...options];

  return (

    <div ref={ref} className="relative shrink-0">

      <button

        type="button"

        onClick={() => setBuka((v) => !v)}

        aria-haspopup="listbox"

        aria-expanded={buka}

        className={`flex h-[40px] shrink-0 cursor-pointer items-center gap-[10px] overflow-clip rounded-[8px] border border-solid px-[12px] font-normal not-italic ${

          aktif ? "border-[#1769e0] bg-[#eaf2ff]" : "border-[#dce4ee] bg-white"

        }`}

      >

        <span

          className={`shrink-0 whitespace-nowrap text-[14px] leading-[normal] ${

            aktif ? "text-[#1769e0]" : "text-[#172b4d]"

          }`}

        >

          {aktif ? value : label}

        </span>

        <ChevronDown size={14} className="shrink-0 text-[#64748b]" />

      </button>

      {buka && (

        <div

          role="listbox"

          className="absolute left-0 top-[44px] z-20 w-max min-w-full rounded-[10px] border border-solid border-[#dce4ee] bg-white p-[6px] shadow-lg"

        >

          {semua.map((opsi, i) => {

            const terpilih = i === 0 ? !aktif : value === opsi;

            return (

              <button

                key={opsi}

                type="button"

                role="option"

                aria-selected={terpilih}

                onClick={() => {

                  onChange(i === 0 ? "" : opsi);

                  setBuka(false);

                }}

                className={`flex w-full items-center rounded-[6px] px-[10px] py-[8px] text-left text-[13px] hover:bg-[#f3f6fa] ${

                  terpilih ? "bg-[#eaf2ff] text-[#1769e0]" : "text-[#172b4d]"

                }`}

              >

                {opsi}

              </button>

            );

          })}

        </div>

      )}

    </div>

  );

}

/* ------------------------------ Halaman ------------------------------ */

export default function StokOpnameScreen() {

  const { user } = useAuth();

  const [aktif, setAktif] = useState<Aktif | null>(null);
  const [memuatAktif, setMemuatAktif] = useState(true);
  const [memulai, setMemulai] = useState(false);
  const [menyelesaikan, setMenyelesaikan] = useState(false);

  const [riwayat, setRiwayat] = useState<Periode[]>([]);

  const [detailRiwayat, setDetailRiwayat] = useState<Periode | null>(null);

  const [katalog, setKatalog] = useState<Katalog[]>([]);

  const [memuatBarang, setMemuatBarang] = useState(true);

  const [semuaPeriode, setSemuaPeriode] = useState(false);

  const [cari, setCari] = useState("");

  const [kategori, setKategori] = useState("");

  const [hasil, setHasil] = useState("");

  const [modalMulai, setModalMulai] = useState(false);

  const [namaBaru, setNamaBaru] = useState("");

  const [gudangBaru, setGudangBaru] = useState(daftarGudang[0]);

  const [errNama, setErrNama] = useState("");

  const [konfirmSelesai, setKonfirmSelesai] = useState(false);

  const [errSelesai, setErrSelesai] = useState("");

  const [toast, setToast] = useState("");

  useEffect(() => {

    if (!toast) return;

    const t = setTimeout(() => setToast(""), 3000);

    return () => clearTimeout(t);

  }, [toast]);

  useEffect(() => {

    let aktif = true;

    async function muatBarang() {

      setMemuatBarang(true);

      try {

        const response = await apiRequest<{ data: ApiBarang[] }>("/barang");

        const daftar = (response.data ?? []).map((barang) => {
          const kategoriBarang = barang.kategori_barang ?? barang.kategori;
          const namaKategori = typeof kategoriBarang === "string"
            ? kategoriBarang
            : kategoriBarang?.nama ?? kategoriBarang?.nama_kategori ?? "Tanpa kategori";
          const jenisBarang: JenisBarang = barang.jenis_barang === "inventaris" ? "inventaris" : "habis_pakai";
          return {
            id: barang.id,
            nama: barang.nama_barang,
            kode: barang.kode_barang,
            kategori: namaKategori,
            gudang: "Gudang Utama",
            sistem: Number(barang.stok ?? 0),
            satuan: barang.satuan_dasar || barang.satuan || "Unit",
            jenisBarang,
            hasSerialNumber: Boolean(barang.has_serial_number),
            nomorSeriTersedia: [],
            serialsLoaded: !Boolean(barang.has_serial_number),
            stokDiGudang: Number(barang.stok_di_gudang ?? barang.stok ?? 0),
            stokDibawa: Number(barang.stok_dibawa ?? 0),
            stokRusak: Number(barang.stok_rusak ?? 0),
            stokHilang: Number(barang.stok_hilang ?? 0),
            stokRusakDiLuarPenempatan: Number(barang.stok_rusak ?? 0),
            stokHilangDiLuarPenempatan: Number(barang.stok_hilang ?? 0),
            petugas: [] as BarisPetugas[],
            serialInventaris: [] as BarisSerial[],
            detailInventarisLoaded: jenisBarang !== "inventaris",
          } satisfies Katalog;
        });

        // Detail diperlukan untuk mengambil daftar serial serta penempatan inventaris per petugas.
        const daftarDenganDetail = await Promise.all(daftar.map(async (barang) => {
          if (!barang.hasSerialNumber && barang.jenisBarang !== "inventaris") return barang;
          try {
            const detail = await apiRequest<{ data: ApiBarangDetail }>(`/barang/${barang.id}`);
            const serials = detail.data.serials ?? [];
            const penempatans = detail.data.penempatans ?? [];
            const penempatanById = new Map(penempatans.map((item) => [item.id, item]));
            const kelompok = new Map<number, {
              nama: string;
              jumlahDiterima: number;
              jumlahDibawaSistem: number;
              jumlahRusakSistem: number;
              jumlahHilangSistem: number;
            }>();

            for (const penempatan of penempatans) {
              const id = Number(penempatan.penanggung_jawab_id);
              const item = kelompok.get(id) ?? {
                nama: penempatan.penanggung_jawab?.name || `Petugas #${id}`,
                jumlahDiterima: 0,
                jumlahDibawaSistem: 0,
                jumlahRusakSistem: 0,
                jumlahHilangSistem: 0,
              };
              const aktifPenempatan = Number(penempatan.jumlah_aktif ?? (
                Number(penempatan.jumlah) - Number(penempatan.jumlah_dikembalikan)
                - Number(penempatan.jumlah_rusak) - Number(penempatan.jumlah_hilang)
              ));
              item.jumlahDiterima += Number(penempatan.jumlah ?? 0);
              item.jumlahDibawaSistem += Math.max(0, aktifPenempatan);
              item.jumlahRusakSistem += Number(penempatan.jumlah_rusak ?? 0);
              item.jumlahHilangSistem += Number(penempatan.jumlah_hilang ?? 0);
              kelompok.set(id, item);
            }

            const totalRusakPenempatan = penempatans.reduce((total, item) => total + Number(item.jumlah_rusak ?? 0), 0);
            const totalHilangPenempatan = penempatans.reduce((total, item) => total + Number(item.jumlah_hilang ?? 0), 0);
            const kelompokPetugasAktif = Array.from(kelompok.values()).filter((item) => item.jumlahDibawaSistem > 0.0001);
            const rusakPadaPetugasAktif = kelompokPetugasAktif.reduce((total, item) => total + item.jumlahRusakSistem, 0);
            const hilangPadaPetugasAktif = kelompokPetugasAktif.reduce((total, item) => total + item.jumlahHilangSistem, 0);
            const rusakPadaPenempatanSelesai = Math.max(0, totalRusakPenempatan - rusakPadaPetugasAktif);
            const hilangPadaPenempatanSelesai = Math.max(0, totalHilangPenempatan - hilangPadaPetugasAktif);

            const petugas = Array.from(kelompok.entries())
              .filter(([, item]) => item.jumlahDibawaSistem > 0.0001)
              .map(([id, item]) => ({
                penanggungJawabId: id,
                nama: item.nama,
                jumlahDiterima: Number(item.jumlahDiterima.toFixed(3)),
                jumlahDibawaSistem: Number(item.jumlahDibawaSistem.toFixed(3)),
                jumlahRusakSistem: Number(item.jumlahRusakSistem.toFixed(3)),
                jumlahHilangSistem: Number(item.jumlahHilangSistem.toFixed(3)),
                jumlahDibawa: String(Number(item.jumlahDibawaSistem.toFixed(3))),
                jumlahRusak: "0",
                jumlahHilang: "0",
              }))
              .sort((a, b) => a.nama.localeCompare(b.nama, "id"));
            const serialInventaris: BarisSerial[] = serials.map((serial) => {
              const penempatan = serial.penempatan_barang_id
                ? penempatanById.get(serial.penempatan_barang_id)
                : undefined;
              const kondisi: KondisiSerialOpname = serial.status === "tersedia"
                ? "gudang"
                : serial.status === "dibawa"
                  ? "dibawa"
                  : serial.status === "rusak"
                    ? "rusak"
                    : serial.status === "hilang"
                      ? "hilang"
                      : "perlu_rekonsiliasi";
              return {
                nomorSeri: serial.nomor_seri,
                statusAsal: serial.status,
                kondisi,
                penanggungJawabId: penempatan ? Number(penempatan.penanggung_jawab_id) : null,
                namaPenanggungJawab: penempatan?.penanggung_jawab?.name ?? null,
              };
            });

            const stokRusak = Number(detail.data.stok_rusak ?? barang.stokRusak);
            const stokHilang = Number(detail.data.stok_hilang ?? barang.stokHilang);
            return {
              ...barang,
              stokDiGudang: Number(detail.data.stok_di_gudang ?? barang.stokDiGudang),
              stokDibawa: Number(detail.data.stok_dibawa ?? barang.stokDibawa),
              stokRusak,
              stokHilang,
              // Kerusakan/kehilangan pada penempatan yang sudah tidak aktif tetap harus
              // masuk total global, meskipun petugasnya tidak lagi muncul dalam daftar aktif.
              stokRusakDiLuarPenempatan: Math.max(0, stokRusak - totalRusakPenempatan) + rusakPadaPenempatanSelesai,
              stokHilangDiLuarPenempatan: Math.max(0, stokHilang - totalHilangPenempatan) + hilangPadaPenempatanSelesai,
              petugas,
              serialInventaris,
              nomorSeriTersedia: barang.hasSerialNumber
                ? serials.filter((serial) => serial.status === "tersedia").map((serial) => serial.nomor_seri)
                : [],
              serialsLoaded: true,
              detailInventarisLoaded: true,
            } satisfies Katalog;
          } catch {
            return {
              ...barang,
              serialsLoaded: !barang.hasSerialNumber,
              detailInventarisLoaded: false,
            } satisfies Katalog;
          }
        }));

        if (!aktif) return;

        setKatalog(daftarDenganDetail);
        if (daftarDenganDetail.some((barang) => (barang.hasSerialNumber || barang.jenisBarang === "inventaris") && !barang.detailInventarisLoaded)) {
          setToast("Sebagian daftar nomor seri belum berhasil dimuat. Periksa koneksi atau muat ulang halaman.");
        }

        if (daftar.length === 0) {

          setToast("Belum ada data barang di database. Tambahkan barang terlebih dahulu.");

        }

      } catch (error) {

        if (aktif) {

          setToast(error instanceof Error ? error.message : "Data barang gagal dimuat dari server.");

        }

      } finally {

        if (aktif) setMemuatBarang(false);

      }

    }

    void muatBarang();

    return () => { aktif = false; };

  }, []);

  // Muat riwayat opname dari database setiap halaman dibuka.

  useEffect(() => {

    let masihAktif = true;

    async function muatRiwayat() {

      try {

        const response = await apiRequest<{ data: ApiStokOpname[] }>("/stok-opname/riwayat");

        if (masihAktif) {

          setRiwayat(petakanRiwayat(response.data ?? []));

        }

      } catch (error) {

        if (masihAktif) {

          setToast(

            error instanceof Error

              ? `Riwayat opname gagal dimuat: ${error.message}`

              : "Riwayat opname gagal dimuat dari server.",

          );

        }

      }

    }

    void muatRiwayat();

    return () => { masihAktif = false; };

  }, []);

  // Ambil periode aktif dari database setelah katalog barang selesai dimuat.
  useEffect(() => {
    if (memuatBarang) return;

    let masihAktif = true;

    async function muatOpnameAktif() {
      setMemuatAktif(true);
      try {
        const response = await apiRequest<{ data: ApiStokOpname | null }>(
          `/stok-opname/aktif?gudang=${encodeURIComponent(daftarGudang[0])}`,
        );
        if (!masihAktif) return;

        const dataAktif = response.data;
        if (!dataAktif) {
          setAktif(null);
          try { localStorage.removeItem(DRAF_KEY); } catch { /* Abaikan penyimpanan lokal. */ }
          return;
        }

        const draf = bacaDraf();
        const drafSesuai = draf !== null && draf.id === dataAktif.id;
        const barisDariDatabase = buatBaris(dataAktif.gudang ?? daftarGudang[0], katalog);
        const barisPulih = drafSesuai
          ? barisDariDatabase.map((barang) => {
              const tersimpan = draf.baris.find((item) => item.barangId === barang.barangId);
              if (!tersimpan) return barang;
              return {
                ...barang,
                fisik: tersimpan.fisik ?? barang.fisik,
                catatan: tersimpan.catatan ?? barang.catatan,
                stokGudangFisik: tersimpan.stokGudangFisik ?? barang.stokGudangFisik,
                stokRusakDiLuarPenempatan: tersimpan.stokRusakDiLuarPenempatan ?? barang.stokRusakDiLuarPenempatan,
                stokHilangDiLuarPenempatan: tersimpan.stokHilangDiLuarPenempatan ?? barang.stokHilangDiLuarPenempatan,
                petugas: barang.petugas.map((petugas) => {
                  const lama = tersimpan.petugas?.find((item) => item.penanggungJawabId === petugas.penanggungJawabId);
                  return lama ? {
                    ...petugas,
                    jumlahDibawa: lama.jumlahDibawa ?? petugas.jumlahDibawa,
                    jumlahRusak: lama.jumlahRusak ?? petugas.jumlahRusak,
                    jumlahHilang: lama.jumlahHilang ?? petugas.jumlahHilang,
                  } : petugas;
                }),
                serialInventaris: barang.serialInventaris.map((serial) => {
                  const lama = tersimpan.serialInventaris?.find((item) => item.nomorSeri === serial.nomorSeri);
                  return lama ? { ...serial, kondisi: lama.kondisi ?? serial.kondisi } : serial;
                }),
                nomorSeriDitemukan: Array.isArray(tersimpan.nomorSeriDitemukan)
                  ? tersimpan.nomorSeriDitemukan.filter((serial) => barang.nomorSeriTersedia.includes(serial))
                  : [],
                // Draf lama tidak otomatis dianggap sebagai pemeriksaan fisik yang sudah diverifikasi.
                sudahDiperiksa: false,
              };
            })
          : barisDariDatabase;

        setAktif({
          id: dataAktif.id,
          nomor: dataAktif.nomor,
          nama: dataAktif.nama,
          gudang: dataAktif.gudang ?? daftarGudang[0],
          dibuka: dataAktif.dimulai_pada ?? new Date().toISOString(),
          baris: barisPulih,
          lastSaved: drafSesuai ? draf.lastSaved : undefined,
        });
      } catch (error) {
        if (masihAktif) {
          setToast(error instanceof Error
            ? `Periode opname aktif gagal dimuat: ${error.message}`
            : 'Periode opname aktif gagal dimuat dari server.');
        }
      } finally {
        if (masihAktif) setMemuatAktif(false);
      }
    }

    void muatOpnameAktif();
    return () => { masihAktif = false; };
  }, [memuatBarang, katalog]);

  const baris = aktif?.baris ?? [];

  const opsiKategori = useMemo(

    () => Array.from(new Set(baris.map((b) => b.kategori))).sort(),

    [baris],

  );

  const tampil = useMemo(() => {

    const q = cari.trim().toLowerCase();

    return baris.filter(

      (b) =>

        (q === "" || b.nama.toLowerCase().includes(q) || b.kode.toLowerCase().includes(q)) &&

        (kategori === "" || b.kategori === kategori) &&

        (hasil === "" || labelHasil[hasilDari(b)] === hasil),

    );

  }, [baris, cari, kategori, hasil]);

  const dihitung = baris.filter((b) => b.jenisBarang === "inventaris" ? b.detailInventarisLoaded && b.sudahDiperiksa : b.hasSerialNumber ? b.serialsLoaded : b.fisik !== "").length;

  const adaSelisih = baris.filter((b) => hasilDari(b) === "selisih" || hasilDari(b) === "perubahan").length;

  const sesuai = baris.filter((b) => hasilDari(b) === "sesuai").length;

  const progres = baris.length ? Math.round((dihitung / baris.length) * 100) : 0;

  const ringkasan: Ringkasan[] = [

    { nilai: `${dihitung}/${baris.length}`, label: "Jenis diperiksa", icon: ClipboardList, bg: "#eaf2ff", color: "#1769e0" },

    { nilai: String(sesuai), label: "Stok sesuai", icon: ClipboardCheck, bg: "#eaf8ef", color: "#15803d" },

    { nilai: String(adaSelisih), label: "Ada perubahan", icon: TriangleAlert, bg: "#fff7e6", color: "#b45309" },

    { nilai: `${progres}%`, label: "Progres", icon: Gauge, bg: "#f2ecff", color: "#7c3aed" },

  ];

  const adaFilter = cari.trim() !== "" || kategori !== "" || hasil !== "";

  const resetFilter = () => {

    setCari("");

    setKategori("");

    setHasil("");

  };

  const ubahBaris = (kode: string, patch: Partial<Baris>) => {

    setErrSelesai("");

    setAktif((a) =>

      a ? { ...a, baris: a.baris.map((b) => (b.kode === kode ? { ...b, ...patch } : b)) } : a,

    );

  };

  /* ---- Mulai periode baru ---- */

  const bukaMulai = () => {

    if (aktif) {

      setToast("Selesaikan opname yang sedang berjalan sebelum memulai periode baru.");

      return;

    }

    const sekarang = new Date();

    const bulan = sekarang.toLocaleDateString("id-ID", { month: "long", year: "numeric", timeZone: TZ });

    setNamaBaru(`Opname ${bulan}`);

    setGudangBaru(daftarGudang[0]);

    setErrNama("");

    setModalMulai(true);

  };

  const mulaiPeriode = async () => {
    if (memulai) return;
    if (memuatBarang || memuatAktif) {
      setErrNama("Data masih dimuat. Coba lagi sebentar.");
      return;
    }
    if (katalog.length === 0) {
      setErrNama("Belum ada barang di database untuk diperiksa.");
      return;
    }
    if (!namaBaru.trim()) {
      setErrNama("Nama periode wajib diisi.");
      return;
    }

    setMemulai(true);
    setErrNama("");
    try {
      const response = await apiRequest<{ message?: string; data: ApiStokOpname }>(
        "/stok-opname/mulai",
        {
          method: "POST",
          body: JSON.stringify({ nama: namaBaru.trim(), gudang: gudangBaru }),
        },
      );
      const data = response.data;
      const baru: Aktif = {
        id: data.id,
        nomor: data.nomor,
        nama: data.nama,
        gudang: data.gudang ?? gudangBaru,
        dibuka: data.dimulai_pada ?? new Date().toISOString(),
        baris: buatBaris(data.gudang ?? gudangBaru, katalog),
      };

      setAktif(baru);
      try { localStorage.setItem(DRAF_KEY, JSON.stringify(baru)); } catch { /* Data periode tetap tersimpan di server. */ }
      resetFilter();
      setErrSelesai("");
      setModalMulai(false);
      setToast(response.message ?? `Periode ${baru.nomor} dimulai.`);
    } catch (error) {
      setErrNama(error instanceof Error ? error.message : "Periode stok opname gagal dimulai.");
    } finally {
      setMemulai(false);
    }
  };

  /* ---- Simpan draf ---- */

  const simpanDraf = () => {

    if (!aktif) return;

    const disimpan: Aktif = { ...aktif, lastSaved: jam(new Date()) };

    try {

      localStorage.setItem(DRAF_KEY, JSON.stringify(disimpan));

      setAktif(disimpan);

      setToast(`Draf opname tersimpan pukul ${disimpan.lastSaved}.`);

    } catch {

      setToast("Draf gagal disimpan.");

    }

  };

  /* ---- Selesaikan opname ---- */

  const cekSelesai = () => {

    if (!aktif) return;

    const belum = baris.filter((b) =>
      b.jenisBarang === "inventaris"
        ? !b.detailInventarisLoaded || !b.sudahDiperiksa
        : b.hasSerialNumber ? !b.serialsLoaded : b.fisik === ""
    );

    if (belum.length > 0) {

      setErrSelesai(`Masih ada ${belum.length} barang yang belum dihitung.`);

      return;

    }

    const rincianTidakValid = baris.filter((b) => {
      if (b.jenisBarang !== "inventaris" || b.hasSerialNumber) return false;
      const gudang = Number(b.stokGudangFisik);
      const rusakBaruGudang = Number(b.stokRusakDiLuarPenempatan);
      const hilangBaruGudang = Number(b.stokHilangDiLuarPenempatan);
      if (
        b.stokGudangFisik.trim() === "" || b.stokRusakDiLuarPenempatan.trim() === "" || b.stokHilangDiLuarPenempatan.trim() === ""
        || !Number.isFinite(gudang) || !Number.isFinite(rusakBaruGudang) || !Number.isFinite(hilangBaruGudang)
        || gudang < 0 || rusakBaruGudang < 0 || hilangBaruGudang < 0
      ) return true;
      return b.petugas.some((petugas) => {
        const dibawa = Number(petugas.jumlahDibawa);
        const rusakBaru = Number(petugas.jumlahRusak);
        const hilangBaru = Number(petugas.jumlahHilang);
        return (
          petugas.jumlahDibawa.trim() === "" || petugas.jumlahRusak.trim() === "" || petugas.jumlahHilang.trim() === ""
          || !Number.isFinite(dibawa) || !Number.isFinite(rusakBaru) || !Number.isFinite(hilangBaru)
          || dibawa < 0 || rusakBaru < 0 || hilangBaru < 0
          || dibawa + rusakBaru + hilangBaru > petugas.jumlahDibawaSistem + 0.0001
        );
      });
    });
    if (rincianTidakValid.length > 0) {
      const nama = rincianTidakValid.slice(0, 3).map((b) => b.nama).join(", ");
      setErrSelesai(`Periksa kembali rincian gudang/petugas untuk: ${nama}. Jumlah yang masih dibawa, rusak baru, dan hilang baru tidak boleh melebihi saldo penempatan aktif.`);
      return;
    }

    const serialBelumDiklasifikasikan = baris.filter((b) =>
      b.jenisBarang === "inventaris" && b.hasSerialNumber &&
      b.serialInventaris.some((serial) => serial.kondisi === "perlu_rekonsiliasi")
    );
    if (serialBelumDiklasifikasikan.length > 0) {
      setErrSelesai(`Ada serial number lama berstatus keluar yang belum direkonsiliasi: ${serialBelumDiklasifikasikan.map((b) => b.nama).join(", ")}.`);
      return;
    }

    const tanpaCatatan = baris.filter((b) => hasilDari(b) === "selisih" && b.catatan.trim() === "");

    if (tanpaCatatan.length > 0) {

      const nama = tanpaCatatan.slice(0, 3).map((b) => b.nama).join(", ");

      const lebih = tanpaCatatan.length > 3 ? ` dan ${tanpaCatatan.length - 3} lainnya` : "";

      setErrSelesai(`Isi keterangan untuk barang yang selisih: ${nama}${lebih}.`);

      return;

    }

    setErrSelesai("");

    setKonfirmSelesai(true);

  };

  const selesaikan = async () => {

    if (!aktif || menyelesaikan) return;

    setMenyelesaikan(true);

    try {

      const response = await apiRequest<{ message?: string }>("/stok-opname/selesaikan", {

        method: "POST",

        body: JSON.stringify({
          opname_id: aktif.id,
          catatan: baris.map((b) => {
            const dasar = {
              barang_id: b.barangId,
              stok_sistem: b.sistem,
              keterangan: b.catatan.trim() || null,
            };

            if (b.jenisBarang === "inventaris" && b.hasSerialNumber) {
              const serialDenganKondisi = (kondisi: KondisiSerialOpname) =>
                b.serialInventaris.filter((serial) => serial.kondisi === kondisi).map((serial) => serial.nomorSeri);
              const gudang = serialDenganKondisi("gudang");
              const dibawa = serialDenganKondisi("dibawa");
              const dikembalikan = serialDenganKondisi("dikembalikan");
              const rusak = serialDenganKondisi("rusak");
              const hilang = serialDenganKondisi("hilang");
              return {
                ...dasar,
                nomor_seri_ditemukan: [...gudang, ...dibawa, ...dikembalikan],
                nomor_seri_gudang_ditemukan: gudang,
                nomor_seri_dibawa_terverifikasi: dibawa,
                nomor_seri_dikembalikan: dikembalikan,
                nomor_seri_rusak: rusak,
                nomor_seri_hilang: hilang,
              };
            }

            if (b.jenisBarang === "inventaris") {
              return {
                ...dasar,
                stok_gudang_fisik: Number(b.stokGudangFisik),
                // Hanya kejadian baru yang dikirim. Saldo lama dibawa otomatis oleh backend.
                stok_rusak_baru: Number(b.stokRusakDiLuarPenempatan),
                stok_hilang_baru: Number(b.stokHilangDiLuarPenempatan),
                petugas: b.petugas.map((petugas) => ({
                  penanggung_jawab_id: petugas.penanggungJawabId,
                  jumlah_dibawa: Number(petugas.jumlahDibawa),
                  jumlah_rusak_baru: Number(petugas.jumlahRusak),
                  jumlah_hilang_baru: Number(petugas.jumlahHilang),
                })),
              };
            }

            return b.hasSerialNumber
              ? { ...dasar, nomor_seri_ditemukan: b.nomorSeriDitemukan }
              : { ...dasar, stok_fisik: Number(b.fisik) };
          }),

        }),

      });

      const p: Periode = {

        id: aktif.id,

        nomor: aktif.nomor,

        periode: aktif.nama.replace(/^Opname\s+/i, ""),

        tanggal: rentang(new Date(aktif.dibuka), new Date()),

        diperiksa: `${baris.length} jenis`,

        selisih: adaSelisih,

        petugas: user?.nama ?? "-",

        gudang: aktif.gudang,

        details: baris.map((b) => {
          const stokFisik = jumlahFisikBaris(b) ?? 0;
          const stokRusakBaru = b.jenisBarang !== "inventaris" ? undefined : b.hasSerialNumber
            ? b.serialInventaris.filter((serial) => serial.kondisi === "rusak" && serial.statusAsal !== "rusak").length
            : Number(b.stokRusakDiLuarPenempatan) + b.petugas.reduce((total, petugas) => total + Number(petugas.jumlahRusak || 0), 0);
          const stokHilangBaru = b.jenisBarang !== "inventaris" ? undefined : b.hasSerialNumber
            ? b.serialInventaris.filter((serial) => serial.kondisi === "hilang" && serial.statusAsal !== "hilang").length
            : Number(b.stokHilangDiLuarPenempatan) + b.petugas.reduce((total, petugas) => total + Number(petugas.jumlahHilang || 0), 0);
          const stokRusak = b.jenisBarang !== "inventaris" ? undefined : b.hasSerialNumber
            ? b.serialInventaris.filter((serial) => serial.kondisi === "rusak").length
            : b.stokRusakAwal + Number(stokRusakBaru);
          const stokHilang = b.jenisBarang !== "inventaris" ? undefined : b.hasSerialNumber
            ? b.serialInventaris.filter((serial) => serial.kondisi === "hilang").length
            : b.stokHilangAwal + Number(stokHilangBaru);
          return {
            id: b.barangId,
            barang_id: b.barangId,
            kode_barang: b.kode,
            nama_barang: b.nama,
            stok_sistem: b.sistem,
            stok_fisik: stokFisik,
            selisih: stokFisik - b.sistem,
            stok_gudang_fisik: b.jenisBarang === "inventaris" ? Number(b.stokGudangFisik) : undefined,
            stok_dibawa: b.jenisBarang === "inventaris"
              ? b.hasSerialNumber
                ? b.serialInventaris.filter((serial) => serial.kondisi === "dibawa").length
                : b.petugas.reduce((total, petugas) => total + Number(petugas.jumlahDibawa || 0), 0)
              : undefined,
            stok_rusak: stokRusak,
            stok_hilang: stokHilang,
            stok_rusak_sistem: b.stokRusakAwal,
            stok_hilang_sistem: b.stokHilangAwal,
            stok_rusak_baru: stokRusakBaru ?? 0,
            stok_hilang_baru: stokHilangBaru ?? 0,
            total_unit_sistem: b.sistem + b.stokRusakAwal + b.stokHilangAwal,
            total_unit_setelah: stokFisik + Number(stokRusak ?? b.stokRusakAwal) + Number(stokHilang ?? b.stokHilangAwal),
            keterangan: b.catatan.trim() || null,
          };
        }),

      };

      // Bersihkan periode aktif setelah server mengonfirmasi penyelesaian.
      try {
        localStorage.removeItem(DRAF_KEY);
      } catch {
        // Abaikan jika penyimpanan lokal tidak tersedia.
      }
      setAktif(null);
      setKonfirmSelesai(false);
      resetFilter();
      setSemuaPeriode(false);
      setToast(response.message ?? `Opname ${p.nomor} berhasil diselesaikan.`);

      // Refresh riwayat secara terpisah dari proses penyelesaian.
      try {
        const responseRiwayat = await apiRequest<{ data: ApiStokOpname[] }>("/stok-opname/riwayat");
        setRiwayat(petakanRiwayat(responseRiwayat.data ?? []));
      } catch {
        setToast("Opname berhasil diselesaikan, tetapi riwayat belum berhasil diperbarui. Muat ulang halaman.");
      }

    } catch (error) {
      setKonfirmSelesai(false);
      setErrSelesai(error instanceof Error ? error.message : "Stok opname gagal diselesaikan.");
      setToast(error instanceof Error ? error.message : "Stok opname gagal diselesaikan.");
    } finally {
      setMenyelesaikan(false);
    }
  };

  /* ---- Cetak ---- */

  const cetak = () => {

    if (!aktif) return;

    if (!cetakLembar(aktif)) setToast("Lembar tidak bisa dicetak di browser ini.");

  };

  const tampilRiwayat = semuaPeriode ? riwayat : riwayat.slice(0, 2);

  const dibuka = aktif ? new Date(aktif.dibuka) : null;

  return (

    <div className="relative flex size-full items-start bg-[#f3f6fa]">

      <Sidebar active="Stok Opname" />

      <div className="relative flex min-h-[1200px] min-w-px flex-[1_0_0] flex-col items-start overflow-clip">

        {/* Top bar */}

        <div className="flex h-[76px] w-full shrink-0 items-center justify-between overflow-clip whitespace-nowrap border-b border-solid border-[#dce4ee] bg-white px-[32px] not-italic leading-[normal]">

          <p className="shrink-0 text-[16px] font-bold text-[#172b4d]">

            Sistem Persediaan Infrastruktur TIK

          </p>

          <p className="shrink-0 text-[12px] font-normal text-[#64748b]">

            {user?.nama} · {user?.role}

          </p>

        </div>

        {/* Page content */}

        <div className="flex w-full shrink-0 flex-col items-start gap-[24px] overflow-clip p-[32px]">

          {/* Page heading */}

          <div className="flex w-full shrink-0 items-center justify-between overflow-clip font-normal not-italic">

            <div className="flex min-w-px flex-[1_0_0] flex-col items-start gap-[5px] overflow-clip leading-[normal]">

              <p className="w-full shrink-0 text-[26px] text-[#172b4d]">

                Stok Opname

              </p>

              <p className="w-full shrink-0 text-[14px] text-[#64748b]">

                Cocokkan stok sistem dengan hasil perhitungan fisik gudang

                {memuatBarang ? " · Memuat data barang..." : ` · ${katalog.length} barang dari database`}

              </p>

            </div>

          </div>

          {aktif && dibuka ? (

            <>

              {/* Active period */}

              <div className="flex w-full shrink-0 flex-col items-start gap-[12px] overflow-clip rounded-[12px] border border-solid border-[#c6dbff] bg-[#eaf2ff] p-[18px]">

                <div className="flex w-full shrink-0 items-center justify-between overflow-clip">

                  <div className="flex shrink-0 items-center gap-[13px] overflow-clip">

                    <div className="flex size-[40px] shrink-0 items-center justify-center overflow-clip rounded-[8px] bg-[#1769e0]">

                      <ClipboardCheck size={20} className="shrink-0 text-white" />

                    </div>

                    <div className="flex shrink-0 flex-col items-start gap-[4px] overflow-clip">

                      <div className="flex shrink-0 items-center gap-[8px] overflow-clip">

                        <p className="shrink-0 whitespace-nowrap text-[15px] font-normal not-italic leading-[normal] text-[#0e4fab]">

                          {aktif.nama}

                        </p>

                        <div className="flex shrink-0 items-center gap-[5px] overflow-clip rounded-[999px] bg-[#eaf2ff] px-[9px] py-[5px]">

                          <div className="flex size-[12px] shrink-0 items-center justify-center text-[#1769e0]">

                            <Loader size={12} />

                          </div>

                          <p className="shrink-0 whitespace-nowrap text-[12px] font-normal not-italic leading-[normal] text-[#1769e0]">

                            Sedang berjalan

                          </p>

                        </div>

                      </div>

                      <p className="shrink-0 whitespace-nowrap text-[11px] font-normal not-italic leading-[normal] text-[#64748b]">

                        {aktif.nomor} · Dibuka {tglPanjang(dibuka)}, {jam(dibuka)} · {aktif.gudang}

                      </p>

                    </div>

                  </div>

                  <div className="flex shrink-0 items-start gap-[8px] overflow-clip">

                    <OutlineButton icon={Save} label="Simpan draf" onClick={simpanDraf} />

                    <button

                      type="button"

                      onClick={cekSelesai}

                      className="flex h-[40px] shrink-0 cursor-pointer items-center justify-center gap-[8px] overflow-clip rounded-[8px] border border-solid border-[#1769e0] bg-[#1769e0] px-[15px] text-white hover:bg-[#0e4fab]"

                    >

                      <CheckCheck size={16} className="shrink-0" />

                      <span className="shrink-0 whitespace-nowrap text-[14px] leading-[normal]">

                        Selesaikan opname

                      </span>

                    </button>

                  </div>

                </div>

                {errSelesai && (

                  <p

                    role="alert"

                    className="w-full rounded-[8px] bg-[#fef0ef] px-[12px] py-[9px] text-[12px] font-normal not-italic leading-[1.4] text-[#c2413a]"

                  >

                    {errSelesai}

                  </p>

                )}

              </div>

              {/* Opname summary */}

              <div className="flex w-full shrink-0 items-start gap-[12px] overflow-clip">

                {ringkasan.map((r) => (

                  <SummaryCard key={r.label} r={r} />

                ))}

              </div>

              {/* Toolbar (tanpa overflow-clip supaya dropdown tidak terpotong) */}

              <div className="flex w-full shrink-0 items-end gap-[10px]">

                <div className="flex h-[40px] w-[320px] shrink-0 items-center gap-[8px] overflow-clip rounded-[8px] border border-solid border-[#dce4ee] bg-white px-[12px] font-normal not-italic text-[#94a3b8] focus-within:border-[#1769e0]">

                  <Search size={16} className="shrink-0" />

                  <input

                    type="text"

                    value={cari}

                    onChange={(e) => setCari(e.target.value)}

                    onKeyDown={(e) => e.key === "Escape" && setCari("")}

                    placeholder="Cari barang dalam opname..."

                    aria-label="Cari barang dalam opname"

                    className="min-w-px flex-[1_0_0] bg-transparent text-[14px] leading-[normal] text-[#172b4d] outline-none placeholder:text-[#94a3b8]"

                  />

                  {cari && (

                    <button

                      type="button"

                      aria-label="Hapus pencarian"

                      onClick={() => setCari("")}

                      className="flex shrink-0 items-center justify-center text-[#64748b]"

                    >

                      <X size={14} />

                    </button>

                  )}

                </div>

                <FilterSelect

                  label="Semua kategori"

                  value={kategori}

                  options={opsiKategori}

                  onChange={setKategori}

                />

                <FilterSelect

                  label="Semua hasil"

                  value={hasil}

                  options={opsiHasil}

                  onChange={setHasil}

                />

                {adaFilter && (

                  <button

                    type="button"

                    onClick={resetFilter}

                    className="h-[40px] shrink-0 whitespace-nowrap px-[6px] text-[13px] text-[#1769e0] hover:underline"

                  >

                    Reset filter

                  </button>

                )}

                <div className="h-px min-w-px flex-[1_0_0]" />

                <OutlineButton icon={Printer} label="Cetak lembar" onClick={cetak} />

              </div>

              {/* Physical count table */}

              <div className="relative flex w-full shrink-0 flex-col items-start rounded-[12px] border border-solid border-[#dce4ee] bg-white drop-shadow-[0px_8px_12px_rgba(18,49,79,0.07)]">

                <div className="flex h-[42px] w-full shrink-0 items-center gap-[12px] border-b border-solid border-[#dce4ee] bg-[#f8fafc] px-[16px] text-[11px] font-normal uppercase not-italic leading-[normal] text-[#64748b]">

                  <p className="w-[250px] shrink-0">Barang</p>

                  <p className="w-[90px] shrink-0">Stok sistem</p>

                  <p className="w-[100px] shrink-0">Hasil fisik</p>

                  <p className="w-[100px] shrink-0">Selisih otomatis</p>

                  <p className="w-[110px] shrink-0">Hasil</p>

                  <p className="min-w-px flex-[1_0_0]">Keterangan</p>

                </div>

                {tampil.length === 0 && (

                  <div className="flex w-full flex-col items-center gap-[8px] px-[16px] py-[40px] text-center font-normal not-italic">

                    <p className="text-[14px] text-[#172b4d]">Tidak ada barang yang cocok</p>

                    <p className="text-[12px] text-[#64748b]">

                      Coba kata kunci lain atau ubah filter yang dipilih.

                    </p>

                    <button

                      type="button"

                      onClick={resetFilter}

                      className="mt-[4px] h-[36px] rounded-[8px] border border-solid border-[#dce4ee] bg-white px-[14px] text-[13px] text-[#1769e0] hover:bg-[#f3f6fa]"

                    >

                      Reset filter

                    </button>

                  </div>

                )}

                {tampil.map((h) => {

                  const st = hasilDari(h);

                  const jumlahFisik = jumlahFisikBaris(h);
                  const selisih = jumlahFisik === null ? null : jumlahFisik - h.sistem;

                  return (

                    <Fragment key={h.kode}>
                    <div

                      className={`flex min-h-[68px] w-full shrink-0 items-center gap-[12px] overflow-clip border-b border-solid border-[#dce4ee] px-[16px] py-[10px] ${

                        st === "selisih" || st === "perubahan" ? "bg-[#fffcf5]" : "bg-white"

                      }`}

                    >

                      {/* span (bukan p) supaya klik pada kode tidak memicu navigasi global */}

                      <div className="flex w-[250px] shrink-0 flex-col items-start gap-[3px] overflow-clip font-normal not-italic leading-[normal]">

                        <span className="w-full text-[12px] text-[#172b4d]">{h.nama}</span>

                        <span className="shrink-0 whitespace-nowrap text-[10px] text-[#1769e0]">

                          {h.kode}

                        </span>

                      </div>

                      <span className="w-[90px] shrink-0 text-[13px] font-bold not-italic leading-[normal] text-[#172b4d]">

                        {formatAngka(h.sistem)}

                      </span>

                      {h.jenisBarang === "inventaris" ? (
                        <span className="w-[100px] shrink-0 text-[12px] font-semibold text-[#172b4d]">
                          {jumlahFisik === null ? "Isi rincian" : `${formatAngka(jumlahFisik)} ${h.satuan}`}
                        </span>
                      ) : h.hasSerialNumber ? (
                        <span className="w-[100px] shrink-0 text-[12px] font-semibold text-[#172b4d]">
                          {h.nomorSeriDitemukan.length} ditemukan
                        </span>
                      ) : (
                        <input
                          value={h.fisik}
                          inputMode="decimal"
                          placeholder="–"
                          aria-label={`Hasil fisik ${h.nama}`}
                          onChange={(e) => {
                            const nilai = e.target.value.replace(/[^0-9.,]/g, "").replace(",", ".");
                            if (/^\d{0,9}(\.\d{0,3})?$/.test(nilai) || nilai === "") {
                              ubahBaris(h.kode, { fisik: nilai });
                            }
                          }}
                          className={`h-[38px] w-[100px] shrink-0 rounded-[6px] border border-solid bg-white px-[11px] text-[13px] font-bold not-italic leading-[normal] text-[#172b4d] outline-none placeholder:font-normal placeholder:text-[#94a3b8] focus:border-[#1769e0] ${
                            st === "selisih" ? "border-[#b45309]" : "border-[#dce4ee]"
                          }`}
                        />
                      )}

                      <div className="flex w-[100px] shrink-0 items-start overflow-clip">

                        <span

                          className={`shrink-0 whitespace-nowrap text-[13px] font-normal not-italic leading-[normal] ${

                            selisih === null

                              ? "text-[#94a3b8]"

                              : selisih === 0

                                ? "text-[#15803d]"

                                : "text-[#b45309]"

                          }`}

                        >

                          {selisih === null

                            ? "–"

                            : selisih > 0

                              ? `+${formatAngka(selisih)}`

                              : selisih < 0

                                ? `−${formatAngka(Math.abs(selisih))}`

                                : "0"}

                        </span>

                      </div>

                      <div className="flex w-[110px] shrink-0 items-start overflow-clip">

                        <StatusBadge

                          label={labelHasil[st]}

                          tone={st === "sesuai" ? "ok" : st === "selisih" || st === "perubahan" ? "warn" : "none"}

                        />

                      </div>

                      <input

                        value={h.catatan}

                        placeholder="Catatan (opsional)"

                        aria-label={`Keterangan ${h.nama}`}

                        onChange={(e) => ubahBaris(h.kode, { catatan: e.target.value })}

                        className="h-[38px] min-w-px flex-[1_0_0] rounded-[6px] border border-solid border-[#dce4ee] bg-white px-[11px] text-[11px] font-normal not-italic leading-[normal] text-[#172b4d] outline-none placeholder:text-[#94a3b8] focus:border-[#1769e0]"

                      />
                    </div>
                    {h.jenisBarang === "inventaris" ? (
                      <div className="w-full border-b border-solid border-[#dce4ee] bg-[#f8fafc] px-[16px] py-[14px]">
                        <div className="mb-[10px] flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <p className="text-[12px] font-semibold text-[#172b4d]">Rincian pemeriksaan inventaris</p>
                            <p className="mt-1 text-[10px] text-[#64748b]">
                              Jumlah dibawa dihitung per petugas. Pengembalian dihitung otomatis dari riwayat penempatan.
                            </p>
                          </div>
                          <span className="rounded-full bg-[#eaf2ff] px-3 py-1 text-[10px] font-semibold text-[#1769e0]">
                            {h.hasSerialNumber ? "Menggunakan serial number" : "Berdasarkan jumlah"}
                          </span>
                        </div>

                        {!h.detailInventarisLoaded ? (
                          <p className="rounded-md border border-[#f4d7a2] bg-[#fffaf0] px-3 py-2 text-[11px] text-[#9a6700]">
                            Detail inventaris gagal dimuat. Muat ulang halaman sebelum menyelesaikan opname.
                          </p>
                        ) : h.hasSerialNumber ? (
                          <div className="space-y-3">
                            <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
                              {[
                                ["Di gudang", h.serialInventaris.filter((item) => item.kondisi === "gudang" || item.kondisi === "dikembalikan").length],
                                ["Dibawa", h.serialInventaris.filter((item) => item.kondisi === "dibawa").length],
                                ["Rusak", h.serialInventaris.filter((item) => item.kondisi === "rusak").length],
                                ["Hilang", h.serialInventaris.filter((item) => item.kondisi === "hilang").length],
                                ["Perlu diperiksa", h.serialInventaris.filter((item) => item.kondisi === "perlu_rekonsiliasi").length],
                              ].map(([label, value]) => (
                                <div key={String(label)} className="rounded-md border border-[#dce4ee] bg-white px-3 py-2">
                                  <p className="text-[10px] text-[#64748b]">{label}</p>
                                  <p className="mt-1 text-[15px] font-semibold text-[#172b4d]">{value}</p>
                                </div>
                              ))}
                            </div>
                            {h.serialInventaris.length === 0 ? (
                              <p className="text-[11px] text-[#64748b]">Belum ada serial number yang terdaftar untuk barang ini.</p>
                            ) : (
                              <div className="overflow-x-auto rounded-md border border-[#dce4ee] bg-white">
                                <table className="w-full min-w-[620px] border-collapse text-[11px]">
                                  <thead className="bg-[#f1f5f9] text-left text-[#475569]">
                                    <tr>
                                      <th className="px-3 py-2">Nomor seri</th>
                                      <th className="px-3 py-2">Penanggung jawab</th>
                                      <th className="px-3 py-2">Kondisi hasil opname</th>
                                    </tr>
                                  </thead>
                                  <tbody>
                                    {h.serialInventaris.map((serial) => {
                                      const opsi: Array<[KondisiSerialOpname, string]> = serial.statusAsal === "tersedia"
                                        ? [["gudang", "Baik di gudang"], ["rusak", "Rusak"], ["hilang", "Hilang"]]
                                        : serial.statusAsal === "dibawa"
                                          ? [["dibawa", "Masih dibawa"], ["dikembalikan", "Sudah dikembalikan"], ["rusak", "Rusak"], ["hilang", "Hilang"]]
                                          : [];
                                      return (
                                        <tr key={serial.nomorSeri} className="border-t border-[#e8edf3]">
                                          <td className="break-all px-3 py-2 font-medium text-[#172b4d]">{serial.nomorSeri}</td>
                                          <td className="px-3 py-2 text-[#475569]">{serial.namaPenanggungJawab || (serial.statusAsal === "tersedia" ? "Gudang" : "—")}</td>
                                          <td className="px-3 py-2">
                                            {serial.statusAsal === "keluar" ? (
                                              <span className="text-[#b45309]">Status lama “keluar” perlu direkonsiliasi terlebih dahulu.</span>
                                            ) : serial.statusAsal === "rusak" || serial.statusAsal === "hilang" ? (
                                              <span className={serial.statusAsal === "rusak" ? "font-semibold text-[#b45309]" : "font-semibold text-[#dc2626]"}>
                                                {serial.statusAsal === "rusak" ? "Rusak (tercatat)" : "Hilang (tercatat)"}
                                              </span>
                                            ) : (
                                              <select
                                                value={serial.kondisi}
                                                onChange={(event) => {
                                                  const kondisi = event.target.value as KondisiSerialOpname;
                                                  ubahBaris(h.kode, {
                                                    serialInventaris: h.serialInventaris.map((item) => item.nomorSeri === serial.nomorSeri ? { ...item, kondisi } : item),
                                                    sudahDiperiksa: false,
                                                  });
                                                }}
                                                className="h-8 rounded-md border border-[#dce4ee] bg-white px-2 text-[11px] text-[#172b4d] outline-none focus:border-[#1769e0]"
                                              >
                                                {opsi.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                                              </select>
                                            )}
                                          </td>
                                        </tr>
                                      );
                                    })}
                                  </tbody>
                                </table>
                              </div>
                            )}
                            <label className="flex cursor-pointer items-start gap-2 rounded-md border border-[#dce4ee] bg-white px-3 py-2 text-[11px] text-[#334155]">
                              <input
                                type="checkbox"
                                checked={h.sudahDiperiksa}
                                onChange={(event) => ubahBaris(h.kode, { sudahDiperiksa: event.target.checked })}
                                className="mt-0.5 h-4 w-4 accent-[#1769e0]"
                              />
                              <span>Saya sudah memeriksa dan mengklasifikasikan seluruh nomor seri barang ini.</span>
                            </label>
                          </div>
                        ) : (
                          <div className="space-y-3">
                            <p className="text-[10px] text-[#64748b]">
                              Saldo periode sebelumnya: rusak {formatAngka(h.stokRusakAwal)} {h.satuan} · hilang {formatAngka(h.stokHilangAwal)} {h.satuan}. Nilai ini dibawa otomatis dan tidak perlu diinput ulang.
                            </p>
                            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                              <label className="flex flex-col gap-1 text-[10px] font-medium text-[#475569]">
                                Baik di gudang ({h.satuan})
                                <input
                                  type="number" min="0" step="0.001" inputMode="decimal"
                                  value={h.stokGudangFisik}
                                  onChange={(event) => ubahBaris(h.kode, { stokGudangFisik: event.target.value, sudahDiperiksa: false })}
                                  className="h-9 rounded-md border border-[#dce4ee] bg-white px-3 text-[12px] text-[#172b4d] outline-none focus:border-[#1769e0]"
                                />
                              </label>
                              <label className="flex flex-col gap-1 text-[10px] font-medium text-[#475569]">
                                Rusak baru di gudang pada periode ini ({h.satuan})
                                <input
                                  type="number" min="0" step="0.001" inputMode="decimal"
                                  value={h.stokRusakDiLuarPenempatan}
                                  onChange={(event) => ubahBaris(h.kode, { stokRusakDiLuarPenempatan: event.target.value, sudahDiperiksa: false })}
                                  className="h-9 rounded-md border border-[#dce4ee] bg-white px-3 text-[12px] text-[#172b4d] outline-none focus:border-[#1769e0]"
                                />
                              </label>
                              <label className="flex flex-col gap-1 text-[10px] font-medium text-[#475569]">
                                Hilang baru di gudang pada periode ini ({h.satuan})
                                <input
                                  type="number" min="0" step="0.001" inputMode="decimal"
                                  value={h.stokHilangDiLuarPenempatan}
                                  onChange={(event) => ubahBaris(h.kode, { stokHilangDiLuarPenempatan: event.target.value, sudahDiperiksa: false })}
                                  className="h-9 rounded-md border border-[#dce4ee] bg-white px-3 text-[12px] text-[#172b4d] outline-none focus:border-[#1769e0]"
                                />
                              </label>
                            </div>

                            {h.petugas.length === 0 ? (
                              <p className="rounded-md border border-[#dce4ee] bg-white px-3 py-3 text-[11px] text-[#64748b]">
                                Tidak ada penempatan aktif. Isi jumlah baik di gudang serta kerusakan/kehilangan di luar penempatan bila ada.
                              </p>
                            ) : (
                              <div className="space-y-2">
                                <p className="text-[11px] font-semibold text-[#334155]">Pemeriksaan barang yang dibawa petugas</p>
                                {h.petugas.map((petugas) => {
                                  const dibawa = Number(petugas.jumlahDibawa || 0);
                                  const rusak = Number(petugas.jumlahRusak || 0);
                                  const hilang = Number(petugas.jumlahHilang || 0);
                                  const kembali = petugas.jumlahDibawaSistem - dibawa - rusak - hilang;
                                  const pembagianTidakValid = kembali < -0.0001;
                                  return (
                                    <div key={petugas.penanggungJawabId} className="rounded-md border border-[#dce4ee] bg-white p-3">
                                      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                                        <p className="text-[12px] font-semibold text-[#172b4d]">{petugas.nama}</p>
                                        <p className="text-[10px] text-[#64748b]">Saldo yang masih dibawa sebelum opname: {formatAngka(petugas.jumlahDibawaSistem)} {h.satuan}</p>
                                      </div>
                                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                                        <label className="flex flex-col gap-1 text-[10px] text-[#475569]">
                                          Masih dibawa ({h.satuan})
                                          <input
                                            type="number" min="0" step="0.001" inputMode="decimal"
                                            value={petugas.jumlahDibawa}
                                            onChange={(event) => ubahBaris(h.kode, {
                                              petugas: h.petugas.map((item) => item.penanggungJawabId === petugas.penanggungJawabId ? { ...item, jumlahDibawa: event.target.value } : item),
                                              sudahDiperiksa: false,
                                            })}
                                            className="h-9 rounded-md border border-[#dce4ee] px-3 text-[12px] text-[#172b4d] outline-none focus:border-[#1769e0]"
                                          />
                                        </label>
                                        <label className="flex flex-col gap-1 text-[10px] text-[#475569]">
                                          Rusak baru periode ini ({h.satuan})
                                          <input
                                            type="number" min="0" step="0.001" inputMode="decimal"
                                            value={petugas.jumlahRusak}
                                            onChange={(event) => ubahBaris(h.kode, {
                                              petugas: h.petugas.map((item) => item.penanggungJawabId === petugas.penanggungJawabId ? { ...item, jumlahRusak: event.target.value } : item),
                                              sudahDiperiksa: false,
                                            })}
                                            className="h-9 rounded-md border border-[#dce4ee] px-3 text-[12px] text-[#172b4d] outline-none focus:border-[#1769e0]"
                                          />
                                        </label>
                                        <label className="flex flex-col gap-1 text-[10px] text-[#475569]">
                                          Hilang baru periode ini ({h.satuan})
                                          <input
                                            type="number" min="0" step="0.001" inputMode="decimal"
                                            value={petugas.jumlahHilang}
                                            onChange={(event) => ubahBaris(h.kode, {
                                              petugas: h.petugas.map((item) => item.penanggungJawabId === petugas.penanggungJawabId ? { ...item, jumlahHilang: event.target.value } : item),
                                              sudahDiperiksa: false,
                                            })}
                                            className="h-9 rounded-md border border-[#dce4ee] px-3 text-[12px] text-[#172b4d] outline-none focus:border-[#1769e0]"
                                          />
                                        </label>
                                      </div>
                                      <p className={`mt-2 text-[10px] ${pembagianTidakValid ? "text-[#dc2626]" : "text-[#64748b]"}`}>
                                        Perkiraan dikembalikan pada periode ini: {formatAngka(Math.max(0, kembali))} {h.satuan}
                                        {pembagianTidakValid ? " · Pembagian melebihi jumlah yang pernah diterima." : ""}
                                      </p>
                                      {(petugas.jumlahRusakSistem > 0 || petugas.jumlahHilangSistem > 0) && (
                                        <p className="mt-1 text-[10px] text-[#64748b]">
                                          Saldo sebelumnya pada petugas ini: rusak {formatAngka(petugas.jumlahRusakSistem)}, hilang {formatAngka(petugas.jumlahHilangSistem)}.
                                        </p>
                                      )}
                                    </div>
                                  );
                                })}
                              </div>
                            )}

                            <div className="rounded-md bg-[#eef6ff] px-3 py-2 text-[11px] text-[#334155]">
                              <p>Perkiraan stok layak pakai: <b>{formatAngka(Number(h.stokGudangFisik || 0) + h.petugas.reduce((total, item) => total + Number(item.jumlahDibawa || 0), 0))} {h.satuan}</b></p>
                              <p className="mt-1">Saldo rusak setelah opname: <b>{formatAngka(h.stokRusakAwal + Number(h.stokRusakDiLuarPenempatan || 0) + h.petugas.reduce((total, item) => total + Number(item.jumlahRusak || 0), 0))} {h.satuan}</b> · Saldo hilang setelah opname: <b>{formatAngka(h.stokHilangAwal + Number(h.stokHilangDiLuarPenempatan || 0) + h.petugas.reduce((total, item) => total + Number(item.jumlahHilang || 0), 0))} {h.satuan}</b></p>
                              <p className="mt-1 font-semibold">Total unit tercatat setelah opname: {formatAngka(Number(h.stokGudangFisik || 0) + h.petugas.reduce((total, item) => total + Number(item.jumlahDibawa || 0), 0) + h.stokRusakAwal + Number(h.stokRusakDiLuarPenempatan || 0) + h.petugas.reduce((total, item) => total + Number(item.jumlahRusak || 0), 0) + h.stokHilangAwal + Number(h.stokHilangDiLuarPenempatan || 0) + h.petugas.reduce((total, item) => total + Number(item.jumlahHilang || 0), 0))} {h.satuan}</p>
                            </div>
                            <label className="flex cursor-pointer items-start gap-2 rounded-md border border-[#dce4ee] bg-white px-3 py-2 text-[11px] text-[#334155]">
                              <input
                                type="checkbox"
                                checked={h.sudahDiperiksa}
                                onChange={(event) => ubahBaris(h.kode, { sudahDiperiksa: event.target.checked })}
                                className="mt-0.5 h-4 w-4 accent-[#1769e0]"
                              />
                              <span>Saya sudah memeriksa jumlah di gudang dan mengonfirmasi jumlah yang masih dibawa, rusak, serta hilang untuk setiap petugas.</span>
                            </label>
                          </div>
                        )}
                      </div>
                    ) : h.hasSerialNumber ? (
                      <div className="w-full border-b border-solid border-[#dce4ee] bg-[#f8fafc] px-[16px] py-[12px]">
                        <div className="mb-[8px] flex flex-wrap items-center justify-between gap-[8px]">
                          <p className="text-[11px] font-semibold text-[#334155]">Pilih nomor seri yang ditemukan</p>
                          <span className="text-[11px] text-[#64748b]">
                            {h.nomorSeriDitemukan.length} dari {h.nomorSeriTersedia.length} tersedia
                          </span>
                        </div>
                        {!h.serialsLoaded ? (
                          <p className="text-[11px] text-[#b45309]">Daftar nomor seri gagal dimuat. Muat ulang halaman sebelum menyelesaikan opname.</p>
                        ) : h.nomorSeriTersedia.length === 0 ? (
                          <p className="text-[11px] text-[#64748b]">Tidak ada nomor seri berstatus tersedia. Jika memang tidak ada unit yang ditemukan, lanjutkan dengan jumlah 0.</p>
                        ) : (
                          <div className="grid grid-cols-1 gap-[6px] sm:grid-cols-2 lg:grid-cols-3">
                            {h.nomorSeriTersedia.map((serial) => (
                              <label key={serial} className="flex cursor-pointer items-center gap-[8px] rounded-[6px] border border-solid border-[#dce4ee] bg-white px-[9px] py-[7px] text-[11px] text-[#334155]">
                                <input
                                  type="checkbox"
                                  checked={h.nomorSeriDitemukan.includes(serial)}
                                  onChange={(e) => {
                                    const nomorSeriDitemukan = e.target.checked
                                      ? [...h.nomorSeriDitemukan, serial]
                                      : h.nomorSeriDitemukan.filter((item) => item !== serial);
                                    ubahBaris(h.kode, { nomorSeriDitemukan });
                                  }}
                                  className="h-[14px] w-[14px] accent-[#1769e0]"
                                />
                                <span className="break-all">{serial}</span>
                              </label>
                            ))}
                          </div>
                        )}
                      </div>
                    ) : null}
                    </Fragment>
                  );
                })}

                <div className="flex w-full shrink-0 items-center justify-between overflow-clip p-[16px]">

                  <p className="shrink-0 whitespace-nowrap text-[10px] font-normal not-italic leading-[normal] text-[#64748b]">

                    {tampil.length} dari {baris.length} jenis barang ditampilkan ·{" "}

                    {aktif.lastSaved

                      ? `draf terakhir disimpan ${aktif.lastSaved}`

                      : "draf belum disimpan"}

                  </p>

                  <div className="flex shrink-0 items-start gap-[14px] overflow-clip">

                    <StatusBadge label="Sesuai" tone="ok" />

                    <StatusBadge label="Ada perubahan" tone="warn" />

                  </div>

                </div>

              </div>

            </>

          ) : (

            <div className="flex w-full shrink-0 flex-col items-center gap-[10px] rounded-[12px] border border-dashed border-[#c6dbff] bg-white px-[24px] py-[48px] text-center font-normal not-italic">

              <div className="flex size-[44px] items-center justify-center rounded-[10px] bg-[#eaf2ff] text-[#1769e0]">

                <ClipboardCheck size={22} />

              </div>

              <p className="text-[16px] text-[#172b4d]">{memuatAktif ? "Memeriksa periode opname..." : "Belum ada periode opname yang berjalan"}</p>

              <p className="max-w-[420px] text-[12px] leading-[1.5] text-[#64748b]">

                Mulai periode baru untuk mencatat hasil perhitungan fisik dan mencocokkannya

                dengan stok sistem.

              </p>

              <button

                type="button"

                onClick={bukaMulai}

                className="mt-[6px] flex h-[40px] items-center gap-[8px] rounded-[8px] border border-solid border-[#1769e0] bg-[#1769e0] px-[15px] text-[14px] text-white hover:bg-[#0e4fab]"

              >

                <Plus size={16} />

                Mulai periode baru

              </button>

            </div>

          )}

          {/* Period history */}

          <div className="relative flex w-full shrink-0 flex-col items-start rounded-[12px] border border-solid border-[#dce4ee] bg-white drop-shadow-[0px_8px_12px_rgba(18,49,79,0.07)]">

            <div className="flex w-full shrink-0 items-center justify-between overflow-clip p-[18px] font-normal not-italic">

              <div className="flex shrink-0 flex-col items-start gap-[3px] overflow-clip whitespace-nowrap leading-[normal]">

                <p className="shrink-0 text-[15px] text-[#172b4d]">

                  Riwayat periode opname

                </p>

                <p className="shrink-0 text-[10px] text-[#64748b]">

                  Dokumen opname yang telah diselesaikan

                </p>

              </div>

              {riwayat.length > 2 && (

                <button

                  type="button"

                  onClick={() => setSemuaPeriode((v) => !v)}

                  className="flex h-[40px] shrink-0 cursor-pointer items-center justify-center gap-[8px] overflow-clip rounded-[8px] border border-solid border-white bg-white px-[15px] text-[#64748b] hover:bg-[#f8fafc]"

                >

                  <History size={16} className="shrink-0" />

                  <span className="shrink-0 whitespace-nowrap text-[14px] leading-[normal]">

                    {semuaPeriode ? "Lihat lebih sedikit" : "Lihat semua periode"}

                  </span>

                </button>

              )}

            </div>

            <div className="flex h-[42px] w-full shrink-0 items-center gap-[12px] border-b border-solid border-[#dce4ee] bg-[#f8fafc] px-[16px] text-[11px] font-normal uppercase not-italic leading-[normal] text-[#64748b]">

              <p className="w-[115px] shrink-0">Nomor</p>

              <p className="w-[135px] shrink-0">Periode</p>

              <p className="w-[150px] shrink-0">Tanggal</p>

              <p className="w-[90px] shrink-0">Diperiksa</p>

              <p className="w-[80px] shrink-0">Selisih</p>

              <p className="w-[95px] shrink-0">Status</p>

              <p className="min-w-px flex-[1_0_0]">Petugas</p>
              <p className="w-[170px] shrink-0 text-right">Aksi</p>

            </div>

            {tampilRiwayat.map((p) => (

              <div

                key={p.nomor}

                className="flex min-h-[56px] w-full shrink-0 items-center gap-[12px] overflow-clip border-b border-solid border-[#dce4ee] px-[16px] py-[8px]"

              >

                <p className="w-[115px] shrink-0 text-[10px] font-bold not-italic leading-[normal] text-[#1769e0]">

                  {p.nomor}

                </p>

                <p className="w-[135px] shrink-0 text-[11px] font-normal not-italic leading-[normal] text-[#172b4d]">

                  {p.periode}

                </p>

                <p className="w-[150px] shrink-0 text-[10px] font-normal not-italic leading-[normal] text-[#64748b]">

                  {p.tanggal}

                </p>

                <p className="w-[90px] shrink-0 text-[10px] font-normal not-italic leading-[normal] text-[#172b4d]">

                  {p.diperiksa}

                </p>

                <p

                  className={`w-[80px] shrink-0 text-[10px] font-bold not-italic leading-[normal] ${

                    p.selisih > 0 ? "text-[#b45309]" : "text-[#15803d]"

                  }`}

                >

                  {formatAngka(p.selisih)} item

                </p>

                <div className="flex w-[95px] shrink-0 items-start overflow-clip">

                  <StatusBadge label="Selesai" tone="ok" />

                </div>

                <p className="min-w-px flex-[1_0_0] text-[10px] font-normal not-italic leading-[normal] text-[#64748b]">

                  {p.petugas}

                </p>
                <div className="flex w-[170px] shrink-0 justify-end gap-2">
                  <button type="button" onClick={() => setDetailRiwayat(p)}
                    className="rounded-md border border-[#dce4ee] px-2 py-1 text-[10px] text-[#1769e0] hover:bg-[#f3f6fa]">
                    Detail
                  </button>
                  <button type="button" onClick={() => {
                    if (!cetakLaporanOpname(p)) setToast("Laporan opname tidak dapat dicetak di browser ini.");
                  }}
                    disabled={!p.details.length}
                    className="rounded-md bg-[#1769e0] px-2 py-1 text-[10px] text-white hover:bg-[#0e4fab] disabled:opacity-50">
                    Cetak PDF
                  </button>
                </div>

              </div>

            ))}

          </div>

        </div>

      </div>

      {detailRiwayat && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#172b4d]/40 p-4"
          onClick={() => setDetailRiwayat(null)} role="dialog" aria-modal="true">
          <div className="max-h-[85vh] w-full max-w-[900px] overflow-auto rounded-xl bg-white p-5 shadow-xl"
            onClick={(event) => event.stopPropagation()}>
            <div className="mb-4 flex items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-semibold text-[#172b4d]">Detail Hasil Stok Opname</h2>
                <p className="mt-1 text-xs text-[#64748b]">{detailRiwayat.nomor} · {detailRiwayat.periode}</p>
              </div>
              <button type="button" onClick={() => setDetailRiwayat(null)}
                className="rounded-md px-3 py-2 text-sm text-[#64748b] hover:bg-[#f3f6fa]">Tutup</button>
            </div>
            <div className="mb-4 grid grid-cols-2 gap-2 text-xs text-[#475569] sm:grid-cols-4">
              <p><b>Tanggal:</b> {detailRiwayat.tanggal}</p>
              <p><b>Gudang:</b> {detailRiwayat.gudang}</p>
              <p><b>Petugas:</b> {detailRiwayat.petugas}</p>
              <p><b>Jumlah selisih:</b> {formatAngka(detailRiwayat.selisih)} item</p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-xs">
                <thead><tr className="bg-[#f8fafc] text-left text-[#475569]">
                  {["No.","Kode Barang","Nama Barang","Stok Layak Pakai Awal","Saldo Rusak Awal","Saldo Hilang Awal","Total Unit Awal","Stok Layak Pakai Akhir","Di Gudang","Dibawa","Rusak Baru","Hilang Baru","Saldo Rusak Akhir","Saldo Hilang Akhir","Total Unit Akhir","Selisih","Keterangan"].map((h) =>
                    <th key={h} className="border border-[#dce4ee] px-3 py-2">{h}</th>)}
                </tr></thead>
                <tbody>{detailRiwayat.details.map((d,i) => (
                  <tr key={d.id ?? `${d.barang_id}-${i}`}>
                    <td className="border border-[#dce4ee] px-3 py-2">{i+1}</td>
                    <td className="border border-[#dce4ee] px-3 py-2">{d.kode_barang}</td>
                    <td className="border border-[#dce4ee] px-3 py-2">{d.nama_barang}</td>
                    <td className="border border-[#dce4ee] px-3 py-2 text-right">{formatAngka(Number(d.stok_sistem))}</td>
                    <td className="border border-[#dce4ee] px-3 py-2 text-right">{d.stok_rusak_sistem == null ? "-" : formatAngka(Number(d.stok_rusak_sistem))}</td>
                    <td className="border border-[#dce4ee] px-3 py-2 text-right">{d.stok_hilang_sistem == null ? "-" : formatAngka(Number(d.stok_hilang_sistem))}</td>
                    <td className="border border-[#dce4ee] px-3 py-2 text-right">{d.total_unit_sistem == null ? "-" : formatAngka(Number(d.total_unit_sistem))}</td>
                    <td className="border border-[#dce4ee] px-3 py-2 text-right">{formatAngka(Number(d.stok_fisik))}</td>
                    <td className="border border-[#dce4ee] px-3 py-2 text-right">{d.stok_gudang_fisik == null ? "-" : formatAngka(Number(d.stok_gudang_fisik))}</td>
                    <td className="border border-[#dce4ee] px-3 py-2 text-right">{d.stok_dibawa == null ? "-" : formatAngka(Number(d.stok_dibawa))}</td>
                    <td className="border border-[#dce4ee] px-3 py-2 text-right">{d.stok_rusak_baru == null ? "-" : formatAngka(Number(d.stok_rusak_baru))}</td>
                    <td className="border border-[#dce4ee] px-3 py-2 text-right">{d.stok_hilang_baru == null ? "-" : formatAngka(Number(d.stok_hilang_baru))}</td>
                    <td className="border border-[#dce4ee] px-3 py-2 text-right">{d.stok_rusak == null ? "-" : formatAngka(Number(d.stok_rusak))}</td>
                    <td className="border border-[#dce4ee] px-3 py-2 text-right">{d.stok_hilang == null ? "-" : formatAngka(Number(d.stok_hilang))}</td>
                    <td className="border border-[#dce4ee] px-3 py-2 text-right">{d.total_unit_setelah == null ? "-" : formatAngka(Number(d.total_unit_setelah))}</td>
                    <td className="border border-[#dce4ee] px-3 py-2 text-right">{formatAngka(Number(d.selisih))}</td>
                    <td className="border border-[#dce4ee] px-3 py-2">{d.keterangan || "-"}
                      {Array.isArray(d.rincian_penempatan) && d.rincian_penempatan.length > 0 && (
                        <div className="mt-1 space-y-0.5 text-[10px] text-[#64748b]">
                          {d.rincian_penempatan.map((item) => (
                            <p key={item.penanggung_jawab_id}>
                              {item.nama_penanggung_jawab || `Petugas #${item.penanggung_jawab_id}`}: dibawa {formatAngka(Number(item.jumlah_dibawa ?? 0))}, kembali {formatAngka(Number(item.jumlah_dikembalikan_tambahan ?? 0))}, rusak baru {formatAngka(Number(item.jumlah_rusak_baru ?? item.jumlah_rusak_tambahan ?? 0))}, hilang baru {formatAngka(Number(item.jumlah_hilang_baru ?? item.jumlah_hilang_tambahan ?? 0))}
                            </p>
                          ))}
                        </div>
                      )}
                    </td>
                  </tr>
                ))}</tbody>
              </table>
              {!detailRiwayat.details.length && <p className="py-6 text-center text-sm text-[#64748b]">Detail opname tidak tersedia.</p>}
            </div>
            <div className="mt-4 flex justify-end">
              <button type="button" onClick={() => {
                if (!cetakLaporanOpname(detailRiwayat)) setToast("Laporan opname tidak dapat dicetak di browser ini.");
              }} disabled={!detailRiwayat.details.length}
                className="rounded-lg bg-[#1769e0] px-4 py-2 text-sm text-white disabled:opacity-50">Cetak PDF</button>
            </div>
          </div>
        </div>
      )}

      {/* Modal: mulai periode baru */}

      {modalMulai && (

        <Modal title="Mulai periode baru" onClose={() => setModalMulai(false)}>

          <div className="flex flex-col gap-[14px]">

            <div className="flex flex-col gap-[7px]">

              <label htmlFor="nama-periode" className="text-[12px] text-[#172b4d]">

                Nama periode *

              </label>

              <input

                id="nama-periode"

                value={namaBaru}

                onChange={(e) => {

                  setNamaBaru(e.target.value);

                  setErrNama("");

                }}

                onKeyDown={(e) => e.key === "Enter" && mulaiPeriode()}

                className={`h-[42px] w-full rounded-[8px] border border-solid px-[12px] text-[14px] text-[#172b4d] outline-none ${

                  errNama ? "border-[#c2413a]" : "border-[#dce4ee] focus:border-[#1769e0]"

                }`}

              />

              {errNama && <p className="text-[11px] text-[#c2413a]">{errNama}</p>}

            </div>

            <div className="flex flex-col gap-[7px]">

              <label htmlFor="gudang-periode" className="text-[12px] text-[#172b4d]">

                Gudang yang diperiksa

              </label>

              <select

                id="gudang-periode"

                value={gudangBaru}

                onChange={(e) => setGudangBaru(e.target.value)}

                className="h-[42px] w-full rounded-[8px] border border-solid border-[#dce4ee] bg-white px-[10px] text-[14px] text-[#172b4d] outline-none focus:border-[#1769e0]"

              >

                {daftarGudang.map((g) => (

                  <option key={g} value={g}>

                    {g}

                  </option>

                ))}

              </select>

            </div>

            <p className="text-[11px] leading-[1.5] text-[#64748b]">

              Daftar barang diambil dari gudang yang dipilih, dengan stok sistem saat ini

              sebagai pembanding.

            </p>

            <div className="mt-[4px] flex justify-end gap-[8px]">

              <button

                type="button"

                onClick={() => setModalMulai(false)}

                className="h-[40px] rounded-[8px] border border-solid border-[#dce4ee] bg-white px-[15px] text-[14px] text-[#64748b] hover:bg-[#f3f6fa]"

              >

                Tidak jadi

              </button>

              <button

                type="button"

                onClick={mulaiPeriode}

                disabled={memulai || memuatAktif}

                className="h-[40px] rounded-[8px] border border-solid border-[#1769e0] bg-[#1769e0] px-[15px] text-[14px] text-white hover:bg-[#0e4fab] disabled:cursor-not-allowed disabled:opacity-50"

              >

                Mulai periode

              </button>

            </div>

          </div>

        </Modal>

      )}

      {/* Modal: konfirmasi selesaikan */}

      {konfirmSelesai && aktif && (

        <Modal title="Selesaikan opname?" onClose={() => setKonfirmSelesai(false)}>

          <div className="flex flex-col gap-[14px]">

            <div className="flex flex-col gap-[6px] rounded-[8px] bg-[#f8fafc] p-[14px] text-[13px] text-[#172b4d]">

              <p>{aktif.nama} · {aktif.nomor}</p>

              <p className="text-[12px] text-[#64748b]">

                {formatAngka(baris.length)} jenis barang diperiksa · {formatAngka(sesuai)} sesuai ·{" "}

                <span className={adaSelisih > 0 ? "text-[#b45309]" : "text-[#15803d]"}>

                  {formatAngka(adaSelisih)} ada selisih

                </span>

              </p>

            </div>

            <p className="text-[12px] leading-[1.5] text-[#64748b]">

              Setelah diselesaikan, periode ini masuk ke riwayat dan hasil perhitungannya

              tidak bisa diubah lagi.

            </p>

            <div className="flex justify-end gap-[8px]">

              <button

                type="button"

                onClick={() => setKonfirmSelesai(false)}

                className="h-[40px] rounded-[8px] border border-solid border-[#dce4ee] bg-white px-[15px] text-[14px] text-[#64748b] hover:bg-[#f3f6fa]"

              >

                Tidak jadi

              </button>

              <button

                type="button"

                onClick={selesaikan}

                disabled={menyelesaikan}

                className="h-[40px] rounded-[8px] border border-solid border-[#1769e0] bg-[#1769e0] px-[15px] text-[14px] text-white hover:bg-[#0e4fab] disabled:cursor-not-allowed disabled:opacity-50"

              >

                Ya, selesaikan

              </button>

            </div>

          </div>

        </Modal>

      )}

      {/* Notifikasi */}

      {toast && (

        <div

          role="status"

          className="fixed bottom-[24px] right-[24px] z-50 max-w-[360px] rounded-[10px] bg-[#172b4d] px-[16px] py-[12px] shadow-lg"

        >

          <p className="text-[13px] font-normal not-italic leading-[1.4] text-white">

            {toast}

          </p>

        </div>

      )}

    </div>

  );

}
