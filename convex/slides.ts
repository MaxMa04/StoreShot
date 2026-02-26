import { mutation, query } from "./_generated/server";
import { v } from "convex/values";

const FRAME_PRESETS = ["iphone-15-pro", "pixel-8", "none"] as const;

export const generateUploadUrl = mutation({
  args: {},
  handler: async (ctx) => {
    return await ctx.storage.generateUploadUrl();
  }
});

export const saveScreenshot = mutation({
  args: {
    slideId: v.id("slides"),
    storageId: v.id("_storage")
  },
  handler: async (ctx, args) => {
    const slide = await ctx.db.get(args.slideId);
    if (!slide) throw new Error("Slide not found");
    const now = Date.now();

    await ctx.db.patch(args.slideId, {
      imageStorageId: args.storageId,
      updatedAt: now
    });

    await ctx.db.patch(slide.projectId, { updatedAt: now });
  }
});

export const updateSlide = mutation({
  args: {
    slideId: v.id("slides"),
    baseCaption: v.optional(v.string()),
    framePreset: v.optional(v.union(v.literal("iphone-15-pro"), v.literal("pixel-8"), v.literal("none"))),
    order: v.optional(v.number())
  },
  handler: async (ctx, args) => {
    const slide = await ctx.db.get(args.slideId);
    if (!slide) throw new Error("Slide not found");

    if (args.framePreset && !FRAME_PRESETS.includes(args.framePreset)) {
      throw new Error("Invalid frame preset");
    }

    const now = Date.now();
    await ctx.db.patch(args.slideId, {
      ...(args.baseCaption !== undefined ? { baseCaption: args.baseCaption } : {}),
      ...(args.framePreset !== undefined ? { framePreset: args.framePreset } : {}),
      ...(args.order !== undefined ? { order: args.order } : {}),
      updatedAt: now
    });

    await ctx.db.patch(slide.projectId, { updatedAt: now });
  }
});

export const reorderSlides = mutation({
  args: {
    projectId: v.id("projects"),
    orderedSlideIds: v.array(v.id("slides"))
  },
  handler: async (ctx, args) => {
    const slides = await ctx.db
      .query("slides")
      .withIndex("by_project", (q) => q.eq("projectId", args.projectId))
      .collect();

    if (slides.length !== args.orderedSlideIds.length) {
      throw new Error("Expected all slides in ordered list");
    }

    const slideSet = new Set(slides.map((slide) => slide._id));
    if (args.orderedSlideIds.some((id) => !slideSet.has(id))) {
      throw new Error("Invalid slide list");
    }

    const now = Date.now();
    await Promise.all(
      args.orderedSlideIds.map((slideId, index) =>
        ctx.db.patch(slideId, {
          order: index,
          updatedAt: now
        })
      )
    );
    await ctx.db.patch(args.projectId, { updatedAt: now });
  }
});

export const setLocaleCaption = mutation({
  args: {
    projectId: v.id("projects"),
    slideId: v.id("slides"),
    localeCode: v.string(),
    caption: v.string()
  },
  handler: async (ctx, args) => {
    const existing = await ctx.db
      .query("slideCaptions")
      .withIndex("by_slide_locale", (q) => q.eq("slideId", args.slideId).eq("localeCode", args.localeCode))
      .first();

    const now = Date.now();
    if (existing) {
      await ctx.db.patch(existing._id, {
        caption: args.caption,
        updatedAt: now
      });
    } else {
      await ctx.db.insert("slideCaptions", {
        ...args,
        updatedAt: now
      });
    }

    const slide = await ctx.db.get(args.slideId);
    if (slide) {
      await ctx.db.patch(slide.projectId, { updatedAt: now });
    }
  }
});

export const getImageUrl = query({
  args: { storageId: v.id("_storage") },
  handler: async (ctx, args) => {
    return await ctx.storage.getUrl(args.storageId);
  }
});
