import { atom, read, set, plugin, settings, Stack, Text, Button, Input, Select } from 'orca';

const options = atom([]);
const currentZone = atom('none');
const draftZone = atom('');
const search = atom('');
const busy = atom(false);
const message = atom('');

export async function setup({ subscriptions, signal }) {
  subscriptions.push(settings.onDidChange(({ key }) => {
    if (key !== 'city') return;
    void settings.get('city').then(zone => {
      if (!signal.aborted) set(currentZone, zone);
    }).catch(() => {});
  }));
  try {
    const [zones, zone] = await Promise.all([plugin.request('prayer-zones'), settings.get('city')]);
    set(options, zones);
    set(currentZone, zone);
  } catch {
    set(message, 'Could not load zones. You can still choose a zone in plugin settings.');
  }
}

async function detect() {
  if (read(busy)) return;
  set(busy, true);
  set(draftZone, '');
  set(search, '');
  set(message, 'Estimating your city…');
  try {
    const suggestion = await plugin.request('detect-prayer-zone');
    if (suggestion) {
      set(draftZone, suggestion.zone);
      set(message, `Estimated city: ${suggestion.city}. Check the zone before confirming.`);
    } else {
      set(message, 'No matching zone for your estimated city. Choose your zone below.');
    }
  } catch {
    set(message, 'Could not estimate your city. Try again or choose your zone below.');
  } finally {
    set(busy, false);
  }
}

async function confirm() {
  if (read(busy)) return;
  set(busy, true);
  const zone = read(draftZone);
  try {
    await settings.set('city', zone);
    set(currentZone, zone);
    set(draftZone, '');
    set(search, '');
    set(message, 'Prayer zone saved.');
  } catch {
    set(message, 'Could not save the zone. Try confirming again.');
  } finally {
    set(busy, false);
  }
}

export default function LocationPanel() {
  const zones = read(options);
  const draft = read(draftZone);
  const saved = zones.find(({ value }) => value === read(currentZone));
  const selected = draft || saved?.value || '';
  const query = read(search).trim().toLowerCase();
  const matches = zones.filter(({ label }) => label.toLowerCase().includes(query));
  const visibleZones = zones.filter(zone => zone.value === selected || matches.includes(zone));
  const disabled = read(busy) || zones.length === 0;
  return (
    <Stack gap="md">
      <Text weight="semibold">{saved ? `Current zone: ${saved.label}` : 'Choose your prayer zone'}</Text>
      <Text muted>GeoJS uses your public IP to estimate your city when you press Detect location.</Text>
      <Button variant="outline" disabled={disabled} onPress={detect}>Detect location</Button>
      {read(message) ? <Text>{read(message)}</Text> : null}
      <Input label="Search zones" type="search" placeholder="District or zone code"
        value={read(search)} disabled={disabled} onChange={value => set(search, value)} />
      {query && matches.length === 0 ? <Text>No matching zones.</Text> : null}
      <Select label="JAKIM zone" placeholder="Choose a zone" value={selected} options={visibleZones}
        disabled={disabled} onChange={value => set(draftZone, value)} />
      <Button variant="solid" tone="accent" disabled={disabled || !draft} onPress={confirm}>Confirm zone</Button>
    </Stack>
  );
}
