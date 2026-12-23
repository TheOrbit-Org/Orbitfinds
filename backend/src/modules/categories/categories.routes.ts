import type { FastifyInstance } from "fastify";
import type { DatabaseContext } from "../../database/mongo.js";

export function registerCategoryRoutes(app: FastifyInstance, db: DatabaseContext): void {
  app.get("/api/v1/categories", async () => {
    const [categories, counts, technologies] = await Promise.all([
      db.categories.find({}).sort({ order: 1, name: 1 }).toArray(),
      db.projects
        .aggregate<{ _id: string; count: number }>([
          { $match: { status: "published" } },
          { $unwind: "$categories" },
          { $group: { _id: "$categories", count: { $sum: 1 } } },
        ])
        .toArray(),
      db.technologies.find({}).sort({ projectCount: -1, name: 1 }).limit(50).toArray(),
    ]);

    const countMap = new Map(counts.map((c) => [c._id, c.count]));
    return {
      categories: categories.map((cat) => ({
        ...cat,
        projectCount: countMap.get(cat.name) ?? 0,
      })),
      technologies,
    };
  });
}
