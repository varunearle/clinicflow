# Demonstrating ClinicFlow to a clinic (10 minutes)

Before the meeting: provision a demo login (`npm run admin:provision -- --email demo@yourdomain.com --clinic demo-dental --role OWNER`), and optionally set your own phone number as the demo clinic's `whatsapp_number` so the WhatsApp button works.

1. **First impression (1 min).** Open the home page on a phone. Point out the clear headline, the Book Appointment and Explore Treatments buttons, and that trust indicators are generated from real clinic data, never invented.
2. **Their content, not a template (1 min).** Explain that name, logo, services, prices, doctors, photos, hours and WhatsApp number all come from the clinic's profile. Show the Treatments page and a doctor card.
3. **Honest by design (1 min).** Show the testimonials area: with no approved reviews it explains the clinic's approach instead of showing fake reviews. Approved reviews require recorded patient permission.
4. **Booking request (2 min).** Submit a request from the phone. Show the validation (try a 5-digit phone number), the privacy consent, and the confirmation message that says the clinic will call to confirm.
5. **Dashboard (3 min).** Sign in at `/admin` on a laptop. Show the overview counts, find the request just made, search by phone, filter by status, open it, mark it Contacted, add a note, reload to show it persisted. Use "Call patient" / "Open WhatsApp chat".
6. **Security talking points (1 min).** Staff accounts are created by you, never self-registered. Each clinic's data is isolated in the database itself (row level security, tested between two clinics). Patient details are never shown publicly or sent to analytics. Deleting a record requires an owner or admin and typed confirmation.
7. **Next steps (1 min).** Collect the clinic's real details, photos (with permission), verified doctor profiles and any patient testimonials with written consent.
