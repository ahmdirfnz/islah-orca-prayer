const prayers = [
  ['fajr', 'Subuh'],
  ['dhuhr', 'Zohor'],
  ['asr', 'Asar'],
  ['maghrib', 'Maghrib'],
  ['isha', 'Isyak']
];

export const timezone = 'Asia/Kuala_Lumpur';
const dateFormat = new Intl.DateTimeFormat('sv-SE', {
  timeZone: timezone, year: 'numeric', month: '2-digit', day: '2-digit'
});
const timeFormat = new Intl.DateTimeFormat('en-US', {
  timeZone: timezone, hour: 'numeric', minute: '2-digit', hour12: true
});

export function malaysiaDates(now) {
  // Malaysia stays on UTC+08:00 year-round.
  return [dateFormat.format(now), dateFormat.format(now + 86_400_000)];
}

export function readTimetable(payload, zone, year) {
  if (payload?.zone?.code !== zone || payload?.year !== Number(year) ||
      payload.timezone !== timezone || payload.source?.name !== 'JAKIM' || !Array.isArray(payload.data)) {
    throw new Error('Islah returned an unexpected timetable');
  }

  const days = new Map();
  for (const row of payload.data) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(row?.date) || !row.date.startsWith(year + '-')) continue;
    const events = prayers.map(([key, name]) => {
      const time = row.times?.[key];
      const at = /^(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d$/.test(time)
        ? Date.parse(`${row.date}T${time}+08:00`)
        : NaN;
      return { name, at };
    });
    if (events.every(({ at }, index) => Number.isFinite(at) && (!index || at > events[index - 1].at))) {
      days.set(row.date, events.map(event => ({ ...event, time: timeFormat.format(event.at) })));
    }
  }
  if (!days.size) throw new Error('Islah returned no valid prayer times');
  return days;
}

export function choosePrayers(events, now, lead, lastNotified = 0) {
  const next = events.find(({ at }) => at > now);
  const due = lead >= 0 && events.find(({ at }) => {
    const age = now - (at - lead * 60_000);
    return at > lastNotified && age >= 0 && age < 30_000 && (lead === 0 || now < at);
  });
  return { next, due };
}
