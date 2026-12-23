import type { FastifyInstance } from "fastify";
import { z } from "zod";
import type { AppConfig } from "../../config/env.js";
import type { DatabaseContext } from "../../database/mongo.js";

const settingsSchema = z.object({
  displayName: z.string().trim().max(160).optional(),
  preferences: z
    .object({
      defaultView: z.enum(["grid", "list"]).optional(),
      preferredCategories: z.array(z.string().max(80)).max(20).optional(),
      emailDigest: z.boolean().optional(),
    })
    .optional(),
});

const consentSchema = z.object({
  accepted: z.literal(true),
  termsVersion: z.string().min(1).max(40).optional(),
  privacyVersion: z.string().min(1).max(40).optional(),
});

export function registerUserRoutes(
  app: FastifyInstance,
  db: DatabaseContext,
  config: AppConfig,
  requireAuth: (req: never, rep: never) => Promise<void>
): void {
  app.get("/api/v1/me", { preHandler: requireAuth as never }, async (request) => {
    const sub = request.authUser!.sub;
    const [profile, savedCount, collectionsCount, ideasCount, diagramsCount, submissionsCount] =
      await Promise.all([
        db.userProfiles.findOne({ userId: sub }),
        db.savedProjects.countDocuments({ userId: sub }),
        db.collections.countDocuments({ userId: sub }),
        db.userIdeas.countDocuments({ userId: sub }),
        db.diagrams.countDocuments({ userId: sub }),
        db.submissions.countDocuments({ userId: sub }),
      ]);

    return {
      user: request.authUser,
      profile,
      stats: {
        savedCount,
        collectionsCount,
        ideasCount,
        diagramsCount,
        submissionsCount,
      },
    };
  });

  app.patch("/api/v1/me/settings", { preHandler: requireAuth as never }, async (request) => {
    const body = settingsSchema.parse(request.body);
    const sub = request.authUser!.sub;
    const existing = await db.userProfiles.findOne({ userId: sub });
    const now = new Date();
    const nextPrefs = {
      defaultView: body.preferences?.defaultView ?? existing?.preferences?.defaultView ?? "grid",
      preferredCategories:
        body.preferences?.preferredCategories ?? existing?.preferences?.preferredCategories ?? [],
      emailDigest: body.preferences?.emailDigest ?? existing?.preferences?.emailDigest ?? false,
    };

    await db.userProfiles.updateOne(
      { userId: sub },
      {
        $set: {
          ...(body.displayName ? { displayName: body.displayName } : {}),
          preferences: nextPrefs,
          updatedAt: now,
        },
      }
    );
    const updated = await db.userProfiles.findOne({ userId: sub });
    return { profile: updated };
  });

  app.post("/api/v1/auth/consent", { preHandler: requireAuth as never }, async (request) => {
    const body = consentSchema.parse(request.body);
    const sub = request.authUser!.sub;
    const now = new Date();
    const consent = {
      accepted: true,
      termsVersion: body.termsVersion || config.termsVersion,
      privacyVersion: body.privacyVersion || config.privacyVersion,
      acceptedAt: now,
    };
    await Promise.all([
      db.userProfiles.updateOne({ userId: sub }, { $set: { consent, updatedAt: now } }),
      db.consents.insertOne({ userId: sub, ...consent }),
    ]);
    return { recorded: true, consent };
  });
}
