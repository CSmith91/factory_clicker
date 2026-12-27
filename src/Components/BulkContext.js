import { createContext, useContext } from 'react';
import { useSelector } from 'react-redux';
import { selectBulkAmounts } from '../app/repeatAction';

// Bulk add/remove (stage 11.5+, D47): the Settings choices that the steppers and slot rows read.
// App holds them as per-browser preferences (useUiPref), because they are about how you like to
// play, not game state: they never go into the save.
//   amount  how many a bulk button moves (5 for now; later research adds 10, 100 and MAX)
//   show    whether the bulk buttons are shown at all (the Settings switch)
export const BULK_AMOUNT_PREF = 'bulkAmount';
export const SHOW_BULK_PREF = 'showBulk';

export const BulkContext = createContext({ amount: 5, show: true, setAmount: () => {}, setShow: () => {} });
export const useBulk = () => useContext(BulkContext);

const sameList = (a, b) => a.join() === b.join();

// How many a bulk button moves right now, or null when there are no bulk buttons:
// nothing researched yet, or switched off in Settings. A remembered amount that isn't
// researched (e.g. a save from before) falls back to the biggest one that is.
export const useBulkAmount = () => {
    const { amount, show } = useBulk();
    const amounts = useSelector(selectBulkAmounts, sameList);
    if (!show || amounts.length === 0) return null;
    return amounts.includes(amount) ? amount : amounts[amounts.length - 1];
};
