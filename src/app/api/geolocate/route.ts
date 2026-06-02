import { NextRequest, NextResponse } from "next/server";

export async function GET(request: NextRequest) {
  const forwarded = request.headers.get("x-forwarded-for");
  const realIp = request.headers.get("x-real-ip");
  const clientIp = forwarded?.split(",")[0]?.trim() || realIp || "";

  if (!clientIp) {
    return NextResponse.json({ error: "IP tidak terdeteksi" }, { status: 404 });
  }

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 3000);

    const res = await fetch(
      `http://ip-api.com/json/${clientIp}?fields=status,country,countryCode,city,lat,lon`,
      { signal: controller.signal }
    );
    clearTimeout(timeout);

    if (!res.ok) {
      return NextResponse.json({ error: "Gagal deteksi lokasi" }, { status: 500 });
    }

    const data = await res.json();

    if (data.status !== "success" || !data.city) {
      return NextResponse.json({ error: "Lokasi tidak terdeteksi" }, { status: 404 });
    }

    return NextResponse.json({
      city: data.city,
      lat: data.lat,
      lon: data.lon,
      country: data.country,
      countryCode: data.countryCode,
      ip: clientIp,
    });
  } catch (e: unknown) {
    const message = e instanceof Error ? e.message : "Gagal deteksi lokasi";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
