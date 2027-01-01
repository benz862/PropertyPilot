/**
 * Wall-clock <-> UTC helpers for an IANA timezone, built on Intl only.
 * Used by the follow-up send scheduler (America/New_York) and the
 * per-realtor showing calendars (the account's own timezone).
 */

interface ZonedParts {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
}

export function zonedParts(date: Date, timeZone: string): ZonedParts {
  const dtf = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  });
  const parts: Record<string, number> = {};
  for (const part of dtf.formatToParts(date)) {
    if (part.type !== "literal") parts[part.type] = Number(part.value);
  }
  return {
    year: parts.year ?? 0,
    month: parts.month ?? 0,
    day: parts.day ?? 0,
    hour: parts.hour ?? 0,
    minute: parts.minute ?? 0,
    second: parts.second ?? 0,
  };
}

/** The UTC instant at which `timeZone` shows the given wall-clock time. */
export function utcForZonedWallTime(
  timeZone: string,
  year: number,
  month: number,
  day: number,
  hour: number,
  minute: number,
): Date {
  let guess = Date.UTC(year, month - 1, day, hour, minute, 0);
  for (let i = 0; i < 3; i++) {
    const p = zonedParts(new Date(guess), timeZone);
    const asUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
    const diff = Date.UTC(year, month - 1, day, hour, minute, 0) - asUtc;
    if (diff === 0) break;
    guess += diff;
  }
  return new Date(guess);
}

/** The next time the zone's wall clock reads hour:minute, strictly after `from`. */
export function nextZonedTime(
  timeZone: string,
  hour: number,
  minute: number,
  from: Date,
): Date {
  const p = zonedParts(from, timeZone);
  let candidate = utcForZonedWallTime(timeZone, p.year, p.month, p.day, hour, minute);
  if (candidate.getTime() <= from.getTime()) {
    const next = new Date(Date.UTC(p.year, p.month - 1, p.day + 1));
    candidate = utcForZonedWallTime(
      timeZone,
      next.getUTCFullYear(),
      next.getUTCMonth() + 1,
      next.getUTCDate(),
      hour,
      minute,
    );
  }
  return candidate;
}
