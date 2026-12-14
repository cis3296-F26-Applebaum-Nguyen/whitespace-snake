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
        Menu->>Menu: Add one to the score
        Menu->>Storage: Save best score if beaten
    end
    alt Collision
        Menu-->>Menu: Show Game Over
        opt Score is above 0
            Menu->>Storage: Read leaderboard
            Menu->>Storage: Save leaderboard with the new run
        end
    end
```

## Level up

```mermaid
sequenceDiagram
    participant Menu as menu.js
    participant Timer as setInterval
    Menu->>Menu: Score reaches a multiple of 3
    Menu->>Menu: Level increases, new speed worked out
    alt Speed changed
        Menu->>Timer: Stop the loop
        Menu->>Timer: Start the loop at the new speed
    end
    Menu-->>Menu: Update Apples, Best and Level
```

The loop has to be restarted because an interval's delay cannot be changed once it has started.
