import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

export default defineSchema({
  projects: defineTable({
    name: v.string(),
    createdAt: v.number(),
    updatedAt: v.number(),
    defaultLocale: v.string()
  }).index("by_updated", ["updatedAt"]),

  locales: defineTable({
    projectId: v.id("projects"),
    code: v.string(),
    label: v.string(),
    rtl: v.boolean(),
    createdAt: v.number()
  }).index("by_project", ["projectId"]),

  slides: defineTable({
    projectId: v.id("projects"),
    order: v.number(),
    baseCaption: v.string(),
    imageStorageId: v.optional(v.id("_storage")),
    framePreset: v.union(v.literal("iphone-15-pro"), v.literal("pixel-8"), v.literal("ipad-pro"), v.literal("none")),
    createdAt: v.number(),
    updatedAt: v.number()
  })
    .index("by_project", ["projectId"])
    .index("by_project_order", ["projectId", "order"]),

  slideCaptions: defineTable({
    projectId: v.id("projects"),
    slideId: v.id("slides"),
    localeCode: v.string(),
    caption: v.string(),
    updatedAt: v.number()
  })
    .index("by_slide_locale", ["slideId", "localeCode"])
    .index("by_project_locale", ["projectId", "localeCode"]),

  exports: defineTable({
    projectId: v.id("projects"),
    localeCode: v.string(),
    status: v.union(v.literal("draft"), v.literal("ready"), v.literal("failed")),
    generatedAt: v.number(),
    targets: v.array(
      v.object({
        key: v.string(),
        slideOrder: v.number(),
        width: v.number(),
        height: v.number(),
        storageId: v.optional(v.id("_storage"))
      })
    ),
    notes: v.optional(v.string())
  }).index("by_project", ["projectId"])
});
