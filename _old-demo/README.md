# School Management System: demo for Ethiopian private schools

A working sample built by Yamad Technologies to show a prospective client. It covers the full school cycle from admission to report card, with **scannable QR student ID cards** as the main feature.

## How to open it

- Double-click `index.html`. It runs in Chrome or Edge with no install, no server and no internet.
- On the sign-in screen, pick a role (Director, Registrar, Finance, Teacher, Gate guard or Parent). Each role sees only its own menus.
- The demo generates a sample school: about 300 students in 27 sections, 43 staff, a term of attendance, Semester 1 marks and about 1,200 fee payments. All data stays in the browser. To start over, go to **Settings → Data & backup → Reset**.
- **Before the meeting:** open Settings → School profile and enter the client's school name, Amharic name, logo initials and colour. ID cards, report cards and receipts update straight away.

### Suggested demo flow (10 minutes)
1. **Admission:** register a student, upload or take a photo, and save. A student number is assigned and the ID card preview appears.
2. **ID Cards:** pick a section and print it (A4 sheets with mirrored backs for duplex printing, or one card per page for a PVC card printer).
3. **QR Scanner:** start the camera and hold a printed card, or a phone showing a card, up to it. The student is checked in, marked late after 08:15, and an SMS to the parent is queued. A USB barcode gun reading the barcode on the back of the card also works.
4. **Tampered card:** in Verify mode, an edited or copied QR code fails the signature check.
5. **Fees:** collect a month's tuition with telebirr and print the receipt. The QR code on the receipt verifies in the scanner.
6. **Mark entry → Report cards:** enter marks, then print the class roster and the bilingual report card with rank and promotion decision.
7. **Parent role:** shows the parent portal with arrival time, results, fee balance and telebirr code.

## Modules

| Area | What it does |
|---|---|
| Dashboard | Enrollment by grade and sex, attendance today or the last school day, fees collected this month, outstanding balances, alerts (3 days absent in a row, missing photos, exam documents), upcoming events |
| Students | Search and filters, CSV export, profile with attendance, results, fees, ID card and status changes (transfer, withdraw, graduate) |
| Admission | Three-part Ethiopian names in English and Amharic, Ethiopian-calendar date of birth, phone validation (09/07/+251), Fayda number, sub-city and woreda, bus route, discounts, automatic sibling detection, photo upload or camera capture with 3×4 crop |
| ID cards | CR80 cards, landscape or portrait, signed QR on the front, Code 39 barcode on the back, emergency contact, medical note, director signature; A4 or PVC printer output; staff ID cards |
| Scanner | Camera (BarcodeDetector or jsQR), USB barcode gun or manual entry, scan from image; modes for gate in, gate out and verify card or receipt; duplicate-scan guard, late flag, fee-overdue flag, "who is missing" list |
| Attendance | Daily register (P / L / A / permission) pre-filled from gate scans, SMS to absentees' parents, monthly sheet by Ethiopian month, CSV and print |
| Mark entry | Configurable continuous assessment (default: 4 tests, assignment, mid-exam, final = 100), validation, keyboard entry, CSV template import and export, class statistics |
| Report cards | Class roster (mark list) with total, average and rank; conduct grades; bilingual report card for semester 1, semester 2 or the full year; promotion rules (pass mark and maximum failed subjects) |
| Timetable | Auto-generated per section, editable cells, teacher view that flags clashes |
| National exams | Candidate readiness for Grades 6, 8 and 12 (photo, Amharic name, date of birth, Fayda/ID, fees) and export of the registration list |
| Fees | Fee bands per level, monthly billing by Ethiopian month, due day and late penalty, sibling/staff/scholarship discounts, telebirr School Pay code per student, collection with reference numbers, QR-verified receipts, ledger, daily cash report, overdue list with SMS reminders |
| Calendar | Ethiopian month grid with Gregorian dates; holidays computed for the year (Enkutatash, Meskel, Gena, Timket, Adwa, Fasika and Siklet by computus, Labour Day, Patriots' Day, Derg downfall, approximate Eid dates); school events and exams |
| Announcements | Audience targeting (whole school, all parents, staff, a grade's parents), SMS / Telegram / portal channels, reach count, SMS part counter (70 characters per part for Amharic) |
| Reports | EMIS-style enrollment by grade and sex, attendance by class, academic performance, fee collection by month and method, audit log |
| Settings | School profile and branding, academic year, late time, pass mark, assessment weights, subjects per grade, JSON backup and restore |
| Language | Switch between English and Amharic (menus, key labels, Ethiopian month and day names) |

## Research notes: how Ethiopian private schools operate (and how the system reflects it)

- **Structure.** The new curriculum uses a 6-2-4 system: primary Grades 1–6, middle 7–8, secondary 9–12, with kindergarten before Grade 1. Students take a regional exam after Grade 6, an exam after Grade 8 and the national exam after Grade 12; the Grade 10 national exam was dropped. → Levels, the subject sets and the National Exams page follow this structure, with Natural and Social streams in Grades 11–12.
- **Calendar.** The school year follows the Ethiopian calendar and opens in Meskerem (September). → All dates are stored in Gregorian and shown in E.C.; billing runs Meskerem to Sene (10 months); semester 2 starts in Yekatit.
- **Assessment.** Schools use continuous assessment. Education bureau guidance reported in the press asks for four tests per semester and finals that cover the whole semester. → Default components are 4 tests, an assignment, a mid-exam and a final (total 100), configurable in Settings. Report cards show rank, average, conduct and days absent, the standard Ethiopian layout.
- **Fees.** Private schools usually charge monthly or per term. In Addis Ababa, fees are regulated: increases must be discussed with parents, and the city's current rules allow tuition changes only once every three years with parent approval. A Ministry of Education draft directive would fine schools that do not publish monthly or term fees at the start of the year. → Fee structure page with a regulatory note, published bands, discounts and an audit trail of changes.
- **Payments.** Ethio telecom's *telebirr School Pay* lets parents pay with a code the school sends, through the app or USSD \*127#. Banks also offer school-fee collection. → Each student gets a School Pay code; payments record method and reference; receipts carry a verifiable QR code.
- **Market.** Private schools are a large share of Addis Ababa schooling: about 46% of the city's students attend 1,640 private schools. Ethio telecom sells a cloud Education Management System and lists 55,000 birr a year for private institutions. Local products already advertise smart-ID tap-in attendance and payments through Telebirr, CBE Birr and M-PESA. → QR IDs with gate scanning, SMS/Telegram notices and mobile-money fees are expected features, not extras.

Sources: Ministry of Education General Education Curriculum Framework (2020); ENA on the 6-2-4 roadmap; Nuffic and AACRAO EDGE country profiles; Addis Fortune on Addis Ababa fee regulation and assessment guidance; Capital Ethiopia on private-school fee disputes; ethiotelecom.et (telebirr School Pay, Education Management System pricing); GetApp listing of temari.et.

## From demo to production (what the real build adds)

- Backend (for example Node/NestJS or Laravel) with PostgreSQL, user accounts and roles, and daily backups. The demo keeps data in localStorage only.
- QR codes pointing to an HTTPS verification link signed on the server (the demo uses a 6-character signature with a key stored in the browser).
- Real SMS gateway and a Telegram bot for parents; telebirr School Pay / CBE Birr reconciliation by API or statement import.
- Parent mobile app or PWA; offline gate scanning with sync; RFID/NFC cards as an option.
- Payroll, library, inventory, transport tracking and the transcript/clearance letter generator.

## Files

```
index.html            app shell
css/styles.css        styles, including print rules for ID cards and report cards
js/core.js            Ethiopian calendar, i18n, icons, QR and barcode helpers, charts
js/data.js            data model, demo seed, fees, attendance and grading logic
js/app.js             roles, navigation, routing
js/pages/*.js         one file per module
js/vendor/            qrcode-generator (MIT), jsQR (Apache-2.0)
```
