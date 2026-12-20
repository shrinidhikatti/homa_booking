import {
  collection,
  addDoc,
  deleteDoc,
  doc,
  query,
  where,
  onSnapshot,
  Timestamp
} from 'firebase/firestore';
import { format } from 'date-fns';
import { db } from '../config/firebase';

// Days a purohit is not available (his own homa/programme elsewhere).
// Doc: { purohitId, purohitName, dateKey 'yyyy-MM-dd', date (Timestamp), fullDay (bool),
//        fromTime/toTime 'HH:mm' + timeText '08:00 AM - 01:00 PM' (when not full day),
//        note, createdBy, createdAt }
const BUSY_COLLECTION = 'purohitBusy';

export const toDateKey = (date) => format(date, 'yyyy-MM-dd');

// Live list of busy entries from today onwards (past days are not needed for booking)
export const subscribeUpcomingBusy = (onData, onError) => {
  const q = query(
    collection(db, BUSY_COLLECTION),
    where('dateKey', '>=', toDateKey(new Date()))
  );
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs.map(d => ({ id: d.id, ...d.data() }));
      list.sort((a, b) => a.dateKey.localeCompare(b.dateKey));
      onData(list);
    },
    onError
  );
};

// fromTime / toTime are Date objects (only the time part is used)
export const addBusy = async ({ purohitId, purohitName, date, fullDay, fromTime, toTime, note, createdBy }) => {
  const day = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  return addDoc(collection(db, BUSY_COLLECTION), {
    purohitId,
    purohitName,
    dateKey: toDateKey(day),
    date: Timestamp.fromDate(day),
    fullDay: !!fullDay,
    fromTime: fullDay ? '' : format(fromTime, 'HH:mm'),
    toTime: fullDay ? '' : format(toTime, 'HH:mm'),
    timeText: fullDay ? '' : `${format(fromTime, 'hh:mm a')} - ${format(toTime, 'hh:mm a')}`,
    note: (note || '').trim(),
    createdBy: createdBy || '',
    createdAt: Timestamp.now()
  });
};

export const deleteBusy = (id) => deleteDoc(doc(db, BUSY_COLLECTION, id));

// Busy entries of one purohit on one date
export const busyFor = (busyList, purohitId, date) => {
  if (!purohitId || !date || !busyList?.length) return [];
  const key = toDateKey(date);
  return busyList.filter(b => b.purohitId === purohitId && b.dateKey === key);
};

export const describeBusy = (b) =>
  `${b.fullDay ? 'Full day' : (b.timeText || 'Part of day')}${b.note ? ` – ${b.note}` : ''}`;
