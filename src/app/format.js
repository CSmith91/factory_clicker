// Short numbers for places that must not change width (the top bar, 2026-12-30, user's
// choice). At most 4 characters: 6, 6.5, 12.5, 125, 1.2k, 12k, 125k, 1.2M. Screens show
// the exact figure; this is only for glanceable readings.
const SUFFIXES = [[1e9, 'B'], [1e6, 'M'], [1e3, 'k']];

const trim = (n, decimals) => {
    const factor = 10 ** decimals;
    return String(Math.round(n * factor) / factor);
};

export const shortNumber = (n) => {
    if (!Number.isFinite(n)) return '—';
    const sign = n < 0 ? '-' : '';
    const a = Math.abs(n);
    if (a < 100) return sign + trim(a, Math.round(a * 10) / 10 >= 100 ? 0 : 1);
    if (a < 999.5) return sign + String(Math.round(a));
    for (const [size, suffix] of SUFFIXES) {
        if (a >= size * 0.9995 || size === 1e3) {
            const scaled = a / size;
            // 1.2k, 12k, 125k: one decimal only below 10, and round up into the next unit
            const text = scaled < 9.95 ? trim(scaled, 1) : String(Math.round(scaled));
            return sign + text + suffix;
        }
    }
    return sign + String(Math.round(a));
};
