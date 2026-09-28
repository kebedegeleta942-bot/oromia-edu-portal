-- =====================================================================
-- Migration 003: Admin alert name for SMS notifications
--
-- Adds an "admin_alert_name" setting so the "new payment waiting for
-- review" SMS can say "Dear <name>," instead of a generic greeting.
-- Edit the value from Admin > Settings after running this.
--
-- Run this ONLY if you already created the database from an earlier
-- version of schema.sql. If you are setting up fresh, just run the
-- current schema.sql instead — this file is not needed.
--
--   psql -d oromia_edu_portal -f database/migrations/003_admin_alert_name.sql
-- =====================================================================

INSERT INTO settings (key, value) VALUES ('admin_alert_name', 'Admin')
ON CONFLICT (key) DO NOTHING;
