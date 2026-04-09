import { Hono } from "hono";
import { prisma } from "../prisma";
import { auth } from "../auth";
import { transcribeAudio, generateSuggestedQuestions, generateDebrief, evaluatePersonalNotes } from "../openai";
import * as fs from "fs";
import * as path from "path";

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
        await new Promise(resolve => setTimeout(resolve, 1000 * attempt));
      }
    }
  }
  throw lastError;
}

export const sessionsRouter = new Hono<{ Variables: Variables }>();

// Auth guard middleware
sessionsRouter.use("*", async (c, next) => {
  const user = c.get("user");
  if (!user) return c.json({ error: { message: "Unauthorized", code: "UNAUTHORIZED" } }, 401);
  await next();
});

// GET /api/sessions - list all sessions for user
// Sessions linked to a hidden prospect are excluded from results.
sessionsRouter.get("/", async (c) => {
  const user = c.get("user")!;
  const sessions = await prisma.appSession.findMany({
    where: {
      userId: user.id,
      OR: [
        { prospectId: null },
        { prospect: { isHidden: false } },
      ],
    },
    orderBy: { createdAt: "desc" },
    include: {
      transcript: { select: { id: true } },
      suggestions: { select: { id: true } },
      debrief: { select: { id: true } },
      prospect: { select: { id: true, name: true, nickname: true, isHidden: true } },
    },
  });
  return c.json({ data: sessions });
});

// POST /api/sessions - create new session
sessionsRouter.post("/", async (c) => {
  const user = c.get("user")!;
  const body = await c.req.json<{
    title?: string;
    sessionDate?: string;
    consentConfirmed?: boolean;
    sessionType?: string;
    attachmentAssessmentId?: string;
  }>();
  const { title, sessionDate, consentConfirmed, sessionType, attachmentAssessmentId } = body;

  if (!title || !sessionDate || !consentConfirmed) {
    return c.json({ error: { message: "Missing required fields", code: "BAD_REQUEST" } }, 400);
  }

  const appSession = await prisma.appSession.create({
    data: {
      userId: user.id,
      title,
      sessionDate: new Date(sessionDate),
      consentConfirmed,
      sessionType: sessionType ?? "recorded_consent",
      attachmentAssessmentId: attachmentAssessmentId ?? null,
      status: "CREATED",
    },
  });

  return c.json({ data: appSession }, 201);
});

// POST /api/sessions/evaluate-notes-preview - evaluate personal notes without creating a session
sessionsRouter.post("/evaluate-notes-preview", async (c) => {
  const body = await c.req.json<{ transcriptText?: string }>();
  if (!body.transcriptText?.trim() || body.transcriptText.trim().length < 50) {
    return c.json({ error: { message: "Notes must be at least 50 characters", code: "BAD_REQUEST" } }, 400);
  }
  try {
    const result = await evaluatePersonalNotes(body.transcriptText.trim());
    return c.json({ data: result });
  } catch (err) {
    console.error("Evaluate notes preview error:", err);
    return c.json({ error: { message: "Failed to evaluate notes", code: "AI_ERROR" } }, 500);
  }
});

// GET /api/sessions/:id - get single session with all related data
sessionsRouter.get("/:id", async (c) => {
  const user = c.get("user")!;
  const id = c.req.param("id");

  const appSession = await prisma.appSession.findFirst({
    where: { id, userId: user.id },
    include: {
      transcript: true,
      suggestions: true,
      debrief: true,
      prospect: { select: { id: true, name: true, nickname: true, isHidden: true } },
    },
  });

  if (!appSession) return c.json({ error: { message: "Session not found", code: "NOT_FOUND" } }, 404);
  return c.json({ data: appSession });
});

// DELETE /api/sessions/:id - hard delete session + all related data
sessionsRouter.delete("/:id", async (c) => {
  const user = c.get("user")!;
  const id = c.req.param("id");

  const appSession = await prisma.appSession.findFirst({
    where: { id, userId: user.id },
  });
  if (!appSession) return c.json({ error: { message: "Session not found", code: "NOT_FOUND" } }, 404);

  // Hard delete audio file if exists
  if (appSession.audioUrl) {
    const uploadsDir = path.join(process.cwd(), "uploads");
    const filePath = path.join(uploadsDir, path.basename(appSession.audioUrl));
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }
  }

  await prisma.appSession.delete({ where: { id } });
  return c.body(null, 204);
});

// POST /api/sessions/:id/upload - upload audio file
sessionsRouter.post("/:id/upload", async (c) => {
  const user = c.get("user")!;
  const id = c.req.param("id");

  const appSession = await prisma.appSession.findFirst({
    where: { id, userId: user.id },
  });
  if (!appSession) return c.json({ error: { message: "Session not found", code: "NOT_FOUND" } }, 404);

  const formData = await c.req.formData();
  const file = formData.get("audio") as File | null;

  if (!file) {
    return c.json({ error: { message: "No audio file provided", code: "BAD_REQUEST" } }, 400);
  }

  // Validate file type
  const allowedTypes = ["audio/mpeg", "audio/mp4", "audio/wav", "audio/m4a", "audio/x-m4a", "audio/mp3", "video/mp4"];
  if (!allowedTypes.includes(file.type) && !file.name.match(/\.(mp3|m4a|wav)$/i)) {
    return c.json({ error: { message: "Invalid file type. Allowed: mp3, m4a, wav", code: "BAD_REQUEST" } }, 400);
  }

  // Save file to uploads directory
  const uploadsDir = path.join(process.cwd(), "uploads");
  if (!fs.existsSync(uploadsDir)) {
    fs.mkdirSync(uploadsDir, { recursive: true });
  }

  const ext = file.name.split(".").pop() ?? "mp3";
  const filename = `${user.id}-${id}-${Date.now()}.${ext}`;
  const filePath = path.join(uploadsDir, filename);

  const buffer = await file.arrayBuffer();
  fs.writeFileSync(filePath, Buffer.from(buffer));

  // Update session with audio URL and status
  const updated = await prisma.appSession.update({
    where: { id },
    data: {
      audioUrl: `/uploads/${filename}`,
      status: "UPLOADED",
    },
  });

  return c.json({ data: updated });
});

// POST /api/sessions/:id/upload-transcript - upload pre-written transcript text
sessionsRouter.post("/:id/upload-transcript", async (c) => {
  const user = c.get("user")!;
  const id = c.req.param("id");

  const appSession = await prisma.appSession.findFirst({
    where: { id, userId: user.id },
  });
  if (!appSession) return c.json({ error: { message: "Session not found", code: "NOT_FOUND" } }, 404);

  const body = await c.req.json<{ transcriptText?: string }>();
  if (!body.transcriptText?.trim()) {
    return c.json({ error: { message: "transcriptText is required", code: "BAD_REQUEST" } }, 400);
  }

  const [transcript, updatedSession] = await prisma.$transaction([
    prisma.transcript.upsert({
      where: { sessionId: id },
      create: { sessionId: id, transcriptText: body.transcriptText.trim() },
      update: { transcriptText: body.transcriptText.trim() },
    }),
    prisma.appSession.update({
      where: { id },
      data: { status: "TRANSCRIBED" },
      include: { transcript: true, suggestions: true, debrief: true },
    }),
  ]);

  return c.json({ data: { transcript, session: updatedSession } });
});

// PATCH /api/sessions/:id/transcript
// Updates the session transcript text and clears any stale suggestions and debrief
// so they can be regenerated from the corrected transcript.
sessionsRouter.patch("/:id/transcript", async (c) => {
  const user = c.get("user")!;
  const id = c.req.param("id");

  const session = await prisma.appSession.findFirst({
    where: { id, userId: user.id },
    include: { transcript: true },
  });
  if (!session) return c.json({ error: { message: "Session not found", code: "NOT_FOUND" } }, 404);
  if (!session.transcript) {
    return c.json({ error: { message: "No transcript exists for this session", code: "NOT_FOUND" } }, 404);
  }

  const body = await c.req.json<{ transcriptText?: string }>();
  if (!body.transcriptText?.trim()) {
    return c.json({ error: { message: "transcriptText is required", code: "BAD_REQUEST" } }, 400);
  }

  // Update transcript text
  await prisma.transcript.update({
    where: { sessionId: id },
    data: { transcriptText: body.transcriptText.trim() },
  });

  // Delete stale suggestions and debrief — they'll be regenerated from the new transcript
  await prisma.suggestion.deleteMany({ where: { sessionId: id } });
  await prisma.debrief.deleteMany({ where: { sessionId: id } });

  // Return the full updated session
  const updated = await prisma.appSession.findFirst({
    where: { id },
    include: {
      transcript: true,
      suggestions: true,
      debrief: true,
      prospect: { select: { id: true, name: true, nickname: true } },
    },
  });

  return c.json({ data: updated });
});

// POST /api/sessions/:id/evaluate-notes - evaluate quality of personal notes
sessionsRouter.post("/:id/evaluate-notes", async (c) => {  const user = c.get("user")!;
  const id = c.req.param("id");

  const appSession = await prisma.appSession.findFirst({
    where: { id, userId: user.id },
  });
  if (!appSession) return c.json({ error: { message: "Session not found", code: "NOT_FOUND" } }, 404);
  if (appSession.sessionType !== "personal_notes") {
    return c.json({ error: { message: "This endpoint is only available for personal_notes sessions", code: "BAD_REQUEST" } }, 400);
  }

  const body = await c.req.json<{ transcriptText?: string }>();
  if (!body.transcriptText?.trim()) {
    return c.json({ error: { message: "transcriptText is required", code: "BAD_REQUEST" } }, 400);
  }

  try {
    const result = await evaluatePersonalNotes(body.transcriptText.trim());
    return c.json({ data: result });
  } catch (err) {
    console.error("Evaluate notes error:", err);
    return c.json({ error: { message: "Failed to evaluate notes", code: "AI_ERROR" } }, 500);
  }
});

// POST /api/sessions/:id/transcribe - transcribe audio
sessionsRouter.post("/:id/transcribe", async (c) => {
  const user = c.get("user")!;
  const id = c.req.param("id");

  const appSession = await prisma.appSession.findFirst({
    where: { id, userId: user.id },
    include: { transcript: true },
  });
  if (!appSession) return c.json({ error: { message: "Session not found", code: "NOT_FOUND" } }, 404);
  if (!appSession.audioUrl) return c.json({ error: { message: "No audio file uploaded", code: "BAD_REQUEST" } }, 400);

  // If transcript already exists, return it
  if (appSession.transcript) {
    return c.json({ data: { transcript: appSession.transcript, session: appSession } });
  }

  // Update status to TRANSCRIBING
  await prisma.appSession.update({ where: { id }, data: { status: "TRANSCRIBING" } });

  try {
    const uploadsDir = path.join(process.cwd(), "uploads");
    const filename = path.basename(appSession.audioUrl);
    const filePath = path.join(uploadsDir, filename);

    if (!fs.existsSync(filePath)) {
      await prisma.appSession.update({ where: { id }, data: { status: "ERROR" } });
      return c.json({ error: { message: "Audio file not found on server", code: "NOT_FOUND" } }, 404);
    }

    const transcriptText = await transcribeAudio(filePath);

    const [transcript, updatedSession] = await prisma.$transaction([
      prisma.transcript.upsert({
        where: { sessionId: id },
        create: { sessionId: id, transcriptText },
        update: { transcriptText },
      }),
      prisma.appSession.update({
        where: { id },
        data: { status: "TRANSCRIBED" },
        include: { transcript: true, suggestions: true, debrief: true },
      }),
    ]);

    return c.json({ data: { transcript, session: updatedSession } });
  } catch (err) {
    console.error("Transcription error:", err);
    await prisma.appSession.update({ where: { id }, data: { status: "ERROR" } });
    return c.json({ error: { message: "Transcription failed", code: "TRANSCRIPTION_ERROR" } }, 500);
  }
});

// POST /api/sessions/:id/suggestions - generate suggested questions
sessionsRouter.post("/:id/suggestions", async (c) => {
  const user = c.get("user")!;
  const id = c.req.param("id");

  const appSession = await prisma.appSession.findFirst({
    where: { id, userId: user.id },
    include: { transcript: true, suggestions: true },
  });
  if (!appSession) return c.json({ error: { message: "Session not found", code: "NOT_FOUND" } }, 404);
  if (!appSession.transcript) return c.json({ error: { message: "Transcript required before generating questions", code: "BAD_REQUEST" } }, 400);

  // Return cached if exists
  if (appSession.suggestions) {
    return c.json({ data: JSON.parse(appSession.suggestions.suggestionsJson) as unknown });
  }

  const transcriptText = appSession.transcript.transcriptText;
  try {
    const result = await withRetry(() => generateSuggestedQuestions(transcriptText));
    await prisma.suggestion.upsert({
      where: { sessionId: id },
      create: { sessionId: id, suggestionsJson: JSON.stringify(result) },
      update: { suggestionsJson: JSON.stringify(result) },
    });
    await prisma.appSession.update({ where: { id }, data: { status: "COMPLETE" } });
    return c.json({ data: result });
  } catch (err) {
    console.error("Suggestions error:", err);
    return c.json({ error: { message: "Failed to generate suggestions", code: "AI_ERROR" } }, 500);
  }
});

// POST /api/sessions/:id/debrief - generate debrief
sessionsRouter.post("/:id/debrief", async (c) => {
  const user = c.get("user")!;
  const id = c.req.param("id");

  const appSession = await prisma.appSession.findFirst({
    where: { id, userId: user.id },
    include: { transcript: true, debrief: true },
  });
  if (!appSession) return c.json({ error: { message: "Session not found", code: "NOT_FOUND" } }, 404);
  if (!appSession.transcript) return c.json({ error: { message: "Transcript required before generating debrief", code: "BAD_REQUEST" } }, 400);

  // Return cached if exists
  if (appSession.debrief) {
    return c.json({ data: JSON.parse(appSession.debrief.debriefJson) as unknown });
  }

  // Build attachment context prefix if session is linked to an assessment
  let attachmentContextPrefix: string | null = null;
  if (appSession.attachmentAssessmentId) {
    const linkedAssessment = await prisma.attachmentAssessment.findUnique({
      where: { id: appSession.attachmentAssessmentId },
    });
    if (linkedAssessment && linkedAssessment.attachmentStyle && linkedAssessment.analysisJson) {
      const relationshipTypeLabel: Record<string, string> = {
        romantic_partner: "Romantic Partner",
        family: "Family",
        friendship: "Friendship",
        coworker: "Coworker",
      };
      const label = linkedAssessment.relationshipType
        ? (relationshipTypeLabel[linkedAssessment.relationshipType] ?? "General")
        : "General";

      let percentages = "";
      let strengths: string[] = [];
      let growthAreas: string[] = [];
      try {
        const parsed = JSON.parse(linkedAssessment.analysisJson) as {
          style_breakdown?: Record<string, number>;
          strengths?: string[];
          growth_areas?: string[];
        };
        if (parsed.style_breakdown) {
          percentages = Object.entries(parsed.style_breakdown)
            .map(([k, v]) => `${k}: ${v}%`)
            .join(", ");
        }
        strengths = parsed.strengths ?? [];
        growthAreas = parsed.growth_areas ?? [];
      } catch {
        // ignore parse errors
      }

      const lines = [
        `The user's attachment style for this relationship type (${label}) is: ${linkedAssessment.attachmentStyle}${percentages ? ` (${percentages})` : ""}.`,
      ];
      if (strengths.length > 0) {
        lines.push(`Key traits from their assessment — Strengths: ${strengths.join("; ")}.`);
      }
      if (growthAreas.length > 0) {
        lines.push(`Growth areas: ${growthAreas.join("; ")}.`);
      }
      lines.push(
        `Use this context to personalise the debrief analysis — highlight patterns that align with or diverge from their attachment style, and offer growth-oriented insights specific to this relationship type.`
      );
      attachmentContextPrefix = lines.join(" ");
    }
  }

  const debriefTranscriptText = appSession.transcript.transcriptText;
  try {
    const result = await withRetry(() => generateDebrief(debriefTranscriptText, attachmentContextPrefix));
    await prisma.debrief.upsert({
      where: { sessionId: id },
      create: { sessionId: id, debriefJson: JSON.stringify(result) },
      update: { debriefJson: JSON.stringify(result) },
    });
    await prisma.appSession.update({ where: { id }, data: { status: "COMPLETE" } });
    return c.json({ data: result });
  } catch (err) {
    console.error("Debrief error:", err);
    return c.json({ error: { message: "Failed to generate debrief", code: "AI_ERROR" } }, 500);
  }
});
