import { mutation } from "./_generated/server";
import { v } from "convex/values";

export const createExportRecord = mutation({
  args: {
    projectId: v.id("projects"),
    localeCode: v.string(),
    targets: v.array(
      v.object({
        key: v.string(),
        slideOrder: v.number(),
        width: v.number(),
        height: v.number()
      })
    )
  },
  handler: async (ctx, args) => {
    const exportId = await ctx.db.insert("exports", {
      projectId: args.projectId,
      localeCode: args.localeCode,
      status: "draft",
      generatedAt: Date.now(),
      targets: args.targets.map((target) => ({ ...target, storageId: undefined }))
    });
    return exportId;
  }
});

export const generateUploadUrl = mutation({
  args: {},
  handler: async (ctx) => {
    return await ctx.storage.generateUploadUrl();
  }
});

export const completeExportRecord = mutation({
  args: {
    exportId: v.id("exports"),
    targets: v.array(
      v.object({
        key: v.string(),
        slideOrder: v.number(),
        width: v.number(),
        height: v.number(),
        storageId: v.id("_storage")
      })
    )
  },
  handler: async (ctx, args) => {
    await ctx.db.patch(args.exportId, {
      status: "ready",
      generatedAt: Date.now(),
      targets: args.targets
    });
  }
});

export const failExportRecord = mutation({
  args: {
    exportId: v.id("exports"),
    notes: v.string()
  },
  handler: async (ctx, args) => {
    await ctx.db.patch(args.exportId, {
      status: "failed",
      generatedAt: Date.now(),
      notes: args.notes
    });
  }
});
