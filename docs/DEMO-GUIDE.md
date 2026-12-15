# Demonstrating ClinicFlow to a clinic (10 minutes)

Before the meeting: sign in to `/admin` with your OWNER login. Without a number, the website shows labelled **Demo** call and WhatsApp buttons that explain what they do. To show a real WhatsApp chat, put your own number in Admin > Clinic settings > WhatsApp number before the meeting and remove it afterwards.

1. **First impression (1 min).** Open the home page on a phone. Point out the clear headline, the Book Appointment and Explore Treatments buttons, and that trust indicators are generated from real clinic data, never invented.
2. **Their content, not a template (1 min).** Explain that name, logo, services, prices, doctors, photos, hours and WhatsApp number all come from the clinic's profile. Show the Treatments page and a doctor card.
3. **Honest by design (1 min).** Show the testimonials area: with no approved reviews it explains the clinic's approach instead of showing fake reviews. Approved reviews require recorded patient permission.
4. **Booking request (2 min).** Submit a request from the phone. Show the validation (try a 5-digit phone number), the privacy consent, and the confirmation message that says the clinic will call to confirm.
5. **Dashboard (3 min).** Sign in at `/admin` on a laptop. Show the overview counts, find the request just made, search by phone, filter by status, open it, mark it Contacted, add a note, reload to show it persisted. Use "Call patient" / "Open WhatsApp chat".
   5b. **Make it theirs (2 min).** Open Clinic settings, change the accent colour (for example `#1d4ed8`), tagline and Saturday hours, save, and refresh the public site to show it updates instantly. Change it back afterwards.
6. **Security talking points (1 min).** Staff accounts are created by you, never self-registered. Each clinic's data is isolated in the database itself (row level security, tested between two clinics). Patient details are never shown publicly or sent to analytics. Deleting a record requires an owner or admin and typed confirmation.
7. **Next steps (1 min).** Collect the clinic's real details, photos (with permission), verified doctor profiles and any patient testimonials with written consent.
