import React from 'react';
import { useSelector, useDispatch } from 'react-redux';
import { fillFraction } from './progress';
import { getImage } from './Images/images';
import { cancelCraft, craftTicks } from '../app/features/crafting/craftingThunks';
import { multiplierOf } from '../app/features/crafting/planner';

// Turn the queue's jobs into tiles: one tile per remaining group of each job.
// Intermediates ("children") are styled differently from the item the player asked for.
// Stacking, like Factorio: a single craft with nothing left but its final craft
// joins the tile before it if that tile is the same item's final craft from
// another single job. So "a, 2b, c" then a click needing no intermediates shows
// "a, 2b, 2c", and two plain clicks show "2c". Batches (x5) never stack.
const buildTiles = (jobs) => {
  const tiles = [];
  const seen = {};   // item -> tiles so far, for the key
  jobs.forEach((job, jobIndex) => {
    job.steps.slice(job.stepIndex).forEach((step, i) => {
      const isCurrent = jobIndex === 0 && i === 0;
      const craftsLeft = step.crafts - (i === 0 ? job.craftsDone : 0);
      const isFinal = step.item === job.product && job.stepIndex + i === job.steps.length - 1;
      const stackable = isFinal && !job.bulk;          // later singles may stack onto this tile
      const joinsPrevious = stackable && i === 0;      // this job has only its final craft left
      const last = tiles[tiles.length - 1];

      if (joinsPrevious && last?.stackable && last.item === step.item) {
        last.count += craftsLeft * multiplierOf(step.item);
        last.jobIds.push(job.id);
        return;
      }
      seen[step.item] = (seen[step.item] ?? 0) + 1;
      tiles.push({
        // "The 2nd Gear tile", not the job's id: a stack outlives its first job, so its
        // tile must stay the same element when the next job in it takes over.
        key: `${step.item}-${seen[step.item]}`,
        // The single craft being drawn. Changes on every craft, so each gets a fresh wipe.
        craftKey: `${job.id}-${job.stepIndex + i}-${i === 0 ? job.craftsDone : 0}`,
        item: step.item,
        count: craftsLeft * multiplierOf(step.item),
        isFinal, stackable, bulk: job.bulk,
        jobIds: [job.id],
        progress: isCurrent ? fillFraction(job.ticksDone, craftTicks(step.item)) : 0,   // aims one tick ahead so it reaches 100%
        job,
      });
    });
  });
  return tiles;
};

const CraftQueue = () => {
  const dispatch = useDispatch();
  const jobs = useSelector(state => state.craftQueue.jobs);
  const debug = useSelector(state => state.debug.debug);

  // Left-click: cancel one job (the newest in a stack, so the craft in progress keeps going).
  // Right-click: cancel up to 5 from a stack. A ×5 batch is always cancelled whole (D15).
  const cancel = (tile, howMany) => {
    tile.jobIds.slice(-howMany).forEach(id => dispatch(cancelCraft(id)));
  };

  return (
    <div className='craftSection'>
      <div className='craftQueue'>
        {buildTiles(jobs).map(tile => (
          <div
            key={tile.key}
            className={`craftItem ${tile.isFinal ? '' : 'craftItem-child'}`}
            // A clickable tile is a button to assistive tech; its name says what it holds
            role="button"
            aria-label={`${tile.count} ${tile.item}`}
            style={{ cursor: 'pointer' }}
            title={tile.bulk ? 'Click to cancel this batch' : 'Click to cancel (right-click: cancel 5)'}
            onClick={() => cancel(tile, 1)}
            onContextMenu={(e) => {
              e.preventDefault();
              cancel(tile, 5);
            }}
          >
            {/* The clock wipe is drawn from state (ticks done / ticks needed), not a CSS timer.
                App.css (.craft-wipe) turns --craft-progress into the sweep. Keyed by craft: a
                reused wipe would glide backwards from full to empty between crafts in a stack. */}
            <span
              key={tile.craftKey}
              data-testid="craft-wipe"
              className="craft-wipe"
              style={{ '--craft-progress': tile.progress }}
            />
            <img
              src={getImage(tile.item)}
              alt={`Crafting ${tile.item}`}
              style={{ width: '30px', height: '30px', marginBottom: '-5px' }}
            />
            <span className="item-count">{tile.count}</span>
            {debug && (
              <div>
                <p>Job: {tile.jobIds.join(', ')}{tile.bulk ? ' (batch)' : ''}</p>
                <p>{tile.isFinal ? 'Final' : 'Child'}</p>
                <p>Units: {tile.job.units} / delivered {tile.job.delivered}</p>
                <p>Took: {JSON.stringify(tile.job.consumed)}</p>
                <p>Surplus: {JSON.stringify(tile.job.surplus)}</p>
                <p>Hammer: {tile.job.hammerCost}</p>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
};

export default CraftQueue;
