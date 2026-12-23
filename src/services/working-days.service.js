import { addDays, format, isValid, parseISO } from 'date-fns';

const TURKISH_MONTHS = {
  1: 'Ocak', 2: 'Şubat', 3: 'Mart', 4: 'Nisan', 5: 'Mayıs', 6: 'Haziran',
  7: 'Temmuz', 8: 'Ağustos', 9: 'Eylül', 10: 'Ekim', 11: 'Kasım', 12: 'Aralık',
};

function formatTrDate(dateStr) {
  const d = parseISO(dateStr);
  if (!isValid(d)) return dateStr;
  return `${String(d.getDate()).padStart(2, '0')} ${TURKISH_MONTHS[d.getMonth() + 1]} ${d.getFullYear()}`;
}

// 2026 resmi tatiller (mevcut sistemle uyumlu)
const HOLIDAYS = new Set([
  '2026-01-01',
  '2026-04-23',
  '2026-05-01',
  '2026-05-19',
  '2026-07-15',
  '2026-08-30',
  '2026-10-29',
  '2026-06-26', '2026-06-27', '2026-06-28', '2026-06-29',
]);

export function calculateEndDate({ startDate, workDays = 30, daysPerWeek = 5 }) {
  const start = parseISO(startDate);
  if (!isValid(start)) {
    const err = new Error('Gecersiz tarih formati');
    err.statusCode = 400;
    throw err;
  }

  let curr = start;
  let countedDays = 0;
  const nonWorkingDays = [];

  while (countedDays < workDays) {
    const iso = format(curr, 'yyyy-MM-dd');
    const weekday = curr.getDay(); // 0 Sun ... 6 Sat
    const isSunday = weekday === 0;
    const isSaturday = weekday === 6;
    const isHoliday = HOLIDAYS.has(iso);

    let isWorkDay = true;
    if (isSunday) isWorkDay = false;
    else if (isSaturday && Number(daysPerWeek) === 5) isWorkDay = false;
    else if (isHoliday) {
      isWorkDay = false;
      nonWorkingDays.push({ date: iso, reason: 'Resmi Tatil' });
    }

    if (isWorkDay) {
      countedDays += 1;
      if (countedDays === workDays) break;
    }
    curr = addDays(curr, 1);
  }

  const endDate = format(curr, 'yyyy-MM-dd');
  return {
    startDate,
    endDate,
    endDateFormatted: formatTrDate(endDate),
    totalWorkDays: workDays,
    daysPerWeek: Number(daysPerWeek),
    nonWorkingDays,
  };
}
