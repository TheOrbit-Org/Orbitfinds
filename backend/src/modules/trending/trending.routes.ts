import crypto from "node:crypto";
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import type { DatabaseContext } from "../../database/mongo.js";
import { notFound } from "../../utils/errors.js";

const eventSchema = z.object({
  projectSlug: z.string().min(1).max(120),
  eventType: z.enum(["view", "save", "outbound_click", "search_hit"]),
});

function isLikelyBot(userAgent: string | undefined): boolean {
  if (!userAgent) return true;
  return /bot|crawler|spider|headless|curl|wget|python-requests/i.test(userAgent);
}

export function registerTrendingRoutes(app: FastifyInstance, db: DatabaseContext): void {
  app.get("/api/v1/trending", async () => {
    const [dailyHot, weeklyHighlights, monthlyPopular, risingProjects, editorsPicks, newThisWeek] = await Promise.all([
      db.projects
        .find({ status: "published" })
        .sort({ "metrics.trendScoreDaily": -1, "metrics.dataQualityScore": -1 })
        .limit(9)
        .toArray(),
      db.projects
        .find({ status: "published" })
        .sort({ "metrics.trendScoreWeekly": -1, "metrics.dataQualityScore": -1 })
        .limit(9)
        .toArray(),
      db.projects
        .find({ status: "published" })
        .sort({ "metrics.trendScoreMonthly": -1, "metrics.dataQualityScore": -1 })
        .limit(9)
        .toArray(),
      db.projects
        .find({ status: "published" })
        .sort({ "metrics.risingScore": -1, lastUpdatedAt: -1 })
        .limit(9)
        .toArray(),
      db.projects
        .find({ status: "published", editorsPick: true })
        .sort({ "metrics.dataQualityScore": -1, "metrics.trendScoreDaily": -1 })
        .limit(6)
        .toArray(),
      db.projects
        .find({ status: "published", "verification.repositoryVerified": true })
        .sort({ lastUpdatedAt: -1, createdAt: -1 })
        .limit(8)
        .toArray(),
    ]);

    return {
      dailyHot,
      weeklyHighlights,
      monthlyPopular,
      risingProjects,
      editorsPicks,
      newThisWeek,
    };
  });

  app.post("/api/v1/events", async (request, reply) => {
    const parsed = eventSchema.parse(request.body);
    const project = await db.projects.findOne({ slug: parsed.projectSlug, status: "published" });
    if (!project) {
      throw notFound("Project not found.");
    }

    const ua = request.headers["user-agent"];
    if (isLikelyBot(ua)) {
      return reply.status(202).send({ recorded: false, reason: "filtered" });
    }

    const ip = request.ip || "unknown";
    const fingerprintHash = crypto
      .createHash("sha256")
      .update(`${ip}:${ua || ""}:${request.authUser?.sub || "anon"}`)
      .digest("hex");

    const dedupeSince = new Date(Date.now() - 1000 * 60 * 30);
    const duplicate = await db.discoveryEvents.findOne({
      projectSlug: parsed.projectSlug,
      eventType: parsed.eventType,
      fingerprintHash,
      createdAt: { $gte: dedupeSince },
    });

    if (duplicate) {
      return reply.status(200).send({ recorded: false, deduplicated: true });
    }

    await db.discoveryEvents.insertOne({
      projectSlug: parsed.projectSlug,
      eventType: parsed.eventType,
      fingerprintHash,
      userId: request.authUser?.sub,
      createdAt: new Date(),
    });

    const incField =
      parsed.eventType === "view"
        ? "metrics.views"
        : parsed.eventType === "save"
          ? "metrics.saves"
          : parsed.eventType === "outbound_click"
            ? "metrics.outboundClicks"
            : "metrics.searchHits";

    const scoreWeight = parsed.eventType === "save" ? 1.5 : parsed.eventType === "outbound_click" ? 1.2 : 0.4;

    await db.projects.updateOne(
      { slug: parsed.projectSlug },
      {
        $inc: {
          [incField]: 1,
          "metrics.trendScoreDaily": scoreWeight,
          "metrics.risingScore": scoreWeight * 0.8,
        },
      }
    );

    return reply.status(201).send({ recorded: true });
  });
}
