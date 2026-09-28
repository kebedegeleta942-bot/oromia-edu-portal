const { query } = require("../db");

/**
 * Returns the user's current subscription status.
 * { active: boolean, subscription: row|null, latestPending: row|null }
 */
async function getSubscriptionStatus(userId) {
  const active = await query(
    `SELECT * FROM subscriptions
     WHERE user_id=$1 AND status='approved' AND end_date >= CURRENT_DATE
     ORDER BY end_date DESC LIMIT 1`,
    [userId]
  );
  if (active.rows.length > 0) {
    return { active: true, subscription: active.rows[0] };
  }

  const latest = await query(
    `SELECT * FROM subscriptions WHERE user_id=$1 ORDER BY submitted_at DESC LIMIT 1`,
    [userId]
  );
  return { active: false, subscription: latest.rows[0] || null };
}

module.exports = { getSubscriptionStatus };
