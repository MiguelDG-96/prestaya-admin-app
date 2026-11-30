/**
 * Parses backend dates (ISO strings, YYYY-MM-DD, or [year, month, day] arrays)
 * into a UTC noon Date to avoid timezone day/year shifts (e.g. UTC-5).
 */
export function parseBackendDate(date: unknown): Date | null {
  if (!date) return null;

  if (Array.isArray(date) && date.length >= 3) {
    return new Date(Date.UTC(date[0], date[1] - 1, date[2], 12, 0, 0));
  }

  if (typeof date === 'string') {
    const parts = date.split('T')[0].split('-');
    if (parts.length === 3) {
      const year = parseInt(parts[0], 10);
      const month = parseInt(parts[1], 10);
      const day = parseInt(parts[2], 10);
      if (!isNaN(year) && !isNaN(month) && !isNaN(day)) {
        return new Date(Date.UTC(year, month - 1, day, 12, 0, 0));
      }
    }
  }

  const d = new Date(date as string | number | Date);
  if (isNaN(d.getTime())) return null;
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), 12, 0, 0));
}

/**
 * Returns the local calendar date formatted as YYYY-MM-DD, avoiding
 * premature day/year rollover caused by toISOString() in negative UTC offsets.
 */
export function getLocalISODate(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}
