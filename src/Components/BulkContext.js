import { createContext, useContext } from 'react';

// Bulk add/remove (stage 11.5+, D47): the Settings choices that the steppers and slot rows read.
// App holds them as per-browser preferences (useUiPref), because they are about how you like to
// play, not game state: they never go into the save.
//   amount  how many a bulk button moves (5 for now; later research adds 10, 100 and MAX)
//   show    whether the bulk buttons are shown at all (the Settings switch)
export const BULK_AMOUNT_PREF = 'bulkAmount';
export const SHOW_BULK_PREF = 'showBulk';

export const BulkContext = createContext({ amount: 5, show: true });
export const useBulk = () => useContext(BulkContext);
