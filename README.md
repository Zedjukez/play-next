# Play next

**Decide what to play tonight.** A small Windows app for a big game backlog.

Instead of scrolling through hundreds of games, you keep four "now playing" slots, one per mood:

- **Long-haul**: the story game or JRPG you're making real progress in
- **Variety**: something in between, like a shorter adventure, puzzle or cozy game
- **Burst**: a quick run (roguelikes, arcade games)
- **Duo**: a game for the two of you on the couch

Tell it how much time and energy you have and it picks one for tonight.

## Features

- **Steam import**: reads your games, playtime and collections from Steam on your PC and sorts them into slots by their Steam tags
- **Ratings**: Steam reviews and Metacritic, summed up as Masterpiece, Acclaimed, Well liked or Divisive
- **Couch co-op**: finds games with split or shared-screen co-op, and Spin can pick one for the two of you
- **Non-Steam games**: add emulators and other launchers from your desktop shortcuts. Play starts them, and covers, descriptions and review scores are looked up on the Steam store or Wikipedia
- **Library**: grid or list, filters for slot type, Steam or other games, and installed or not, plus search, sorting and Spin
- **Tag filters**: type part of a tag in the search and pick it to make a chip; add more chips to narrow it down
- **Achievements**: your Steam achievement progress, read from Steam on your PC (no key needed): completion bars on every cover, the easiest ones left, recent unlocks, and a "going for" star that shows on the slot card
- **Fits tonight**: your time, energy and who's playing also rank your whole library, with the best five under tonight's pick and a library filter for everything that fits
- **Themes**: Night, Glass, Aero, Y2K Desktop, Phantom, Arcade, or your own background
- **Updates**: when a new release is out, one click downloads it, checks it against GitHub's checksum and restarts the app (Settings > About)
- Mouse back and forward buttons, undo for every change, and a built-in Guide & FAQ

## Download

Get **PlayNext-win64.zip** from the [latest release](../../releases/latest). Unzip it and run `Install.cmd`, or just start `PlayNext.exe`.

Windows may say "Windows protected your PC", because the app isn't signed. Click **More info → Run anyway**.

Needs Windows 10 or 11 (64-bit). It uses the Microsoft Edge WebView2 Runtime, which most PCs already have. If yours doesn't, the app offers to open Microsoft's download page.

## Privacy

Your game list stays on your PC, in `%LOCALAPPDATA%\PlayNext`. To look up game info, the app sends Steam app numbers to Steam's store, and the names of non-Steam games to Steam's store search and Wikipedia. For how rare each achievement is, only the Steam app number is sent to Steam's public stats. The update check asks GitHub for the latest release's version number, at most once a day, and can be turned off in Settings > About. The optional one-time "whole library" import uses your own Steam Web API key for one request and never saves it.

## Build it yourself

Needs the .NET 8 SDK.

```
dotnet publish src/PlayNext.csproj -c Release -r win-x64 --self-contained true -p:PublishSingleFile=true -p:IncludeNativeLibrariesForSelfExtract=true -p:IncludeAllContentForSelfExtract=true -p:EnableCompressionInSingleFile=true -o dist/build
```

The app is C# (WinForms) with the interface in `src/web/index.html`, shown through WebView2.
