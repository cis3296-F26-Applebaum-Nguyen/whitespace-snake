---
sidebar_position: 1
---

# Design

## Files

| File | Purpose |
| --- | --- |
| `manifest.json` | Extension settings and script load order |
| `menu.js` | Game screen, game loop, scoring and settings |
| `scripts/snake-engine.js` | Movement, growth, collisions and apple placement |
| `scripts/obstacle-detector.js` | Chooses obstacles from page elements |
| `scripts/obstacle-debug.js` | Developer view of obstacles (Alt + O) |
| `popup/` | Popup shown from the extension icon |
| `style.css` | Game screen styles |

## Obstacles

- Images and controls are chosen before headings and other text.
- Very small and very large elements are skipped.
- At most 40 obstacles are used, covering no more than 35% of the board.
- The snake's start area is kept clear.
- Apples appear only in squares the snake can reach.
- The snake can overlap an obstacle edge by up to 5 px.

## Difficulty

| Setting | Value |
| --- | --- |
| Starting speed | 4 moves per second |
| Speed gained per level | 1 |
| Maximum speed | 12 moves per second |
| Apples per level | 3 |

The level is the number of apples divided by 3, rounded down, plus 1. The speed is the starting speed plus one per level above 1, up to the maximum. These values are constants at the top of `menu.js`, so the curve can be tuned in one place.

## Saved data

| Key | Contents |
| --- | --- |
| `snakeKeyBindings` | Movement keys |
| `snakeAdaptiveColors` | Adaptive colors setting |
| `snakeRedGreenColorblind` | Colorblind setting |
| `snakeBestScore` | Best score |
| `snakeLeaderboard` | Top 5 runs with dates |

## Known limits

- Some elements on busy pages are not obstacles.
- Obstacles can appear or disappear while scrolling.
- Apples can land in one-square dead ends.
- The board size is set when the page loads.
- The current score is lost on refresh.
