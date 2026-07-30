import type { Appearance, Preferences } from "./types";

export type ResolvedAppearance = "light" | "dark";
export type SolarTransitionKind = "sunrise" | "sunset";

export interface SolarTransition {
  kind: SolarTransitionKind;
  at: Date;
}

interface SolarDay {
  sunrise: Date | null;
  sunset: Date | null;
  polar: ResolvedAppearance | null;
}

const VALID_APPEARANCES = new Set<Appearance>(["light", "dark", "system", "solar"]);
const SUN_ZENITH_DEGREES = 90.833;
const DAY_MS = 86_400_000;

function toRadians(value: number): number {
  return value * Math.PI / 180;
}

function toDegrees(value: number): number {
  return value * 180 / Math.PI;
}

function normalizeDegrees(value: number): number {
  return ((value % 360) + 360) % 360;
}

function normalizeHours(value: number): number {
  return ((value % 24) + 24) % 24;
}

function utcDayStart(date: Date): Date {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
}

function dayOfYear(date: Date): number {
  const start = Date.UTC(date.getUTCFullYear(), 0, 0);
  return Math.floor((Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()) - start) / DAY_MS);
}

function calculateSolarEvent(
  date: Date,
  latitude: number,
  longitude: number,
  kind: SolarTransitionKind,
): { at: Date | null; polar: ResolvedAppearance | null } {
  const sunrise = kind === "sunrise";
  const longitudeHour = longitude / 15;
  const approximateTime = dayOfYear(date) + ((sunrise ? 6 : 18) - longitudeHour) / 24;
  const meanAnomaly = (0.9856 * approximateTime) - 3.289;
  const trueLongitude = normalizeDegrees(
    meanAnomaly
      + (1.916 * Math.sin(toRadians(meanAnomaly)))
      + (0.02 * Math.sin(toRadians(2 * meanAnomaly)))
      + 282.634,
  );

  let rightAscension = normalizeDegrees(toDegrees(Math.atan(0.91764 * Math.tan(toRadians(trueLongitude)))));
  rightAscension += Math.floor(trueLongitude / 90) * 90 - Math.floor(rightAscension / 90) * 90;
  rightAscension /= 15;

  const sinDeclination = 0.39782 * Math.sin(toRadians(trueLongitude));
  const cosDeclination = Math.cos(Math.asin(sinDeclination));
  const cosHourAngle = (
    Math.cos(toRadians(SUN_ZENITH_DEGREES))
    - (sinDeclination * Math.sin(toRadians(latitude)))
  ) / (cosDeclination * Math.cos(toRadians(latitude)));

  if (cosHourAngle > 1) return { at: null, polar: "dark" };
  if (cosHourAngle < -1) return { at: null, polar: "light" };

  const hourAngle = sunrise
    ? 360 - toDegrees(Math.acos(cosHourAngle))
    : toDegrees(Math.acos(cosHourAngle));
  const localMeanTime = (hourAngle / 15) + rightAscension - (0.06571 * approximateTime) - 6.622;
  const utcHours = normalizeHours(localMeanTime) - longitudeHour;
  const start = utcDayStart(date).getTime();
  return { at: new Date(start + utcHours * 3_600_000), polar: null };
}

function calculateSolarDay(date: Date, latitude: number, longitude: number): SolarDay {
  const sunrise = calculateSolarEvent(date, latitude, longitude, "sunrise");
  const sunset = calculateSolarEvent(date, latitude, longitude, "sunset");
  return {
    sunrise: sunrise.at,
    sunset: sunset.at,
    polar: sunrise.polar ?? sunset.polar,
  };
}

export function normalizeAppearance(value: unknown): Appearance {
  return typeof value === "string" && VALID_APPEARANCES.has(value as Appearance)
    ? value as Appearance
    : "light";
}

export function parseSolarCoordinates(
  latitudeValue: unknown,
  longitudeValue: unknown,
): { latitude: number; longitude: number } | null {
  if (
    (typeof latitudeValue !== "string" && typeof latitudeValue !== "number")
    || (typeof longitudeValue !== "string" && typeof longitudeValue !== "number")
  ) return null;
  if (String(latitudeValue).trim() === "" || String(longitudeValue).trim() === "") return null;
  const latitude = Number(latitudeValue);
  const longitude = Number(longitudeValue);
  return Number.isFinite(latitude)
    && Number.isFinite(longitude)
    && latitude >= -90
    && latitude <= 90
    && longitude >= -180
    && longitude <= 180
    ? { latitude, longitude }
    : null;
}

export function resolveSolarAppearance(
  latitude: number,
  longitude: number,
  now = new Date(),
): ResolvedAppearance {
  const anchor = utcDayStart(now);
  let polar: ResolvedAppearance | null = null;

  for (let offset = -1; offset <= 1; offset += 1) {
    const day = new Date(anchor.getTime() + offset * DAY_MS);
    const solarDay = calculateSolarDay(day, latitude, longitude);
    polar ??= solarDay.polar;
    if (
      solarDay.sunrise
      && solarDay.sunset
      && now.getTime() >= solarDay.sunrise.getTime()
      && now.getTime() < solarDay.sunset.getTime()
    ) return "light";
  }

  return polar ?? "dark";
}

export function nextSolarTransition(
  latitude: number,
  longitude: number,
  now = new Date(),
): SolarTransition | null {
  const anchor = utcDayStart(now);
  const transitions: SolarTransition[] = [];
  for (let offset = -1; offset <= 3; offset += 1) {
    const day = calculateSolarDay(new Date(anchor.getTime() + offset * DAY_MS), latitude, longitude);
    if (day.sunrise && day.sunrise.getTime() > now.getTime()) transitions.push({ kind: "sunrise", at: day.sunrise });
    if (day.sunset && day.sunset.getTime() > now.getTime()) transitions.push({ kind: "sunset", at: day.sunset });
  }
  transitions.sort((left, right) => left.at.getTime() - right.at.getTime());
  return transitions[0] ?? null;
}

export function resolveAppearance(
  preferences: Pick<Preferences, "appearance" | "solarLatitude" | "solarLongitude">,
  now = new Date(),
  systemDark = false,
): ResolvedAppearance {
  const appearance = normalizeAppearance(preferences.appearance);
  if (appearance === "light" || appearance === "dark") return appearance;
  if (appearance === "system") return systemDark ? "dark" : "light";

  const coordinates = parseSolarCoordinates(preferences.solarLatitude, preferences.solarLongitude);
  if (!coordinates) return systemDark ? "dark" : "light";
  return resolveSolarAppearance(coordinates.latitude, coordinates.longitude, now);
}
