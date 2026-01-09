import 'dotenv/config';
import { Connection, PublicKey, clusterApiUrl, Keypair } from "@solana/web3.js";
import * as anchor from "@coral-xyz/anchor";
import { BorshCoder, EventParser, Idl } from "@coral-xyz/anchor";
import fs from "fs";
import pino from "pino";
import { Pool } from "pg";
import Redis from "ioredis";

const LOG = pino({ level: process.env.LOG_LEVEL || "info" });

const RPC_URL = process.env.RPC_URL!;
const WS_URL = process.env.WS_URL || RPC_URL.replace("http","ws");
const PROGRAM_ID = new PublicKey(process.env.PROGRAM_ID!);
const IDL_PATH = process.env.IDL_PATH;
const DATABASE_URL = process.env.DATABASE_URL!;
const REDIS_URL = process.env.REDIS_URL!;

function loadIdl(): Idl {
  try {
    if (IDL_PATH && fs.existsSync(IDL_PATH)) {
      const raw = fs.readFileSync(IDL_PATH, "utf8");
      return JSON.parse(raw);
    }
  } catch {}
  const bundled = fs.readFileSync(__dirname + "/idl/triplet_engine.json","utf8");
  return JSON.parse(bundled);
}

const idl = loadIdl();
const coder = new BorshCoder(idl);

const connection = new Connection(RPC_URL, { wsEndpoint: WS_URL, commitment: "confirmed" });
// dummy wallet for anchor Provider (not used to sign here)
const dummy = Keypair.generate();
const provider = new anchor.AnchorProvider(connection, new anchor.Wallet(dummy), {});

// DB + Redis
const pool = new Pool({ connectionString: DATABASE_URL });
const redis = new Redis(REDIS_URL);

async function publish(event: any) {
  await redis.xadd("triplet:events", "*", "payload", JSON.stringify(event));
}

async function insertEvent(ev: any) {
  const { slot, signature, idx, event_type, attestation, data } = ev;
  await pool.query(
    `INSERT INTO events(slot, signature, idx, event_type, attestation, data)
     VALUES($1,$2,$3,$4,$5,$6)
     ON CONFLICT DO NOTHING`, [slot, signature, idx, event_type, attestation, data]);
}

function human(ev: any) {
  return {
    ...ev,
    data: ev.data,
  };
}

async function main() {
  LOG.info({ rpc: RPC_URL, program: PROGRAM_ID.toBase58() }, "starting indexer");

  const parser = new EventParser(PROGRAM_ID, coder);

  connection.onLogs(PROGRAM_ID, async (logs, ctx) => {
    try {
      const sig = logs.signature;
      const slot = logs.context.slot;
      let idx = 0;
      for (const parsed of parser.parseLogs(logs.logs)) {
        const event_type = parsed.name;
        const data = parsed.data as any;
        // Attempt to pull attestation pubkey from all events
        const attestation = (data.attestation && (data.attestation.toBase58?.() || data.attestation)) || null;

        const ev = {
          slot,
          signature: sig,
          idx,
          event_type,
          attestation,
          data
        };
        await insertEvent(ev);
        await publish(ev);
        LOG.info({ ...human(ev) }, "event");
        idx++;
      }
    } catch (e) {
      LOG.error(e, "log parse error");
    }
  }, "confirmed");

  LOG.info("subscribed to program logs");
}

main().catch(e => {
  LOG.error(e);
  process.exit(1);
});