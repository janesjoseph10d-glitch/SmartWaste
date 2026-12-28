/**
 * Copies photos from this computer's STORAGE_DIR into the Supabase bucket, for reports made before
 * online storage was set up. Safe to repeat: photos already there are skipped. Nothing is deleted.
 *
 * Run: npm run storage:copy
 */
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { bucketConfig, getObject, putObject } from "../src/lib/object-storage";
import { isFileKey, storageRoot } from "../src/lib/storage";

async function main() {
  const bucket = bucketConfig();
  if (!bucket) throw new Error("Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in .env first.");
  const keys = (await readdir(storageRoot())).filter(isFileKey);
  let copied = 0;
  for (const key of keys) {
    if (await getObject(bucket, key)) continue;
    await putObject(bucket, key, await readFile(path.join(storageRoot(), key)), "image/jpeg");
    copied++;
  }
  console.log(`${copied} copied, ${keys.length - copied} already there.`);
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
