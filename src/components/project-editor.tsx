"use client";

import { useMemo, useState } from "react";
import { useMutation, useQuery } from "convex/react";
import { Id } from "../../convex/_generated/dataModel";
import { api } from "../../convex/_generated/api";
import JSZip from "jszip";
import { FramePreset, isRtlLocale, renderSlideToBlob, TARGET_SIZES } from "@/lib/render";

type Props = { projectId: Id<"projects"> };

export function ProjectEditor({ projectId }: Props) {
  const data = useQuery(api.projects.getById, { projectId });
  const addLocale = useMutation(api.projects.addLocale);
  const saveScreenshot = useMutation(api.slides.saveScreenshot);
  const updateSlide = useMutation(api.slides.updateSlide);
  const reorderSlides = useMutation(api.slides.reorderSlides);
  const setLocaleCaption = useMutation(api.slides.setLocaleCaption);
  const slideUploadUrl = useMutation(api.slides.generateUploadUrl);
  const createExportRecord = useMutation(api.exports.createExportRecord);
  const exportUploadUrl = useMutation(api.exports.generateUploadUrl);
  const completeExportRecord = useMutation(api.exports.completeExportRecord);
  const failExportRecord = useMutation(api.exports.failExportRecord);

  const [activeLocale, setActiveLocale] = useState("en");
  const [newLocale, setNewLocale] = useState({ code: "", label: "", rtl: false });
  const [exporting, setExporting] = useState(false);

  const localeDetails = useMemo(() => data?.locales.find((l) => l.code === activeLocale), [data?.locales, activeLocale]);
  const rtl = localeDetails?.rtl ?? isRtlLocale(activeLocale);

  if (!data) {
    return <p className="small">Loading project...</p>;
  }

  const slides = [...data.slides].sort((a, b) => a.order - b.order);

  async function handleUpload(slideId: Id<"slides">, file: File) {
    const url = await slideUploadUrl();
    const uploadRes = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": file.type },
      body: file
    });
    const uploaded = (await uploadRes.json()) as { storageId: Id<"_storage"> };
    await saveScreenshot({ slideId, storageId: uploaded.storageId });
  }

  async function moveSlide(index: number, direction: -1 | 1) {
    const target = index + direction;
    if (target < 0 || target >= slides.length) return;
    const ids = slides.map((slide) => slide._id);
    [ids[index], ids[target]] = [ids[target], ids[index]];
    await reorderSlides({ projectId, orderedSlideIds: ids });
  }

  function getCaption(slide: (typeof slides)[number]) {
    const localeCaption = slide.captions.find((entry) => entry.localeCode === activeLocale)?.caption;
    return localeCaption ?? slide.baseCaption;
  }

  async function generateAndExport() {
    setExporting(true);
    const exportId = await createExportRecord({
      projectId,
      localeCode: activeLocale,
      targets: slides.flatMap((_, index) =>
        TARGET_SIZES.map((target) => ({
          ...target,
          slideOrder: index
        }))
      )
    });

    try {
      const zip = new JSZip();
      const uploadedTargets = [] as Array<{
        key: string;
        slideOrder: number;
        width: number;
        height: number;
        storageId: Id<"_storage">;
      }>;

      for (const target of TARGET_SIZES) {
        for (const [index, slide] of slides.entries()) {
          if (!slide.imageUrl) throw new Error(`Slide ${index + 1} has no screenshot`);
          const img = await loadImage(slide.imageUrl);

          const blob = await renderSlideToBlob(
            {
              image: img,
              caption: getCaption(slide),
              framePreset: slide.framePreset as FramePreset,
              rtl
            },
            target
          );

          const filename = `${target.key}/slide-${index + 1}.png`;
          zip.file(filename, blob);

          const url = await exportUploadUrl();
          const uploadRes = await fetch(url, {
            method: "POST",
            headers: { "Content-Type": "image/png" },
            body: blob
          });
          const uploaded = (await uploadRes.json()) as { storageId: Id<"_storage"> };
          uploadedTargets.push({ ...target, slideOrder: index, storageId: uploaded.storageId });
        }
      }

      await completeExportRecord({ exportId, targets: uploadedTargets });

      const archive = await zip.generateAsync({ type: "blob" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(archive);
      a.download = `${data.project.name}-${activeLocale}-screenshots.zip`;
      a.click();
      URL.revokeObjectURL(a.href);
    } catch (error) {
      await failExportRecord({
        exportId,
        notes: error instanceof Error ? error.message : "Unexpected export error"
      });
    } finally {
      setExporting(false);
    }
  }

  return (
    <div className="grid desktop-grid" style={{ gridTemplateColumns: "320px 1fr" }}>
      <aside className="card grid" style={{ alignContent: "start" }}>
        <div>
          <h2 style={{ marginTop: 0 }}>{data.project.name}</h2>
          <p className="small">5-slide storyboard editor with locale overrides and frame presets.</p>
        </div>

        <div className="card">
          <strong>Locales</strong>
          <div className="stack" style={{ marginTop: 8 }}>
            <select value={activeLocale} onChange={(e) => setActiveLocale(e.target.value)}>
              {data.locales.map((locale) => (
                <option key={locale._id} value={locale.code}>
                  {locale.label} ({locale.code}) {locale.rtl ? "RTL" : "LTR"}
                </option>
              ))}
            </select>
          </div>
          <div className="grid" style={{ marginTop: 8 }}>
            <input
              placeholder="code (ar)"
              value={newLocale.code}
              onChange={(e) => setNewLocale((prev) => ({ ...prev, code: e.target.value }))}
            />
            <input
              placeholder="label (Arabic)"
              value={newLocale.label}
              onChange={(e) => setNewLocale((prev) => ({ ...prev, label: e.target.value }))}
            />
            <label className="stack small">
              <input
                type="checkbox"
                checked={newLocale.rtl}
                onChange={(e) => setNewLocale((prev) => ({ ...prev, rtl: e.target.checked }))}
                style={{ width: 16 }}
              />
              RTL locale
            </label>
            <button
              className="secondary"
              onClick={async () => {
                if (!newLocale.code.trim() || !newLocale.label.trim()) return;
                await addLocale({
                  projectId,
                  code: newLocale.code.trim(),
                  label: newLocale.label.trim(),
                  rtl: newLocale.rtl
                });
                setNewLocale({ code: "", label: "", rtl: false });
              }}
            >
              Add locale
            </button>
          </div>
        </div>

        <button className="primary" disabled={exporting} onClick={generateAndExport}>
          {exporting ? "Generating export..." : "Export screenshot set (.zip)"}
        </button>

        <div className="card small">
          Export targets: {TARGET_SIZES.map((target) => `${target.key} (${target.width}x${target.height})`).join(", ")}
        </div>
      </aside>

      <section className="grid" style={{ alignContent: "start" }}>
        {slides.map((slide, index) => (
          <article key={slide._id} className="card grid" dir={rtl ? "rtl" : "ltr"}>
            <div className="stack" style={{ justifyContent: "space-between" }}>
              <strong>Slide {index + 1}</strong>
              <div className="stack">
                <button className="secondary" onClick={() => void moveSlide(index, -1)} disabled={index === 0}>
                  Up
                </button>
                <button className="secondary" onClick={() => void moveSlide(index, 1)} disabled={index === slides.length - 1}>
                  Down
                </button>
              </div>
            </div>

            <div className="grid" style={{ gridTemplateColumns: "1fr 1fr", gap: 12 }}>
              <label>
                Raw screenshot
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) void handleUpload(slide._id, file);
                  }}
                />
              </label>

              <label>
                Device frame
                <select
                  value={slide.framePreset}
                  onChange={(e) =>
                    void updateSlide({
                      slideId: slide._id,
                      framePreset: e.target.value as FramePreset
                    })
                  }
                >
                  <option value="iphone-15-pro">iPhone 15 Pro</option>
                  <option value="pixel-8">Pixel 8</option>
                  <option value="ipad-pro">iPad Pro</option>
                  <option value="none">No frame</option>
                </select>
              </label>
            </div>

            <div className="grid" style={{ gridTemplateColumns: "1fr 1fr", gap: 12 }}>
              <label>
                Base caption (fallback)
                <textarea
                  rows={2}
                  value={slide.baseCaption}
                  onChange={(e) => void updateSlide({ slideId: slide._id, baseCaption: e.target.value })}
                />
              </label>

              <label>
                {activeLocale} caption override
                <textarea
                  dir={rtl ? "rtl" : "ltr"}
                  style={{ textAlign: rtl ? "right" : "left" }}
                  rows={2}
                  value={slide.captions.find((entry) => entry.localeCode === activeLocale)?.caption ?? ""}
                  onChange={(e) =>
                    void setLocaleCaption({
                      projectId,
                      slideId: slide._id,
                      localeCode: activeLocale,
                      caption: e.target.value
                    })
                  }
                />
              </label>
            </div>

            <div className="card" style={{ padding: 8 }}>
              <div className="small" style={{ marginBottom: 8 }}>
                Preview ({rtl ? "RTL" : "LTR"})
              </div>
              <div className="stack" style={{ alignItems: "flex-end" }}>
                {TARGET_SIZES.map((target) => (
                  <div key={target.key} style={{ width: 120 }}>
                    <div className="small">{target.key}</div>
                    <div
                      style={{
                        border: "1px solid #d5dae2",
                        aspectRatio: `${target.width}/${target.height}`,
                        borderRadius: 8,
                        overflow: "hidden",
                        background: "#f0f3f7",
                        position: "relative"
                      }}
                    >
                      {slide.imageUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={slide.imageUrl}
                          alt="slide preview"
                          style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
                        />
                      ) : null}
                      <div
                        style={{
                          position: "absolute",
                          insetInlineStart: 6,
                          insetInlineEnd: 6,
                          bottom: 6,
                          background: "rgba(255,255,255,0.88)",
                          borderRadius: 4,
                          padding: "2px 4px",
                          fontSize: 9,
                          textAlign: rtl ? "right" : "left"
                        }}
                      >
                        {getCaption(slide)}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </article>
        ))}
      </section>
    </div>
  );
}

function loadImage(url: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.crossOrigin = "anonymous";
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error(`Failed to load image ${url}`));
    image.src = url;
  });
}
