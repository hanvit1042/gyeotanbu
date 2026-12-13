// A floating local time is intentional: the calendar uses the phone's wall clock.
// Only a clock time is accepted. No account, medicine, link or tracking ID is exported.
export function calendarReminder(time: string, now = new Date()): string {
  if (!/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(time)) throw new Error('시각을 다시 선택해 주세요.')
  const [hour, minute] = time.split(':').map(Number)
  const next = new Date(now)
  next.setHours(hour, minute, 0, 0)
  if (next <= now) next.setDate(next.getDate() + 1)
  const pad = (n: number) => String(n).padStart(2, '0')
  const date = `${next.getFullYear()}${pad(next.getMonth() + 1)}${pad(next.getDate())}`
  const stamp = now.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '')
  const label = '복약 기록을 확인해 주세요'
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//GyeotAnbu//Daily Reminder//KO', 'CALSCALE:GREGORIAN',
    'BEGIN:VEVENT', 'UID:daily-medication-check@gyeotanbu.invalid', `DTSTAMP:${stamp}`,
    `DTSTART:${date}T${pad(hour)}${pad(minute)}00`, 'DURATION:PT1M', 'RRULE:FREQ=DAILY',
    `SUMMARY:${label}`, 'CLASS:PRIVATE', 'TRANSP:TRANSPARENT', 'BEGIN:VALARM', 'ACTION:DISPLAY',
    'TRIGGER:PT0S', `DESCRIPTION:${label}`, 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR', ''].join('\r\n')
}
