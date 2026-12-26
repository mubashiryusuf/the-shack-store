/**
 * Copy every collection from one MongoDB database to another, e.g. your local
 * database to MongoDB Atlas before going live. Uploaded photos are stored in
 * the database, so they are copied too.
 *
 *   npm run db:copy -- --from "mongodb://127.0.0.1:27018/the-shack" --to "mongodb+srv://USER:PASS@cluster.xxxxx.mongodb.net/the-shack"
 *
 * Safety: collections that already have data in the target are skipped.
 * Add --replace to overwrite them (the target collection is emptied first).
 * Indexes are recreated in the target.
 */
import { MongoClient } from "mongodb";

function arg(name: string): string | undefined {
  const i = process.argv.indexOf(`--${name}`);
  return i > -1 ? process.argv[i + 1] : undefined;
}

function hidePassword(uri: string): string {
  return uri.replace(/\/\/([^:/@]+):[^@]+@/, "//$1:****@");
}

async function main() {
  const from = arg("from");
  const to = arg("to");
  const replace = process.argv.includes("--replace");
  if (!from || !to) throw new Error('Usage: npm run db:copy -- --from "<source uri>" --to "<target uri>" [--replace]');
  if (from === to) throw new Error("Source and target are the same database.");

  const source = await MongoClient.connect(from);
  const target = await MongoClient.connect(to);
  try {
    const src = source.db();
    const dst = target.db();
    if (!src.databaseName || src.databaseName === "test") throw new Error("Include the database name in --from, e.g. …/the-shack");
    if (!dst.databaseName || dst.databaseName === "test") throw new Error("Include the database name in --to, e.g. …/the-shack?retryWrites=true");
    console.log(`Copying ${hidePassword(from)}  →  ${hidePassword(to)}`);

    for (const { name } of await src.listCollections({}, { nameOnly: true }).toArray()) {
      if (name.startsWith("system.")) continue;
      const existing = await dst.collection(name).countDocuments({}, { limit: 1 });
      if (existing > 0 && !replace) {
        console.log(`  skip  ${name} (target already has data; use --replace to overwrite)`);
        continue;
      }
      if (existing > 0) await dst.collection(name).deleteMany({});

      let copied = 0;
      let batch: Record<string, unknown>[] = [];
      for await (const doc of src.collection(name).find()) {
        batch.push(doc);
        if (batch.length === 100) {
          await dst.collection(name).insertMany(batch);
          copied += batch.length;
          batch = [];
        }
      }
      if (batch.length) {
        await dst.collection(name).insertMany(batch);
        copied += batch.length;
      }

      for (const idx of await src.collection(name).indexes()) {
        if (idx.name === "_id_") continue;
        // Drop the read-only fields (index version, namespace) before recreating it.
        const options: Record<string, unknown> = { ...idx };
        delete options.v;
        delete options.ns;
        delete options.key;
        await dst.collection(name).createIndex(idx.key, options);
      }
      console.log(`  copy  ${name}: ${copied} document${copied === 1 ? "" : "s"}`);
    }
    console.log("Done.");
  } finally {
    await source.close();
    await target.close();
  }
}

main().catch((error: unknown) => {
  console.error("Copy failed:", error instanceof Error ? error.message : error);
  process.exit(1);
});
