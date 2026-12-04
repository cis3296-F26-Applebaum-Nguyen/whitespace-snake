---
sidebar_position: 5
---

# Use-case descriptions

## Actors

- **Player:** the person using the extension.
- **Webpage:** supplies the elements that become obstacles.

## Use Cases

### Use Case: Play a game

**Primary actor:** Player

**Goal:** Collect as many apples as possible.

**User story:** As a player, I want to play snake on the page I'm viewing so that I can take a short break.

**Triggering event:** The player clicks Play Game or presses Alt + S.

**Preconditions:** The extension is loaded and the page was opened or refreshed afterwards.

**Normal flow:** The player clicks Start Game, steers the snake and eats apples. The level and speed rise. A collision ends the game and the results are shown.

**Alternate flows:** The player pauses or closes the game and resumes later. On a page where content scripts can't run, the popup shows an error.

**Postconditions:** The best score and leaderboard are saved.

### Use Case: Change movement keys

**Primary actor:** Player

**Goal:** Use preferred controls.

**User story:** As a player, I want to rebind movement so that the controls suit me.

**Triggering event:** The player opens Settings.

**Preconditions:** The game screen is open on the start, pause or Game Over menu.

**Normal flow:** The player selects a direction and presses a key. The binding is saved.

**Alternate flows:** A key already assigned to another direction is rejected. The player can cancel or restore the defaults.

**Postconditions:** The new key controls that direction.
