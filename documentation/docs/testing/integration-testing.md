---
sidebar_position: 2
---

# Integration Tests

## Integration Test Plan

| Use Case or Flow | Components Exercised | Test Setup | Expected Result | Status |
| --- | --- | --- | --- | --- |
| Play a game | `menu.js`, SnakeEngine, ObstacleDetector | Real modules with a mock page | Collision ends the game | Not yet written |
| Eat an apple | `menu.js`, SnakeEngine, storage | Real engine with mock storage | Score and best are saved | Not yet written |
| Play from popup | `popup.js`, `menu.js` | Mock Chrome messaging | Game screen opens | Not yet written |

## Automation Notes

No integration tests exist yet. `tests/scoring.test.js` runs `menu.js` with a fake page, engine and detector, so it does not check how the real components work together.
