---
sidebar_position: 3
---

# Sequence Diagrams

## Start a game

```mermaid
sequenceDiagram
    actor Player
    participant Popup
    participant Menu as menu.js
    participant Detector as ObstacleDetector
    participant Engine as SnakeEngine
    Player->>Popup: Click Play Game
    Popup->>Menu: PLAY_GAME
    Menu-->>Player: Show game screen
    Player->>Menu: Click Start Game
    Menu->>Engine: reset()
    Menu->>Detector: detect()
    Menu->>Engine: spawnApple()
```

## Game step

```mermaid
sequenceDiagram
    participant Menu as menu.js
    participant Engine as SnakeEngine
    participant Storage as chrome.storage.local
    Menu->>Engine: tick()
    Engine-->>Menu: alive, ateApple
    alt Apple eaten
        Menu->>Engine: spawnApple()
        Menu->>Storage: Save best score if beaten
    end
    alt Collision
        Menu->>Storage: Save leaderboard if score is above 0
        Menu-->>Menu: Show Game Over
    end
```
