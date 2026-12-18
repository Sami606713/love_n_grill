/**
 * Create a staff account from the terminal (used for the very first admin).
 * Usage: npm run staff:create -- "Full Name" name@example.com admin
 * The password is asked for interactively, so it never lands in shell history.
 * After that, admins add everyone else from /admin/staff.
 */
import { config } from "dotenv";
config({ path: ".env.local" });

import { createInterface } from "node:readline/promises";
import { Pool } from "pg";
import { hashPassword, isStrongEnough } from "../lib/password";

const [name, rawEmail, role] = process.argv.slice(2);
const email = rawEmail?.trim().toLowerCase();
const roles = ["admin", "manager", "chef", "waiter"];

if (!name || !email?.includes("@") || !roles.includes(role)) {
  console.error('Usage: npm run staff:create -- "Full Name" email@example.com <admin|manager|chef|waiter>');
  process.exit(1);
}

async function main() {
  // STAFF_PASSWORD lets scripts/tests run without a prompt.
  let password = process.env.STAFF_PASSWORD;
  if (!password) {
    const rl = createInterface({ input: process.stdin, output: process.stdout });
    password = await rl.question("Password (min 8 characters): ");
    rl.close();
  }
  if (!isStrongEnough(password)) {
    console.error("Password needs at least 8 characters.");
    process.exit(1);
  }

  const pool = new Pool({ connectionString: process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL });
  const r = await pool.query(
    "INSERT INTO staff (name, email, role, password_hash) VALUES ($1, $2, $3, $4) ON CONFLICT (email) DO NOTHING RETURNING id",
    [name, email, role, await hashPassword(password)],
  );
  await pool.end();
  if (r.rowCount) console.log(`Created ${role} ${email}. Sign in at /login`);
  else console.error("That email already has an account.");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
