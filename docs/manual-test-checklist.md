# Manual verification

Use a test database and a test R2 bucket.

- At widths of 375, 390, 768, 1024, 1280, and 1440 pixels, open the reservation form and admin calendar. Verify focus, navigation, readable controls, and horizontal calendar scrolling.
- Reserve as a guest. Confirm the expected date, times, saved MXN price, cash instruction, and confirmation status. Refresh the confirmation page and download the ICS file.
- Open the same barber and hour in two browsers. Confirm that one booking succeeds and the other refreshes its available times while preserving entered contact details.
- Reschedule, then cancel using the same private link before the cutoff. Verify that the slot becomes available and that the link cannot cancel another appointment.
- Create a manual booking in the calendar, change its barber and time, and edit its contact details. Test a conflicting slot. Record a cash payment and verify the dashboard totals.
- Add a weekly lunch break, a date exception, and a vacation block. Verify that an overlapping reservation must be resolved first and that removing the block restores eligible slots.
- Upload a JPEG, PNG, or WebP profile image, preview it, replace it, and remove it. Verify the public profile and booking selector, then repeat for a service image. Try an invalid file and an upload over 3 MiB.
- Sign out and check that admin pages require login and admin APIs reject updates.
