/**
 * Seeds the local test staff accounts from .env.local into the database.
 *
 * For each role it reads DEV_<ROLE>_EMAIL and DEV_<ROLE>_PASSWORD, then creates
 * the account, or updates its name, role and password if it already exists, and
 * makes sure it is active. Safe to run as often as you like. Never touches orders.
 *
 * Usage: npm run db:seed-staff
 * Passwords are never printed. They live only in .env.local.
 */
import { config } from "dotenv";
config({ path: ".env.local" });

import { Pool } from "pg";
import { hashPassword, isStrongEnough } from "../lib/password";

const ACCOUNTS = [
  { role: "admin", name: "Test Admin", env: "ADMIN" },
  { role: "manager", name: "Test Manager", env: "MANAGER" },
  { role: "chef", name: "Test Chef", env: "CHEF" },
  { role: "waiter", name: "Test Waiter", env: "WAITER" },
] as const;

async function main() {
  if (process.env.NODE_ENV === "production") {
    console.error("Refusing to seed test staff in production.");
    process.exit(1);
  }

  const pool = new Pool({ connectionString: process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL });
  let done = 0;

  for (const a of ACCOUNTS) {
    const email = process.env[`DEV_${a.env}_EMAIL`]?.trim().toLowerCase();
    const password = process.env[`DEV_${a.env}_PASSWORD`];
    if (!email || !password) {
      console.log(`- ${a.role}: skipped (DEV_${a.env}_EMAIL / DEV_${a.env}_PASSWORD not set)`);
      continue;
    }
    if (!isStrongEnough(password)) {
      console.log(`- ${a.role}: skipped (password shorter than 8 characters)`);
      continue;
    }

    const r = await pool.query(
      `INSERT INTO staff (name, email, role, password_hash, is_active)
       VALUES ($1, $2, $3, $4, true)
       ON CONFLICT (email) DO UPDATE
         SET name = EXCLUDED.name, role = EXCLUDED.role, password_hash = EXCLUDED.password_hash, is_active = true
       RETURNING (xmax = 0) AS created`,
      [a.name, email, a.role, await hashPassword(password)],
    );
    console.log(`✓ ${a.role.padEnd(7)} ${email}  (${r.rows[0].created ? "created" : "updated"})`);
    done++;
  }

  await pool.end();
  console.log(`\n${done} account(s) ready. Sign in at /login. Passwords are in .env.local.`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
