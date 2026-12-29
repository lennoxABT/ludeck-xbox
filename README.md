# Ludeck

**Your Xbox games, achievements, stats and captures, on your own computer.**

Ludeck is an Xbox dashboard that runs at your home. It fetches your library, achievements, gamerscore, screenshots and
friends, keeps them in a local database, and remembers how your in-game stats change over time.

**[See the website and try it with your gamertag](https://lennoxabt.github.io/ludeck-xbox/)**

[![Watch the video: 17 seconds](docs/images/trailer.jpg)](https://lennoxabt.github.io/ludeck-xbox/#trailer)

*[Deutsche Version](README.de.md)*

![You stand inside your library: every cover turns around you, your name in the middle](docs/images/start.jpg)

![Tap a number and the covers fly together: 247 games make a 247](docs/images/number.jpg)

![A game opens with your own latest screenshot of it, as wide as the screen](docs/images/game.jpg)

| Library | Game stats with history |
|---|---|
| ![Library as a wall of covers](docs/images/library.jpg) | ![Stats of a game with what changed in the last days](docs/images/game-stats.jpg) |

The name: *ludus*, Latin for game, and the deck you hold them in.

## What it does

- **A start page you stand in:** your whole library turns around you as a tunnel of covers. Tap a number and they fly
  together to form it: 247 games make a 247 of exactly 247 covers, your hours are made of your own screenshots.
- **Your screenshots as the stage:** every game opens with your latest picture of it, as wide as the screen
- **Library:** all your games as a list or as covers, with search, filters, sorting, and export to CSV or JSON
- **Game stats:** what a game reports to Xbox (story progress, wins, distance, playtime), with a history of every change
- **Time to beat:** how long the story, the extras and everything take others, and how far along you are. With a free
  [IGDB](https://www.igdb.com) key, pasted on the settings page; without one there is a link to HowLongToBeat
- **Achievements:** every achievement with its rarity, a trophy case, and the games you have almost finished
- **Timeline:** when you unlocked, finished and started what, with an activity calendar
- **Captures:** your screenshots by date or by game, full screen and to download
- **Friends:** who is online and what they are playing
- **Your own notes:** status, rating, finish date and notes for every game. A sync never overwrites them.
- **Your look:** English or German, any accent colour, a moving, still or plain background,
  effects on or off

It updates itself in the background while it runs, and catches up when you start it again.

## Get started

1. **[Download Ludeck](https://github.com/lennoxABT/ludeck-xbox/releases/latest/download/Ludeck.exe)** (Windows 10 or 11, free).
2. Double-click it. Windows may say it does not know the program yet: “More info”, then “Run anyway”.
3. Ludeck opens in a window of its own. Click **Sign in with Xbox** and use the Microsoft account you play with. Your games arrive by themselves.

Ludeck goes on beside the clock and keeps your games up to date; quit it there with the right mouse button. Prefer it as a tab
in your browser? That is one click in the settings, which also say when a newer
version is out. Your library stays when you replace the file.

## Is that safe?

You type your password on Microsoft's own page; Ludeck never sees it and only reads. How that works is there to be checked:
**[the code of the sign-in](open)**. You can take the access back at any time, in Ludeck's settings or
[at Microsoft](https://account.live.com/consent/Manage).

Everything stays on your computer. Ludeck talks to Xbox, to the servers its pictures come from, once a day to GitHub to ask for a
newer version, and to IGDB if you gave it a key for that. There is no account with me, no ads and no tracking. The **Sync** button makes a dated
backup of your library once a day and keeps the last seven. Your sign-in is in the same folder, so don't pass it on.

If you would rather not sign in, a free key from [OpenXBL](https://xbl.io) works too, with 150 requests an hour.

## Something wrong, or an idea?

[Write it here](https://github.com/lennoxABT/ludeck-xbox/issues).

---

© 2026 lennoxABT. Free to use, not to copy: [terms](LICENSE). Not affiliated with or endorsed by Microsoft or OpenXBL. Xbox is a
trademark of Microsoft.
