---
sidebar_position: 2
---

# Class Diagrams

`SnakeEngine` is a class. `ObstacleDetector` is a module object and `menu.js` is a script, shown here to make their relationships clear.

```mermaid
classDiagram
    class SnakeEngine {
        +reset()
        +setDirection(dir)
        +grow(n)
        +tick()
        +hitsBody(x, y)
        +getHead()
        +getSegments()
        +spawnApple(bounds)
    }
    class ObstacleDetector {
        <<module>>
        +collect(doc)
        +select(candidates, opts)
        +detect(opts)
        +hits(obstacles, x, y, size)
        +reachableCells(obstacles, board, size, start)
    }
    class Menu {
        <<script>>
        +tick()
        +render()
        +addApple()
        +recordRun(score)
    }
    Menu --> SnakeEngine : uses
    Menu --> ObstacleDetector : uses
```
