-- =====================================================================
-- Seed data — run AFTER schema.sql
-- The default admin password is 'ChangeMe123!' — CHANGE IT immediately
-- after first login (hash below was generated with bcrypt, 10 rounds).
-- =====================================================================

-- Default settings (editable later from the Admin > Settings page)
INSERT INTO settings (key, value) VALUES
    ('semester_price', '300'),
    ('year_price', '550'),
    ('currency', 'ETB'),
    ('payment_instructions_en', 'Transfer to CBE account 1000XXXXXXXX (Oromia Edu Portal) or TeleBirr merchant code XXXXX, then upload your receipt/screenshot.'),
    ('payment_instructions_om', 'Herrega CBE 1000XXXXXXXX (Oromia Edu Portal) irratti galchi ykn koodii daldala TeleBirr XXXXX fayyadamiitii, ergasii ragaa kaffaltii ol-galchi.'),
    ('payment_instructions_am', 'ወደ CBE አካውንት 1000XXXXXXXX (Oromia Edu Portal) ወይም የቴሌብር መርቻንት ኮድ XXXXX ያስተላልፉ፣ ከዚያም ደረሰኝ ያስገቡ።'),
    -- Phone number (with country code, e.g. +2519XXXXXXXX) that gets a text
    -- every time a student submits a payment for review. Set this from the
    -- Admin > Settings page.
    ('admin_alert_phone', ''),
    -- Name used inside that alert text, e.g. "Dear Ato Kebede, new payment
    -- is waiting for your review...". Set this from Admin > Settings too.
    ('admin_alert_name', 'Admin')
ON CONFLICT (key) DO NOTHING;

-- Starter academic calendar — EDIT these dates from Admin > Terms before
-- students start subscribing. Only one term per type can be "current"
-- at a time; approvals use whichever term is marked current.
INSERT INTO academic_terms (term_type, name, start_date, end_date, is_current)
SELECT 'semester', 'Semester 1', CURRENT_DATE, CURRENT_DATE + INTERVAL '4 months', TRUE
WHERE NOT EXISTS (SELECT 1 FROM academic_terms WHERE term_type = 'semester');

INSERT INTO academic_terms (term_type, name, start_date, end_date, is_current)
SELECT 'year', 'Academic Year', CURRENT_DATE, CURRENT_DATE + INTERVAL '10 months', TRUE
WHERE NOT EXISTS (SELECT 1 FROM academic_terms WHERE term_type = 'year');

-- Default admin account: DO NOT insert a hand-written password hash here.
-- After you run `npm install` in /backend (see README), create the first
-- admin account with:
--
--     cd backend && npm run create-admin
--
-- That script prompts for an email and password, hashes it correctly with
-- bcrypt, and inserts the row for you. This avoids ever shipping a fake or
-- broken password hash in source control.

-- Default subjects for Grade 5, 6, 7 & 8
INSERT INTO subjects (name_en, name_om, name_am, grade) VALUES
    ('Mathematics', 'Herrega', 'ሂሳብ', 5),
    ('English', 'Afaan Ingiliffaa', 'እንግሊዝኛ', 5),
    ('Afaan Oromo', 'Afaan Oromoo', 'ኦሮምኛ', 5),
    ('Environmental Science', 'Saayinsii Naannoo', 'የአካባቢ ሳይንስ', 5),
    ('Social Studies', 'Barnoota Hawaasaa', 'ማህበራዊ ትምህርት', 5),
    ('Mathematics', 'Herrega', 'ሂሳብ', 6),
    ('English', 'Afaan Ingiliffaa', 'እንግሊዝኛ', 6),
    ('Afaan Oromo', 'Afaan Oromoo', 'ኦሮምኛ', 6),
    ('Environmental Science', 'Saayinsii Naannoo', 'የአካባቢ ሳይንስ', 6),
    ('Social Studies', 'Barnoota Hawaasaa', 'ማህበራዊ ትምህርት', 6),
    ('Mathematics', 'Herrega', 'ሂሳብ', 7),
    ('English', 'Afaan Ingiliffaa', 'እንግሊዝኛ', 7),
    ('Afaan Oromo', 'Afaan Oromoo', 'ኦሮምኛ', 7),
    ('General Science', 'Saayinsii Waliigalaa', 'አጠቃላይ ሳይንስ', 7),
    ('Social Studies', 'Barnoota Hawaasaa', 'ማህበራዊ ትምህርት', 7),
    ('Mathematics', 'Herrega', 'ሂሳብ', 8),
    ('English', 'Afaan Ingiliffaa', 'እንግሊዝኛ', 8),
    ('Afaan Oromo', 'Afaan Oromoo', 'ኦሮምኛ', 8),
    ('General Science', 'Saayinsii Waliigalaa', 'አጠቃላይ ሳይንስ', 8),
    ('Social Studies', 'Barnoota Hawaasaa', 'ማህበራዊ ትምህርት', 8);
