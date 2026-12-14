---
sidebar_position: 4
---

# Development Environment

## Tools

- Google Chrome
- Visual Studio Code
- Git
- Node.js
- Yarn 1.22.22, for documentation

## Run the extension

Load the `whitespace-snake-extension` folder from `chrome://extensions` using **Load unpacked**. After a code change, reload the extension and refresh the webpage.

## Debug obstacles

Press **Alt + O** on any page to show the obstacles the detector picks. Press it again to hide them. Red shapes are rectangles, blue shapes are circles and green is the snake's start area.

## Run tests

From the repository root:

```bash
node --test
```

## Run the documentation

```bash
cd documentation
yarn install
yarn start
```
