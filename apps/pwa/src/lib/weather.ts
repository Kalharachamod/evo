import { useEffect } from 'react';
import { useAppStore } from '@/store/useAppStore';
import type { WeatherInfo } from '@/types';

/**
 * Real weather from Open-Meteo (free, no API key): https://open-meteo.com
 * The farm's place is found from the district and country given at registration.
 */
const GEO = 'https://geocoding-api.open-meteo.com/v1/search';
const FORECAST = 'https://api.open-meteo.com/v1/forecast';
const REFRESH_MS = 30 * 60_000;

/** WMO weather codes → plain words. */
function condition(code: number) {
  if (code === 0) return 'Clear';
  if (code <= 2) return 'Partly Cloudy';
  if (code === 3) return 'Cloudy';
  if (code <= 48) return 'Foggy';
  if (code <= 57) return 'Drizzle';
  if (code <= 67) return 'Rain';
  if (code <= 77) return 'Snow';
  if (code <= 82) return 'Rain Showers';
  if (code <= 86) return 'Snow Showers';
  return 'Thunderstorm';
}

/** District + country → latitude/longitude. Falls back to the country itself. */
export async function findPlace(district: string, country: string): Promise<[number, number] | null> {
  for (const name of [district, country]) {
    if (!name) continue;
    const res = await fetch(`${GEO}?${new URLSearchParams({ name, count: '10', language: 'en', format: 'json' })}`, { signal: AbortSignal.timeout(8000) });
    if (!res.ok) continue;
    const j = (await res.json()) as { results?: { latitude: number; longitude: number; country?: string }[] };
    const hit = j.results?.find((r) => r.country?.toLowerCase() === country.toLowerCase());
    if (hit) return [hit.latitude, hit.longitude];
  }
  return null;
}

export async function fetchWeather(lat: number, lng: number, location: string): Promise<WeatherInfo> {
  const q = new URLSearchParams({
    latitude: String(lat),
    longitude: String(lng),
    current: 'temperature_2m,relative_humidity_2m,wind_speed_10m,weather_code',
    daily: 'temperature_2m_max,temperature_2m_min,precipitation_probability_max,relative_humidity_2m_max',
    timezone: 'auto',
    forecast_days: '4',
  });
  const res = await fetch(`${FORECAST}?${q}`, { signal: AbortSignal.timeout(10_000) });
  if (!res.ok) throw new Error(`weather ${res.status}`);
  const j = (await res.json()) as {
    current: { temperature_2m: number; relative_humidity_2m: number; wind_speed_10m: number; weather_code: number };
    daily: { time: string[]; temperature_2m_max: number[]; temperature_2m_min: number[]; precipitation_probability_max: (number | null)[]; relative_humidity_2m_max: number[] };
  };
  return {
    location,
    lat,
    lng,
    fetchedAt: new Date().toISOString(),
    tempC: Math.round(j.current.temperature_2m),
    condition: condition(j.current.weather_code),
    humidity: Math.round(j.current.relative_humidity_2m),
    windKmh: Math.round(j.current.wind_speed_10m),
    daily: j.daily.time.map((date, i) => ({
      date,
      high: Math.round(j.daily.temperature_2m_max[i]),
      low: Math.round(j.daily.temperature_2m_min[i]),
      rain: j.daily.precipitation_probability_max[i] ?? 0,
      humidityMax: Math.round(j.daily.relative_humidity_2m_max[i]),
    })),
  };
}

/** Keeps the farm's weather fresh (every 30 min while the app is open, and when back online). Mounted once in AppShell. */
export function useWeatherSync() {
  const profile = useAppStore((s) => s.profile);
  const key = profile ? `${profile.district}|${profile.country}|${profile.coords?.join(',') ?? ''}` : '';

  useEffect(() => {
    if (!profile) return;
    let stopped = false;
    const run = async () => {
      if (!navigator.onLine) return;
      const s = useAppStore.getState();
      const p = s.profile;
      if (!p) return;
      try {
        let coords = p.coords;
        if (!coords) {
          coords = (await findPlace(p.district, p.country)) ?? undefined;
          if (!coords || stopped) return;
          s.setCoords(coords);
        }
        const w = s.weather;
        const samePlace = w && Math.abs(w.lat - coords[0]) < 0.01 && Math.abs(w.lng - coords[1]) < 0.01;
        if (samePlace && Date.now() - +new Date(w.fetchedAt) < REFRESH_MS) return;
        const fresh = await fetchWeather(coords[0], coords[1], p.district || p.country);
        if (!stopped) useAppStore.getState().setWeather(fresh);
      } catch {
        /* offline or service down: keep the last saved weather */
      }
    };
    run();
    const timer = window.setInterval(run, REFRESH_MS);
    window.addEventListener('online', run);
    return () => {
      stopped = true;
      window.clearInterval(timer);
      window.removeEventListener('online', run);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
}
