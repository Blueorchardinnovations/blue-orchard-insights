import "@vibecodeapp/proxy"; // DO NOT REMOVE OTHERWISE VIBECODE PROXY WILL NOT WORK
import { Hono } from "hono";
import { cors } from "hono/cors";
import { logger } from "hono/logger";
import { serveStatic } from "hono/bun";
import "./env";
import { auth } from "./auth";
import { sessionsRouter } from "./routes/sessions";
import { attachmentRouter } from "./routes/attachment";
import { prospectsRouter } from "./routes/prospects";
import { subscriptionRouter } from "./routes/subscription";
import { eventsRouter } from "./routes/events";

const app = new Hono<{
  Variables: {
    user: typeof auth.$Infer.Session.user | null;
    session: typeof auth.$Infer.Session.session | null;
  };
}>();

// CORS middleware
const allowed = [
  /^http:\/\/localhost(:\d+)?$/,
  /^http:\/\/127\.0\.0\.1(:\d+)?$/,
  /^https:\/\/[a-z0-9-]+\.dev\.vibecode\.run$/,
  /^https:\/\/[a-z0-9-]+\.vibecode\.run$/,
  /^https:\/\/[a-z0-9-]+\.vibecodeapp\.com$/,
  /^https:\/\/[a-z0-9-]+\.vibecode\.dev$/,
  /^https:\/\/vibecode\.dev$/,
];

app.use(
  "*",
  cors({
    origin: (origin) => (origin && allowed.some((re) => re.test(origin)) ? origin : null),
    credentials: true,
  })
);

app.use("*", logger());

// Auth middleware
app.use("*", async (c, next) => {
  const authSession = await auth.api.getSession({ headers: c.req.raw.headers });
  if (!authSession) {
    c.set("user", null);
    c.set("session", null);
  } else {
    c.set("user", authSession.user);
    c.set("session", authSession.session);
  }
  await next();
});

// Serve uploaded audio files
app.use("/uploads/*", serveStatic({ root: "./" }));

// Health check
app.get("/health", (c) => c.json({ status: "ok" }));

// Auth routes
app.on(["GET", "POST"], "/api/auth/*", (c) => auth.handler(c.req.raw));

// App routes
app.route("/api/sessions", sessionsRouter);
app.route("/api/attachment", attachmentRouter);
app.route("/api/prospects", prospectsRouter);
app.route("/api/subscription", subscriptionRouter);
app.route("/api/events", eventsRouter);

const port = Number(process.env.PORT) || 3000;

export default {
  port,
  fetch: app.fetch,
  maxRequestBodySize: 500 * 1024 * 1024, // 500MB
};
