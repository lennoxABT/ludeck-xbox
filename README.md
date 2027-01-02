# Ludeck

**Your Xbox games, achievements, stats and captures, on your own computer.**

Ludeck is an Xbox dashboard that runs at your home. It fetches your library, achievements, gamerscore, screenshots and
friends, keeps them in a local database, and remembers how your in-game stats change over time.

**[See the website and try it with your gamertag](https://lennoxabt.github.io/ludeck-xbox/)**

[![Watch the video: 33 seconds](docs/images/trailer.jpg)](https://lennoxabt.github.io/ludeck-xbox/#trailer)

*[Deutsche Version](README.de.md)*

![Your profile: picture, name and numbers, and beside them the box of your years](docs/images/start.jpg)

![Every year is a game of its own, with a cover, a back to read and a disc](docs/images/years.jpg)

![A duel with a friend: two pictures joined with gold and silver, along the games both have](docs/images/friends.jpg)

![A friend's profile: their picture, their numbers and the box of their years, in their own colour](docs/images/friend.jpg)

| Library | Achievements |
|---|---|
| ![The library: the chosen game fills the screen, its shelves in front of it](docs/images/library.jpg) | ![A game's rarest achievement as a gold coin, all others in a ring around it](docs/images/achievements.jpg) |

| Timeline | Captures |
|---|---|
| ![The timeline: a pile of pictures that goes back into the past](docs/images/timeline.jpg) | ![Your screenshots on a huge curved screen](docs/images/captures.jpg) |

| Leaderboard | A game |
|---|---|
| ![The leaderboard: everybody's picture on a pillar, a crown for the first](docs/images/board.jpg) | ![A game opens with your own latest screenshot of it, as wide as the screen](docs/images/game.jpg) |

| With your controller | Settings |
|---|---|
| ![The library with a controller: white keys at the bottom say which button does what, LB and RB stand beside the pages](docs/images/controller.jpg) | ![The settings: beside them a controller that wears the picture of a game](docs/images/settings.jpg) |

The name: *ludus*, Latin for game, and the deck you hold them in.

## What it does

- **Your profile:** your numbers, your games, your career added up over all of them, your rarest achievements, and when
  you play
- **A box for your years:** every year is a game with a cover, a spine and a back to read. Turn the box by hand and take one
  out. The next part is announced already
- **A picture to share:** a single year out of the box, or all of it, saved as a picture, wide or for a phone. Nothing is
  uploaded
- **Your screenshots as the stage:** every game opens with your latest picture of it, as wide as the screen. It stays there
  while you read
- **Library:** the game you choose fills the screen. Shelves for what you played last, what is almost done and what you
  played most; below them all games with search, filters, sorting, and export to CSV or JSON
- **Game stats:** what a game reports to Xbox (story progress, wins, distance, playtime), with a history of every change
- **Time to beat:** how long the story, the extras and everything take others, and how far along you are. With a free
  [IGDB](https://www.igdb.com) key, pasted on the settings page; without one there is a link to HowLongToBeat
- **Achievements:** your rarest one of a game as a struck coin, all others around it, and your games on an orbit further
  out. Beside it how rare each one is, when you got it and what is still open, the easiest first. Search by game or by
  achievement
- **Timeline:** a pile of pictures that goes back to your very first achievement, one for every time you played a game, with the days of each year below it
- **Captures:** your screenshots and clips on a huge curved screen, by day and night, colour or game, full screen and to download
- **Friends:** a duel with each of them, game by game, gold where you lead and silver where they do. A weekly duel, and a
  leaderboard that plays back your whole story. And every friend has a profile like yours, with their games and a box of
  their years
- **Your own notes:** status, rating, finish date and notes for every game. A sync never overwrites them.
- **With your controller:** all of Ludeck can be used with it, from the sofa too. At the bottom stands which button does what
- **Your language:** English, German, Spanish, French, Italian, Polish or Brazilian Portuguese
- **Your look:** any accent colour, and a controller that wears it, or one of your games. It turns to what you choose and does what
  the one in your hands does
- **Updates:** a new version says so itself, and one click brings it

It updates itself in the background while it runs, and catches up when you start it again.

## Get started

1. **[Download Ludeck](https://github.com/lennoxABT/ludeck-xbox/releases/latest/download/Ludeck.exe)** (Windows 10 or 11, free).
2. Double-click it. Windows may say it does not know the program yet: “More info”, then “Run anyway”.
3. Ludeck opens in a window of its own. Click **Sign in with Xbox** and use the Microsoft account you play with. Your games arrive by themselves.

Close the window and Ludeck goes on beside the clock, keeping your games up to date; quit it there with the right mouse button.
Prefer it as a tab in your browser? That is one click in the settings.

**You have version 1.0.0?** It cannot update itself yet: download the new file once and put it in the place of the old one. Your
library stays. From now on a click is enough.

## Is that safe?

You type your password on Microsoft's own page; Ludeck never sees it and only reads. How that works is there to be checked:
**[the code of the sign-in](open)**. You can take the access back at any time, in Ludeck's settings or
[at Microsoft](https://account.live.com/consent/Manage). Once you have signed out, your library is locked:
only signing in with the same Xbox account opens it again.

Everything stays on your computer. Ludeck talks to Xbox, to the servers its pictures come from, once a day to GitHub to ask for a
newer version, and to IGDB if you gave it a key for that. When there is a newer version, Ludeck says so: one click fetches it, checks it
and starts it, and your library stays as it is. Nothing is fetched before you click. What Ludeck asks by
itself, GitHub or Xbox, can be switched off in the settings. There is no account with me, no ads and no tracking. The **Sync** button makes a dated
backup of your library once a day and keeps the last seven.

Your library is encrypted, with your notes, friends and sign-in. Whoever takes the disk out or copies the folder can read none of it. You
yourself can take the folder to a new computer: sign in with Xbox there, and everything is back.

If you would rather not sign in, a free key from [OpenXBL](https://xbl.io) works too, with 150 requests an hour.

## Something wrong, or an idea?

[Write it here](https://github.com/lennoxABT/ludeck-xbox/issues).

---

Made with love by **[lennoxABT](https://github.com/lennoxABT)**. © 2026. Free to use, not to copy: [terms](LICENSE). Not affiliated with or endorsed by Microsoft or OpenXBL. Xbox is a
trademark of Microsoft. The controller's 3D model is [“Xbox Elite Controller”](https://sketchfab.com/3d-models/xbox-elite-controller-32aad0ff25f7446b8afe649ea3cc9e43) by Rusfort,
[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), with our logo and colours.
