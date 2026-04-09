import { Hono } from "hono";
import { prisma } from "../prisma";
import { auth } from "../auth";

type Variables = {
  user: typeof auth.$Infer.Session.user | null;
  session: typeof auth.$Infer.Session.session | null;
};

const TRIAL_DAYS = 7;

function calcTrialDaysLeft(trialStartedAt: Date): number {
  const trialEndMs = trialStartedAt.getTime() + TRIAL_DAYS * 24 * 60 * 60 * 1000;
  const msLeft = trialEndMs - Date.now();
  return Math.max(0, Math.ceil(msLeft / (24 * 60 * 60 * 1000)));
}

export const subscriptionRouter = new Hono<{ Variables: Variables }>();

// GET /api/subscription — return current user's subscription status
subscriptionRouter.get("/", async (c) => {
  const user = c.get("user");
  if (!user) return c.json({ error: { message: "Unauthorized", code: "UNAUTHORIZED" } }, 401);

  let dbUser = await prisma.user.findUnique({ where: { id: user.id } });
  if (!dbUser) {
    return c.json({ error: { message: "User not found", code: "NOT_FOUND" } }, 404);
  }

  // First visit: set trialStartedAt to now
  if (!dbUser.trialStartedAt) {
    dbUser = await prisma.user.update({
      where: { id: user.id },
      data: { trialStartedAt: new Date() },
    });
  }

  // Auto-transition: if still "trial" but trial has expired, flip to "expired_trial"
  if (dbUser.subscriptionStatus === "trial" && dbUser.trialStartedAt) {
    const daysLeft = calcTrialDaysLeft(dbUser.trialStartedAt);
    if (daysLeft === 0) {
      dbUser = await prisma.user.update({
        where: { id: user.id },
        data: { subscriptionStatus: "expired_trial" },
      });
    }
  }

  const trialDaysLeft =
    dbUser.trialStartedAt ? calcTrialDaysLeft(dbUser.trialStartedAt) : TRIAL_DAYS;

  return c.json({
    data: {
      status: dbUser.subscriptionStatus,
      trialStartedAt: dbUser.trialStartedAt,
      trialDaysLeft,
      planType: dbUser.planType,
      currentPeriodEnd: dbUser.currentPeriodEnd,
      subscriptionId: dbUser.subscriptionId,
    },
  });
});

// POST /api/subscription/revenuecat-webhook — handle RevenueCat events (no user auth required)
subscriptionRouter.post("/revenuecat-webhook", async (c) => {
  type RevenueCatEvent = {
    event?: {
      type?: string;
      app_user_id?: string;
      product_id?: string;
      expiration_at_ms?: number;
      original_transaction_id?: string;
    };
  };

  let body: RevenueCatEvent;
  try {
    body = await c.req.json<RevenueCatEvent>();
  } catch {
    return c.json({ error: { message: "Invalid JSON", code: "BAD_REQUEST" } }, 400);
  }

  const event = body.event;
  if (!event) {
    return c.json({ data: { received: true } });
  }

  const { type, app_user_id, product_id, expiration_at_ms, original_transaction_id } = event;

  if (!app_user_id) {
    return c.json({ data: { received: true } });
  }

  if (type === "INITIAL_PURCHASE" || type === "RENEWAL") {
    const planType = product_id?.toLowerCase().includes("annual") ? "annual" : "monthly";
    const currentPeriodEnd = expiration_at_ms ? new Date(expiration_at_ms) : null;

    await prisma.user.updateMany({
      where: { id: app_user_id },
      data: {
        subscriptionStatus: "active",
        planType,
        currentPeriodEnd,
        subscriptionId: original_transaction_id ?? null,
      },
    });
  } else if (type === "CANCELLATION" || type === "EXPIRATION") {
    await prisma.user.updateMany({
      where: { id: app_user_id },
      data: { subscriptionStatus: "expired_subscription" },
    });
  }

  return c.json({ data: { received: true } });
});

// POST /api/subscription/restore — placeholder restore purchases (requires auth)
subscriptionRouter.post("/restore", async (c) => {
  const user = c.get("user");
  if (!user) return c.json({ error: { message: "Unauthorized", code: "UNAUTHORIZED" } }, 401);

  return c.json({ data: { restored: false, message: "RevenueCat not configured" } });
});
