// Firestore rules test (runs against the LOCAL emulator only, never live data).
// Needs Java 21+. One-time setup in an empty folder: npm i @firebase/rules-unit-testing firebase
// Run from repo root:
//   NODE_PATH=<that folder>/node_modules firebase emulators:exec --only firestore --project demo-homa-rules \
//     "node scripts/test-firestore-rules.cjs $PWD/firestore.rules"

const fs = require('fs');
const { initializeTestEnvironment, assertSucceeds, assertFails } = require('@firebase/rules-unit-testing');
const { doc, getDoc, setDoc, updateDoc, deleteDoc, collection, getDocs, addDoc, query, where } = require('firebase/firestore');

(async () => {
  const env = await initializeTestEnvironment({
    projectId: 'demo-homa-rules',
    firestore: { rules: fs.readFileSync(process.argv[2], 'utf8'), host: '127.0.0.1', port: 8080 },
  });
  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    await setDoc(doc(db, 'userRoles/admin1'), { role: 'admin' });
    await setDoc(doc(db, 'userRoles/bhad1'), { role: 'bhadaji' });
    await setDoc(doc(db, 'userRoles/vikas1'), { role: 'purohit', purohitId: 'purohit1' });
    await setDoc(doc(db, 'bookings/b1'), { clientName: 'A', purohitId: 'purohit1', status: 'booked', totalAmount: 1000 });
    await setDoc(doc(db, 'bookings/b2'), { clientName: 'B', purohitId: 'purohit2', status: 'booked', totalAmount: 1000 });
    await setDoc(doc(db, 'students/s1'), { name: 'S' });
    await setDoc(doc(db, 'walkIns/w1'), { clientName: 'W' });
    await setDoc(doc(db, 'settings/appSettings'), { msg91AuthKey: 'x' });
    await setDoc(doc(db, 'purohitBusy/own'), { purohitId: 'purohit1', dateKey: '2030-01-01', fullDay: true });
    await setDoc(doc(db, 'purohitBusy/other'), { purohitId: 'purohit4', dateKey: '2030-01-01', fullDay: true });
  });
  const anon = env.unauthenticatedContext().firestore();
  const noRole = env.authenticatedContext('stranger').firestore();
  const admin = env.authenticatedContext('admin1').firestore();
  const bhad = env.authenticatedContext('bhad1').firestore();
  const vikas = env.authenticatedContext('vikas1').firestore();

  const checks = [
    ['anon cannot read bookings', assertFails(getDocs(collection(anon, 'bookings')))],
    ['anon cannot read settings (MSG91 key)', assertFails(getDoc(doc(anon, 'settings/appSettings')))],
    ['anon cannot write students', assertFails(setDoc(doc(anon, 'students/x'), { a: 1 }))],
    ['signed-in user without role is blocked', assertFails(getDocs(collection(noRole, 'bookings')))],
    ['user can read own role', assertSucceeds(getDoc(doc(vikas, 'userRoles/vikas1')))],
    ['user cannot read other role', assertFails(getDoc(doc(vikas, 'userRoles/admin1')))],
    ['user cannot change own role', assertFails(setDoc(doc(vikas, 'userRoles/vikas1'), { role: 'admin' }))],
    ['admin reads bookings', assertSucceeds(getDocs(collection(admin, 'bookings')))],
    ['admin creates booking', assertSucceeds(addDoc(collection(admin, 'bookings'), { clientName: 'N' }))],
    ['admin reads students', assertSucceeds(getDocs(collection(admin, 'students')))],
    ['admin reads settings', assertSucceeds(getDoc(doc(admin, 'settings/appSettings')))],
    ['admin writes payments', assertSucceeds(addDoc(collection(admin, 'students/s1/payments'), { amount: 5 }))],
    ['bhadaji reads bookings', assertSucceeds(getDocs(collection(bhad, 'bookings')))],
    ['bhadaji reads purohits', assertSucceeds(getDocs(collection(bhad, 'purohits')))],
    ['bhadaji cannot edit bookings', assertFails(updateDoc(doc(bhad, 'bookings/b1'), { totalAmount: 1 }))],
    ['bhadaji adds walk-in', assertSucceeds(addDoc(collection(bhad, 'walkIns'), { clientName: 'X' }))],
    ['bhadaji reads chat', assertSucceeds(getDocs(collection(bhad, 'incomingMessages')))],
    ['bhadaji cannot read students', assertFails(getDocs(collection(bhad, 'students')))],
    ['bhadaji cannot read settings', assertFails(getDoc(doc(bhad, 'settings/appSettings')))],
    ['vikas reads all bookings (app filters)', assertSucceeds(getDocs(collection(vikas, 'bookings')))],
    ['vikas submits charges on own booking', assertSucceeds(updateDoc(doc(vikas, 'bookings/b1'), { purohitCharges: 500, id: 'b1', updatedAt: new Date() }))],
    ['vikas marks own booking complete', assertSucceeds(updateDoc(doc(vikas, 'bookings/b1'), { status: 'completed' }))],
    ['vikas cannot change amount', assertFails(updateDoc(doc(vikas, 'bookings/b1'), { totalAmount: 1 }))],
    ['vikas cannot edit other purohit booking', assertFails(updateDoc(doc(vikas, 'bookings/b2'), { status: 'completed' }))],
    ['vikas cannot delete booking', assertFails(deleteDoc(doc(vikas, 'bookings/b1')))],
    ['vikas cannot read walk-ins', assertFails(getDocs(collection(vikas, 'walkIns')))],
    ['vikas cannot read students', assertFails(getDocs(collection(vikas, 'students')))],
    ['vikas reads own busy dates', assertSucceeds(getDocs(query(collection(vikas, 'purohitBusy'), where('purohitId', '==', 'purohit1'))))],
    ['vikas cannot list all busy dates', assertFails(getDocs(collection(vikas, 'purohitBusy')))],
    ['vikas cannot read another purohit busy date', assertFails(getDoc(doc(vikas, 'purohitBusy/other')))],
    ['admin reads all busy dates', assertSucceeds(getDocs(collection(admin, 'purohitBusy')))],
    ['vikas marks own busy date', assertSucceeds(addDoc(collection(vikas, 'purohitBusy'), { purohitId: 'purohit1', dateKey: '2030-02-01' }))],
    ['vikas cannot mark another purohit busy', assertFails(addDoc(collection(vikas, 'purohitBusy'), { purohitId: 'purohit4', dateKey: '2030-02-01' }))],
    ['vikas removes own busy date', assertSucceeds(deleteDoc(doc(vikas, 'purohitBusy/own')))],
    ['vikas cannot remove another purohit busy date', assertFails(deleteDoc(doc(vikas, 'purohitBusy/other')))],
    ['admin marks any purohit busy', assertSucceeds(addDoc(collection(admin, 'purohitBusy'), { purohitId: 'purohit4', dateKey: '2030-03-01' }))],
    ['bhadaji cannot read busy dates', assertFails(getDocs(collection(bhad, 'purohitBusy')))],
    ['anon cannot read busy dates', assertFails(getDocs(collection(anon, 'purohitBusy')))],
  ];
  let fail = 0;
  for (const [name, p] of checks) {
    try { await p; console.log('PASS', name); } catch (e) { fail++; console.log('FAIL', name, '-', e.message.split('\n')[0]); }
  }
  console.log(`\n${checks.length - fail}/${checks.length} passed`);
  await env.cleanup();
  process.exit(fail ? 1 : 0);
})();
