# Play next

**Decide what to play next.** A small Windows app for a big game backlog.

Instead of scrolling through hundreds of games, you keep up to four "now playing" slots, one per category you choose. The classics are:

- **Long-haul**: the story game or JRPG you're making real progress in
- **Variety**: something in between, like a shorter adventure, puzzle or cozy game
- **Burst**: a quick run (roguelikes, arcade games)
- **Duo**: a game for the two of you on the couch

Your four games are the front page. Tell it who's playing and how much time and energy you have, and it marks one as tonight's pick. Not feeling it? **Another one** shows the next.

## Features

- **Choose your categories**: new users start empty and pick up to four from a catalog: the classics (Long-haul, Variety, Burst, Duo), moods (Comfort pick, Cozy, Wind down, Brain off, Adrenaline, Party) and genres (Puzzle, Story, Strategy, Explore, Horror). Swap one for another any time, or make your own with a name, colour, the Steam tags it looks for and when it should be picked. A game shows up in every category its tags fit (a roguelike can be Burst and Brain off) but takes one slot at a time
- **Tonight's pick, Steam style**: set your time and energy and the pick opens as a banner with the game's art and logo, a bar with Play, last played, play time, achievements and reviews, and what it's about. Right-click any game to make it your own pick for tonight
- **Fill an open slot**: click an empty slot for 5 picks: games you never started or left halfway get a push, your taste (from what you finished, played a lot or dropped) counts, look-alikes are spread out, and the five change a little each time. The one in focus fills the window with its art. Don't like them? Spin right there, or choose from the library, which opens on top filtered to that slot
- **Home and Library**: Home is just your slots, tonight's pick and how you're feeling; the library has its own tab, so choosing never takes over
- **Who's playing**: Solo, or Co-op with 2, 3 or 4 players. With 3 or more it looks for party games
- **Right-click a game** anywhere, also in the slot picker, for Play, Put in a slot, Details, Rename, Mark finished, Drop and more. Or drag a game onto a slot. Games in a slot stay visible in the library, marked Playing now
- **Steam import**: reads your games, playtime and collections from Steam on your PC and sorts them into slots by their Steam tags. After the one-time full-library import, games that aren't on it (free weekends, refunds from your play history) are marked "Not sure you own it" and never suggested. If Steam says "No licenses" when you install a game, one click marks it as not yours
- **Ratings**: Steam reviews and Metacritic, summed up as Masterpiece, Acclaimed, Well liked or Divisive
- **Couch co-op**: finds games with split or shared-screen co-op, and Spin can pick one for the two of you
- **Epic Games**: finds games installed with the Epic Games Launcher and starts them through it (games you haven't installed need an Epic sign-in, so they can't be found)
- **Non-Steam games**: add emulators and other launchers from your desktop shortcuts. Play starts them, and covers, descriptions and review scores are looked up on the Steam store or Wikipedia
- **Library**: grid or list, filters for slot type, Steam or other games, and installed or not, plus search, sorting and Spin. Finished and dropped games each have their own list
- **Steam Family**: optionally bring in the games a family member shares with you, from their public profile, with your own Steam Web API key (used once, never saved)
- **Tag filters**: type part of a tag in the search and pick it to make a chip; add more chips to narrow it down
- **Achievements**: your Steam achievement progress, read from Steam on your PC (no key needed): completion bars on every cover, the easiest ones left, recent unlocks, and a "going for" star that shows on the slot card
- **Fits now**: your time, energy and who's playing also rank your whole library, with a scrollable row of the best fits under the pick and a library filter for everything that fits
- **Diary**: write a line after you play and it goes in the game's diary, with the date and how long you played. Come back after a break and you get a "Previously on" recap
- **Progress**: set how long a game takes to beat (or fetch it from HowLongToBeat with one click), or add milestones like chapters, and the slot card shows how far along you are and what's next
- **Analysis**: your week (where your playtime went over the last seven days, by slot type and by game) and all-time numbers: hours played, games never played, finished, 100% achievements and your most played
- **Sort backlog**: go through games you never really played, one at a time and one pile at a time (Long-haul, Variety, Burst...): want to play, someday, not for me, or already finished. Works with the keyboard, and every choice can be undone. **See progress** shows how much is sorted, per pile and game by game, and lets you start over
- **Controller**: move around and pick with a gamepad
- **Backups**: a daily copy of your list, plus export and import for moving to a new PC
- **Spin**: a reel of covers with a choice of sounds. Press Spin again while it spins and it builds up, up to a locked-in fifth spin with a big reveal
- **Themes**: Night, Glass (frosted, Apple-style glass), Aero, Y2K Desktop, Phantom, Arcade, Kawaii, or your own background
- **Try it as a new user**: Settings > Your data opens a separate, empty trial window with the first-run screens, without touching your list
- **Updates**: Settings > About shows your version and when it was built. The app checks every few hours, and when a new release is out, one click downloads it, checks it against GitHub's checksum and restarts the app (Settings > About)
- Mouse back and forward buttons, undo for every change, and a built-in Guide & FAQ

## Download

Get **PlayNext-win64.zip** from the [latest release](../../releases/latest). Unzip it and run `Install.cmd`, or just start `PlayNext.exe`.

Windows may say "Windows protected your PC", because the app isn't signed. Click **More info → Run anyway**.

Needs Windows 10 or 11 (64-bit). It uses the Microsoft Edge WebView2 Runtime, which most PCs already have. If yours doesn't, the app offers to open Microsoft's download page.

## Privacy

Your game list, diary and backups stay on your PC, in `%LOCALAPPDATA%\PlayNext`. To look up game info, the app sends Steam app numbers to Steam's store, and the names of non-Steam games to Steam's store search and Wikipedia. For how rare each achievement is, only the Steam app number is sent to Steam's public stats. The update check asks GitHub for the latest release's version number, at most every few hours, and can be turned off in Settings > About. The optional one-time "whole library" and Steam Family imports use your own Steam Web API key only for those requests and never save it; no Steam sign-in, cookie or login token is ever used. Fetching a time to beat sends only the game's name to HowLongToBeat, and only when you click Fetch.

The interface runs under a strict content security policy: it runs only its own script, can't send data anywhere by itself (it only loads cover images and its fonts from Google Fonts), and links only open Steam, HowLongToBeat, Wikipedia and GitHub in your browser.

## Build it yourself

Needs the .NET 8 SDK.

```
dotnet publish src/PlayNext.csproj -c Release -r win-x64 --self-contained true -p:PublishSingleFile=true -p:IncludeNativeLibrariesForSelfExtract=true -p:IncludeAllContentForSelfExtract=true -p:EnableCompressionInSingleFile=true -o dist/build
```

The app is C# (WinForms) with the interface in `src/web/index.html` and `src/web/app.js`, shown through WebView2.
