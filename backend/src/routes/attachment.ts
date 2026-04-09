import { Hono } from "hono";
import { zValidator } from "@hono/zod-validator";
import { z } from "zod";
import { prisma } from "../prisma";
import { auth } from "../auth";
import { transcribeAudio, analyzeAttachmentStyle } from "../openai";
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

export const attachmentRouter = new Hono<{ Variables: Variables }>();

// Auth guard middleware - applies to all routes except /shared
attachmentRouter.use("*", async (c, next) => {
  // Allow public access to shared endpoint
  if (c.req.path.endsWith("/shared") && c.req.method === "GET") {
    await next();
    return;
  }
  const user = c.get("user");
  if (!user) return c.json({ error: { message: "Unauthorized", code: "UNAUTHORIZED" } }, 401);
  await next();
});

// GET /api/attachment/shared - get all publicly shared assessments
attachmentRouter.get("/shared", async (c) => {
  const shared = await prisma.attachmentAssessment.findMany({
    where: { isShared: true, status: "ANALYZED" },
    orderBy: { updatedAt: "desc" },
    select: {
      id: true,
      attachmentStyle: true,
      analysisJson: true,
      createdAt: true,
      updatedAt: true,
      user: {
        select: { id: true, name: true },
      },
    },
  });

  const result = shared.map((item) => {
    let summary: string | null = null;
    if (item.analysisJson) {
      try {
        const parsed = JSON.parse(item.analysisJson) as { summary?: string };
        summary = parsed.summary ?? null;
      } catch {
        // ignore parse error
      }
    }
    return {
      id: item.id,
      userName: item.user?.name ?? "Anonymous",
      attachmentStyle: item.attachmentStyle,
      summary,
      isShared: true,
      createdAt: item.createdAt,
    };
  });

  return c.json({ data: result });
});

// GET /api/attachment - list all assessments for user
attachmentRouter.get("/", async (c) => {
  const user = c.get("user")!;
  const assessments = await prisma.attachmentAssessment.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
  });
  return c.json({ data: assessments });
});

// POST /api/attachment - create new assessment
const createAssessmentSchema = z.object({
  title: z.string().optional(),
  relationshipType: z.enum(["romantic_partner", "family", "friendship", "coworker"]).optional(),
});

attachmentRouter.post("/", zValidator("json", createAssessmentSchema), async (c) => {
  const user = c.get("user")!;
  const { title, relationshipType } = c.req.valid("json");

  const assessment = await prisma.attachmentAssessment.create({
    data: {
      userId: user.id,
      title: title ?? "Attachment Style Assessment",
      relationshipType: relationshipType ?? null,
      status: "CREATED",
    },
  });

  return c.json({ data: assessment }, 201);
});

// GET /api/attachment/:id - get single assessment
attachmentRouter.get("/:id", async (c) => {
  const user = c.get("user")!;
  const id = c.req.param("id");

  const assessment = await prisma.attachmentAssessment.findFirst({
    where: { id, userId: user.id },
  });

  if (!assessment) return c.json({ error: { message: "Assessment not found", code: "NOT_FOUND" } }, 404);
  return c.json({ data: assessment });
});

// DELETE /api/attachment/:id - delete assessment + audio file
attachmentRouter.delete("/:id", async (c) => {
  const user = c.get("user")!;
  const id = c.req.param("id");

  const assessment = await prisma.attachmentAssessment.findFirst({
    where: { id, userId: user.id },
  });
  if (!assessment) return c.json({ error: { message: "Assessment not found", code: "NOT_FOUND" } }, 404);

  // Hard delete audio file if exists
  if (assessment.audioUrl) {
    const uploadsDir = path.join(process.cwd(), "uploads");
    const filePath = path.join(uploadsDir, path.basename(assessment.audioUrl));
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }
  }

  await prisma.attachmentAssessment.delete({ where: { id } });
  return c.body(null, 204);
});

// PATCH /api/attachment/:id/transcript
// Updates the transcript text and resets the assessment back to TRANSCRIBED status
// so the user can re-run analysis on the corrected transcript.
// Clears any previous analysisJson and attachmentStyle since they're now stale.
attachmentRouter.patch("/:id/transcript", async (c) => {
  const user = c.get("user")!;
  const id = c.req.param("id");

  const assessment = await prisma.attachmentAssessment.findFirst({
    where: { id, userId: user.id },
  });
  if (!assessment) return c.json({ error: { message: "Assessment not found", code: "NOT_FOUND" } }, 404);

  const body = await c.req.json<{ transcriptText?: string }>();
  if (!body.transcriptText?.trim()) {
    return c.json({ error: { message: "transcriptText is required", code: "BAD_REQUEST" } }, 400);
  }

  const updated = await prisma.attachmentAssessment.update({
    where: { id },
    data: {
      transcriptText: body.transcriptText.trim(),
      // Reset to TRANSCRIBED so the analyze endpoint can be called again
      status: "TRANSCRIBED",
      // Clear stale analysis — these will be regenerated on next analyze call
      analysisJson: null,
      attachmentStyle: null,
    },
  });

  return c.json({ data: updated });
});

// POST /api/attachment/:id/upload - upload audio file or text transcript
attachmentRouter.post("/:id/upload", async (c) => {
  const user = c.get("user")!;
  const id = c.req.param("id");

  const assessment = await prisma.attachmentAssessment.findFirst({
    where: { id, userId: user.id },
  });
  if (!assessment) return c.json({ error: { message: "Assessment not found", code: "NOT_FOUND" } }, 404);

  const contentType = c.req.header("content-type") ?? "";

  // Handle text transcript upload via JSON body
  if (contentType.includes("application/json")) {
    const body = await c.req.json<{ transcriptText?: string }>();
    if (!body.transcriptText) {
      return c.json({ error: { message: "transcriptText is required", code: "BAD_REQUEST" } }, 400);
    }

    const updated = await prisma.attachmentAssessment.update({
      where: { id },
      data: {
        transcriptText: body.transcriptText,
        status: "TRANSCRIBED",
      },
    });

    return c.json({ data: updated });
  }

  // Handle audio file upload via multipart form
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
  const filename = `attachment-${user.id}-${id}-${Date.now()}.${ext}`;
  const filePath = path.join(uploadsDir, filename);

  const buffer = await file.arrayBuffer();
  fs.writeFileSync(filePath, Buffer.from(buffer));

  const updated = await prisma.attachmentAssessment.update({
    where: { id },
    data: {
      audioUrl: `/uploads/${filename}`,
      status: "UPLOADED",
    },
  });

  return c.json({ data: updated });
});

// POST /api/attachment/:id/transcribe - transcribe audio
attachmentRouter.post("/:id/transcribe", async (c) => {
  const user = c.get("user")!;
  const id = c.req.param("id");

  const assessment = await prisma.attachmentAssessment.findFirst({
    where: { id, userId: user.id },
  });
  if (!assessment) return c.json({ error: { message: "Assessment not found", code: "NOT_FOUND" } }, 404);
  if (!assessment.audioUrl) return c.json({ error: { message: "No audio file uploaded", code: "BAD_REQUEST" } }, 400);

  // If already transcribed, return existing transcript
  if (assessment.transcriptText && assessment.status === "TRANSCRIBED") {
    return c.json({ data: assessment });
  }

  // Update status to TRANSCRIBING
  await prisma.attachmentAssessment.update({ where: { id }, data: { status: "TRANSCRIBING" } });

  try {
    const uploadsDir = path.join(process.cwd(), "uploads");
    const filename = path.basename(assessment.audioUrl);
    const filePath = path.join(uploadsDir, filename);

    if (!fs.existsSync(filePath)) {
      await prisma.attachmentAssessment.update({ where: { id }, data: { status: "ERROR" } });
      return c.json({ error: { message: "Audio file not found on server", code: "NOT_FOUND" } }, 404);
    }

    const transcriptText = await transcribeAudio(filePath);

    const updated = await prisma.attachmentAssessment.update({
      where: { id },
      data: {
        transcriptText,
        status: "TRANSCRIBED",
      },
    });

    return c.json({ data: updated });
  } catch (err) {
    console.error("Transcription error:", err);
    await prisma.attachmentAssessment.update({ where: { id }, data: { status: "ERROR" } });
    return c.json({ error: { message: "Transcription failed", code: "TRANSCRIPTION_ERROR" } }, 500);
  }
});

// POST /api/attachment/:id/analyze - run AI analysis on transcript
attachmentRouter.post("/:id/analyze", async (c) => {
  const user = c.get("user")!;
  const id = c.req.param("id");

  const assessment = await prisma.attachmentAssessment.findFirst({
    where: { id, userId: user.id },
  });
  if (!assessment) return c.json({ error: { message: "Assessment not found", code: "NOT_FOUND" } }, 404);
  if (!assessment.transcriptText) {
    return c.json({ error: { message: "Transcript required before analysis", code: "BAD_REQUEST" } }, 400);
  }

  // Return cached result if already analyzed
  if (assessment.analysisJson && assessment.status === "ANALYZED") {
    return c.json({ data: assessment });
  }

  // If already ANALYZING, check if it's been stuck for more than 3 minutes
  if (assessment.status === "ANALYZING") {
    const threeMinutesAgo = new Date(Date.now() - 3 * 60 * 1000);
    const lastUpdated = new Date(assessment.updatedAt);
    if (lastUpdated > threeMinutesAgo) {
      // Still within 3 minutes - return current status so client knows it's in progress
      return c.json({ data: assessment });
    }
    // Stuck for more than 3 minutes - fall through to retry
    console.log(`Assessment ${id} stuck in ANALYZING for >3 minutes, retrying`);
  }

  // Set status to ANALYZING before starting the AI call
  await prisma.attachmentAssessment.update({
    where: { id },
    data: { status: "ANALYZING" },
  });

  try {
    const relationshipContext = (() => {
      switch (assessment.relationshipType) {
        case "romantic_partner":
          return "This assessment is for the user's ROMANTIC PARTNER relationship. Frame questions and insights around romantic intimacy, vulnerability, and partnership dynamics.";
        case "family":
          return "This assessment is for FAMILY relationships (parent, sibling, child). Frame questions and insights around family bonds, childhood patterns, and intergenerational dynamics.";
        case "friendship":
          return "This assessment is for FRIENDSHIP relationships. Frame questions and insights around platonic closeness, trust between peers, and social connection patterns.";
        case "coworker":
          return "This assessment is for WORKPLACE/COWORKER relationships. Frame questions and insights around professional trust, collaboration, and work-environment attachment dynamics.";
        default:
          return null;
      }
    })();

    const result = await withRetry(() => analyzeAttachmentStyle(assessment.transcriptText!, relationshipContext));
    const analysisJson = JSON.stringify(result);
    const parsed = result as { primary_style?: string };
    const attachmentStyle = parsed.primary_style ?? null;

    const updated = await prisma.attachmentAssessment.update({
      where: { id },
      data: {
        analysisJson,
        attachmentStyle,
        status: "ANALYZED",
      },
    });

    return c.json({ data: updated });
  } catch (err) {
    console.error("Analysis error:", err);
    await prisma.attachmentAssessment.update({ where: { id }, data: { status: "ERROR" } });
    return c.json({ error: { message: "Analysis failed", code: "AI_ERROR" } }, 500);
  }
});

// GET /api/attachment/:id/linked-prospects
// Returns prospects whose most recent ProspectAssessment was run using this AttachmentAssessment.
// Used by the result screen to show which profiles need reassessment if this assessment is deleted.
attachmentRouter.get("/:id/linked-prospects", async (c) => {
  const user = c.get("user")!;
  const id = c.req.param("id");

  const assessment = await prisma.attachmentAssessment.findFirst({
    where: { id, userId: user.id },
  });
  if (!assessment) return c.json({ error: { message: "Assessment not found", code: "NOT_FOUND" } }, 404);

  // Find all prospects owned by this user that have at least one ProspectAssessment
  // linked to this AttachmentAssessment
  const prospects = await prisma.prospect.findMany({
    where: {
      userId: user.id,
      assessments: {
        some: { attachmentAssessmentId: id },
      },
    },
    include: {
      assessments: {
        where: { attachmentAssessmentId: id },
        orderBy: { createdAt: "desc" },
        take: 1,
        select: {
          id: true,
          status: true,
          attachmentStyle: true,
          certaintyPct: true,
          createdAt: true,
          attachmentAssessmentId: true,
          userAttachmentStyle: true,
        },
      },
    },
    orderBy: { name: "asc" },
  });

  return c.json({ data: prospects });
});

// PATCH /api/attachment/:id/share - toggle isShared
attachmentRouter.patch("/:id/share", async (c) => {
  const user = c.get("user")!;
  const id = c.req.param("id");

  const assessment = await prisma.attachmentAssessment.findFirst({
    where: { id, userId: user.id },
  });
  if (!assessment) return c.json({ error: { message: "Assessment not found", code: "NOT_FOUND" } }, 404);

  const body = await c.req.json<{ isShared: boolean }>();
  if (typeof body.isShared !== "boolean") {
    return c.json({ error: { message: "isShared must be a boolean", code: "BAD_REQUEST" } }, 400);
  }

  const updated = await prisma.attachmentAssessment.update({
    where: { id },
    data: { isShared: body.isShared },
  });

  return c.json({ data: updated });
});
