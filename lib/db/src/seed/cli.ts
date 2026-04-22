import { seedEvents } from "./events";

async function main() {
  console.log("Seeding events...");
  const result = await seedEvents();
  console.log(
    `Done. ${result.total} curated events across ${result.cities} cities (${result.inserted} inserted, ${result.updated} updated).`,
  );
  process.exit(0);
}

main().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});
