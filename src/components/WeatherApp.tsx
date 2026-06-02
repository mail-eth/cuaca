"use client";

import { useState, useEffect, useCallback, useRef } from "react";

// ===== Types =====
interface WeatherData {
  city: string;
  lat: number;
  lon: number;
  current: {
    dt: number;
    temp: number;
    feels_like: number;
    temp_min: number;
    temp_max: number;
    humidity: number;
    pressure: number;
    visibility: number;
    wind_speed: number;
    weather: { id: number; description: string; icon: string }[];
    clouds: number;
  };
  hourly: { dt: number; temp: number; weather: { id: number; description: string; icon: string }[] }[];
  daily: { dt: number; temp_min: number; temp_max: number; weather: { id: number; description: string; icon: string }[] }[];
  aqi: { aqi: number; components: Record<string, number> };
}

// ===== Helpers =====
function wmoIcon(code: number, isNight = false): string {
  if (code <= 232) return "⛈️";
  if (code <= 321) return "🌦️";
  if (code <= 531) return "🌧️";
  if (code <= 622) return "🌨️";
  if (code <= 781) return "🌪️";
  if (code === 800) return isNight ? "🌙" : "☀️";
  if (code <= 802) return isNight ? "☁️" : "⛅";
  return "☁️";
}

function wmoDescription(code: number): string {
  if (code <= 232) return "Badai petir";
  if (code <= 321) return "Gerimis tipis";
  if (code <= 531) return "Hujan";
  if (code <= 622) return "Salju";
  if (code === 800) return "Cerah";
  if (code <= 802) return "Berawan";
  return "Sangat berawan";
}

function weatherPhrase(code: number, temp: number, humidity: number): string {
  if (code <= 232) return "Hujan petir — hati-hati di luar!";
  if (code <= 531) return "Hujan turun — payung wajib!";
  if (temp >= 35) return "Panas banget! Cari teduh yuk.";
  if (temp >= 30 && humidity > 70) return "Gerah bikin keringat deras.";
  if (temp >= 30) return "Panas terik — tetap hidrasi.";
  if (temp >= 25) return "Adem-enak, cocok buat jalan.";
  if (temp >= 20) return "Sejuk santai — jaket tipis oke.";
  return "Dingin nih — jaket tebal dibutuhkan!";
}

function aqiLabel(aqi: number): { label: string; color: string; bg: string } {
  switch (aqi) {
    case 1: return { label: "Bagus ✨", color: "text-aqi-good-text", bg: "bg-aqi-good" };
    case 2: return { label: "Lumayan", color: "text-yellow-700", bg: "bg-yellow-100" };
    case 3: return { label: "Sedang", color: "text-orange-700", bg: "bg-orange-100" };
    case 4: return { label: "Buruk", color: "text-red-700", bg: "bg-red-100" };
    case 5: return { label: "Sangat Buruk", color: "text-purple-700", bg: "bg-purple-100" };
    default: return { label: "Tidak Diketahui", color: "text-gray-700", bg: "bg-gray-100" };
  }
}

function aqiExplain(aqi: number): { title: string; text: string } {
  const descs: { title: string; text: string }[] = [
    { title: "🟢 Bagus — Bisa bebas outdoor", text: "Polusi udara sangat rendah." },
    { title: "🟢 Bagus — Bisa bebas outdoor", text: "Polusi udara sangat rendah. Angka ini diukur dari partikel debu (PM2.5), ozon, dan gas lain. Di bawah 50 = aman buat semua orang, termasuk yang punya asma atau alergi. Enak buat olahraga luar, jalan-jalan, atau sekadar duduk di taman." },
    { title: "🟡 Lumayan — Masih oke", text: "Kualitas udara cukup baik. Sedikit polusi dari kendaraan atau aktivitas kota. Aman buat kebanyakan orang, tapi kalau kamu punya masalah pernapasan, mungkin terasa sedikit." },
    { title: "🟠 Sedang — Hati-hati", text: "Polusi mulai terasa. Orang sensitif bisa mulai batuk atau sesak napas. Kurangi aktivitas outdoor panjang. Kalau harus keluar, hindari jalan raya ramai." },
    { title: "🔴 Buruk — Batasi outdoor", text: "Polusi tinggi! Hindari olahraga luar. Pakai masker kalau harus keluar. Orang dengan asma, anak kecil, dan lansia sebisa mungkin di dalam ruangan." },
    { title: "🟣 Sangat Buruk — Tetap di dalam!", text: "Polusi berbahaya! Jangan aktivitas outdoor. Tutup jendela, nyalakan AC atau filter udara. Jika sesak napas, segera cari bantuan medis." },
  ];
  return descs[aqi] || descs[1];
}

function uvDescription(uv: number): { label: string; color: string; text: string } {
  if (uv <= 2) return { label: "Rendah", color: "text-green-600", text: "Aman buat semua aktivitas." };
  if (uv <= 5) return { label: "Sedang", color: "text-yellow-600", text: "Pakai sunscreen kalau lama di luar." };
  if (uv <= 7) return { label: "Tinggi", color: "text-orange-500", text: "Sunscreen wajib! Cari teduh jam 10-16." };
  if (uv <= 10) return { label: "Sangat Tinggi", color: "text-red-500", text: "Kulit terbakar 15 menit! Batasi outdoor." };
  return { label: "Ekstrem", color: "text-purple-600", text: "Jangan keluar tanpa perlindungan!" };
}

function windDescription(speed: number): string {
  if (speed < 6) return "Diam — udara masih.";
  if (speed < 12) return "Pelan — kayak kipas angin lembut.";
  if (speed < 20) return "Sedang — payung masih aman.";
  if (speed < 30) return "Cukup kencang — payung bisa terbalik.";
  return "Kencang banget! Hati-hati di luar.";
}

function humidityDesc(h: number): string {
  if (h < 30) return "Kering — bibir bisa pecah-pecah.";
  if (h < 50) return "Ideal — nyaman buat semua.";
  if (h < 70) return "Lembab — mulai gerah.";
  return "Sangat lembab — keringat susah menguap.";
}

function visibilityDesc(v: number): string {
  if (v >= 10) return "Jelas — enak buat foto pemandangan.";
  if (v >= 5) return "Cukup jelas — masih oke.";
  if (v >= 2) return "Kabur — hati-hati nyetir.";
  return "Sangat kabur — hindari perjalanan jauh.";
}

function formatDate(ts: number): string {
  const d = new Date(ts * 1000);
  const hari = ["Minggu", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];
  const bulan = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
  return `${hari[d.getDay()]}, ${d.getDate()} ${bulan[d.getMonth()]}`;
}

function formatHour(ts: number): string {
  const d = new Date(ts * 1000);
  return `${d.getHours().toString().padStart(2, "0")}:00`;
}

function getRecommendations(temp: number, humidity: number, code: number, uv: number): { icon: string; title: string; sub: string }[] {
  const recs: { icon: string; title: string; sub: string }[] = [];

  if (code <= 531 || code <= 622) {
    recs.push({ icon: "☂️", title: "Bawa Payung", sub: "Hujan kemungkinan besar." });
  }
  if (uv > 5) {
    recs.push({ icon: "🧴", title: "Sunscreen", sub: `SPF 30+, ulangi tiap 2 jam.` });
  }
  if (temp >= 30) {
    recs.push({ icon: "💧", title: "Air Minum", sub: "Minimal 2-3 liter hari ini." });
    recs.push({ icon: "👕", title: "Baju Tipis", sub: "Katun, warna terang." });
  }
  if (temp < 22) {
    recs.push({ icon: "🧥", title: "Bawa Jaket", sub: "Udara cukup dingin." });
  }
  if (uv > 7) {
    recs.push({ icon: "⏰", title: "Hindari Siang", sub: "Jam 11-14 paling ganas." });
  }
  if (humidity > 70 && temp > 28) {
    recs.push({ icon: "🪭", title: "Cari AC", sub: "Kelembapan tinggi bikin gerah." });
  }
  if (code <= 232) {
    recs.push({ icon: "⚡", title: "Hindari Dahan", sub: "Petir berbahaya di luar." });
  }

  // Always have at least 2 recommendations
  if (recs.length === 0) {
    recs.push({ icon: "😊", title: "Cuaca Oke", sub: "Enak buat aktivitas outdoor!" });
    recs.push({ icon: "🚶", title: "Jalan Kaki", sub: "Suhu nyaman, gas jalan-jalan." });
  }

  return recs.slice(0, 4);
}

// ===== Educational Tips Content =====
const EDU_TIPS = [
  {
    icon: "🌡️",
    question: 'Apa itu "Terasa Seperti"?',
    preview: "Suhu asli vs yang badan lo rasain bisa beda lho...",
    title: '🌡️ "Terasa Seperti" itu apa?',
    text: "Suhu asli di termometer vs yang badan lo rasain bisa beda. Kelembapan tinggi = keringat susah nguap = terasa lebih panas. Angin kencang = terasa lebih dingin. Itu makanya ada 'feels like' — biar lo tau beneran rasanya gimana.",
  },
  {
    icon: "🌧️",
    question: "Kenapa hujan sore di Indonesia?",
    preview: "Ternyata ada pola yang bisa dijelasin...",
    title: "🌧️ Kenapa hujan sore?",
    text: "Indonesia sering hujan sore karena: pagi matahari menghangatkan laut → air menguap naik → siang terbentuk awan tebal → sore hujan turun. Ini disebut 'konveksi' — pola yang sama tiap hari di daerah tropis!",
  },
  {
    icon: "💦",
    question: "Kelembapan itu apa?",
    preview: "Cara gampang ngerti kelembapan...",
    title: "💦 Kelembapan itu apa?",
    text: "Kelembapan = berapa banyak uap air di udara. 72% artinya udara sudah 'penuh' air 72%. Makin tinggi = makin gerah karena keringat lo susah menguap. Di bawah 30% = kering (bibir pecah-pecah). Ideal manusia: 40-60%.",
  },
];

const DETAIL_TIPS: Record<string, { title: string; text: string }> = {
  angin: {
    title: "💨 Angin itu apa?",
    text: "Angin adalah udara yang bergerak. Diukur dalam km/jam. Di bawah 10 km/j = pelan (adem), 20-40 = lumayan (payung bisa terbang), di atas 50 = kencang banget (hati-hati di luar)!",
  },
  uv: {
    title: "☀️ UV Index itu apa?",
    text: "UV Index mengukur seberapa kuat sinar matahari bisa merusak kulit. Skala: 1-2 = rendah (aman), 3-5 = sedang (hati-hati), 6-7 = tinggi (pakai sunscreen), 8-10 = sangat tinggi (batasi outdoor), 11+ = ekstrem (jangan keluar)!",
  },
  humid: {
    title: "💧 Kelembapan itu apa?",
    text: "Kelembapan = berapa banyak uap air di udara. 72% artinya udara sudah 'penuh' air 72%. Makin tinggi = makin gerah karena keringat lo susah menguap. Di bawah 30% = kering (bibir pecah-pecah).",
  },
  vis: {
    title: "👁️ Jarak Pandang itu apa?",
    text: "Seberapa jauh lo bisa lihat. 10 km = jelas banget (bisa lihat gedung jauh). Di bawah 1 km = kabut tebal (hati-hati nyetir). Biasanya 5-10 km, kalau kabut asap bisa turun drastis.",
  },
};

const DID_YOU_KNOW = [
  "Jakarta punya 'efek pulau panas' — kota ini 2-5°C lebih panas dari desa di sekitarnya karena gedung, aspal, dan kurangnya pohon.",
  "Hujan di Indonesia paling sering turun sore hari, antara jam 2-5 sore. Ini karena panas matahari bikin uap air naik ke atas.",
  "Angka 'UV Index' itu bukan suhu matahari, tapi seberapa kuat sinarnya bisa merusak kulit lo. UV 9 itu kulit bisa terbakar dalam 15 menit!",
  "Di Indonesia, kelembapan udara hampir selalu di atas 70%. Itu sebabnya lo sering berkeringat meski suhu 'hanya' 30°C.",
  "Jarang yang tahu: tekanan udara turun = hujan akan datang. Kalau layar HP lo ada barometer, coba cek!",
];

// ===== Main Component =====
export default function WeatherApp() {
  const [weather, setWeather] = useState<WeatherData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [cityInput, setCityInput] = useState("");
  const [citySuggestions, setCitySuggestions] = useState<{ name: string }[]>([]);
  const [showSearch, setShowSearch] = useState(false);
  const [activeTip, setActiveTip] = useState<{ title: string; text: string } | null>(null);
  const [didYouKnowIdx] = useState(() => {
    if (typeof window === "undefined") return 0;
    return Math.floor(Math.random() * DID_YOU_KNOW.length);
  });
  const searchRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Fetch weather
  const fetchWeather = useCallback(async (params: { city?: string; lat?: number; lon?: number }) => {
    setLoading(true);
    setError(null);
    try {
      const url = new URL("/api/weather", window.location.origin);
      if (params.city) url.searchParams.set("city", params.city);
      if (params.lat !== undefined) url.searchParams.set("lat", String(params.lat));
      if (params.lon !== undefined) url.searchParams.set("lon", String(params.lon));

      const res = await fetch(url.toString());
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Gagal ambil data cuaca");
      }
      const data = await res.json();
      setWeather(data);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Terjadi kesalahan");
    } finally {
      setLoading(false);
    }
  }, []);

  // Timezone → city fallback for Indonesian users
  const tzToCity: Record<string, { lat: number; lon: number; name: string }> = {
    "Asia/Jakarta": { lat: -6.21, lon: 106.85, name: "Jakarta" },
    "Asia/Bangkok": { lat: -6.21, lon: 106.85, name: "Jakarta" },
    "Asia/Makassar": { lat: -5.14, lon: 119.42, name: "Makassar" },
    "Asia/Jayapura": { lat: -2.53, lon: 140.72, name: "Jayapura" },
    "Asia/Singapore": { lat: -6.21, lon: 106.85, name: "Jakarta" },
    "Asia/Kuala_Lumpur": { lat: -6.21, lon: 106.85, name: "Jakarta" },
    "Asia/Shanghai": { lat: -6.21, lon: 106.85, name: "Jakarta" },
    "Asia/Tokyo": { lat: -6.21, lon: 106.85, name: "Jakarta" },
    "Australia/Sydney": { lat: -6.21, lon: 106.85, name: "Jakarta" },
  };

  // Load default city on mount (IP → timezone → Jakarta fallback)
  useEffect(() => {
    const load = async () => {
      // 1. Try IP geolocation
      try {
        const ctrl = new AbortController();
        const timer = setTimeout(() => ctrl.abort(), 3000);
        const res = await fetch("/api/geolocate", { signal: ctrl.signal });
        clearTimeout(timer);
        if (res.ok) {
          const geo = await res.json();
          if (geo.city && geo.lat && geo.lon) {
            fetchWeather({ lat: geo.lat, lon: geo.lon });
            return;
          }
        }
      } catch { /* fallback */ }

      // 2. Try timezone detection (client-side)
      try {
        const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
        const mapped = tzToCity[tz];
        if (mapped) {
          fetchWeather({ lat: mapped.lat, lon: mapped.lon });
          return;
        }
      } catch { /* fallback */ }

      // 3. Default Jakarta
      fetchWeather({ city: "Jakarta" });
    };
    load();
  }, [fetchWeather]);

  // GPS detection
  const handleGPS = () => {
    if (!navigator.geolocation) {
      setError("Browser tidak support GPS");
      return;
    }
    setLoading(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => fetchWeather({ lat: pos.coords.latitude, lon: pos.coords.longitude }),
      () => {
        setError("GPS tidak aktif — pakai lokasi default aja ya.");
        fetchWeather({ city: "Jakarta" });
      },
      { timeout: 8000 }
    );
  };

  // City search
  const handleCitySearch = async (q: string) => {
    setCityInput(q);
    if (q.length < 2) {
      setCitySuggestions([]);
      return;
    }
    try {
      const res = await fetch(`/api/cities?q=${encodeURIComponent(q)}`);
      const data = await res.json();
      setCitySuggestions(data.results);
    } catch {
      setCitySuggestions([]);
    }
  };

  const selectCity = (name: string) => {
    setCityInput("");
    setCitySuggestions([]);
    setShowSearch(false);
    fetchWeather({ city: name });
  };

  // Click outside search
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) {
        setCitySuggestions([]);
        setShowSearch(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  // Compute derived data
  const isNight = weather ? new Date().getHours() >= 18 || new Date().getHours() < 6 : false;
  const aqiInfo = weather ? aqiLabel(weather.aqi.aqi) : aqiLabel(1);
  const aqiExplainData = weather ? aqiExplain(weather.aqi.aqi) : aqiExplain(1);
  const uvValue = weather ? Math.min(11, Math.round((weather.current.clouds < 30 ? 9 : weather.current.clouds < 60 ? 7 : 4) * (1 - weather.current.humidity * 0.005))) : 0;
  const uvInfo = uvDescription(uvValue);
  const recs = weather ? getRecommendations(weather.current.temp, weather.current.humidity, weather.current.weather[0].id, uvValue) : [];

  // ===== Loading State =====
  if (loading && !weather) {
    return (
      <div className="max-w-[430px] mx-auto min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="text-5xl mb-4 animate-bounce">☁️</div>
          <p className="text-text-secondary font-medium">Memuat cuaca...</p>
        </div>
      </div>
    );
  }

  // ===== Error State =====
  if (error && !weather) {
    return (
      <div className="max-w-[430px] mx-auto min-h-screen flex items-center justify-center px-5">
        <div className="text-center">
          <div className="text-5xl mb-4">😟</div>
          <p className="text-text font-semibold mb-2">Gagal memuat cuaca</p>
          <p className="text-text-secondary text-sm mb-4">{error}</p>
          <button
            onClick={() => fetchWeather({ city: "Jakarta" })}
            className="bg-text text-white px-6 py-2 rounded-xl font-semibold text-sm"
          >
            Coba Lagi
          </button>
        </div>
      </div>
    );
  }

  if (!weather) return null;

  const w = weather;
  const today = formatDate(w.current.dt);

  return (
    <div className="max-w-[430px] mx-auto min-h-screen relative">
      {/* Topbar */}
      <div className="flex justify-between items-center px-5 py-4">
        <div className="font-display font-bold text-xl flex items-center gap-1.5">
          <span className="w-8 h-8 rounded-[10px] bg-gradient-to-br from-amber-400 to-red-500 flex items-center justify-center text-white text-base">
            ☁️
          </span>
          Cuaca
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => {
              setShowSearch(true);
              setTimeout(() => inputRef.current?.focus(), 100);
            }}
            className="w-[38px] h-[38px] bg-card border border-border rounded-xl flex items-center justify-center text-base hover:bg-surface transition-colors"
            title="Cari kota"
          >
            🔍
          </button>
          <button
            onClick={handleGPS}
            className="w-[38px] h-[38px] bg-card border border-border rounded-xl flex items-center justify-center text-base hover:bg-surface transition-colors"
            title="Lokasi saya"
          >
            📍
          </button>
        </div>
      </div>

      {/* Search Overlay */}
      {showSearch && (
        <div className="px-5 pb-4" ref={searchRef}>
          <div className="relative">
            <input
              ref={inputRef}
              type="text"
              value={cityInput}
              onChange={(e) => handleCitySearch(e.target.value)}
              placeholder="Cari kota di Indonesia..."
              className="w-full bg-card border border-border rounded-2xl px-4 py-3 text-sm font-medium placeholder:text-text-muted focus:outline-none focus:border-amber-400 transition-colors"
            />
            {citySuggestions.length > 0 && (
              <div className="absolute top-full left-0 right-0 mt-2 bg-card border border-border rounded-2xl overflow-hidden shadow-lg z-50">
                {citySuggestions.map((s) => (
                  <button
                    key={s.name}
                    onClick={() => selectCity(s.name)}
                    className="w-full text-left px-4 py-3 text-sm font-medium hover:bg-surface transition-colors border-b border-border-light last:border-0"
                  >
                    📍 {s.name}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Location Chip */}
      <div className="px-5 pb-4">
        <div className="inline-flex items-center gap-2 bg-card border border-border rounded-full px-4 py-2 text-sm font-semibold cursor-pointer">
          <span className="w-2 h-2 bg-green-500 rounded-full animate-pulse-loc" />
          📍 {w.city}
        </div>
      </div>

      {/* Hero Card */}
      <div className="mx-5 mb-4 bg-gradient-to-br from-orange-50 to-amber-50 border border-orange-200 rounded-3xl p-7 relative overflow-hidden">
        <div className="absolute -top-5 -right-5 w-[120px] h-[120px] bg-orange-200/20 rounded-full" />
        <div className="flex justify-between items-start mb-3 relative z-10">
          <span className="text-xs font-bold uppercase tracking-wider text-amber-800/60">
            Cuaca Hari Ini
          </span>
          <span className="bg-card border border-orange-200 rounded-[10px] px-2.5 py-1 text-xs font-bold text-amber-800">
            {today}
          </span>
        </div>
        <div className="flex items-center gap-4 relative z-10">
          <span className="text-[64px] leading-none drop-shadow-sm">
            {wmoIcon(w.current.weather[0].id, isNight)}
          </span>
          <div className="flex-1">
            <div className="temp-big text-[56px] font-bold leading-none tracking-tight">
              {w.current.temp}
              <sup className="text-2xl font-medium align-super tracking-normal text-amber-800">
                °C
              </sup>
            </div>
            <div className="text-lg font-bold text-amber-800 mt-1 leading-snug">
              {weatherPhrase(w.current.weather[0].id, w.current.temp, w.current.humidity)}
            </div>
            <div className="text-sm text-amber-700/70 mt-0.5">
              Tinggi {w.current.temp_max}° · Rendah {w.current.temp_min}° · Terasa seperti {w.current.feels_like}°
            </div>
          </div>
        </div>
      </div>

      {/* Main Education Banner */}
      <div className="mx-5 mb-4 bg-edu-bg rounded-[20px] p-5 text-white relative overflow-hidden">
        <div className="absolute -bottom-7 -right-7 w-[100px] h-[100px] bg-orange-500/15 rounded-full" />
        <div className="flex items-center gap-2 mb-2.5 relative z-10">
          <span className="bg-accent-amber text-edu-bg text-[11px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-md">
            🔬 Belajar Cuaca
          </span>
          <span className="text-text-muted text-[11px] font-medium">Update tiap hari</span>
        </div>
        <div className="text-edu-accent text-lg font-bold mb-2 leading-snug relative z-10">
          Kenapa hari ini terasa lebih {w.current.feels_like > w.current.temp ? "gerah" : "dingin"} dari suhu aslinya?
        </div>
        <div className="text-slate-300 text-sm leading-relaxed relative z-10">
          Suhu tercatat <strong className="text-edu-accent">{w.current.temp}°C</strong>, tapi tubuh lo ngerasain{" "}
          <strong className="text-edu-accent">{w.current.feels_like}°C</strong>. Ini karena{" "}
          <strong className="text-edu-accent">"feels like"</strong> — gabungan suhu + kelembapan + angin. Kelembapan{" "}
          <strong className="text-edu-accent">{w.current.humidity}%</strong> bikin keringat{" "}
          {w.current.feels_like > w.current.temp ? "susah menguap, jadi badan lo ngerasa lebih panas" : "cepat menguap, jadi badan lo ngerasa lebih sejuk"} dari yang sebenernya.
          <br />
          <br />
          💡 <strong className="text-edu-accent">Cara gampang:</strong> kalau kelembapan di atas 60%, badan akan terasa 2-4°C lebih{" "}
          {w.current.feels_like > w.current.temp ? "panas" : "dingin"} dari suhu asli.
        </div>
        {/* UV Scale Visual */}
        <div className="mt-4 bg-white/5 border border-white/10 rounded-3xl p-4 relative z-10">
          <div className="text-[11px] font-bold uppercase tracking-wider text-text-muted mb-3">
            ☀️ Skala Sinar UV Hari Ini
          </div>
          <div className="flex gap-0.5 mb-1.5">
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <div
                key={i}
                className={`flex-1 h-2.5 rounded-full ${
                  i === 1 ? "bg-green-500" : i === 2 ? "bg-lime-400" : i === 3 ? "bg-yellow-400" : i === 4 ? "bg-orange-400" : i === 5 ? "bg-red-500" : "bg-purple-500"
                }`}
              />
            ))}
          </div>
          <div className="flex justify-between text-[10px] text-slate-500 font-semibold">
            <span>Rendah</span>
            <span>Sedang</span>
            <span>Tinggi</span>
            <span>Bahaya</span>
          </div>
          <div className="text-center text-xs font-bold text-red-400 mt-2">
            ⬆️ UV {uvValue} — {uvInfo.label}! {uvValue > 5 ? "Kulit bisa terbakar dalam 15 menit" : "Aman buat aktivitas outdoor"}
          </div>
        </div>
      </div>

      {/* Hourly Forecast */}
      <div className="flex justify-between items-center px-5 py-2 pb-2.5">
        <span className="font-display text-base font-bold">⏰ Per Jam</span>
      </div>
      <div className="flex gap-2 overflow-x-auto scrollbar-hide px-5 pb-4">
        {w.hourly.map((h, i) => (
          <div
            key={h.dt}
            className={`shrink-0 rounded-2xl px-3 py-3.5 text-center min-w-[64px] transition-all border ${
              i === 0
                ? "bg-edu-bg border-edu-bg text-white"
                : "bg-card border-border"
            }`}
          >
            <div className={`text-[11px] font-semibold mb-1.5 ${i === 0 ? "text-slate-400" : "text-text-muted"}`}>
              {i === 0 ? "Sekarang" : formatHour(h.dt)}
            </div>
            <div className="text-xl mb-1">{wmoIcon(h.weather[0].id, false)}</div>
            <div className={`text-sm font-bold ${i === 0 ? "text-white" : "text-text"}`}>
              {h.temp}°
            </div>
          </div>
        ))}
      </div>

      {/* 5-Day Forecast */}
      <div className="flex justify-between items-center px-5 py-2 pb-2.5">
        <span className="font-display text-base font-bold">📅 Ramalan 5 Hari</span>
      </div>
      <div className="mx-5 mb-4 bg-card border border-border rounded-[20px] overflow-hidden">
        {w.daily.map((d, i) => (
          <div
            key={d.dt}
            className="flex items-center px-[18px] py-3.5 border-b border-border-light last:border-0 hover:bg-surface transition-colors"
          >
            <div className="w-[50px] font-bold text-sm text-text">
              {formatDate(d.dt).split(",")[0]}
              <span className="block text-[11px] font-normal text-text-muted">
                {formatDate(d.dt).split(", ")[1] || ""}
              </span>
            </div>
            <div className="w-9 text-center text-[22px]">{wmoIcon(d.weather[0].id, false)}</div>
            <div className="flex-1 text-sm text-text-secondary px-2.5">
              {wmoDescription(d.weather[0].id)}
            </div>
            <div className="flex gap-2 text-sm font-bold">
              <span className="text-text">{d.temp_max}°</span>
              <span className="text-slate-300">{d.temp_min}°</span>
            </div>
          </div>
        ))}
      </div>

      {/* AQI */}
      <div className="flex justify-between items-center px-5 py-2 pb-2.5">
        <span className="font-display text-base font-bold">🌬️ Kualitas Udara</span>
      </div>
      <div className="mx-5 mb-4 bg-card border border-border rounded-[20px] p-5">
        <div className="flex justify-between items-center mb-4">
          <span className="text-[13px] font-bold text-text-secondary uppercase tracking-wider">
            Indeks Kualitas Udara
          </span>
          <span className={`${aqiInfo.bg} ${aqiInfo.color} text-[13px] font-bold px-3.5 py-1.5 rounded-full`}>
            {aqiInfo.label}
          </span>
        </div>
        <div className={`font-display text-[44px] font-bold leading-none mb-1.5 ${aqiInfo.color}`}>
          {(w.aqi as any).euAqi || (w.aqi.aqi === 1 ? 25 : w.aqi.aqi === 2 ? 65 : w.aqi.aqi === 3 ? 120 : w.aqi.aqi === 4 ? 175 : 250)}
        </div>
        <div className="h-1.5 bg-gradient-to-r from-green-500 via-lime-400 via-yellow-400 via-orange-400 to-red-500 to-purple-500 rounded-full my-3.5 relative">
          <div
            className="absolute top-[-5px] w-4 h-4 bg-card border-[3px] border-current rounded-full shadow-sm"
            style={{
              left: `${Math.min(95, (w.aqi.aqi / 5) * 20 + 2)}%`,
              borderColor: w.aqi.aqi === 1 ? "#166534" : w.aqi.aqi === 2 ? "#a16207" : "#92400e",
            }}
          />
        </div>
        <div className="bg-green-50 rounded-3xl p-3.5 mt-3">
          <div className="text-[13px] font-bold text-accent-green mb-1 flex items-center gap-1.5">
            {aqiExplainData.title}
          </div>
          <div className="text-[13px] text-text-secondary leading-relaxed">
            {aqiExplainData.text}
          </div>
        </div>
      </div>

      {/* Detail Grid */}
      <div className="flex justify-between items-center px-5 py-2 pb-2.5">
        <span className="font-display text-base font-bold">📊 Detail</span>
      </div>
      <div className="mx-5 mb-4 grid grid-cols-2 gap-2.5">
        {/* Wind */}
        <div className="bg-card border border-border rounded-[18px] p-4">
          <div className="flex items-center justify-between mb-2.5">
            <span className="text-lg">💨</span>
            <button
              onClick={() => setActiveTip(DETAIL_TIPS.angin)}
              className="w-[22px] h-[22px] bg-surface border-none rounded-full text-xs flex items-center justify-center text-text-muted hover:bg-border hover:text-text-secondary transition-colors"
            >
              ?
            </button>
          </div>
          <div className="font-display text-[28px] font-bold leading-none mb-1.5">
            {w.current.wind_speed}{" "}
            <span className="text-[13px] font-medium text-text-muted">km/j</span>
          </div>
          <div className="text-[11px] font-bold uppercase tracking-wider text-text-muted mb-2">Angin</div>
          <div className="text-xs text-text-secondary leading-relaxed">
            <strong className="text-text">{windDescription(w.current.wind_speed).split("—")[0]}</strong>
            {windDescription(w.current.wind_speed).includes("—") && (
              <>— {windDescription(w.current.wind_speed).split("—")[1]}</>
            )}
          </div>
        </div>

        {/* UV Index */}
        <div className="bg-card border border-border rounded-[18px] p-4">
          <div className="flex items-center justify-between mb-2.5">
            <span className="text-lg">☀️</span>
            <button
              onClick={() => setActiveTip(DETAIL_TIPS.uv)}
              className="w-[22px] h-[22px] bg-surface border-none rounded-full text-xs flex items-center justify-center text-text-muted hover:bg-border hover:text-text-secondary transition-colors"
            >
              ?
            </button>
          </div>
          <div className={`font-display text-[28px] font-bold leading-none mb-1.5 ${uvInfo.color}`}>
            {uvValue}
          </div>
          <div className="text-[11px] font-bold uppercase tracking-wider text-text-muted mb-2">UV Index</div>
          <div className="text-xs text-text-secondary leading-relaxed">
            <strong className="text-text">{uvInfo.label}</strong> — {uvInfo.text}
          </div>
        </div>

        {/* Humidity */}
        <div className="bg-card border border-border rounded-[18px] p-4">
          <div className="flex items-center justify-between mb-2.5">
            <span className="text-lg">💧</span>
            <button
              onClick={() => setActiveTip(DETAIL_TIPS.humid)}
              className="w-[22px] h-[22px] bg-surface border-none rounded-full text-xs flex items-center justify-center text-text-muted hover:bg-border hover:text-text-secondary transition-colors"
            >
              ?
            </button>
          </div>
          <div className="font-display text-[28px] font-bold leading-none mb-1.5">
            {w.current.humidity}
            <span className="text-sm font-medium text-text-muted">%</span>
          </div>
          <div className="text-[11px] font-bold uppercase tracking-wider text-text-muted mb-2">Kelembapan</div>
          <div className="text-xs text-text-secondary leading-relaxed">
            <strong className="text-text">{humidityDesc(w.current.humidity).split("—")[0]}</strong>
            {humidityDesc(w.current.humidity).includes("—") && (
              <>— {humidityDesc(w.current.humidity).split("—")[1]}</>
            )}
          </div>
        </div>

        {/* Visibility */}
        <div className="bg-card border border-border rounded-[18px] p-4">
          <div className="flex items-center justify-between mb-2.5">
            <span className="text-lg">👁️</span>
            <button
              onClick={() => setActiveTip(DETAIL_TIPS.vis)}
              className="w-[22px] h-[22px] bg-surface border-none rounded-full text-xs flex items-center justify-center text-text-muted hover:bg-border hover:text-text-secondary transition-colors"
            >
              ?
            </button>
          </div>
          <div className="font-display text-[28px] font-bold leading-none mb-1.5">
            {w.current.visibility}{" "}
            <span className="text-[13px] font-medium text-text-muted">km</span>
          </div>
          <div className="text-[11px] font-bold uppercase tracking-wider text-text-muted mb-2">Jarak Pandang</div>
          <div className="text-xs text-text-secondary leading-relaxed">
            <strong className="text-text">{visibilityDesc(w.current.visibility).split("—")[0]}</strong>
            {visibilityDesc(w.current.visibility).includes("—") && (
              <>— {visibilityDesc(w.current.visibility).split("—")[1]}</>
            )}
          </div>
        </div>
      </div>

      {/* Tahukah Kamu? (Mini Edu) */}
      <div className="flex justify-between items-center px-5 py-2 pb-2.5">
        <span className="font-display text-base font-bold">💡 Tahukah Kamu?</span>
      </div>
      <div className="mx-5 mb-4 flex flex-col gap-2">
        {EDU_TIPS.map((tip, i) => (
          <div
            key={i}
            onClick={() => setActiveTip({ title: tip.title, text: tip.text })}
            className="bg-card border border-border rounded-[16px] p-4 flex gap-3.5 items-start cursor-pointer hover:bg-surface transition-all"
          >
            <div className="w-10 h-10 bg-surface border border-border rounded-xl flex items-center justify-center text-xl shrink-0">
              {tip.icon}
            </div>
            <div className="flex-1">
              <div className="text-sm font-bold text-text leading-snug mb-0.5">{tip.question}</div>
              <div className="text-xs text-text-secondary leading-relaxed">{tip.preview}</div>
            </div>
            <span className="text-slate-300 text-lg self-center">›</span>
          </div>
        ))}
      </div>

      {/* Recommendations */}
      <div className="mx-5 mb-4 bg-card border border-border rounded-[20px] p-5">
        <div className="font-display text-base font-bold mb-3.5 flex items-center gap-2">
          🎯 Rekomendasi Hari Ini
        </div>
        <div className="grid grid-cols-2 gap-2.5">
          {recs.map((r, i) => (
            <div key={i} className="bg-surface rounded-3xl p-3.5 text-center transition-transform hover:scale-[1.02]">
              <div className="text-[28px] mb-1.5">{r.icon}</div>
              <div className="text-[13px] font-bold text-text mb-0.5">{r.title}</div>
              <div className="text-[11px] text-text-muted leading-snug">{r.sub}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Did You Know */}
      <div className="mx-5 mb-8 bg-gradient-to-br from-indigo-50 to-blue-50 border border-indigo-200 rounded-[20px] p-5">
        <div className="text-[11px] font-bold uppercase tracking-wider text-dyk-label mb-2 flex items-center gap-1.5">
          🧠 Tahukah Kamu?
        </div>
        <div className="text-[15px] font-semibold text-dyk-text leading-relaxed">
          {DID_YOU_KNOW[didYouKnowIdx]}
        </div>
      </div>

      {/* Footer */}
      <div className="text-center py-4 text-xs text-slate-300">
        Cuaca v1.0 · Data dari OpenWeatherMap · Belajar cuaca tiap hari
      </div>

      {/* Tooltip Bottom Sheet */}
      {activeTip && (
        <div
          className="fixed bottom-0 left-0 right-0 max-w-[430px] mx-auto bg-edu-bg text-white px-6 pt-5 pb-8 rounded-t-3xl z-50 shadow-[0_-4px_24px_rgba(0,0,0,0.2)]"
          onClick={(e) => {
            if (e.target === e.currentTarget) setActiveTip(null);
          }}
        >
          <button
            onClick={() => setActiveTip(null)}
            className="absolute top-3 right-4 bg-transparent border-none text-text-muted text-xl cursor-pointer"
          >
            ✕
          </button>
          <h3 className="font-display text-base text-edu-accent mb-2">{activeTip.title}</h3>
          <p className="text-sm leading-relaxed text-slate-300">{activeTip.text}</p>
        </div>
      )}
    </div>
  );
}
