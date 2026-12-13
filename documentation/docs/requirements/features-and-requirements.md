---
sidebar_position: 4
---

# Features and Requirements

## Features

| Feature ID | Feature | User Value |
| --- | --- | --- |
| FEAT-1 | Play on a webpage | Play without leaving the page |
| FEAT-2 | Page obstacles | Each page plays differently |
| FEAT-3 | Scoring and difficulty | Progress gets harder and can be tracked |
| FEAT-4 | Leaderboard | Compare runs |
| FEAT-5 | Settings | Choose controls and colors |

## Functional Requirements

| Requirement ID | Related Feature | Requirement |
| --- | --- | --- |
| REQ-1.1 | FEAT-1 | The system shall open from the popup and open or close with Alt + S. |
| REQ-1.2 | FEAT-1 | The system shall pause and resume with P or Escape. |
| REQ-2.1 | FEAT-2 | The game shall end when the snake hits an obstacle, the board edge or itself. |
| REQ-2.2 | FEAT-2 | Obstacles shall update when the page scrolls or resizes. |
| REQ-3.1 | FEAT-3 | Each apple eaten shall add one to the score. |
| REQ-3.2 | FEAT-3 | The level shall increase every 3 apples, with speed from 4 up to 12 moves per second. |
| REQ-3.3 | FEAT-3 | The best score shall persist after a page refresh and be shared across tabs and websites. |
| REQ-3.4 | FEAT-3 | Starting a new game shall reset the score, level and speed but keep the best score. |
| REQ-4.1 | FEAT-4 | The system shall show the top 5 runs on the Game Over screen, highest first, with the date of each. |
| REQ-4.2 | FEAT-4 | A run with no apples shall not be added to the leaderboard. |
| REQ-5.1 | FEAT-5 | The user shall be able to change and restore movement keys. |
| REQ-5.2 | FEAT-5 | The user shall be able to turn on adaptive and red-green colorblind colors. |

## Non-Functional Requirements

| Requirement ID | Category | Requirement |
| --- | --- | --- |
| NFR-1 | Privacy | Game data shall be stored only in the user's browser. |
| NFR-2 | Reliability | Invalid saved scores and leaderboard entries shall be ignored. |
| NFR-3 | Usability | Obstacles shall be outlined so they show on light and dark pages. |
| NFR-4 | Maintainability | Movement and obstacle selection shall be testable without a browser. |
