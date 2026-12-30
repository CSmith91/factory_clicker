import { shortNumber } from './format';

test.each([
  [0, '0'], [6, '6'], [6.54, '6.5'], [12.46, '12.5'], [99.96, '100'], [125.4, '125'],
  [999.4, '999'], [999.6, '1k'], [1234.5, '1.2k'], [9960, '10k'], [12345, '12k'],
  [125000, '125k'], [999600, '1M'], [1.5e6, '1.5M'], [-3.25, '-3.3'], [Infinity, '—'],
])('shortNumber(%p) is %p, at most 4 characters', (n, text) => {
  expect(shortNumber(n)).toBe(text);
  expect(text.replace('-', '').length).toBeLessThanOrEqual(4);
});
