/**
 * Creates (or resets) an admin account with a properly bcrypt-hashed
 * password. Run this after the schema/seed SQL has been applied.
 *
 *   cd backend
 *   npm install
 *   npm run create-admin
 */
require("dotenv").config();
const readline = require("readline");
const bcrypt = require("bcrypt");
const { pool } = require("../src/db");

function ask(question, hidden = false) {
  return new Promise((resolve) => {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
    rl.question(question, (answer) => {
      rl.close();
      resolve(answer.trim());
    });
  });
}

(async () => {
  try {
    const fullName = await ask("Admin full name: ");
    const email = await ask("Admin email: ");
    const password = await ask("Admin password (min 8 chars): ");

    if (!fullName || !email || password.length < 8) {
      console.error("All fields are required and password must be at least 8 characters.");
      process.exit(1);
    }

    const hash = await bcrypt.hash(password, 12);

    const existing = await pool.query("SELECT id FROM users WHERE email=$1", [email]);
    if (existing.rows.length > 0) {
      await pool.query(
        "UPDATE users SET password_hash=$1, role='admin', full_name=$2 WHERE email=$3",
        [hash, fullName, email]
      );
      console.log(`Existing user ${email} updated and promoted to admin.`);
    } else {
      await pool.query(
        `INSERT INTO users (full_name, email, password_hash, role, language_pref)
         VALUES ($1, $2, $3, 'admin', 'en')`,
        [fullName, email, hash]
      );
      console.log(`Admin account created for ${email}.`);
    }

    process.exit(0);
  } catch (err) {
    console.error("Failed to create admin:", err.message);
    process.exit(1);
  }
})();
