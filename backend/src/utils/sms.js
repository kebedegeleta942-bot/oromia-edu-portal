const { query } = require("../db");

/**
 * SMS sender, written against AfroMessage's HTTP API
 * (https://api.afromessage.com/api/send) since that's what this portal
 * ships configured for. AfroMessage's real field names are:
 *   - to      recipient phone number (required)
 *   - message the text to send (required)
 *   - sender  your registered Sender Name, e.g. "OromiaEdu" (only works
 *             once AfroMessage has approved that sender name for your
 *             account — until then, omit it or use their default/test one)
 *   - from    your numeric "identifier" ID, only needed if your account
 *             has more than one sender/short code to choose between
 *
 * If SMS_API_URL / SMS_API_KEY are not set, this safely no-ops and logs
 * the attempt instead of crashing anything that calls it — the same
 * pattern used for the AI assistant when no API key is configured.
 */
async function sendSMS(toPhone, message) {
  const apiUrl = process.env.SMS_API_URL;
  const apiKey = process.env.SMS_API_KEY;
  const senderName = process.env.SMS_SENDER_ID || undefined;
  const identifier = process.env.SMS_IDENTIFIER || undefined;

  if (!toPhone) {
    await logSms(toPhone || "(missing)", message, "failed", "No phone number on file.");
    return { ok: false, reason: "no_phone" };
  }

  if (!apiUrl || !apiKey) {
    console.warn(`[SMS not configured] Would send to ${toPhone}: ${message}`);
    await logSms(toPhone, message, "not_configured", null);
    return { ok: false, reason: "not_configured" };
  }

  try {
    const payload = { to: toPhone, message };
    if (senderName) payload.sender = senderName;
    if (identifier) payload.from = identifier;

    const res = await fetch(apiUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify(payload),
    });

    const bodyText = await res.text();

    if (!res.ok) {
      console.error("SMS provider error:", res.status, bodyText);
      await logSms(toPhone, message, "failed", bodyText);
      return { ok: false, reason: "provider_error" };
    }

    await logSms(toPhone, message, "sent", bodyText);
    return { ok: true };
  } catch (err) {
    console.error("SMS send failed:", err.message);
    await logSms(toPhone, message, "failed", err.message);
    return { ok: false, reason: "exception" };
  }
}

async function logSms(toPhone, message, status, providerResponse) {
  try {
    await query(
      "INSERT INTO sms_log (to_phone, message, status, provider_response, created_at) VALUES ($1,$2,$3,$4, now())",
      [toPhone, message, status, providerResponse]
    );
  } catch (err) {
    console.error("Could not write to sms_log:", err.message);
  }
}

async function getAdminAlertPhone() {
  const row = await query("SELECT value FROM settings WHERE key='admin_alert_phone'");
  return row.rows[0] ? row.rows[0].value : null;
}

// Phone + display name for whoever should get the "new payment/application
// waiting for review" alerts. Both are editable from Admin > Settings.
async function getAdminAlertContact() {
  const rows = await query(
    "SELECT key, value FROM settings WHERE key IN ('admin_alert_phone','admin_alert_name')"
  );
  const map = {};
  rows.rows.forEach((r) => { map[r.key] = r.value; });
  return {
    phone: map.admin_alert_phone || null,
    name: map.admin_alert_name || "Admin",
  };
}

module.exports = { sendSMS, getAdminAlertPhone, getAdminAlertContact };
