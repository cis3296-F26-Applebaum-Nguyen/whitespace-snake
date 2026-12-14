---
sidebar_position: 2
---

# System Block Diagram

```mermaid
flowchart LR
    User --> Popup[Extension popup]
    User --> Menu[Game screen: menu.js]
    Popup -- PLAY_GAME message --> Menu
    Menu --> Engine[SnakeEngine]
    Menu --> Detector[ObstacleDetector]
    Detector --> Page[Webpage DOM]
    Menu <--> Storage[(chrome.storage.local)]
```

## Component Notes

- **Extension popup:** has the Play Game button.
- **Game screen:** runs the game loop, drawing, input, scoring and settings.
- **SnakeEngine:** moves the snake and detects collisions.
- **ObstacleDetector:** chooses which page elements are obstacles.
- **Storage:** keeps settings and scores in the Chrome profile.

## Interconnections

The popup sends a message to the active tab. Keyboard and button input go to the game screen, which calls the engine on each step and the detector when the page changes.
