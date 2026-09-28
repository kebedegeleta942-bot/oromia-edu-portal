/**
 * Localized SMS copy, keyed by event -> language ("en" | "om" | "am").
 *
 * Kept deliberately short (~150 chars or less before name/note get
 * substituted in) so these stay as a SINGLE SMS segment. Going over 160
 * GSM-7 characters turns a message into a multi-part/concatenated SMS,
 * which some gateways (including AfroMessage on trial/beta tiers) don't
 * handle correctly and will send as "<<...>>" instead of the real text.
 * If you lengthen any of these, re-count the final rendered string.
 */

const SIGN_OFF_EN = "- Oromia Education Bureau";
const SIGN_OFF_OM = "- Gurmuu Barnootaa Oromiyaa";
const SIGN_OFF_AM = "- የኦሮሚያ ትምህርት ቢሮ";

const TEMPLATES = {
  // Sent to the admin's own alert phone the moment a student/teacher
  // submits a payment for review. Always in English (the admin's working
  // language) rather than the payer's language.
  paymentSubmitted: {
    en: ({ adminName, roleLabel, payerName }) =>
      `Dear ${adminName}, a new payment from ${roleLabel} ${payerName} needs your review. Please check soon. ${SIGN_OFF_EN}`,
  },

  // Sent to the student/teacher once the admin approves their payment.
  paymentApproved: {
    en: ({ name, endDateStr, termName }) =>
      `Dear ${name}, your subscription is approved! Access is active until ${endDateStr}${termName ? ` (${termName})` : ""}. ${SIGN_OFF_EN}`,
    om: ({ name, endDateStr, termName }) =>
      `Kabajamaa ${name}, kaffaltiin kee mirkanaa'eera! Hanga ${endDateStr}${termName ? ` (${termName})` : ""} fayyadamuu dandeessa. ${SIGN_OFF_OM}`,
    am: ({ name, endDateStr, termName }) =>
      `የተከበሩ ${name}፣ ምዝገባዎ ጸድቋል! እስከ ${endDateStr}${termName ? ` (${termName})` : ""} ድረስ ይጠቀሙ። ${SIGN_OFF_AM}`,
  },

  // Sent to the student/teacher if the admin rejects their payment.
  paymentRejected: {
    en: ({ name, note }) =>
      `Dear ${name}, your payment couldn't be verified: ${note}. Please resubmit clearer proof. ${SIGN_OFF_EN}`,
    om: ({ name, note }) =>
      `Kabajamaa ${name}, kaffaltiin kee mirkanaa'uu hin dandeenye: ${note}. Ragaa ifa ta'e deebisii galchi. ${SIGN_OFF_OM}`,
    am: ({ name, note }) =>
      `የተከበሩ ${name}፣ ክፍያዎ አልተረጋገጠም፦ ${note}። እባክዎ ግልጽ ማስረጃ ያስገቡ። ${SIGN_OFF_AM}`,
  },

  teacherApplicationApproved: {
    en: ({ name, subject, gradeGroup }) =>
      `Dear ${name}, your teacher application (${subject}, Grade ${gradeGroup}) is approved. You can now log in. ${SIGN_OFF_EN}`,
    om: ({ name, subject, gradeGroup }) =>
      `Kabajamaa ${name}, iyyannoon kee (${subject}, Kutaa ${gradeGroup}) fudhatameera. Amma seenuu dandeessa. ${SIGN_OFF_OM}`,
    am: ({ name, subject, gradeGroup }) =>
      `የተከበሩ ${name}፣ ማመልከቻዎ (${subject}, ክፍል ${gradeGroup}) ጸድቋል። አሁን መግባት ይችላሉ። ${SIGN_OFF_AM}`,
  },

  teacherApplicationRejected: {
    en: ({ name, note }) =>
      `Dear ${name}, your teacher application was not approved: ${note}. ${SIGN_OFF_EN}`,
    om: ({ name, note }) =>
      `Kabajamaa ${name}, iyyannoon kee hin fudhatamne: ${note}. ${SIGN_OFF_OM}`,
    am: ({ name, note }) =>
      `የተከበሩ ${name}፣ ማመልከቻዎ አልጸደቀም፦ ${note}። ${SIGN_OFF_AM}`,
  },

  submissionApproved: {
    en: ({ title }) => `"${title}" was approved and published. ${SIGN_OFF_EN}`,
    om: ({ title }) => `"${title}" fudhatamee maxxanfameera. ${SIGN_OFF_OM}`,
    am: ({ title }) => `"${title}" ጸድቆ ታትሟል። ${SIGN_OFF_AM}`,
  },

  submissionRejected: {
    en: ({ title, note }) => `"${title}" was not approved: ${note}. ${SIGN_OFF_EN}`,
    om: ({ title, note }) => `"${title}" hin fudhatamne: ${note}. ${SIGN_OFF_OM}`,
    am: ({ title, note }) => `"${title}" አልጸደቀም፦ ${note}። ${SIGN_OFF_AM}`,
  },
};

/**
 * @param {string} key   one of the TEMPLATES keys above
 * @param {string} lang  "en" | "om" | "am" — usually the recipient's
 *                       users.language_pref, chosen at registration
 * @param {object} vars  values to interpolate into the message
 */
function renderSms(key, lang, vars) {
  const group = TEMPLATES[key];
  if (!group) throw new Error(`Unknown SMS template: ${key}`);
  const fn = group[lang] || group.en;
  return fn(vars);
}

module.exports = { renderSms };
