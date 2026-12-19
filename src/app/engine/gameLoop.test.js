import { createGameLoop } from './gameLoop';
import { secondsToTicks, TICK_MS, MAX_FRAME_GAP_MS } from './constants';

// A fake clock we move by hand, so time is completely under the test's control
const makeLoop = (opts = {}) => {
  let time = 0;
  const ran = [];
  const loop = createGameLoop({ now: () => time, runTicks: (n) => ran.push(n), ...opts });
  return { loop, ran, advance: (ms) => { time += ms; return loop.frame(); } };
};

describe('fixed-timestep accumulator', () => {
  test('one tick per 50 ms', () => {
    const { advance } = makeLoop();
    expect(advance(50)).toBe(1);
    expect(advance(100)).toBe(2);
  });

  test('leftover time carries over instead of being lost', () => {
    const { advance } = makeLoop();
    expect(advance(125)).toBe(2);   // 2 ticks, 25 ms left over
    expect(advance(25)).toBe(1);    // 25 + 25 = one more tick
    expect(advance(10)).toBe(0);
  });

  test('a late, throttled frame still advances the right number of ticks', () => {
    const { advance } = makeLoop();
    expect(advance(1000)).toBe(20);   // background tabs may only call us once a second
  });

  test('paused: no ticks, and no time banked for later', () => {
    let paused = true;
    const { advance } = makeLoop({ isPaused: () => paused });
    expect(advance(500)).toBe(0);
    paused = false;
    expect(advance(50)).toBe(1);     // not 11: time spent paused is not caught up
  });

  test('speed multiplier', () => {
    const { advance } = makeLoop({ getSpeed: () => 10 });
    expect(advance(50)).toBe(10);
  });

  test('no catch-up (D34): a long absence advances at most one 1 s gap', () => {
    const { advance } = makeLoop();
    const oneDay = 24 * 60 * 60 * 1000;
    let total = advance(oneDay);
    for (let i = 0; i < 20; i++) total += advance(0);
    expect(total).toBe(MAX_FRAME_GAP_MS / TICK_MS);              // 20 ticks, not 1.7 million
  });

  test('reset() drops the time away: the tab came back (D34)', () => {
    let time = 0;
    const ran = [];
    const loop = createGameLoop({ now: () => time, runTicks: (n) => ran.push(n) });
    time += 60000;
    loop.reset();
    time += 50;
    expect(loop.frame()).toBe(1);
  });

  test('debug speed still works with the small gap cap', () => {
    const { advance } = makeLoop({ getSpeed: () => 100 });
    expect(advance(50)).toBe(100);
    expect(advance(1000)).toBe(1000);   // capped by MAX_TICKS_PER_FRAME; the rest stays for the next frames
  });
});

describe('secondsToTicks', () => {
  test.each([
    [0.25, 5], [0.5, 10], [1, 20], [3.2, 64], [16, 320], [1.6, 32],
  ])('%s s → %i ticks (exact at 20/s)', (seconds, ticks) => {
    expect(secondsToTicks(seconds)).toBe(ticks);
  });

  test('rounds up, never down, and is at least one tick', () => {
    expect(secondsToTicks(0.26)).toBe(6);
    expect(secondsToTicks(0)).toBe(1);
  });
});
