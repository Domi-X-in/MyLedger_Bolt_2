export const MONTH_NAMES = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

export function getMonthIndex(monthName: string) {
  const idx = MONTH_NAMES.findIndex((month) => month.toLowerCase() === monthName.toLowerCase());
  return idx === -1 ? 0 : idx;
}

export function getMonthDateRange(monthName: string, year = new Date().getFullYear()) {
  const monthIndex = getMonthIndex(monthName);
  const start = new Date(Date.UTC(year, monthIndex, 1, 0, 0, 0, 0));
  const end = new Date(Date.UTC(year, monthIndex + 1, 0, 23, 59, 59, 999));
  return { start, end };
}

export function getDaysInMonth(monthName: string, year: number) {
  const monthIndex = getMonthIndex(monthName);
  return new Date(year, monthIndex + 1, 0).getDate();
}
