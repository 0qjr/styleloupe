const RGB_PATTERN = /^rgba?\(([\d.]+), ([\d.]+), ([\d.]+)(?:, ([\d.]+))?\)$/;
const ALPHA_PATTERN = /\s*\/\s*([\d.]+)\)$/;
const WHITE = { red: 255, green: 255, blue: 255, alpha: 1 };
const LARGE_TEXT_PIXELS = 24;
const LARGE_BOLD_TEXT_PIXELS = 18.66;
const BOLD_WEIGHT = 700;

function parseColor(text, rasterize = readPixel) {
  const rgb = RGB_PATTERN.exec(text);
  if (rgb) {
    const [red, green, blue] = rgb.slice(1, 4).map((channel) => Math.round(Number(channel)));
    return { red, green, blue, alpha: Number(rgb[4] ?? 1) };
  }
  const [red, green, blue] = rasterize(text.replace(ALPHA_PATTERN, ")"));
  return { red, green, blue, alpha: Number(ALPHA_PATTERN.exec(text)?.[1] ?? 1) };
}

function readPixel(text) {
  const context = new OffscreenCanvas(1, 1).getContext("2d");
  context.fillStyle = text;
  context.fillRect(0, 0, 1, 1);
  return context.getImageData(0, 0, 1, 1).data;
}

function formatColor(color, format) {
  const formatters = { hex: formatHex, rgb: formatRgb, hsl: formatHsl };
  return formatters[format](color);
}

function formatHex({ red, green, blue, alpha }) {
  const channels = alpha < 1 ? [red, green, blue, Math.round(alpha * 255)] : [red, green, blue];
  return `#${channels.map((channel) => channel.toString(16).padStart(2, "0")).join("")}`;
}

function formatRgb({ red, green, blue, alpha }) {
  return `rgb(${red} ${green} ${blue}${formatAlpha(alpha)})`;
}

function formatHsl(color) {
  const { hue, saturation, lightness } = convertToHsl(color);
  return `hsl(${hue} ${saturation}% ${lightness}%${formatAlpha(color.alpha)})`;
}

function formatAlpha(alpha) {
  return alpha < 1 ? ` / ${Number(alpha.toFixed(3))}` : "";
}

function convertToHsl(color) {
  const [red, green, blue] = [color.red, color.green, color.blue].map((channel) => channel / 255);
  const highest = Math.max(red, green, blue);
  const lowest = Math.min(red, green, blue);
  const range = highest - lowest;
  const lightness = (highest + lowest) / 2;
  const saturation = range === 0 ? 0 : range / (1 - Math.abs(2 * lightness - 1));
  return {
    hue: Math.round(findHue(red, green, blue, highest, range)) % 360,
    saturation: Math.round(saturation * 100),
    lightness: Math.round(lightness * 100),
  };
}

function findHue(red, green, blue, highest, range) {
  if (range === 0) {
    return 0;
  }
  if (highest === red) {
    return (((green - blue) / range + 6) % 6) * 60;
  }
  if (highest === green) {
    return ((blue - red) / range + 2) * 60;
  }
  return ((red - green) / range + 4) * 60;
}

function placeOver(front, back) {
  const alpha = front.alpha + back.alpha * (1 - front.alpha);
  if (alpha === 0) {
    return { red: 0, green: 0, blue: 0, alpha: 0 };
  }
  const mix = (channel) =>
    Math.round(
      (front[channel] * front.alpha + back[channel] * back.alpha * (1 - front.alpha)) / alpha,
    );
  return { red: mix("red"), green: mix("green"), blue: mix("blue"), alpha };
}

function measureLuminance({ red, green, blue }) {
  const [r, g, b] = [red, green, blue].map((channel) => {
    const share = channel / 255;
    return share <= 0.04045 ? share / 12.92 : ((share + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function measureContrast(text, background) {
  const luminances = [placeOver(text, background), background].map(measureLuminance);
  return (Math.max(...luminances) + 0.05) / (Math.min(...luminances) + 0.05);
}

function isLargeText(sizeInPixels, weight) {
  return (
    sizeInPixels >= LARGE_TEXT_PIXELS ||
    (sizeInPixels >= LARGE_BOLD_TEXT_PIXELS && weight >= BOLD_WEIGHT)
  );
}

function findWcagLevel(ratio, isLarge) {
  const [enhanced, minimum] = isLarge ? [4.5, 3] : [7, 4.5];
  if (ratio >= enhanced) {
    return "AAA";
  }
  return ratio >= minimum ? "AA" : null;
}

function formatRatio(ratio) {
  return `${Math.floor(ratio * 100) / 100}:1`;
}
