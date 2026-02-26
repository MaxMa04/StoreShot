import { mutation, query } from "./_generated/server";
import { v } from "convex/values";

const defaultSlides = [
  "Show the value in one line",
  "Highlight a core flow",
  "Demonstrate speed",
  "Build trust with detail",
  "Close with clear CTA"
];

export const list = query({
  args: {},
  handler: async (ctx) => {
    const projects = await ctx.db.query("projects").withIndex("by_updated").order("desc").collect();
    return projects;
  }
});

export const getById = query({
  args: { projectId: v.id("projects") },
  handler: async (ctx, args) => {
    const project = await ctx.db.get(args.projectId);
    if (!project) return null;

    const slides = await ctx.db
      .query("slides")
      .withIndex("by_project_order", (q) => q.eq("projectId", args.projectId))
      .collect();
    const locales = await ctx.db.query("locales").withIndex("by_project", (q) => q.eq("projectId", args.projectId)).collect();
    const exports = await ctx.db.query("exports").withIndex("by_project", (q) => q.eq("projectId", args.projectId)).collect();

    const slideCaptions = await Promise.all(
      slides.map(async (slide) => {
        const captions = await ctx.db
          .query("slideCaptions")
          .withIndex("by_slide_locale", (q) => q.eq("slideId", slide._id))
          .collect();
        const imageUrl = slide.imageStorageId ? await ctx.storage.getUrl(slide.imageStorageId) : null;
        return { ...slide, captions, imageUrl };
      })
    );

    return { project, slides: slideCaptions, locales, exports };
  }
});

export const create = mutation({
  args: {
    name: v.string(),
    defaultLocale: v.string()
  },
  handler: async (ctx, args) => {
    const now = Date.now();
    const projectId = await ctx.db.insert("projects", {
      name: args.name.trim(),
      createdAt: now,
      updatedAt: now,
      defaultLocale: args.defaultLocale
    });

    await ctx.db.insert("locales", {
      projectId,
      code: args.defaultLocale,
      label: args.defaultLocale,
      rtl: false,
      createdAt: now
    });

    await Promise.all(
      defaultSlides.map((caption, index) =>
        ctx.db.insert("slides", {
          projectId,
          order: index,
          baseCaption: caption,
          framePreset: "iphone-15-pro",
          createdAt: now,
          updatedAt: now
        })
      )
    );

    return projectId;
  }
});

export const addLocale = mutation({
  args: {
    projectId: v.id("projects"),
    code: v.string(),
    label: v.string(),
    rtl: v.boolean()
  },
  handler: async (ctx, args) => {
    const exists = await ctx.db
      .query("locales")
      .withIndex("by_project", (q) => q.eq("projectId", args.projectId))
      .collect();
    if (exists.some((locale) => locale.code === args.code)) {
      throw new Error(`Locale ${args.code} already exists`);
    }

    const now = Date.now();
    await ctx.db.insert("locales", {
      ...args,
      createdAt: now
    });

    await ctx.db.patch(args.projectId, { updatedAt: now });
  }
});
