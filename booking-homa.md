# booking-homa.md — Project Context (read this first)

> Quick-start reference for the **Homa Booking / AstroVastu** admin app.
> Read this before touching code so the full codebase doesn't need re-reading.
> **Keep it updated:** after every client change, add a line to the [Change Log](#13-change-log) and fix any section that changed.

Last full review: **2026-11-28** (commit `5d17992`, branch `devmain`)

---

## 1. What this app is

An internal admin web app (PWA) for **Shri V M Joshi Vastu & Astrologer** (Astro Vastu, Belagavi). Built and maintained by **PrashanviTech** (footer credit).

It manages:
1. **Homa/Havana bookings**: calendar, payments, purohit assignment, WhatsApp confirmations and reminders
2. **Klesha Nashana Kriya**: Amavasya-based ritual bookings
3. **Class Enquiries**: Astrology/Vastu course leads
4. **Walk-ins**: two offices (Ramdev Galli, Airport Road), auto WhatsApp welcome, two-way WhatsApp chat
5. **Students & Fees**: enrolled students, installment payments, receipts, batches, courier/LMS fulfilment

Browser title / PWA name: **AstroVastu**.

---

## 2. Tech stack

| Layer | What |
|---|---|
| Frontend | React 18 (Create React App / `react-scripts 5`), MUI v5, `@mui/x-date-pickers` + date-fns v2 |
| Data | Firebase **Firestore** (project id `homa-booking`), client SDK v10, called directly from components/services |
| Backend | Firebase **Cloud Functions** (Node 22, 1st gen, `functions/index.js`), used only for WhatsApp (MSG91) |
| WhatsApp | **MSG91** WhatsApp API. Sender number default `919632691895` |
| Panchanga | `@ishubhamx/panchangam-js` (location fixed to Belagavi) |
| Exports | `xlsx` (Excel), `jspdf` + `jspdf-autotable` (PDF) |
| Charts | `recharts` (Reports page) |
| Auth | **Firebase Auth (email/password)**: username → `<username>@homa-booking.firebaseapp.com`; role in Firestore `userRoles/{uid}`. *(Code ready 2026-11-29; live after rollout in task.md. Before that: hard-coded users in Login.js.)* |
| Routing | None. A single page; tabs are switched with React state |

---

## 3. Run, build, deploy

```bash
npm install
npm start                 # dev at http://localhost:3000/booking-homa
npm run build             # output → ./build
```

- `package.json` → `"homepage": "/booking-homa"`, so the app is served from a **`/booking-homa/` sub-folder**.
- `public/.htaccess` → Apache SPA rewrite. The site is hosted on **Apache/cPanel-style hosting**, not Firebase Hosting. The deploy process is to zip `build/` (e.g. `homa_booking_build_20260918_1110.zip`) and upload it to the server's `booking-homa` folder.
- Header images are hard-coded as `/booking-homa/vmjoshi.jpeg` and `/booking-homa/joshi.jpeg` in `Dashboard.js`.
- **Cloud Functions:** `firebase deploy --only functions` (from the repo root; `firebase.json` points to `functions/`).
- **Firestore rules/indexes:** `firebase deploy --only firestore:rules,firestore:indexes`.
- `build 2/`, `build 3/`, `*.zip`, `*.docx` and invoice PDFs in the root are untracked leftovers and not part of the source.

**Service worker** (`public/service-worker.js`): page loads are network-first (new deploys show immediately), and hashed static files are cache-first. Bump `CACHE_NAME` (now `astrovastu-v2`) when old browser caches must be thrown away.

---

## 4. Folder map

```
src/
  index.js                     React entry + registers service worker
  App.js                       MUI theme (brown #8B4513 / saffron #FF8C00), login gate
  config/
    firebase.js                Firebase init → exports db, auth, app
    constants.js               HOMA_TYPES, SANKALPA_TYPES, BOOKING_STATUS, DEFAULT_PUROHITS,
                               BOOKING_START/END_DATE, USER_ROLES, PAYMENT_RECEIVED_BY
  pages/
    Dashboard.js               App shell: header, tabs, booking handlers, MSG91 settings dialog
  components/
    Login.js                   Split-layout login, hard-coded USERS list
    BookingCalendar.js         Month grid, bookings per day, optional Panchanga overlay
    DateBookingsDialog.js      Click a date → list of that day's bookings
    BookingForm.js             Create/edit homa booking (dialog)
    BookingList.js             Bookings table (filters, role-based columns, purohit charges)
    BookingDetails.js          Booking detail dialog (PDF, WhatsApp, call, copy)
    Reports.js                 Monthly stats + charts + purohit table
    PurohitPaymentReport.js    Purohit payment report by date range (Excel)
    KleshaKriyaTab.js          Klesha Nashana Kriya module
    ClassEnquiryTab.js         Class enquiry module
    WalkInTab.js               Walk-in module (used twice, once per office)
    StudentFeeTab.js           Students & Fees module (largest file, ~1400 lines)
    Footer.js                  "PrashanviTech" footer
    SlotManagement.js          ⚠ UNUSED (old per-date slot editor)
  services/                    Firestore CRUD + integrations (see §7)
  utils/exportUtils.js         All shared Excel/PDF exporters
functions/index.js             Cloud Functions: sendWhatsApp, receiveWhatsApp, sendDailyReminders
public/                        index.html, manifest.json, service-worker.js, .htaccess, images
firestore.rules / firestore.indexes.json / firebase.json / .firebaserc
```

Other root `.md` files are older planning notes (`integration.md`, `WHATSAPP_INBOX_PLAN.md`, `STUDENT_FEE_SYSTEM.md`, `WHATSAPP_TEMPLATES.md`, etc.). Some are out of date. For example, `WHATSAPP_TEMPLATES.md` lists template names that differ from the ones the code actually uses (§8). **Treat this file as the source of truth.**

---

## 5. Users, roles, login

Accounts are **Firebase Auth users** (no passwords in code). `Login.js` maps the typed username to `<username>@homa-booking.firebaseapp.com` (`LOGIN_EMAIL_DOMAIN` in constants) and signs in; `App.js` keeps the session via `onAuthStateChanged` and loads the role from **`userRoles/{uid}`** = `{ username, name, role, purohitId? }`. A signed-in user without a role doc is signed out.

| Username | Role (`USER_ROLES`) | Sees |
|---|---|---|
| `vishal` | `admin` | Everything |
| `bhadaji` | `bhadaji` | Calendar (Calendar/Bookings/Reports) + both Walk-in tabs. **Phone numbers and amounts are hidden** |
| `vikas` | `purohit` (`purohitId: 'purohit1'`) | Calendar + Bookings + My Busy Dates, filtered to his own bookings. Can enter "My Charges" and mark a booking complete |
| `abhishek` | `purohit` (`purohitId: 'purohit4'`, Abhishek Deshpande) | Same as vikas. *(Added 2026-12-20; account is created with the others once Auth is enabled)* |

- **To add a user:** Firebase console → Authentication → Add user (`<username>@homa-booking.firebaseapp.com` + password), then in Firestore create `userRoles/<that uid>` with the role. No code change or deploy is needed.
- **To change a password:** Firebase console → Authentication → user → reset or set password.
- **Purohit login:** `role: 'purohit'` plus `purohitId` matching `bookings.purohitId` (bookings use `purohit1..4` from `DEFAULT_PUROHITS`; the `purohits` collection is empty).
- Note: the client calls purohits "Bhadaji" too (e.g. "Vikas Bhadaji", "Abhishek Bhadaji"). They are the `purohit` role, **not** the `bhadaji` role.
- Old `localStorage['homaBookingAuth']` sessions are cleared on load.

---

## 6. Dashboard layout (`src/pages/Dashboard.js`)

Header: two round photos, title, role caption, Refresh button, Settings button (admin only, opens MSG91 settings), Logout button.

### Top tabs (role-dependent, **numeric index based**)

| Tab | Admin idx | Bhadaji idx | Purohit |
|---|---|---|---|
| Calendar | 0 | 0 | 0 |
| Students & Fees | 1 | – | – |
| Class Enquiries | 2 | – | – |
| Walk-in Ramdev Galli | 3 | 1 | – |
| Walk-in Airport Road | 4 | 2 | – |
| Klesha Nashana Kriya | 5 | – | – |

⚠️ Panels render with `currentTab === N` checks, and the Bhadaji indices are shifted. **When adding or removing a tab, update both the `<Tab>` list and every `currentTab === …` condition.**

### Calendar tab inner pages (`calendarPages` array in Dashboard; `calendarPage` = index into it)
Calendar (Panchanga toggle switch) · Bookings (BookingList + export) · Reports (not for purohit) · **Busy Dates** (admin: all purohits) / **My Busy Dates** (purohit). Pages render by `calendarPageKey`, so add a page by adding to `calendarPages`.

FAB "+" (admin only) opens a new booking. Booking create/update/delete, purohit charges, mark complete and payment-received-by are all handled in Dashboard and passed down as props.

---

## 7. Modules in detail

### 7.1 Homa bookings
Files: `BookingForm`, `BookingList`, `BookingDetails`, `BookingCalendar`, `DateBookingsDialog`, `Reports`, `PurohitPaymentReport`, `services/bookingService.js`, `services/notificationService.js`

**Collection `bookings`** fields:
`bookedFrom ('ramdev_galli'|'airport_road'), clientName, clientPhone (10 digits), selectedHomas[] (ids), homaTypes[] (names incl. custom), customHomaNames[], slot (FREE TEXT, e.g. "10:00 AM - 11:00 AM"), slotDisplay, totalAmount, advanceAmount, remainingAmount, paymentReceivedBy ('vikas'|'new_office'|'old_office'), purohitId, purohitName, purohitCharges, status ('pending'|'booked'|'completed'|'cancelled'), sankalpaType, sankalpa, venueAddress, notes, date (Timestamp), createdAt, updatedAt`

Behaviour:
- Homa list comes from `HOMA_TYPES` in `constants.js` (multi-select plus custom names). Sankalpa list comes from `SANKALPA_TYPES`. **To add or rename a homa or sankalpa, edit `constants.js`.**
- `remainingAmount = total − advance` is auto-calculated in the form. Validation requires name, a 10-digit phone, at least 1 homa, a slot, total > 0, and advance ≤ total.
- A slot-clash warning is shown if another booking has the same date and the same slot text.
- **Booking From** (office) is **mandatory** (`BOOKING_OFFICES` in constants: Ramdev Galli = purple `#8E24AA`, Airport Road = teal `#00838F`). Old bookings without it show grey ("Not set (old)") and must get an office when edited. `getOffice(booking)` returns the office; shown in list (under date), details, day dialog, Excel exports.
- **Calendar chips:** fill colour = office, **border colour = status**, cancelled = struck through. Busy purohits are shown in the day cell as red "✕ Name" (full day) / orange "✕ Name 8 AM - 1 PM" (part day), and as chips in the day dialog (admin + purohit only).
- **Date range:** `BOOKING_START_DATE = 2025-12-01` (fixed) and `BOOKING_END_DATE` = **31 Dec of current year + 2 (rolling)**. Used by the form's date picker min/max and `isDateInRange` in the calendar.
- If a booking is created with status `booked`, or its status changes to `booked`, a WhatsApp confirmation is sent (see §8).
- **Default venue:** if Venue is left empty, `DEFAULT_VENUE` (the centre address on Airport Road, Belagavi; in `constants.js`) is saved into the booking. `getVenue(booking)` is used everywhere a venue is shown or sent, so old bookings with an empty venue also show the centre address. The same constant is duplicated in `functions/index.js` (`DEFAULT_VENUE` / `venueOf`), so **keep both in sync**. Before this (Nov 2026) about 98% of bookings had an empty venue, which is why clients saw no venue in WhatsApp.
- Purohits come from Firestore `purohits`; if that collection is empty, `DEFAULT_PUROHITS` (Vikas Joshi, Nagaraj Hiremath, Dilip Kulkarni) is used.
- `getAllBookings()` loads **every** booking at startup, and filtering is done client-side.
- Exports: `exportToExcel`, `exportToPDF` (role-aware), `exportBookingDetailsPDF`, monthly report exporters in `exportUtils.js`.

### 7.1a Purohit busy dates (`PurohitBusyDates.js`, `services/purohitBusyService.js`)
- Purpose: a purohit has his own homas outside the centre. He marks those days so the office (Vishal/Sachin) does not assign him a booking then.
- **Collection `purohitBusy`**: `purohitId, purohitName, dateKey ('yyyy-MM-dd', local), date (Timestamp, start of day), fullDay (bool), fromTime/toTime ('HH:mm') + timeText ('08:00 AM - 01:00 PM') when not full day, note, createdBy ('purohit'|'admin'), createdAt`.
- Part-day busy time is picked with **From/To time pickers** (scrolling hour/minute/AM-PM columns, 15-min steps, To must be after From). Free text was dropped because "8 to 1" is ambiguous.
- Purohit adds/removes his own entries ("My Busy Dates"); admin sees all and can add for any purohit (e.g. when he phones). Warns if he already has an office booking that day.
- Dashboard keeps a **live** `onSnapshot`: admin = all entries with `dateKey >= today`; purohit = only `where purohitId == his id` (past days dropped client-side, so no composite index). Purohits never see each other's busy days (rules enforce it). `busyList` feeds the calendar, day dialog and `BookingForm`.
- **BookingForm purohit dropdown** shows each purohit's status for the chosen date: *Available* / *N booking(s) this day* / *Busy: …*. **Full-day busy → disabled** (and save is blocked if the date is changed onto a busy day). Part-day busy → selectable with a warning. Exception: an existing booking may keep the purohit it already had on the same date.

### 7.2 Klesha Nashana Kriya (`KleshaKriyaTab.js`, `services/kleshaService.js`)
- **Collection `kleshaBookings`**: `clientName, phone, note, paymentStatus ('paid'|'balance'), paymentMode ('cash'|'phonePe'), totalAmount, paidAmount, amavasyaDate (ISO), createdAt, updatedAt`.
- The next 6 Amavasya dates are computed with `panchangaService.getSpecialDay` (day-by-day scan, then a 25-day skip). The user picks the Amavasya month in the form.
- WhatsApp is opened via a wa.me link (manual). Excel/PDF export.

### 7.3 Class Enquiries (`ClassEnquiryTab.js`, `services/classEnquiryService.js`)
- **Collection `classEnquiries`**: `name, phone, course ('astrology'|'vastu'|'both'), batch ('jan_jun'|'jul_dec'|'not_decided'), note, status ('interested'|'joined'|'not_responding')`.
- `COURSES`, `BATCHES` and `STATUSES` constants are defined **inside the component file**. Filters, inline status change, Excel/PDF export.

### 7.4 Walk-ins (`WalkInTab.js` with prop `office="Ramdev Galli" | "Airport Road"`, `services/walkInService.js`)
- **Collection `walkIns`**: `clientName, mobileNumber, notes, office, whatsappStatus ('pending'|'sent'|'failed'|'replyReceived'|'replied'), lastReplyText, lastReplyAt, createdAt`.
- Live list via `onSnapshot`, **limited to the latest 25 entries per office** (`RECENT_LIMIT`). This limit was added to stop runaway Firestore reads, so keep it. Full history is fetched only for Excel export.
- Requires the composite index `walkIns(office ASC, createdAt DESC)` in `firestore.indexes.json`.
- On save, the Cloud Function `sendWhatsApp type:'walkin'` sends two templates: `walkinfirst` (name), then `walkinsecond` 5 seconds later.
- **Chat:** incoming replies arrive through the webhook `receiveWhatsApp` and are stored in `incomingMessages` (matched to the most recent walk-in with that phone). Admin replies from the chat dialog with free text, which only works within 24 hours of the customer's last message. Outgoing messages are also stored in `incomingMessages` with `direction:'outgoing'`.

### 7.5 Students & Fees (`StudentFeeTab.js`, `services/studentFeeService.js`)
Sub-tabs: **Students · Reports · Batches**.
- **Collection `students`**: `studentCode (AVJ-YYYY-NNN), year, name, mobile, course, batch (batch name string), joiningDate, totalFee, amountPaid, pendingBalance, status ('active'|'completed'|'dropped'), notes (editable "Remarks" in table), notesPrinted, packed, courierSent, lmsCredentialsSent, kitGiven, createdAt, updatedAt`.
- **Subcollection `students/{id}/payments`**: `amount, paymentMode ('Cash'|'UPI'|'Bank Transfer'), paymentDate, note, receiptNo (RCP-YYYY-last6digitsOfTimestamp), recordedAt`.
- **Collection `studentBatches`**: `name, course, startDate, batchType ('online'|'offline'), createdAt, updatedAt`.
  - Students link to a batch **by name** (`students.batch` = batch name). `updateBatch` renames atomically: it also rewrites `batch` on every linked student. Batch names must be unique (enforced in the UI).
  - Batches with no `batchType` (created before Nov 2026) are treated as **online**. Students with no batch also get the online ticks.
  - Batches can be created **and edited** (Edit button on the batch card and in the batch detail view).
- `amountPaid` and `pendingBalance` are **running totals stored on the student**. `addPayment`, `updatePayment` (adjusts by the difference) and `deletePayment` keep them in sync. If a total looks wrong, recompute it from the payments subcollection.
- An initial payment can be entered when adding a student. "Save" and "Save & Print Receipt" are separate buttons. The print window is opened *before* the async save to avoid popup blockers (`printReceipt` / `buildReceiptHTML`).
- Payment History dialog: delete or **Edit Payment** (fix wrong amounts).
- **Fulfilment ticks depend on the batch type** (one "Fulfilment" column; `FulfillmentTicks` component):
  - **Online:** Notes Printed (`notesPrinted`), Packed (`packed`), Courier (`courierSent`, sends WhatsApp `courier_dispatched_book_kit`), LMS (`lmsCredentialsSent`, sends `lms_psswd`). Both templates use the header image from `settings.courierHeaderImageUrl`.
  - **Offline** (Yantra Class, one-day workshops): **Fully Paid** (automatic and read-only: ticked when `pendingBalance <= 0`, not stored) + **Kit Given** (`kitGiven`, no WhatsApp).
  - Ticks are hidden, not deleted: switching a batch's type keeps the stored values of the other type's ticks.
- Call and WhatsApp buttons (`ContactButtons`) appear in the student tables.
- Exports: Students Excel, Pending Fees Excel, Fulfilment Excel, **Batch-wise Excel** (one sheet per batch), **Batch PDF** (`exportBatchPDF` in `exportUtils.js`).

### 7.6 Panchanga (`services/panchangaService.js`)
`getPanchanga(date)` returns vara, tithi, nakshatra, yoga, karana, sunrise and sunset for Belagavi (15.8497, 74.4977, 751 m). `getSpecialDay` detects Purnima, Amavasya, Ekadashi, Chaturthi, Pradosha and Angaraki. It is used by the calendar overlay and the Klesha tab.

### 7.7 Settings (`services/settingsService.js`)
Single doc **`settings/appSettings`**: `msg91AuthKey, whatsappNumber, courierHeaderImageUrl, updatedAt`. Edited from the Settings dialog in the Dashboard header (auth key and number only; `courierHeaderImageUrl` is set directly in Firestore).

---

## 8. WhatsApp / MSG91 flow

All real sends go **browser → Cloud Function `sendWhatsApp` (callable) → MSG91**. The function reads the auth key from `settings/appSettings`.

| `type` sent to function | MSG91 template name | Params | Triggered from |
|---|---|---|---|
| `confirmation` | `homa_booking_confirmation` | name, date, slot, venue (default = centre address), balance/"Fully Paid" | Booking saved with status `booked` |
| `reminder` | `homa_booking_reminder` | name, date, slot, venue, purohit | Daily scheduled function + manual |
| `walkin` | `walkinfirst` then `walkinsecond` (after 5 s) | name / none | New walk-in |
| `courier` | `courier_dispatched_book_kit` (+header image) | name | Student `courierSent` ticked |
| `lms_credentials` | `lms_psswd` (+header image) | name | Student `lmsCredentialsSent` ticked |
| *(none, `message`)* | free-text session message | — | Walk-in chat reply |

- **Template names must exactly match the ones approved in the MSG91 dashboard.** Language code is `en`. When the client adds a template, add a new `type` branch in `functions/index.js`, a wrapper in `msg91Service.js`, then deploy functions.
- **Fallback:** if the function fails or MSG91 isn't configured, `notificationService.sendWhatsAppMessage` opens `wa.me` with prefilled text (`sendWhatsAppViaWeb`) for manual sending.
- ⚠️ `notificationService.sendWhatsAppMessage` decides between confirmation and reminder by checking whether the message text contains `'successfully booked'`. Changing the wording of `generateConfirmationMessage` would break this.
- **Scheduled `sendDailyReminders`:** runs at 09:00 IST (`30 3 * * *` UTC) for tomorrow's bookings with status `booked` or `pending` (client only).
- **Webhook `receiveWhatsApp`** (HTTP): configure this function's URL in MSG91 as the inbound webhook. It handles text messages only.
- `msg91Service.js` also contains older direct-from-browser helpers (`sendWhatsAppTemplate`, `sendBookingConfirmationToClient/Purohit`, bulk reminders using free text). The free-text ones only deliver inside a 24-hour session window.

---

## 9. Firestore collections summary

| Collection | Module |
|---|---|
| `bookings` | Homa bookings |
| `purohits` | Purohit master (falls back to `DEFAULT_PUROHITS`) |
| `purohitBusy` | Days a purohit is not available (§7.1a) |
| `kleshaBookings` | Klesha Nashana Kriya |
| `classEnquiries` | Class enquiries |
| `walkIns` | Walk-ins (index: office + createdAt desc) |
| `incomingMessages` | WhatsApp chat (in + out) |
| `students` (+ `payments` sub) | Students & Fees |
| `studentBatches` | Batches |
| `settings/appSettings` | MSG91 config |
| `userRoles/{uid}` | Login role per Firebase Auth user (read own only; edited from console) |
| `timeSlots` | ⚠ Unused (old slot system; `slotService.js`) |

`firestore.rules` (**role-based; written 2026-11-29, deploy as part of the auth rollout**):
- No access without login + a `userRoles` doc. Unlisted collections are denied.
- `bookings`: all staff read; admin creates/edits/deletes; purohit may only update `purohitCharges/status/paymentReceivedBy` on bookings with his `purohitId`.
- `purohits`: staff read, admin write. `walkIns`, `incomingMessages`: admin + Bhadaji.
- `purohitBusy`: admin + purohits read; purohit creates/deletes only entries with his own `purohitId`; admin all.
- `settings`, `students` (+payments), `studentBatches`, `kleshaBookings`, `classEnquiries`, `timeSlots`: admin only.
- Cloud Functions use the Admin SDK and bypass rules. `sendWhatsApp` itself requires a logged-in caller.
- Test: `scripts/test-firestore-rules.cjs` (local emulator, needs Java 21+).

---

## 10. Known gotchas / tech debt (check before promising things)

1. **Security:** Firebase Auth + role rules are coded (see task.md rollout). Until rolled out, passwords are in the live bundle and Firestore is open. After rollout, change the 3 passwords (they are in git history).
2. ~~Booking date window ended 2026-12-31~~. Fixed: it is now rolling (current year + 2).
3. **Tab indices** are hard-coded and role-shifted (§6).
4. **Service worker cache** can serve stale builds (§3).
5. `studentCode` = count of students in that year + 1. Deleting a student can lead to a **duplicate code** later.
6. `receiptNo` uses the last 6 digits of `Date.now()`. It is unique in practice but not sequential.
7. Slot is free text. `TIME_SLOTS` is empty, and `SlotManagement.js` / `slotService.js` / `timeSlots` are dead code.
8. All bookings, students and enquiries are loaded in full on open. Fine at current size; watch Firestore reads if data grows (walk-ins already capped).
9. The confirmation/reminder choice depends on message wording (§8).
10. Images use absolute `/booking-homa/...` paths. They break if the hosting folder changes.

---

## 11. "Client asked for X" → where to change

| Request | Edit |
|---|---|
| Add/rename a Homa or Sankalpa | `src/config/constants.js` → `HOMA_TYPES` / `SANKALPA_TYPES` |
| Add a purohit | `DEFAULT_PUROHITS` in `constants.js` (next id `purohit5`); for a login, Firebase Auth user + `userRoles` doc with that `purohitId` (§5) |
| New login / change password | Firebase console → Authentication + `userRoles` (§5). (Until the auth rollout: `Login.js` → `USERS`) |
| Purohit availability / busy-date logic | `services/purohitBusyService.js`, `PurohitBusyDates.js`, purohit dropdown in `BookingForm.js` |
| Hide or show something for Bhadaji/Purohit | `isBhadaji` / `isPurohit` checks in `Dashboard.js`, `BookingList.js`, `BookingDetails.js`, `Reports.js`, and `exportUtils.js` (`userRole` param) |
| New booking field | `BookingForm.js` (initialFormState + UI + validate), `BookingList.js`/`BookingDetails.js` (display), `exportUtils.js` (exports) |
| Change the centre address (default venue) | `DEFAULT_VENUE` in `src/config/constants.js` **and** `functions/index.js`, then deploy functions |
| Change WhatsApp template / add new one | `functions/index.js` (`sendWhatsApp` branches) + `services/msg91Service.js` wrapper, then `firebase deploy --only functions` |
| Change reminder time | `functions/index.js` → `sendDailyReminders` cron (UTC) |
| New office for walk-ins | Add `<Tab>` + `<WalkInTab office="…"/>` in `Dashboard.js` (fix indices) |
| Course / batch options | `ClassEnquiryTab.js` and `StudentFeeTab.js` (both have their own `COURSES`) |
| Payment modes (students) | `PAY_MODES` in `StudentFeeTab.js` |
| Tick marks for online/offline batches | `ONLINE_TICKS` / `FulfillmentTicks` in `StudentFeeTab.js` (+ `exportFulfillmentExcel`) |
| Offices / office colours for bookings | `BOOKING_OFFICES` in `constants.js` |
| "Payment received by" options (bookings) | `PAYMENT_RECEIVED_BY` in `constants.js` |
| Receipt design | `buildReceiptHTML` in `StudentFeeTab.js` |
| Excel/PDF report layout | `src/utils/exportUtils.js` (or inline XLSX code in `StudentFeeTab.js`) |
| Theme colours / fonts | `src/App.js` theme |
| Header title / photos | `Dashboard.js` AppBar; images in `public/` |
| PWA name / icon | `public/manifest.json`, `public/index.html` |
| New Firestore query with where+orderBy | add composite index in `firestore.indexes.json` and deploy |

---

## 12. Workflow conventions
- Work on branch **`devmain`**; `main` is the PR target.
- Commit messages are short and imperative ("Add Edit Payment option to fix …").
- After a change: `npm run build`, zip `build/`, upload to hosting `booking-homa/`. Deploy functions or rules separately if they changed.

---

## 13. Change log
Newest first. Add a line for every client request.

| Date | Change |
|---|---|
| 2026-12-23 | Purohits see **only their own** busy dates (calendar, day dialog, My Busy Dates); admin sees all. Enforced in `firestore.rules` too (purohit query filters by `purohitId`) |
| 2026-12-20 | **Booking From** office (Ramdev Galli / Airport Road), mandatory; calendar chips coloured by office (status = border); office in list, details, day dialog, Excel. Calendar + day dialog show purohits not available. Busy time picked with From/To scrolling time pickers (default part-day) |
| 2026-12-20 | **Prepared, not live (ships with auth rollout):** new purohit **Abhishek Deshpande** (`purohit4`, login `abhishek`). **Purohit busy dates**: purohits mark days of their own homas; booking form blocks (full day) or warns (part day) when assigning a busy purohit, and shows each purohit's bookings that day. New collection `purohitBusy` + rules + 8 rule tests |
| 2026-11-29 | Tab order: Students & Fees moved next to Calendar (idx 1), Klesha Nashana Kriya moved to last (idx 5) |
| 2026-11-29 | Online/Offline batch type: online = Notes/Packed/Courier/LMS ticks, offline = Fully Paid (auto) + Kit Given; batch edit with safe rename; type shown in dropdown, Excel, PDF |
| 2026-11-29 | **Prepared, not live:** Firebase Auth login + `userRoles`, role-based Firestore rules, `sendWhatsApp` requires login, service worker v2 (network-first pages). Rollout steps are in task.md |
| 2026-11-29 | Cloud Functions runtime upgraded Node 20 → **22** (Node 20 was decommissioned 2026-10-30; deploys failed). Functions redeployed. Backfilled the centre address into 7 upcoming booked bookings that had no venue |
| 2026-11-29 | Venue blank in WhatsApp: the cause was that staff left Venue empty (557/570 bookings). Added `DEFAULT_VENUE` (centre address), used when venue is empty: in the form, senders, fallback text, details view, and Cloud Function |
| 2026-11-28 | Booking date limit made rolling (`BOOKING_END_DATE` = 31 Dec, current year + 2) |
| 2026-11-28 | Created this context file; added task.md |
| (git) `5d17992` | Edit Payment option for mis-entered student payments |
| `ac3b91a` / `cd5e4b9` | Batch-wise PDF report and batch-wise Excel report (Students → Reports) |
| `4695024` / `65fa373` | LMS credentials template renamed to `lms_psswd` with header image |
| `e45c299` | Walk-in queries scoped to office + limited to 25 (Firestore usage fix) |
| `8603bfb` / `7571c9b` | Editable Remarks + Call/WhatsApp buttons in student tables |
| `f9e4ec5` / `116a3ab` | Courier template `courier_dispatched_book_kit` + header image |
| `3091db6` | Batch enhancements + fulfilment tracking (courier/LMS) with WhatsApp notices |
| `fe84770` / `1967b5d` | Receipt print popup fix; separate Save and Print Receipt buttons |
| `1af4601` / `3325199` | Phase 1 Students & Fees; initial payment at enrollment |
| `ab7edb6` / `47c1e9d` | WhatsApp inbox: webhook, reply dialog, chat history |
| `904b696` / `8426bf9` | Dashboard restructure, dual walk-in office tabs, PWA, two-message walk-in flow |
| `c68dd8f` | WhatsApp (MSG91) integration, walk-ins, Klesha Kriya, class enquiries |
| `bc0fadb` / `1336360` | Payment-received-by (Vikas/new/old office), Vikas purohit login |
| `bcadc10` / `2fa326c` | Login + mobile responsive; initial commit |
