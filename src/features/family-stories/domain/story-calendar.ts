import type { Holiday } from './story-campaign';

export interface RecapPeriod {
  year: number;
  month?: number;
  label: string;
}

export function holidayStory(now: Date, calendar: Holiday[]) {
  return calendar.find(({ month, day }) => month === now.getMonth() + 1 && day === now.getDate());
}

export function recapPeriods(now: Date): RecapPeriod[] {
  const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  const lastMonth = new Date(tomorrow.getFullYear(), tomorrow.getMonth(), 0);
  const year = tomorrow.getFullYear() - 1;
  const periods: RecapPeriod[] = [];
  if (lastMonth.getFullYear() >= 2026) {
    periods.push({
      year: lastMonth.getFullYear(),
      month: lastMonth.getMonth(),
      label: lastMonth.toLocaleDateString('es-ES', { month: 'long' }),
    });
  }
  if (year >= 2026) periods.push({ year, label: String(year) });
  return periods;
}
