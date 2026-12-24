const DAY = 86_400_000;

export function toDay(value: string): string {
  return value.slice(0, 10);
}

export function addDays(day: string, count: number): string {
  return new Date(Date.parse(`${day}T00:00:00Z`) + count * DAY).toISOString().slice(0, 10);
}

export function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / DAY);
}

export function latest(days: string[]): string {
  return days.reduce((left, right) => (right > left ? right : left), "");
}

export function earliest(days: string[]): string | undefined {
  return days.length ? days.reduce((left, right) => (right < left ? right : left)) : undefined;
}
