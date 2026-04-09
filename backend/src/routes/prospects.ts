import { Hono } from "hono";
import { prisma } from "../prisma";
import { auth } from "../auth";
import { analyzeProspectAttachment, ATTACHMENT_ASSESSMENT_QUESTIONS } from "../openai";

type Variables = {
  user: typeof auth.$Infer.Session.user | null;
  session: typeof auth.$Infer.Session.session | null;
};

async function withRetry<T>(fn: () => Promise<T>, maxAttempts = 3): Promise<T> {
  let lastError: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastError = err;
      if (attempt < maxAttempts) {
        await new Promise((resolve) => setTimeout(resolve, 1000 * attempt));
      }
    }
  }
  throw lastError;
}

export const prospectsRouter = new Hono<{ Variables: Variables }>();

// Auth guard
prospectsRouter.use("*", async (c, next) => {
  const user = c.get("user");
  if (!user) return c.json({ error: { message: "Unauthorized", code: "UNAUTHORIZED" } }, 401);
  await next();
});

// GET /api/prospects — list all prospects for user
// Query param: ?includeHidden=true to also return hidden prospects (default: only visible)
prospectsRouter.get("/", async (c) => {
  const user = c.get("user")!;
  const includeHidden = c.req.query("includeHidden") === "true";
  const prospects = await prisma.prospect.findMany({
    where: {
      userId: user.id,
      ...(includeHidden ? {} : { isHidden: false }),
    },
    orderBy: { updatedAt: "desc" },
    include: {
      assessments: {
        orderBy: { createdAt: "desc" },
        take: 1,
      },
      sessions: {
        select: { id: true, title: true, sessionDate: true, status: true },
        orderBy: { sessionDate: "desc" },
      },
    },
  });
  return c.json({ data: prospects });
});

// POST /api/prospects — create prospect
prospectsRouter.post("/", async (c) => {
  const user = c.get("user")!;
  const body = await c.req.json<{ name?: string; nickname?: string; notes?: string }>();
  if (!body.name?.trim()) {
    return c.json({ error: { message: "name is required", code: "BAD_REQUEST" } }, 400);
  }
  const prospect = await prisma.prospect.create({
    data: {
      userId: user.id,
      name: body.name.trim(),
      nickname: body.nickname?.trim() ?? null,
      notes: body.notes?.trim() ?? null,
    },
    include: {
      assessments: true,
      sessions: { select: { id: true, title: true, sessionDate: true, status: true } },
    },
  });
  return c.json({ data: prospect }, 201);
});

// GET /api/prospects/:id
prospectsRouter.get("/:id", async (c) => {
  const user = c.get("user")!;
  const id = c.req.param("id");
  const prospect = await prisma.prospect.findFirst({
    where: { id, userId: user.id },
    include: {
      assessments: { orderBy: { createdAt: "desc" } },
      sessions: {
        select: { id: true, title: true, sessionDate: true, status: true, transcript: { select: { transcriptText: true } } },
        orderBy: { sessionDate: "desc" },
      },
    },
  });
  if (!prospect) return c.json({ error: { message: "Prospect not found", code: "NOT_FOUND" } }, 404);
  return c.json({ data: prospect });
});

// PATCH /api/prospects/:id — update name/nickname/notes
prospectsRouter.patch("/:id", async (c) => {
  const user = c.get("user")!;
  const id = c.req.param("id");
  const existing = await prisma.prospect.findFirst({ where: { id, userId: user.id } });
  if (!existing) return c.json({ error: { message: "Prospect not found", code: "NOT_FOUND" } }, 404);

  const body = await c.req.json<{ name?: string; nickname?: string; notes?: string }>();
  const updated = await prisma.prospect.update({
    where: { id },
    data: {
      ...(body.name !== undefined ? { name: body.name.trim() } : {}),
      ...(body.nickname !== undefined ? { nickname: body.nickname.trim() || null } : {}),
      ...(body.notes !== undefined ? { notes: body.notes.trim() || null } : {}),
    },
    include: {
      assessments: { orderBy: { createdAt: "desc" } },
      sessions: {
        select: { id: true, title: true, sessionDate: true, status: true, transcript: { select: { transcriptText: true } } },
        orderBy: { sessionDate: "desc" },
      },
    },
  });
  return c.json({ data: updated });
});

// DELETE /api/prospects/:id
prospectsRouter.delete("/:id", async (c) => {
  const user = c.get("user")!;
  const id = c.req.param("id");
  const existing = await prisma.prospect.findFirst({ where: { id, userId: user.id } });
  if (!existing) return c.json({ error: { message: "Prospect not found", code: "NOT_FOUND" } }, 404);
  await prisma.prospect.delete({ where: { id } });
  return c.body(null, 204);
});

// PATCH /api/prospects/:id/hide — set isHidden = true
prospectsRouter.patch("/:id/hide", async (c) => {
  const user = c.get("user")!;
  const id = c.req.param("id");
  const existing = await prisma.prospect.findFirst({ where: { id, userId: user.id } });
  if (!existing) return c.json({ error: { message: "Prospect not found", code: "NOT_FOUND" } }, 404);
  const updated = await prisma.prospect.update({
    where: { id },
    data: { isHidden: true },
  });
  return c.json({ data: updated });
});

// PATCH /api/prospects/:id/unhide — set isHidden = false
prospectsRouter.patch("/:id/unhide", async (c) => {
  const user = c.get("user")!;
  const id = c.req.param("id");
  const existing = await prisma.prospect.findFirst({ where: { id, userId: user.id } });
  if (!existing) return c.json({ error: { message: "Prospect not found", code: "NOT_FOUND" } }, 404);
  const updated = await prisma.prospect.update({
    where: { id },
    data: { isHidden: false },
  });
  return c.json({ data: updated });
});

// PATCH /api/prospects/:id/link-session — link a session to this prospect
prospectsRouter.patch("/:id/link-session", async (c) => {
  const user = c.get("user")!;
  const prospectId = c.req.param("id");
  const body = await c.req.json<{ sessionId?: string }>();

  if (!body.sessionId) return c.json({ error: { message: "sessionId required", code: "BAD_REQUEST" } }, 400);

  const prospect = await prisma.prospect.findFirst({ where: { id: prospectId, userId: user.id } });
  if (!prospect) return c.json({ error: { message: "Prospect not found", code: "NOT_FOUND" } }, 404);

  const session = await prisma.appSession.findFirst({ where: { id: body.sessionId, userId: user.id } });
  if (!session) return c.json({ error: { message: "Session not found", code: "NOT_FOUND" } }, 404);

  await prisma.appSession.update({ where: { id: body.sessionId }, data: { prospectId } });
  return c.json({ data: { ok: true } });
});

// PATCH /api/prospects/:id/unlink-session — unlink a session from this prospect
prospectsRouter.patch("/:id/unlink-session", async (c) => {
  const user = c.get("user")!;
  const prospectId = c.req.param("id");
  const body = await c.req.json<{ sessionId?: string }>();

  if (!body.sessionId) return c.json({ error: { message: "sessionId required", code: "BAD_REQUEST" } }, 400);

  const session = await prisma.appSession.findFirst({
    where: { id: body.sessionId, userId: user.id, prospectId },
  });
  if (!session) return c.json({ error: { message: "Session not found or not linked to this prospect", code: "NOT_FOUND" } }, 404);

  await prisma.appSession.update({ where: { id: body.sessionId }, data: { prospectId: null } });
  return c.json({ data: { ok: true } });
});

// POST /api/prospects/:id/assess — run attachment assessment
prospectsRouter.post("/:id/assess", async (c) => {
  const user = c.get("user")!;
  const prospectId = c.req.param("id");

  const prospect = await prisma.prospect.findFirst({
    where: { id: prospectId, userId: user.id },
    include: {
      sessions: {
        where: { transcript: { isNot: null } },
        include: { transcript: { select: { transcriptText: true } } },
        orderBy: { sessionDate: "desc" },
      },
    },
  });
  if (!prospect) return c.json({ error: { message: "Prospect not found", code: "NOT_FOUND" } }, 404);

  // Aggregate all transcript text from linked sessions
  const allTranscripts = prospect.sessions
    .map((s) => s.transcript?.transcriptText)
    .filter((t): t is string => !!t)
    .join("\n\n---\n\n");

  if (!allTranscripts.trim()) {
    return c.json({
      error: {
        message: "No transcripts found for linked sessions. Link sessions with transcripts to this prospect first.",
        code: "NO_TRANSCRIPTS",
      },
    }, 400);
  }

  // Create a new assessment record with ANALYZING status
  // Find user's latest completed attachment assessment for compatibility context
  const userAttachment = await prisma.attachmentAssessment.findFirst({
    where: { userId: user.id, status: "ANALYZED" },
    orderBy: { createdAt: "desc" },
    select: { id: true, attachmentStyle: true },
  });

  const assessment = await prisma.prospectAssessment.create({
    data: {
      prospectId,
      status: "ANALYZING",
      attachmentAssessmentId: userAttachment?.id ?? null,
      userAttachmentStyle: userAttachment?.attachmentStyle ?? null,
    },
  });

  try {
    const result = await withRetry(() =>
      analyzeProspectAttachment(prospect.name, allTranscripts, userAttachment?.attachmentStyle ?? null)
    );

    const updated = await prisma.prospectAssessment.update({
      where: { id: assessment.id },
      data: {
        status: "DONE",
        attachmentStyle: result.attachmentStyle,
        certaintyPct: result.certaintyPct,
        analysisJson: JSON.stringify(result.analysis),
        unansweredJson: JSON.stringify(result.unansweredQuestions),
      },
    });
    return c.json({ data: updated });
  } catch (err) {
    console.error("Prospect assessment error:", err);
    await prisma.prospectAssessment.update({ where: { id: assessment.id }, data: { status: "ERROR" } });
    return c.json({ error: { message: "Assessment failed", code: "AI_ERROR" } }, 500);
  }
});

// GET /api/prospects/questions — return the list of 20 standard assessment questions
prospectsRouter.get("/meta/questions", async (c) => {
  return c.json({ data: ATTACHMENT_ASSESSMENT_QUESTIONS });
});
