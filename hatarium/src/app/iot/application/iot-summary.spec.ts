import { summarizeStatuses } from './iot-summary';

describe('summarizeStatuses', () => {
  it('counts each status and excludes animals without device from monitored', () => {
    const summary = summarizeStatuses([
      'NORMAL', 'NORMAL', 'WARNING', 'CRITICAL', 'NO_SIGNAL', 'NO_DEVICE', 'NO_DEVICE',
    ]);

    expect(summary).toEqual({ monitored: 5, normal: 2, warning: 1, critical: 1, noSignal: 1 });
  });

  it('returns zeros for an empty herd', () => {
    expect(summarizeStatuses([])).toEqual({ monitored: 0, normal: 0, warning: 0, critical: 0, noSignal: 0 });
  });
});
