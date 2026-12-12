import { assert, mockHost, mount, test } from 'orca/testing';
import * as panel from './location-panel.jsx';

test('detects a draft zone and saves it only after confirmation', async () => {
  const host = mockHost({
    capabilities: ['settings:own'],
    settings: { city: 'JHR02' },
    requests: {
      'prayer-zones': [
        { value: 'WLY01', label: 'Kuala Lumpur (WLY01)' },
        { value: 'JHR02', label: 'Johor Bahru (JHR02)' },
        { value: 'PRK02', label: 'PRK02 · Kuala Kangsar, Ipoh, Kampar' }
      ],
      'detect-prayer-zone': { city: 'Kuala Lumpur', zone: 'WLY01' }
    }
  });
  const view = await mount(panel, { host });
  try {
    assert.equal(view.valueOf({ label: 'JAKIM zone' }), 'JHR02');
    await view.press({ text: 'Detect location' });
    assert.equal(view.valueOf({ label: 'JAKIM zone' }), 'WLY01');
    assert.equal(host.data().settings.city, 'JHR02');
    assert.equal(host.callsOf('settings.set').length, 0);
    await view.press({ text: 'Confirm zone' });
    assert.equal(host.data().settings.city, 'WLY01');
    assert.equal(view.valueOf({ label: 'JAKIM zone' }), 'WLY01');
    assert.ok(view.find({ text: 'Current zone: Kuala Lumpur (WLY01)' }));
    await view.type({ label: 'Search zones' }, 'Ipoh');
    await view.select({ label: 'JAKIM zone' }, 'PRK02');
    assert.equal(host.data().settings.city, 'WLY01');
    await view.press({ text: 'Confirm zone' });
    assert.equal(host.data().settings.city, 'PRK02');
    assert.equal(view.valueOf({ label: 'JAKIM zone' }), 'PRK02');
    assert.deepEqual(view.errors, []);
    assert.deepEqual(view.refusals, []);
  } finally {
    view.unmount();
  }
});
