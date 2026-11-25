import { TICK_SIM_MS, TelemetrySimulator, SimulatedAnimal } from './telemetry-simulator';

const START = Date.parse('2026-11-24T12:00:00Z');
const animals: SimulatedAnimal[] = Array.from({ length: 12 }, (_, index) => ({
  id: `a${index}`, earTag: String(index + 1), isCalf: false,
}));

function simulator(): TelemetrySimulator {
  const sim = new TelemetrySimulator(START, 1);
  sim.provision(animals);
  return sim;
}

describe('TelemetrySimulator', () => {
  it('links one device per animal and leaves one offline', () => {
    const devices = new TelemetrySimulator(START, 1).provision(animals);

    expect(devices.length).toBe(12);
    expect(devices.filter(device => device.status === 'OFFLINE').length).toBe(1);
  });

  it('advances the clock by the speed on every tick', () => {
    const sim = simulator();
    sim.tick();
    expect(sim.nowMs).toBe(START + TICK_SIM_MS);

    sim.setSpeed(8);
    sim.tick();
    expect(sim.nowMs).toBe(START + TICK_SIM_MS + 8 * TICK_SIM_MS);
  });

  it('emits one reading per online device with plausible values', () => {
    const readings = simulator().tick();

    expect(readings.length).toBe(11);
    for (const reading of readings) {
      expect(reading.heartRate).toBeGreaterThan(30);
      expect(reading.temperature).toBeGreaterThan(36);
    }
  });

  it('stops the clock and the readings while paused and resumes afterwards', () => {
    const sim = simulator();
    sim.pause();
    expect(sim.tick()).toEqual([]);
    expect(sim.nowMs).toBe(START);

    sim.resume();
    expect(sim.tick().length).toBeGreaterThan(0);
  });

  it('forces a tachycardia, a fever and a signal loss', () => {
    const sim = simulator();

    sim.triggerScenario('a0', 'TACHYCARDIA', 2);
    expect(sim.tick().find(r => r.animalId === 'a0')!.heartRate).toBeGreaterThan(110);

    sim.triggerScenario('a1', 'FEVER', 2);
    expect(sim.tick().find(r => r.animalId === 'a1')!.temperature).toBeGreaterThan(40.5);

    sim.triggerScenario('a3', 'NO_SIGNAL', 2);
    expect(sim.tick().some(r => r.animalId === 'a3')).toBe(false);
  });

  it('ends a scenario after its ticks', () => {
    const sim = simulator();
    sim.triggerScenario('a0', 'TACHYCARDIA', 1);
    sim.tick();

    expect(sim.tick().find(r => r.animalId === 'a0')!.heartRate).toBeLessThan(110);
  });

  it('does not trigger scenarios on an offline device', () => {
    expect(simulator().triggerScenario('a11', 'FEVER')).toBe(false);
  });

  it('builds 24 h of history before the start and is deterministic for a seed', () => {
    const history = simulator().history();
    const first = Math.min(...history.map(r => Date.parse(r.recordedAt)));

    expect(first).toBeLessThan(START - 23 * 3_600_000);
    expect(history.every(r => Date.parse(r.recordedAt) <= START)).toBe(true);
    expect(simulator().history().map(r => r.heartRate)).toEqual(history.map(r => r.heartRate));
  });
});
