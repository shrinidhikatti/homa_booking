# task.md — Pending Tasks

Open issues found during the code review on 2026-11-28. See `booking-homa.md` §10 for background.
Tick a task off (`[x]`) when done and add a line to the change log in `booking-homa.md`.

## 🚀 Ready to roll out: Firebase Auth + locked Firestore rules (prepared 2026-11-29, NOT live yet)

Code is done but **uncommitted**: `Login.js`, `App.js`, `constants.js` (`LOGIN_EMAIL_DOMAIN`), `firestore.rules`, `functions/index.js` (sendWhatsApp requires login), `public/service-worker.js` (cache v2 + network-first page), `scripts/test-firestore-rules.cjs`.

**Also in this rollout (added 2026-12-20):** new purohit **Abhishek Deshpande** (`purohit4`) + **purohit busy dates** (`PurohitBusyDates.js`, `purohitBusyService.js`, BookingForm dropdown, Dashboard page, `purohitBusy` rule). Busy dates only work once the new rules are deployed (step 4); the old rules don't allow the new collection.

**Before the rollout (one time):**
- [x] Firebase console → **Authentication → Email/Password → Enable** (done 2026-12-20)
- [x] *(done 2026-12-20; role docs added via Firebase console, all 4 verified)* Ask Claude to create the 4 Auth users (`vishal`, `bhadaji`, `vikas` with today's passwords, plus **`abhishek`** → role `purohit`, `purohitId: 'purohit4'`, password already chosen by Shrinidhi on 2026-12-20, not stored in the repo) + their `userRoles/{uid}` docs. Nothing changes for the live app.
- [ ] Test on localhost: log in as each of the 4 users and check their tabs work (admin all; Bhadaji calendar + walk-ins; Vikas/Abhishek own bookings, charges, mark complete, **My Busy Dates**). Busy-date test: as abhishek mark a day busy → as vishal open New Booking on that day → Abhishek is greyed out "Busy: Full day".
- [ ] (Optional) Install Java 21 and run `scripts/test-firestore-rules.cjs` (35 rule checks on the local emulator).

**Step 0 — transition rules (safe any time, nothing changes for current users):** the live rules don't let anyone read `userRoles`, so the new login would fail ("no role") until the locked rules are live. `firestore.transition.rules` = today's live rules **unchanged** + `userRoles` read-own + `purohitBusy` for signed-in users. Deploy it first:
`cp firestore.rules /tmp/locked.rules && cp firestore.transition.rules firestore.rules && firebase deploy --only firestore:rules; cp /tmp/locked.rules firestore.rules`
**Done 2026-12-20:** transition rules deployed; Auth users + all 4 `userRoles` docs created; all 4 logins verified to sign in and read their role.

**Rollout, in this order** (pick a quiet time; staff must log in again once):
1. [ ] Commit + push (`firestore.transition.rules` can be deleted after step 4).
2. [ ] `npm run build`, zip, **upload to hosting**. The new app logs in through Firebase Auth; old rules are still open, so nothing breaks.
3. [ ] Open the live site in a normal and a private window and log in as admin to confirm.
4. [ ] `firebase deploy --only firestore:rules`, which locks the database.
5. [ ] `firebase deploy --only functions`, so WhatsApp sending requires login.
6. [ ] Re-check: add a test walk-in (WhatsApp is sent), open Students, log in as Vikas once, add + remove a test busy date.
- **Rollback if something breaks:** `git checkout <previous commit> -- firestore.rules && firebase deploy --only firestore:rules` (re-opens the database), then fix calmly.
- Anyone still on an old cached app after step 4 sees "Error loading data". A reload (or closing and reopening the app) loads the new version; the service worker cache was bumped to v2 for this.

**After the rollout:**
- [ ] **Change the 3 old passwords** (vishal, bhadaji, vikas) (Firebase console → Authentication → user → Reset password, or ask Claude). The current passwords were public in the old JS bundle and are still in git history.
- [ ] To add a user later: create them in Firebase Auth as `<username>@homa-booking.firebaseapp.com`, then add `userRoles/{uid}` = `{ username, name, role: 'admin'|'bhadaji'|'purohit', purohitId? }` in Firestore.

## 🔴 Urgent

- [x] **Extend booking date window past 2026-12-31.** *(done 2026-11-28: now rolling, ends 31 Dec of current year + 2)*
  `src/config/constants.js` sets `BOOKING_END_DATE = new Date('2026-12-31')`, which is used as the `maxDate` of the date picker in `BookingForm.js` and by `isDateInRange` in `BookingCalendar.js`. From January 2027 no new bookings can be made.
  Fix: make it rolling (for example today + 2 years), or set it to a later date.

## 🟠 Security

- [ ] *(code ready, see rollout above)* **Move login to Firebase Auth.** Usernames and passwords are plain text in `src/components/Login.js` (`USERS`) and ship inside the public JS bundle. Anyone can read them in the browser dev tools.
- [ ] *(code ready, see rollout above)* **Lock down Firestore rules.** Every collection in `firestore.rules` is `allow read, write: if true`. Once Auth is in place, change them to `request.auth != null` (plus role checks).
- [ ] **Protect the MSG91 auth key.** It is stored in `settings/appSettings`, which anyone with the Firebase config can read. Move it to Cloud Functions config/secrets (the functions already read it server-side), and remove the browser-side `sendWhatsAppTemplate` in `msg91Service.js` that uses the key directly.

## 🟡 Deployment

- [ ] *(code ready, ships with the auth rollout: cache v2 + network-first page)* **Stale app after deploy.** `public/service-worker.js` serves cached files first, and its `CACHE_NAME = 'astrovastu-v1'` never changes. Bump the version on every deploy, or switch `index.html` to network-first, so users see new changes without a hard refresh.

- [ ] **Keep the Cloud Functions runtime current.** Node 20 was retired on 2026-10-30, which blocked deploys until the upgrade to Node 22 (2026-11-29). Node 22 will also be retired eventually; check Google's Cloud Functions runtime schedule and upgrade before then.
- [ ] **Upgrade `firebase-functions` (4.9.0) and `firebase-admin` (11.x)** in `functions/`. They are old; the CLI warns to use >= 5.1. Test the WhatsApp flows after upgrading.

## 🔵 Tech debt / cleanup

- [ ] `studentCode` (`AVJ-YYYY-NNN`) is calculated as the count of students for the year + 1, so deleting a student can create **duplicate codes**. Use a counter doc in a Firestore transaction instead.
- [ ] `notificationService.sendWhatsAppMessage` chooses confirmation or reminder by checking for the text `'successfully booked'` in the message. Pass an explicit `type` instead.
- [ ] Remove dead slot code: `components/SlotManagement.js`, `services/slotService.js`, the `timeSlots` rule, and the empty `TIME_SLOTS` constant.
- [ ] `COURSES` is defined separately in both `ClassEnquiryTab.js` and `StudentFeeTab.js`. Move it to `constants.js`.
- [ ] Dashboard tab indices are hard-coded and shifted for the Bhadaji role. Refactor to a tab config array to make adding tabs safer.
- [ ] Bookings, students and enquiries are all loaded in full on open. Add pagination or limits if Firestore reads grow (walk-ins are already capped at 25).
- [ ] `WHATSAPP_TEMPLATES.md` and other old planning docs list outdated template names. Update or delete them.
