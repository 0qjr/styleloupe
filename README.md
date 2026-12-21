# styleloupe

[Français](README.fr.md)

styleloupe is a Chrome extension that shows the colors, fonts and spacing of a page in one click.

![The styleloupe panel next to an outlined page title](docs/panel.png)

Page shown: [Typography](https://en.wikipedia.org/wiki/Typography) on Wikipedia, text under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/).

## Installation

Chrome 127 or later is required.

1. Download the repository:

   ```
   git clone https://github.com/0qjr/styleloupe
   ```

2. Open `chrome://extensions` and turn on Developer mode.
3. Click Load unpacked and select the `extension` folder of the repository.
4. Pin styleloupe from the extensions menu to keep its icon visible.

## Usage

Click the icon to start inspecting the current tab.

- Point at an element to outline it and read its font, size, weight, line height, colors, contrast, margin, padding and corner radius.
- Click an element to freeze it, then click any value to copy it. Links and buttons of the page do not react during the inspection.
- Open the Page view to list the colors and fonts of the page, sorted by the number of elements that use them.
- Press Escape, or click the icon again, to close. Everything added to the page is removed.

The Page view exports the palette. On `https://example.com`, Copy as CSS gives:

```css
:root {
  --color-1: #000000;
  --color-2: #eeeeee;
  --color-3: #0000ee;
}
```

Copy as JSON gives:

```json
{
  "colors": [
    {
      "value": "#000000",
      "count": 6
    },
    {
      "value": "#eeeeee",
      "count": 1
    },
    {
      "value": "#0000ee",
      "count": 1
    }
  ]
}
```

### Font used

The browser does not tell extensions which font it draws. styleloupe measures the text with each font of the CSS list and keeps the first one that is available. The panel adds "not certain" when the result is a generic family such as `system-ui`, or when the font does not contain every character of the text.

### Contrast

The ratio and the level follow WCAG 2, including the lower thresholds for large text. Transparent backgrounds are combined with what is behind them. The panel shows "undetermined" when the text is over an image, a gradient, several colors, or under an opacity, a filter or a blend mode.

## Configuration

Two choices at the bottom of the panel are remembered by Chrome:

- the color format: HEX, RGB or HSL;
- the side of the window where the panel stands.

The interface is in French when Chrome is in French, and in English otherwise.

## Permissions

styleloupe only reads the tab where you click its icon. It uses `activeTab` and `scripting` to do so, and `storage` for the two choices above. It makes no network request and collects no data.

## Known limits

- Chrome forbids extensions on its own pages, such as `chrome://settings`, and on the Chrome Web Store. A message says so.
- The content of iframes is not inspected, and clicks inside an iframe still reach it.
- When the page shows a modal dialog, the panel is visible but its buttons do not react. Escape still closes the inspection.
- The Page view reads the elements currently displayed, up to 20,000. Colors of images, gradients, shadows and SVG shapes are not listed.
- A page that watches clicks at the very top of the window can still notice them.

## Development

Node.js 22 or later is required. The extension itself has no dependency and no build step.

```
npm ci
npm run lint
npm test
npx playwright install chromium
npm run test:browser
```

## License

[MIT](LICENSE)
