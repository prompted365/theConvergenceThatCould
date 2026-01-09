import { Pool } from "pg";
import fs from "fs";
import 'dotenv/config';

const pool = new Pool({
  connectionString: process.env.DATABASE_URL
});

async function main() {
  const sql = fs.readFileSync(__dirname + "/schema.sql","utf8");
  await pool.query(sql);
  console.log("migrations applied");
  await pool.end();
}

main().catch(e => {
  console.error(e);
  process.exit(1);
});