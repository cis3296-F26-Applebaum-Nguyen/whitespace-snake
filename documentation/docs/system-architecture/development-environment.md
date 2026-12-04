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
