---
sidebar_position: 2
---

# Class Diagrams

`SnakeEngine` is a class. `ObstacleDetector` is a module object, and `menu.js`, `obstacle-debug.js` and `popup.js` are scripts. They are drawn as classes here to make their relationships clear.

```mermaid
classDiagram
    direction LR

    class SnakeEngine {
        +int segmentSize
        +string direction
        +bool alive
        +Array segments
        +Array turnQueue
        +int pendingGrowth
        +Function isPlayable
        +Function getApple
        +reset()
        +setDirection(dir) bool
        +grow(n)
        +peekNextHead() Point
        +tick() TickResult
        +hitsBody(x, y, opts) bool
        +getHead() Point
        +getSegments() Array
        +spawnApple(board) Apple
        +keyToDirection(key)$ string
        +overlaps(ax, ay, asize, bx, by, bsize)$ bool
        +insideWindow(x, y, size)$ bool
    }

    class ObstacleDetector {
        <<module>>
        +DEFAULTS
        +collect(doc, opts) Array
        +select(candidates, opts) Array
        +detect(opts) Array
        +hits(obstacles, x, y, size) bool
        +reachableCells(obstacles, board, size, start, inset) Set
    }

    class Menu {
        <<menu.js>>
        -state : gameStatus, isVisible, score, bestScore, fps, loopId
        -keyBindings
        -obstacles
        -apple
        -leaderboard
        +startLoop()
        +stopLoop()
        +tick()
        +render()
        +pauseGame()
        +resumeGame()
        +respawnGame()
        +syncUI()
        +addApple()
        +currentLevel() int
        +speedForLevel(level) int
        +scanObstacles(keepClear)
        +rescanObstacles()
        +isPlayableCell(x, y) bool
        +recordRun(score)
        +loadBestScore()
        +loadLeaderboard()
        +loadKeyBindings()
    }

    class ObstacleDebug {
        <<obstacle-debug.js>>
        +toggleObstacleDebug()
        +draw()
    }

    class Popup {
        <<popup.js>>
        +showError(message)
    }

    class ChromeStorage {
        <<chrome.storage.local>>
        snakeBestScore
        snakeLeaderboard
        snakeKeyBindings
        snakeAdaptiveColors
        snakeRedGreenColorblind
    }

    Menu *-- SnakeEngine : creates and owns
    Menu ..> SnakeEngine : passes isPlayable and getApple
    Menu ..> ObstacleDetector : detect, reachableCells
    Menu ..> ChromeStorage : get, set, onChanged
    ObstacleDebug ..> ObstacleDetector : detect
    Popup ..> Menu : PLAY_GAME message
```

## Notes

- **The engine does not know about the page.** `SnakeEngine` only asks two functions that `Menu` passes in: `isPlayable(x, y, size)` before every move, and `getApple()` to find the apple. For that reason the engine's tests run in Node without a browser, and scoring could be added in `Menu` without changing the engine.
- **Scoring is in `Menu`.** `tick()` returns `ateApple`, and `Menu` adds the score, works out the level and speed, and saves the best score and leaderboard.
- **Popup:** `popup.js` has a click handler that sends `PLAY_GAME` to the active tab, and `showError`, which shows the error if the message fails (for example on a page where content scripts do not run).
- **Arrows:** a filled diamond means ownership, and a dashed arrow means "uses".
