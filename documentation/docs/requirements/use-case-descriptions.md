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

### Use Case: Score points and level up

**Primary actor:** Player

**Goal:** See progress during a run, with a game that gets harder as the player improves.

**User story:** As a player, I want to see how many apples I've eaten and have the game get harder as I improve, so that each run feels like progress and stays challenging.

**Triggering event:** The snake eats an apple.

**Preconditions:** A game is running.

**Normal flow:** The score goes up by one. Every 3 apples the level goes up and the snake gets faster, from 4 up to 12 moves per second. The Apples, Best and Level values on the HUD update. If the score beats the best score, the best score is saved.

**Alternate flows:** Once the speed reaches 12 moves per second, later levels do not make the snake faster. If the player respawns, the score, level and speed reset and the best score is kept.

**Postconditions:** The best score is saved if it was beaten.

### Use Case: Review top scores

**Primary actor:** Player

**Goal:** Compare the latest run with earlier ones.

**User story:** As a player, I want to see my top 5 runs when the game ends, so that I can tell whether I beat my previous scores.

**Triggering event:** The snake hits an obstacle, the board edge or itself.

**Preconditions:** A game is running.

**Normal flow:** The Game Over screen shows the final score and best score. The run is added to the leaderboard, and the top 5 runs are shown highest first with their dates.

**Alternate flows:** A run with no apples is not added. Invalid saved leaderboard entries are dropped.

**Postconditions:** The leaderboard is saved in the browser.

### Use Case: Change movement keys

**Primary actor:** Player

**Goal:** Use preferred controls.

**User story:** As a player, I want to rebind movement so that the controls suit me.

**Triggering event:** The player opens Settings.

**Preconditions:** The game screen is open on the start, pause or Game Over menu.

**Normal flow:** The player selects a direction and presses a key. The binding is saved.

**Alternate flows:** A key already assigned to another direction is rejected. The player can cancel or restore the defaults.

**Postconditions:** The new key controls that direction.
