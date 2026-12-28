// Loading demo data or resetting wipes everything and creates accounts with publicly known
// passwords, so it is only allowed on a database running on this computer.
const hosts = [process.env.DATABASE_URL, process.env.DIRECT_URL].map((u) => {
  try {
    return new URL(u ?? "").hostname;
  } catch {
    return "";
  }
});
if (!hosts.every((h) => ["localhost", "127.0.0.1", "[::1]"].includes(h))) {
  console.error("Refusing to run: this wipes the database, and DATABASE_URL / DIRECT_URL do not both point to this computer.");
  process.exit(1);
}

export {};
