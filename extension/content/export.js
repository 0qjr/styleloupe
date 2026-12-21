function exportAsCss(colors, format) {
  const variables = colors.map(
    ({ color }, index) => `  --color-${index + 1}: ${formatColor(color, format)};`,
  );
  return [":root {", ...variables, "}", ""].join("\n");
}

function exportAsJson(colors, format) {
  const palette = colors.map(({ color, count }) => ({ value: formatColor(color, format), count }));
  return `${JSON.stringify({ colors: palette }, null, 2)}\n`;
}
