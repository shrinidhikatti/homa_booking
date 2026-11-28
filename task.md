# task.md — Pending Tasks

Open issues found during the code review on 2026-11-28. See `booking-homa.md` §10 for background.
Tick a task off (`[x]`) when done and add a line to the change log in `booking-homa.md`.

## 🔴 Urgent

- [x] **Extend booking date window past 2026-12-31.** *(done 2026-11-28: now rolling, ends 31 Dec of current year + 2)*
  `src/config/constants.js` sets `BOOKING_END_DATE = new Date('2026-12-31')`, which is used as the `maxDate` of the date picker in `BookingForm.js` and by `isDateInRange` in `BookingCalendar.js`. From January 2027 no new bookings can be made.
  Fix: make it rolling (for example today + 2 years), or set it to a later date.

## 🟠 Security

- [ ] **Move login to Firebase Auth.** Usernames and passwords are plain text in `src/components/Login.js` (`USERS`) and ship inside the public JS bundle. Anyone can read them in the browser dev tools.
- [ ] **Lock down Firestore rules.** Every collection in `firestore.rules` is `allow read, write: if true`. Once Auth is in place, change them to `request.auth != null` (plus role checks).
- [ ] **Protect the MSG91 auth key.** It is stored in `settings/appSettings`, which anyone with the Firebase config can read. Move it to Cloud Functions config/secrets (the functions already read it server-side), and remove the browser-side `sendWhatsAppTemplate` in `msg91Service.js` that uses the key directly.

## 🟡 Deployment

- [ ] **Stale app after deploy.** `public/service-worker.js` serves cached files first, and its `CACHE_NAME = 'astrovastu-v1'` never changes. Bump the version on every deploy, or switch `index.html` to network-first, so users see new changes without a hard refresh.

## 🔵 Tech debt / cleanup

- [ ] `studentCode` (`AVJ-YYYY-NNN`) is calculated as the count of students for the year + 1, so deleting a student can create **duplicate codes**. Use a counter doc in a Firestore transaction instead.
- [ ] `notificationService.sendWhatsAppMessage` chooses confirmation or reminder by checking for the text `'successfully booked'` in the message. Pass an explicit `type` instead.
- [ ] Remove dead slot code: `components/SlotManagement.js`, `services/slotService.js`, the `timeSlots` rule, and the empty `TIME_SLOTS` constant.
- [ ] `COURSES` is defined separately in both `ClassEnquiryTab.js` and `StudentFeeTab.js`. Move it to `constants.js`.
- [ ] Dashboard tab indices are hard-coded and shifted for the Bhadaji role. Refactor to a tab config array to make adding tabs safer.
- [ ] Bookings, students and enquiries are all loaded in full on open. Add pagination or limits if Firestore reads grow (walk-ins are already capped at 25).
- [ ] `WHATSAPP_TEMPLATES.md` and other old planning docs list outdated template names. Update or delete them.
