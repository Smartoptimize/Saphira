import { seedEvents } from "./events";
import { seedHunts } from "./hunts";

async function main() {
  console.log("Seeding events...");
  const events = await seedEvents();
  console.log(
    `Done. ${events.total} curated events across ${events.cities} cities (${events.inserted} inserted, ${events.updated} updated).`,
  );

  console.log("Seeding hunts...");
  const hunts = await seedHunts();
  console.log(
    `Done. ${hunts.huntsPerCity} hunts × ${hunts.cities} cities (${hunts.inserted} inserted, ${hunts.updated} updated). ${hunts.badges} badges ready.`,
  );

  process.exit(0);
}

main().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});
