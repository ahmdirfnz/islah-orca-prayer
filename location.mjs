const aliases = new Map([
  ['georgetown', 'PNG01'],
  ['george town', 'PNG01'],
  ['melaka', 'MLK01'],
  ['malacca', 'MLK01'],
  ['shah alam', 'SGR01']
]);

export function suggestZone(location, zones) {
  if (location?.country_code !== 'MY' || typeof location.city !== 'string') return null;
  const city = location.city.trim();
  const name = city.toLowerCase();
  if (!name) return null;

  const matches = [];
  for (const [zone, districts] of zones) {
    const coversCity = districts.split(',').some(district => district.trim().toLowerCase() === name);
    if (coversCity || aliases.get(name) === zone) matches.push(zone);
  }
  return matches.length === 1 ? { city, zone: matches[0] } : null;
}

export async function detectZone(signal, zones) {
  const response = await fetch('https://get.geojs.io/v1/ip/geo.json', {
    redirect: 'error',
    signal: AbortSignal.any([signal, AbortSignal.timeout(5_000)])
  });
  if (!response.ok) throw new Error('Could not estimate the city.');
  return suggestZone(await response.json(), zones);
}
