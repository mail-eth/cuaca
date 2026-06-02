import { NextRequest, NextResponse } from "next/server";

// Open-Meteo: free, no API key, covers global weather + AQI
const OWM_KEY = process.env.OPENWEATHER_API_KEY || "";

// Indonesian city geocoding via Nominatim (free)
async function geocodeCity(city: string) {
  const res = await fetch(
    `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(city)}+indonesia&format=json&limit=5&accept-language=id`,
    { headers: { "User-Agent": "CuacaApp/1.0" } }
  );
  const data = await res.json();
  if (!data?.length) return null;
  return { lat: parseFloat(data[0].lat), lon: parseFloat(data[0].lon), name: data[0].display_name };
}

// Reverse geocode lat/lon → city name
async function reverseGeocode(lat: number, lon: number) {
  const res = await fetch(
    `https://nominatim.openstreetmap.org/reverse?lat=${lat}&lon=${lon}&format=json&accept-language=id&zoom=10`,
    { headers: { "User-Agent": "CuacaApp/1.0" } }
  );
  const data = await res.json();
  if (!data?.address) return "Lokasi Tidak Diketahui";
  const addr = data.address;
  return addr.city || addr.town || addr.village || addr.suburb || addr.state || "Lokasi Tidak Diketahui";
}

// Fetch weather from Open-Meteo (free, no key)
async function fetchWeather(lat: number, lon: number) {
  const params = new URLSearchParams({
    latitude: String(lat),
    longitude: String(lon),
    current: "temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m,cloud_cover,pressure_msl,visibility",
    hourly: "temperature_2m,weather_code",
    daily: "weather_code,temperature_2m_max,temperature_2m_min",
    timezone: "Asia/Jakarta",
    forecast_days: "5",
  });

  const [weatherRes, aqiRes] = await Promise.all([
    fetch(`https://api.open-meteo.com/v1/forecast?${params}`),
    fetch(`https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${lat}&longitude=${lon}&current=european_aqi,pm2_5,pm10,carbon_monoxide,nitrogen_dioxide,sulphur_dioxide,ozone`),
  ]);

  const weather = await weatherRes.json();
  const aqiData = await aqiRes.json();

  // Map WMO weather codes to OWM-like icon IDs for compatibility with our icon mapper
  function wmoToCode(wmo: number): number {
    if (wmo === 0) return 800; // Clear
    if (wmo === 1) return 801; // Mainly clear
    if (wmo === 2) return 802; // Partly cloudy
    if (wmo === 3) return 804; // Overcast
    if (wmo === 45 || wmo === 48) return 741; // Fog
    if (wmo >= 51 && wmo <= 55) return 310; // Drizzle
    if (wmo >= 56 && wmo <= 57) return 310; // Freezing drizzle
    if (wmo >= 61 && wmo <= 63) return 500; // Rain
    if (wmo >= 65 && wmo <= 67) return 502; // Heavy rain
    if (wmo >= 71 && wmo <= 77) return 600; // Snow
    if (wmo >= 80 && wmo <= 82) return 500; // Rain showers
    if (wmo >= 85 && wmo <= 86) return 600; // Snow showers
    if (wmo >= 95 && wmo <= 99) return 232; // Thunderstorm
    return 802;
  }

  // Current — parse time as Jakarta local
  const cur = weather.current;
  const [curDatePart, curHourPart] = cur.time.split("T");
  const [cy, cm, cd] = curDatePart.split("-").map(Number);
  const ch = parseInt(curHourPart.split(":")[0], 10);
  const curMs = Date.UTC(cy, cm - 1, cd, ch, 0, 0) - 7 * 3600000;
  const current = {
    dt: Math.floor(curMs / 1000),
    temp: Math.round(cur.temperature_2m),
    feels_like: Math.round(cur.apparent_temperature),
    temp_min: Math.round(cur.temperature_2m - 2),
    temp_max: Math.round(cur.temperature_2m + 3),
    humidity: cur.relative_humidity_2m,
    pressure: Math.round(cur.pressure_msl),
    visibility: cur.visibility ? Math.round(cur.visibility / 1000) : 10,
    wind_speed: Math.round(cur.wind_speed_10m),
    weather: [{ id: wmoToCode(cur.weather_code), description: "", icon: "" }],
    clouds: cur.cloud_cover,
  };

  // Hourly (next 8) — Open-Meteo times are in the requested timezone
  const hourly = [];
  const nowMs = Date.now();
  for (let i = 0; i < weather.hourly.time.length; i++) {
    const tStr = weather.hourly.time[i];
    // Parse "YYYY-MM-DDTHH:MM" as local Jakarta time
    const [datePart, hourPart] = tStr.split("T");
    const [y, m, d] = datePart.split("-").map(Number);
    const h = parseInt(hourPart, 10);
    const entryMs = Date.UTC(y, m - 1, d, h, 0, 0) - 7 * 3600000; // UTC+7 offset
    if (entryMs < nowMs - 3600000) continue; // skip past hours
    if (hourly.length >= 8) break;
    hourly.push({
      dt: Math.floor(entryMs / 1000),
      temp: Math.round(weather.hourly.temperature_2m[i]),
      weather: [{ id: wmoToCode(weather.hourly.weather_code[i]), description: "", icon: "" }],
    });
  }

  // Daily
  const daily = weather.daily.time.map((t: string, i: number) => {
    const [y, m, d] = t.split("-").map(Number);
    const dayMs = Date.UTC(y, m - 1, d, 12, 0, 0) - 7 * 3600000;
    return {
      dt: Math.floor(dayMs / 1000),
      temp_min: Math.round(weather.daily.temperature_2m_min[i]),
      temp_max: Math.round(weather.daily.temperature_2m_max[i]),
      weather: [{ id: wmoToCode(weather.daily.weather_code[i]), description: "", icon: "" }],
    };
  });

  // AQI - map European AQI to simple 1-5 scale
  const euAqi = aqiData.current?.european_aqi || 20;
  let aqiScale = 1;
  if (euAqi > 200) aqiScale = 5;
  else if (euAqi > 100) aqiScale = 4;
  else if (euAqi > 50) aqiScale = 3;
  else if (euAqi > 25) aqiScale = 2;

  return {
    current,
    hourly,
    daily,
    aqi: {
      aqi: aqiScale,
      euAqi,
      components: {
        pm2_5: aqiData.current?.pm2_5 || 0,
        pm10: aqiData.current?.pm10 || 0,
        co: aqiData.current?.carbon_monoxide || 0,
        no2: aqiData.current?.nitrogen_dioxide || 0,
        so2: aqiData.current?.sulphur_dioxide || 0,
        o3: aqiData.current?.ozone || 0,
      },
    },
  };
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const city = searchParams.get("city");
  const lat = searchParams.get("lat");
  const lon = searchParams.get("lon");

  try {
    let latitude: number, longitude: number, cityName: string;

    if (city) {
      const geo = await geocodeCity(city);
      if (!geo) return NextResponse.json({ error: "Kota tidak ditemukan" }, { status: 404 });
      latitude = geo.lat;
      longitude = geo.lon;
      cityName = city;
    } else if (lat && lon) {
      latitude = parseFloat(lat);
      longitude = parseFloat(lon);
      cityName = await reverseGeocode(latitude, longitude);
    } else {
      return NextResponse.json({ error: "Parameter city atau lat/lon diperlukan" }, { status: 400 });
    }

    const weather = await fetchWeather(latitude, longitude);

    return NextResponse.json({
      city: cityName,
      lat: latitude,
      lon: longitude,
      ...weather,
    });
  } catch (err) {
    console.error("Weather API error:", err);
    return NextResponse.json({ error: "Gagal mengambil data cuaca" }, { status: 500 });
  }
}
