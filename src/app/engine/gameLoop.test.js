import { createGameLoop } from './gameLoop';
import { secondsToTicks, TICK_MS, MAX_CATCH_UP_MS, MAX_TICKS_PER_FRAME } from './constants';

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

  test('catch-up after a long absence is capped at 10 minutes (D14), spread over frames', () => {
    const { advance } = makeLoop();
    const oneDay = 24 * 60 * 60 * 1000;
    expect(advance(oneDay)).toBe(MAX_TICKS_PER_FRAME);           // first frame: only 1,000, so the page stays responsive
    let total = MAX_TICKS_PER_FRAME;
    for (let i = 0; i < 20; i++) total += advance(0);           // following frames work through the backlog
    expect(total).toBe(MAX_CATCH_UP_MS / TICK_MS);              // 12,000 ticks in all, not 1.7 million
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
