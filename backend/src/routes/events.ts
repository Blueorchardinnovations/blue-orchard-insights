import { Hono } from "hono";
import { zValidator } from "@hono/zod-validator";
import { z } from "zod";
import { prisma } from "../prisma";
import { auth } from "../auth";

type Variables = {
  user: typeof auth.$Infer.Session.user | null;
  session: typeof auth.$Infer.Session.session | null;
};

export const eventsRouter = new Hono<{ Variables: Variables }>();

// POST /api/events — log an event (no auth required)
eventsRouter.post(
  "/",
  zValidator(
    "json",
    z.object({
      event: z.string(),
      data: z.record(z.string(), z.unknown()).optional(),
      screen: z.string().optional(),
    })
  ),
  async (c) => {
    try {
      const { event, data, screen } = c.req.valid("json");
      const user = c.get("user");

      const record = await prisma.appEvent.create({
        data: {
          userId: user?.id ?? null,
          event,
          data: data !== undefined ? JSON.stringify(data) : null,
          screen: screen ?? null,
        },
      });

      return c.json({ data: { id: record.id } });
    } catch {
      return c.json({ data: { id: "error" } });
    }
  }
);

// GET /api/events — requires auth, returns last 200 events for the user
eventsRouter.get("/", async (c) => {
  const user = c.get("user");
  if (!user) {
    return c.json({ error: { message: "Unauthorized", code: "UNAUTHORIZED" } }, 401);
  }

  const events = await prisma.appEvent.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
    take: 200,
  });

  return c.json({ data: events });
});
