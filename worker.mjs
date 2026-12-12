import { readFileSync } from 'node:fs';
import { detectZone } from './location.mjs';
import { choosePrayers, malaysiaDates, readTimetable } from './timetable.mjs';

const api = 'https://islah.my/api/v1/prayer-times/MY';
const { contributes: { settings: [citySetting, leadSetting] } } =
  JSON.parse(readFileSync(new URL('./orca-plugin.json', import.meta.url), 'utf8'));
const zones = new Map(citySetting.enum.slice(1).map((zone, index) => {
  const label = citySetting.enumLabels[index + 1];
  return [zone, label.slice((zone + ' · ').length)];
}));

let stop;

export default function activate(orca) {
  const timetables = new Map();
  const notified = new Map();
  let active = true;
  let revision = 0;
  let timer;
  let running = false;
  let lastStatus;

  async function show(text, tooltip) {
    const status = { id: 'next-prayer', text, tooltip };
    if (JSON.stringify(status) === lastStatus) return;
    await orca.host.call('statusBar.update', status);
    lastStatus = JSON.stringify(status);
  }

  async function loadDay(zone, date) {
    const year = date.slice(0, 4);
    const key = `${zone}/${year}`;
    let entry = timetables.get(key);
    if (!entry || (!entry.days && Date.now() >= entry.retryAt)) {
      try {
        const response = await fetch(`${api}/${key}.json`, {
          signal: AbortSignal.timeout(5_000),
          redirect: 'error'
        });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        entry = { days: readTimetable(await response.json(), zone, year) };
      } catch (error) {
        orca.log(`Islah timetable ${key}: ${error.message}`);
        entry = { retryAt: Date.now() + 60_000 };
      }
      timetables.set(key, entry);
    }
    return entry.days?.get(date);
  }

  async function update(version) {
    const settings = await orca.settings.get();
    const zone = settings.city;
    const city = zones.get(zone);
    if (!city) {
      await show('Prayer · Choose a zone', 'Open Islah Prayer Zone in the sidebar or choose a zone in Settings → Plugins.');
      return;
    }

    const [today, tomorrow] = malaysiaDates(Date.now());
    if (!timetables.has(`${zone}/${today.slice(0, 4)}`)) {
      await show('Prayer · Loading', `Loading the JAKIM timetable for ${city}.`);
    }
    const todayPrayers = await loadDay(zone, today);
    const tomorrowPrayers = todayPrayers && await loadDay(zone, tomorrow);
    if (!active || version !== revision || today !== malaysiaDates(Date.now())[0]) return;

    const lead = leadSetting.enum.includes(settings.reminderLead) ? settings.reminderLead : -1;
    if (lead >= 0 && !notified.has(zone)) {
      const last = await orca.storage.get(`notified-${zone}`);
      notified.set(zone, typeof last === 'number' ? last : 0);
    }

    const events = [...(todayPrayers ?? []), ...(tomorrowPrayers ?? [])];
    const { next, due } = choosePrayers(events, Date.now(), lead, notified.get(zone));
    if (!active || version !== revision) return;
    if (due) {
      notified.set(zone, due.at);
      const title = lead === 0 ? `Time for ${due.name}` : `${due.name} in ${lead} min`;
      const { delivered } = await orca.host.call('notifications.show', {
        title, body: `${due.time} MYT · ${city}`
      });
      if (delivered) await orca.storage.set(`notified-${zone}`, due.at);
    }

    if (!active || version !== revision) return;
    if (next) {
      const dateLabel = next.at === tomorrowPrayers?.[0].at ? 'tomorrow at ' : 'at ';
      await show(`Next: ${next.name} ${next.time} MYT`, `${city} · ${next.name} ${dateLabel}${next.time} MYT · JAKIM via Islah`);
    } else {
      await show('Prayer · Timetable unavailable', `No upcoming JAKIM prayer time for ${city}. The timetable will retry after a connection error.`);
    }
  }

  async function refresh() {
    if (!active || running) return;
    clearTimeout(timer);
    running = true;
    const version = revision;
    try {
      await update(version);
    } catch (error) {
      orca.log(`Islah prayer update: ${error.message}`);
    } finally {
      running = false;
      if (active) timer = setTimeout(refresh, revision === version ? 10_000 : 0);
    }
  }

  const changes = orca.settings.onDidChange(() => {
    revision++;
    void refresh();
  });
  const zoneList = orca.panels.handle('prayer-zones', () =>
    Array.from(zones, ([value, districts]) => ({ value, label: `${value} · ${districts}` }))
  );
  const detect = orca.panels.handle('detect-prayer-zone', (_, { signal }) => detectZone(signal, zones));
  const test = orca.commands.register('test-reminder', async () => {
    const { delivered } = await orca.host.call('notifications.show', {
      title: 'Islah test reminder',
      body: 'Prayer reminders appear here while Orca is running.'
    });
    return delivered ? 'Orca sent the test reminder.' : 'Orca could not send the test reminder.';
  });
  stop = () => {
    active = false;
    clearTimeout(timer);
    changes.dispose();
    zoneList.dispose();
    detect.dispose();
    test.dispose();
  };
  void refresh();
}

export function deactivate() {
  stop?.();
}
