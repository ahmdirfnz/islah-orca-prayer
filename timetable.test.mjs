import assert from 'node:assert/strict';
import test from 'node:test';
import { choosePrayers, malaysiaDates, readTimetable } from './timetable.mjs';

const times = {
  fajr: '06:00:00', sunrise: '07:15:00', dhuhr: '13:10:00',
  asr: '16:33:00', maghrib: '19:15:00', isha: '20:25:00'
};
const payload = {
  zone: { code: 'WLY01' }, year: 2026, timezone: 'Asia/Kuala_Lumpur', source: { name: 'JAKIM' },
  data: [{ date: '2026-12-07', times }]
};
const events = readTimetable(payload, 'WLY01', '2026').get('2026-12-07');

test('uses Malaysia time across the year boundary', () => {
  assert.deepEqual(malaysiaDates(Date.parse('2026-12-31T16:00:00Z')), ['2027-01-01', '2027-01-02']);
  assert.deepEqual(malaysiaDates(Date.parse('2026-12-31T15:59:59Z')), ['2026-12-31', '2027-01-01']);
});

test('parses the five prayers and refuses wrong or incomplete data', () => {
  assert.equal(events.length, 5);
  assert.equal(new Date(events[0].at).toISOString(), '2026-12-06T22:00:00.000Z');
  assert.throws(() => readTimetable(payload, 'PNG01', '2026'));
  const broken = { ...payload, data: [{ date: '2026-12-07', times: { ...times, isha: '25:00:00' } }] };
  assert.throws(() => readTimetable(broken, 'WLY01', '2026'));
});

test('displays prayer times with AM and PM in Malaysia time', () => {
  assert.equal(events[0].time, '6:00 AM');
  assert.equal(events[1].time, '1:10 PM');
});

test('shows tomorrow’s Subuh after Isyak', () => {
  const tomorrow = readTimetable({ ...payload, data: [{ date: '2026-12-08', times }] }, 'WLY01', '2026');
  const { next } = choosePrayers([...events, ...tomorrow.get('2026-12-08')], events.at(-1).at, -1);
  assert.equal(next.name, 'Subuh');
  assert.equal(new Date(next.at).toISOString(), '2026-12-07T22:00:00.000Z');
});

test('uses the selected lead and skips duplicate or stale reminders', () => {
  const [subuh] = events;
  const tenBefore = subuh.at - 600_000;
  assert.equal(choosePrayers(events, tenBefore - 1, 10).due, undefined);
  assert.equal(choosePrayers(events, tenBefore, 10).due, subuh);
  assert.equal(choosePrayers(events, tenBefore + 29_999, 10).due, subuh);
  assert.equal(choosePrayers(events, tenBefore + 30_000, 10).due, undefined);
  assert.equal(choosePrayers(events, tenBefore, 10, subuh.at).due, undefined);
  assert.equal(choosePrayers(events, subuh.at, -1).due, false);
  assert.equal(choosePrayers(events, subuh.at, 0).due, subuh);
  assert.equal(choosePrayers(events, subuh.at, 0).next.name, 'Zohor');
});
