import { NextRequest, NextResponse } from "next/server";

const KOTA_INDONESIA = [
  "Jakarta", "Surabaya", "Bandung", "Medan", "Semarang", "Makassar",
  "Palembang", "Tangerang", "Depok", "Bekasi", "Denpasar", "Yogyakarta",
  "Malang", "Bogor", "Solo", "Padang", "Manado", "Bali", "Malang",
  "Pekanbaru", "Banjarmasin", "Batu", "Balikpapan", "Pontianak",
  "Samarinda", "Jayapura", "Mataram", "Kupang", "Ambon", "Manokwari",
  "Lampung", "Lhokseumawe", "Banda Aceh", "Serang", "Cirebon",
  "Tasikmalaya", "Sukabumi", "Purwokerto", "Tegal", "Probolinggo",
  "Blitar", "Kediri", "Madiun", "Situbondo", "Karawang", "Purwakarta",
  "Subang", "Indramayu", "Garut", "Ciamis", "Pangandaran", "Magelang",
  "Pati", "Kudus", "Jepara", "Demak", "Wonosobo", "Kebumen",
  "Ponorogo", "Tulungagung", "Trenggalek", "Lumajang", "Jember",
  "Banyuwangi", "Bondowoso", "Situbondo", "Probolinggo", "Pasuruan",
  "Sidoarjo", "Gresik", "Lamongan", "Tuban", "Bojonegoro", "Mojokerto",
  "Nganjuk", "Blora", "Rembang", "Sragen", "Karanganyar", "Boyolali",
  "Klaten", "Sukoharjo", "Wonogiri", "Purbalingga", "Banjarnegara",
  "Batang", "Pemalang", "Brebes", "Cilacap", "Banyumas", "Pandeglang",
  "Lebak", "Tangerang Selatan", "Kota Tangerang", "Kota Bekasi",
  "Kota Depok", "Kota Bogor", "Kota Administrasi Jakarta Pusat",
  "Kota Administrasi Jakarta Utara", "Kota Administrasi Jakarta Barat",
  "Kota Administrasi Jakarta Timur", "Kota Administrasi Jakarta Selatan",
  "Tanjung Pinang", "Batam", "Pekanbaru", "Dumai", "Jambi",
  "Bengkulu", "Bandar Lampung", "Metro", "Pangkal Pinang",
  "Sungailiat", "Tanjab Barat", "Sungai Penuh", "Rohil",
  "Kampar", "Rokan Hulu", "Siak", "Inhu", "Inhil", "Kuansing",
  "Pelalawan", "Meranti", "Labuhanbatu", "Langkat", "Karo",
  "Simalungun", "Dairi", "Toba", "Samosir", "Pematangsiantar",
  "Tebingtinggi", "Binjai", "Lubuklinggau", "Prabumulih",
  "Lahat", "Muara Enim", "Ogan Ilir", "OKU", "Baturaja",
  "Musi Banyuasin", "Banyuasin", "Palembang", "Pringsewu",
  "Tanggamus", "Lampung Barat", "Lampung Utara", "Way Kanan",
  "Tulang Bawang", "Mesuji", "Pesawaran", "Lampung Timur",
  "Lampung Selatan", "OKI", "OKU Timur", "OKU Selatan",
  "Pagar Alam", "Empat Lawang", "Solok", "Bukittinggi",
  "Payakumbuh", "Padang Panjang", "Sawahlunto", "Pesisir Selatan",
  "Solok Selatan", "Sijunjung", "Tanah Datar", "Agam",
  "Lima Puluh Kota", "Mentawai", "Kepulauan Mentawai",
  "Nias", "Mandailing Natal", "Padang Lawas", "Padang Lawas Utara",
  "Humbang Hasundutan", "Tapanuli Utara", "Tapanuli Selatan",
  "Tapanuli Tengah", "Pakpak Bharat", "Serdang Bedagai",
  "Batubara", "Asahan", "Karo", "Deli Serdang",
  "Padang Sidempuan", "Tanjung Balai", "Sibolga",
  "Gunungsitoli", "Nias Selatan",
];

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const q = searchParams.get("q")?.toLowerCase() || "";

  if (!q || q.length < 2) {
    return NextResponse.json({ results: [] });
  }

  const matches = KOTA_INDONESIA.filter((k) => k.toLowerCase().includes(q))
    .slice(0, 8)
    .map((k) => ({ name: k }));

  return NextResponse.json({ results: matches });
}
