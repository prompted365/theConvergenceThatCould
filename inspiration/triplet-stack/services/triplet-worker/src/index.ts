import 'dotenv/config';
import { Connection, PublicKey, Keypair, SystemProgram, clusterApiUrl } from "@solana/web3.js";
import * as anchor from "@coral-xyz/anchor";
import { Idl } from "@coral-xyz/anchor";
import fs from "fs";
import pino from "pino";
import Redis from "ioredis";

const LOG = pino({ level: process.env.LOG_LEVEL || "info" });

const RPC_URL = process.env.RPC_URL!;
const WS_URL = process.env.WS_URL || RPC_URL.replace("http","ws");
const PROGRAM_ID = new PublicKey(process.env.PROGRAM_ID!);
const IDL_PATH = process.env.IDL_PATH!;
const ENGINE_ADMIN_PUBKEY = new PublicKey(process.env.ENGINE_ADMIN_PUBKEY!);
const ENGINE_PDA = new PublicKey(process.env.ENGINE_PDA!);
const REDIS_URL = process.env.REDIS_URL!;

function loadKeypair(fromEnv: string): Keypair {
  try {
    const arr = JSON.parse(fromEnv);
    return Keypair.fromSecretKey(Uint8Array.from(arr));
  } catch (e) {
    throw new Error("ATTESTOR_KEYPAIR env must be a JSON array of 64 bytes");
  }
}

const attestorKp = loadKeypair(process.env.ATTESTOR_KEYPAIR!);

const connection = new Connection(RPC_URL, { wsEndpoint: WS_URL, commitment: "confirmed" });
const wallet = new anchor.Wallet(attestorKp);
const provider = new anchor.AnchorProvider(connection, wallet, { commitment: "confirmed" });
anchor.setProvider(provider);

const idl: Idl = JSON.parse(fs.readFileSync(IDL_PATH, "utf8"));
const program = new anchor.Program(idl as any, PROGRAM_ID, provider);

const redis = new Redis(REDIS_URL);

// Redis Streams consumer group
const STREAM = "triplet:events";
const GROUP = "workers";
const CONSUMER = "worker-1";

async function ensureGroup() {
  try {
    await redis.xgroup("CREATE", STREAM, GROUP, "$", "MKSTREAM");
  } catch (e:any) {
    if (!String(e?.message || "").includes("BUSYGROUP")) throw e;
  }
}

async function processEvent(id: string, payloadStr: string) {
  const payload = JSON.parse(payloadStr);
  const { event_type, data, attestation } = payload;
  if (event_type === "AttestationFinalized") {
    const status = Number(data.status); // 1 valid, 2 slashed
    const attPk = new PublicKey(attestation);
    // Fetch the attestation account to get source and attestor
    const att = await program.account.attestation.fetch(attPk) as any;
    const sourcePk = new PublicKey(att.source);
    const attestorPk = new PublicKey(att.attestor);

    if (status === 1 && attestorPk.equals(attestorKp.publicKey)) {
      // Auto-claim for attestor
      LOG.info({ attestation: attPk.toBase58() }, "auto-claim attestor");
      const txSig = await program.methods.claimAttestor()
        .accounts({
          engine: ENGINE_PDA,
          attestation: attPk,
          source: sourcePk,
          attestorSigner: attestorKp.publicKey,
          adminFeeReceiver: ENGINE_ADMIN_PUBKEY,
          systemProgram: SystemProgram.programId
        })
        .signers([]) // wallet signs automatically
        .rpc({ skipPreflight: true });
      LOG.info({ txSig }, "claimAttestor sent");
    } else if (status === 2) {
      // Slashed: challengers must claim with their own signer; we only log + notify
      LOG.info({ attestation: attPk.toBase58() }, "finalized slashed; challengers should claim");
    }
  }
}

async function loop() {
  await ensureGroup();
  while (true) {
    const res = await redis.xreadgroup("GROUP", GROUP, CONSUMER, "BLOCK", 5000, "COUNT", 10, "STREAMS", STREAM, ">");
    if (!res) continue;
    for (const [, entries] of res) {
      for (const [id, fields] of entries) {
        const payloadStr = fields[1];
        try {
          await processEvent(id, payloadStr);
          await redis.xack(STREAM, GROUP, id);
        } catch (e) {
          LOG.error(e, "processing failed");
        }
      }
    }
  }
}

loop().catch(e => {
  LOG.error(e);
  process.exit(1);
});