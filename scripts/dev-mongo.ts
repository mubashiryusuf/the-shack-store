/**
 * Starts a local MongoDB (via mongodb-memory-server) on port 27018 for local
 * development when Docker or Atlas is not available.
 *
 * Data is saved to ./.mongo-data, so products, orders and accounts survive
 * restarts. Delete that folder to start over with an empty database.
 * Usage: npm run db:local
 */
import { mkdirSync } from "node:fs";
import { connect } from "node:net";
import path from "node:path";
import { MongoMemoryServer } from "mongodb-memory-server";

const DATA_DIR = path.resolve(process.cwd(), ".mongo-data");

const PORT = 27018;

/** True when something already accepts connections on the port (e.g. a mongod left running earlier). */
function portInUse(port: number): Promise<boolean> {
  return new Promise((resolve) => {
    const socket = connect(port, "127.0.0.1");
    socket.once("connect", () => {
      socket.end();
      resolve(true);
    });
    socket.once("error", () => resolve(false));
  });
}

async function main() {
  if (await portInUse(PORT)) {
    console.log(`Local MongoDB is already running at mongodb://127.0.0.1:${PORT}/the-shack — nothing to do.`);
    return;
  }
  mkdirSync(DATA_DIR, { recursive: true });
  const server = await MongoMemoryServer.create({
    instance: { port: PORT, dbName: "the-shack", dbPath: DATA_DIR, storageEngine: "wiredTiger" },
  });
  console.log(`Local MongoDB running at ${server.getUri()}the-shack`);
  console.log(`Data is saved in ${DATA_DIR} (delete it to reset). Press Ctrl+C to stop.`);
  const stop = async () => {
    // Keep the data files: doCleanup=false.
    await server.stop({ doCleanup: false });
    process.exit(0);
  };
  process.on("SIGINT", stop);
  process.on("SIGTERM", stop);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
