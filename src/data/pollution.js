// Forest absorption (stage 11.2, D40/D42).
// absorbed per minute =
//   ROW_ABSORB × rows × H ÷ (H + Wood harvested),
//   H = ROW_HALF × rows
// rows = rows of sites found (1 at the start).

// Pollution one row of forest absorbs per
// minute, before any Wood is harvested.
export const ROW_ABSORB = 15;

// Wood harvested that halves one row's
// absorption (quarter at 3×, never 0).
export const ROW_HALF = 500;
