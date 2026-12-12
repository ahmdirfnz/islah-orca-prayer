import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { suggestZone } from './location.mjs';

const { contributes: { settings: [zoneSetting] } } =
  JSON.parse(readFileSync(new URL('./orca-plugin.json', import.meta.url), 'utf8'));
const zones = new Map(zoneSetting.enum.slice(1).map((code, index) =>
  [code, zoneSetting.enumLabels[index + 1].split(' · ')[1]]
));

test('includes all 60 Islah zones and aligns labels with their codes', () => {
  assert.equal(zones.size, 60);
  assert.equal(zoneSetting.enum.length, zoneSetting.enumLabels.length);
  for (const [index, code] of zoneSetting.enum.slice(1).entries()) {
    assert.ok(zoneSetting.enumLabels[index + 1].startsWith(code + ' · '));
  }
});

test('suggests zones for Malaysian districts and aliases', () => {
  const supported = {
    'Kuala Lumpur': 'WLY01', Putrajaya: 'WLY01', Georgetown: 'PNG01',
    'George Town': 'PNG01', 'Johor Bahru': 'JHR02', Kuching: 'SWK08', 'Kota Kinabalu': 'SBH07',
    Ipoh: 'PRK02', 'Kuala Terengganu': 'TRG01', Miri: 'SWK02', 'Shah Alam': 'SGR01'
  };
  for (const [city, zone] of Object.entries(supported)) {
    assert.deepEqual(suggestZone({ country_code: 'MY', city }, zones), { city, zone });
  }
});

test('leaves unsupported cities, foreign connections and missing data to manual selection', () => {
  assert.equal(suggestZone({ country_code: 'MY', city: 'Sandakan' }, zones), null);
  assert.equal(suggestZone({ country_code: 'US', city: 'George Town' }, zones), null);
  assert.equal(suggestZone({ country_code: 'MY' }, zones), null);
});
