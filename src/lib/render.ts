export type FramePreset = "iphone-15-pro" | "pixel-8" | "ipad-pro" | "none";

export type RenderTarget = {
  key: string;
  width: number;
  height: number;
};

// App Store / Play Store required screenshot sizes
// iPhone 6.7" (current): 1290x2796, iPhone 6.5" (legacy): 1284x2436, iPhone 5.5": 1242x2208
// iPad Pro 12.9": 2048x2732, Android Phone: 1080x1920
export const TARGET_SIZES: RenderTarget[] = [
  { key: "ios-6_7", width: 1290, height: 2796, label: "iPhone 6.7\" (15 Pro Max)" },
  { key: "ios-6_5", width: 1284, height: 2436, label: "iPhone 6.5\" (legacy)" },
  { key: "ios-5_5", width: 1242, height: 2208, label: "iPhone 5.5\" (8 Plus)" },
  { key: "ipad-12_9", width: 2048, height: 2732, label: "iPad Pro 12.9\"" },
  { key: "android-phone", width: 1080, height: 1920, label: "Android Phone" }
];

// Export presets for common use cases
export const TARGET_PRESETS: Record<string, string[]> = {
  "apple-full": ["ios-6_7", "ios-6_5", "ios-5_5", "ipad-12_9"],
  "apple-legacy": ["ios-6_5", "ios-5_5"],
  "apple-current": ["ios-6_7", "ios-5_5"],
  "google-play": ["android-phone"],
  "all": ["ios-6_7", "ios-6_5", "ios-5_5", "ipad-12_9", "android-phone"]
};

export const FRAME_STYLES: Record<FramePreset, { border: number; radius: number; bezel: string }> = {
  "iphone-15-pro": { border: 24, radius: 58, bezel: "#111111" },
  "pixel-8": { border: 20, radius: 38, bezel: "#222222" },
  "ipad-pro": { border: 16, radius: 24, bezel: "#111111" },
  none: { border: 0, radius: 0, bezel: "transparent" }
};

export type SlideRenderInput = {
  image: HTMLImageElement;
  caption: string;
  framePreset: FramePreset;
  rtl: boolean;
};

export async function renderSlideToBlob(input: SlideRenderInput, target: RenderTarget): Promise<Blob> {
  const canvas = document.createElement("canvas");
  canvas.width = target.width;
  canvas.height = target.height;

  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas rendering unavailable");

  ctx.fillStyle = "#f4f5f7";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  const frame = FRAME_STYLES[input.framePreset];
  
  // Adjust layout based on aspect ratio (tablet vs phone)
  const aspectRatio = target.width / target.height;
  const isTablet = aspectRatio < 0.8; // iPad is ~0.75
  
  const horizontalPadding = Math.round(canvas.width * 0.08);
  const topPadding = Math.round(canvas.height * (isTablet ? 0.08 : 0.12));
  const bottomPadding = Math.round(canvas.height * (isTablet ? 0.15 : 0.2));

  const frameX = horizontalPadding;
  const frameY = topPadding;
  const frameWidth = canvas.width - horizontalPadding * 2;
  const frameHeight = canvas.height - topPadding - bottomPadding;

  if (input.framePreset !== "none") {
    roundRect(ctx, frameX, frameY, frameWidth, frameHeight, frame.radius);
    ctx.fillStyle = frame.bezel;
    ctx.fill();
    ctx.save();
  }

  const imageX = frameX + frame.border;
  const imageY = frameY + frame.border;
  const imageWidth = frameWidth - frame.border * 2;
  const imageHeight = frameHeight - frame.border * 2;

  if (input.framePreset !== "none") {
    roundRect(ctx, imageX, imageY, imageWidth, imageHeight, Math.max(frame.radius - frame.border, 0));
    ctx.clip();
  }

  const fit = computeCover(input.image.width, input.image.height, imageWidth, imageHeight);
  ctx.drawImage(input.image, fit.sx, fit.sy, fit.sw, fit.sh, imageX, imageY, imageWidth, imageHeight);
  ctx.restore();

  ctx.fillStyle = "#101010";
  ctx.font = `${Math.round(canvas.width * 0.046)}px ui-sans-serif, -apple-system, Segoe UI, Arial`;
  ctx.textAlign = input.rtl ? "right" : "left";
  ctx.direction = input.rtl ? "rtl" : "ltr";

  const textX = input.rtl ? canvas.width - horizontalPadding : horizontalPadding;
  const textY = canvas.height - Math.round(canvas.height * (isTablet ? 0.09 : 0.11));
  drawWrappedText(ctx, input.caption, textX, textY, canvas.width - horizontalPadding * 2, Math.round(canvas.width * 0.054));

  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (!blob) {
        reject(new Error("Failed to render blob"));
        return;
      }
      resolve(blob);
    }, "image/png");
  });
}

function computeCover(imageW: number, imageH: number, boxW: number, boxH: number) {
  const imageRatio = imageW / imageH;
  const boxRatio = boxW / boxH;

  if (imageRatio > boxRatio) {
    const sw = imageH * boxRatio;
    const sx = (imageW - sw) / 2;
    return { sx, sy: 0, sw, sh: imageH };
  }

  const sh = imageW / boxRatio;
  const sy = (imageH - sh) / 2;
  return { sx: 0, sy, sw: imageW, sh };
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, width: number, height: number, radius: number) {
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + width - radius, y);
  ctx.quadraticCurveTo(x + width, y, x + width, y + radius);
  ctx.lineTo(x + width, y + height - radius);
  ctx.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
  ctx.lineTo(x + radius, y + height);
  ctx.quadraticCurveTo(x, y + height, x, y + height - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function drawWrappedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number
) {
  const words = text.split(" ");
  const lines: string[] = [];
  let current = "";

  for (const word of words) {
    const trial = current ? `${current} ${word}` : word;
    if (ctx.measureText(trial).width > maxWidth && current) {
      lines.push(current);
      current = word;
    } else {
      current = trial;
    }
  }
  if (current) lines.push(current);

  lines.slice(0, 3).forEach((line, index) => {
    ctx.fillText(line, x, y + lineHeight * index, maxWidth);
  });
}

export function isRtlLocale(code: string) {
  const normalized = code.toLowerCase();
  return normalized.startsWith("ar") || normalized.startsWith("he") || normalized.startsWith("fa") || normalized.startsWith("ur");
}
