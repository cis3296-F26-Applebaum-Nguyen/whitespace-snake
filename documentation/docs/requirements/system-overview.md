---
sidebar_position: 1
---

# System Overview

## Purpose

Whitespace Snake lets a user play a snake game on top of the webpage they are viewing, without leaving the page. The page's own content shapes the playing field, so different pages give different layouts.

## Project Abstract

The project is a Chrome extension (Manifest V3). It draws a game canvas over the current page, turns selected page elements into obstacles and runs a snake game in the remaining space. The player collects apples, advances through speed levels and keeps a local leaderboard.

## Top-Level Requirements

- Open the game on a webpage from the extension popup or a keyboard shortcut.
- Use page elements as obstacles.
- Score apples and increase difficulty.
- Save settings and scores between sessions.

## Conceptual Design

The game is written in plain JavaScript, HTML and CSS and runs as a content script. Movement rules, obstacle detection and the game screen are separate files. Data is stored with `chrome.storage.local`, so no server is needed.

## Required Resources

- Google Chrome
- A code editor and Git
- Node.js, for tests and the documentation site

## Background & References

**TODO:** List the similar games or extensions the team compared against, with links, how this project differs and whether any of their source is used.
