import { Router, type IRouter } from "express";
import { eq } from "drizzle-orm";
import { db, archetypesTable } from "@workspace/db";
import {
  ListArchetypesResponse,
  GetArchetypeParams,
  GetArchetypeResponse,
} from "@workspace/api-zod";

const router: IRouter = Router();

router.get("/archetypes", async (_req, res): Promise<void> => {
  const archetypes = await db.select().from(archetypesTable);
  res.json(ListArchetypesResponse.parse(archetypes));
});

router.get("/archetypes/:id", async (req, res): Promise<void> => {
  const params = GetArchetypeParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [archetype] = await db.select().from(archetypesTable).where(eq(archetypesTable.id, params.data.id));
  if (!archetype) {
    res.status(404).json({ error: "Archetype not found" });
    return;
  }

  res.json(GetArchetypeResponse.parse(archetype));
});

export default router;
