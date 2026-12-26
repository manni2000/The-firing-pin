import "dotenv/config";
import { spawn, type ChildProcess } from "node:child_process";
import { mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { resolve } from "node:path";
import { MongoMemoryReplSet } from "mongodb-memory-server";
import { mongo } from "mongoose";

const backend = fileURLToPath(new URL("../", import.meta.url));
const dbPath = resolve(backend, ".local/mongodb");
const children: ChildProcess[] = [];
let database: MongoMemoryReplSet | undefined;
let stopping = false;

async function stop(code = 0) {
  if (stopping) return;
  stopping = true;
  await Promise.all(children.map(async (child) => {
    if (child.exitCode !== null || child.signalCode !== null) return;
    await new Promise<void>((done) => {
      const timeout = setTimeout(() => child.kill("SIGKILL"), 5000);
      child.once("exit", () => { clearTimeout(timeout); done(); });
      child.kill("SIGTERM");
    });
  }));
  await database?.stop({ doCleanup: false });
  process.exitCode = code;
}

function launch(directory: string, args: string[], env = process.env) {
  const child = spawn(process.execPath, args, {
    cwd: directory,
    env,
    stdio: "inherit",
    windowsHide: true,
  });
  children.push(child);
  child.once("error", (error) => {
    console.error(error.message);
    void stop(1);
  });
  child.once("exit", (code) => { void stop(code ?? 1); });
}

for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.on(signal, () => { void stop(); });
}

try {
  if (process.env.NODE_ENV === "production") {
    throw new Error("The local database launcher is for development only.");
  }
  console.log("LOCAL DEVELOPMENT DATABASE: this command overrides MONGODB_URI for the API.");
  console.log("Atlas records are separate and will not appear here. Use npm start to use the database configured in .env.");
  await mkdir(dbPath, { recursive: true });
  database = new MongoMemoryReplSet({
    instanceOpts: [{ dbPath, port: 27018 }],
    replSet: { count: 1, name: "firingpin-local", storageEngine: "wiredTiger", ip: "127.0.0.1" },
  });
  await database.start();
  if (stopping) {
    await database.stop({ doCleanup: false });
  } else {
    console.log(`Local MongoDB ready. Data persists in ${dbPath}`);
    // Older local databases predate phone-only customer accounts.
    const client = new mongo.MongoClient(database.getUri("firing-pin"));
    try {
      await client.connect();
      const users = client.db().collection("users");
      if (await client.db().listCollections({ name: "users" }).hasNext()) {
        const index = (await users.listIndexes().toArray()).find((item) => item.name === "email_1");
        if (index?.unique && !index.sparse && Object.keys(index.key).length === 1 && index.key.email === 1) {
          await users.dropIndex("email_1");
          await users.createIndex({ email: 1 }, { unique: true, sparse: true });
          console.log("Updated the local users email index for phone-only accounts.");
        }
      }
    } finally {
      await client.close();
    }
    launch(backend, ["--watch", "--import", "tsx", "src/server.ts"], {
      ...process.env,
      NODE_ENV: "development",
      MONGODB_URI: database.getUri("firing-pin"),
    });
    if (process.argv.includes("--all")) {
      for (const [app, port] of [["frontend", "3000"], ["admin", "3001"]]) {
        const directory = resolve(backend, "..", app);
        launch(directory, [resolve(directory, "node_modules/next/dist/bin/next"), "dev", "--port", port]);
      }
    }
  }
} catch (error) {
  console.error("Local development startup failed:", error instanceof Error ? error.message : error);
  await stop(1);
}
