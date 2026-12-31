// =====================================================================
// STONE WALL LAYERS (user's design, D53). Pure: everything is worked out from one count.
//
// Layers fill from the inside out. Layer n holds WALL_LAYER_FIRST + WALL_LAYER_STEP × (n − 1):
// 100, 110, 120... Walls past the last complete layer are a partial outer layer, which
// delays the approach by its share of PARTIAL_WALL_DELAY_SECONDS (80 of 100 → 0.4 s).
// With complete layers intact, an enemy needs range over WALL_RANGE_FIRST, plus 1 for each
// further layer, to hit the base; otherwise it has to break a gap first (stage 4).
// =====================================================================
import { WALL_LAYER_FIRST, WALL_LAYER_STEP, WALL_RANGE_FIRST, PARTIAL_WALL_DELAY_SECONDS } from '../../../data/enemies';

export const layerSize = (n) => WALL_LAYER_FIRST + WALL_LAYER_STEP * (n - 1);

// { complete, partial, partialSize }: complete layers, walls in the partial outer layer, and
// how many that layer needs to be complete.
export const wallLayers = (walls) => {
    let complete = 0;
    let left = Math.max(0, walls);
    while (left >= layerSize(complete + 1)) {
        left -= layerSize(complete + 1);
        complete += 1;
    }
    return { complete, partial: left, partialSize: layerSize(complete + 1) };
};

export const partialDelaySeconds = (walls) => {
    const { partial, partialSize } = wallLayers(walls);
    return (partial / partialSize) * PARTIAL_WALL_DELAY_SECONDS;
};

// The range an enemy must exceed to hit the base past `layers` intact complete layers
// (0 with none: any range will do).
export const rangeNeeded = (layers) => (layers > 0 ? WALL_RANGE_FIRST + layers - 1 : 0);

// One line for the Defences section, e.g.
// "1 complete layer · 40 / 110 towards layer 2 (+0.18 s delay) · enemies need range over 12"
export const wallSummary = (walls) => {
    const { complete, partial, partialSize } = wallLayers(walls);
    const parts = [];
    if (complete > 0) parts.push(`${complete} complete ${complete === 1 ? 'layer' : 'layers'}`);
    const towards = complete === 0 ? 'the first layer' : `layer ${complete + 1}`;
    const delay = partial > 0 ? ` (+${partialDelaySeconds(walls).toFixed(2)} s delay)` : '';
    parts.push(`${partial} / ${partialSize} towards ${towards}${delay}`);
    if (complete > 0) parts.push(`enemies need range over ${rangeNeeded(complete)}`);
    return parts.join(' · ');
};
