using System.Diagnostics;
using System.Text.Json.Nodes;

// Non-Steam games: emulators, other launchers, anything with a shortcut or a program to start.
static class CustomGames
{
    public record Shortcut(string Name, string Path, string Src = null);

    // Installed Epic Games, from the launcher's own manifest files (no sign-in: games you own but haven't
    // installed aren't on this PC, so they can't be found). They start through the Epic launcher: "epic:namespace:item:app".
    public static List<Shortcut> EpicGames()
    {
        var list = new List<Shortcut>();
        var dir = System.IO.Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.CommonApplicationData), "Epic", "EpicGamesLauncher", "Data", "Manifests");
        if (!Directory.Exists(dir)) return list;
        foreach (var f in Directory.EnumerateFiles(dir, "*.item"))
        {
            try
            {
                var j = JsonNode.Parse(File.ReadAllText(f));
                string app = (string)j?["AppName"], name = (string)j?["DisplayName"], ns = (string)j?["CatalogNamespace"], item = (string)j?["CatalogItemId"];
                var cats = j?["AppCategories"]?.AsArray().Select(x => (string)x).ToList() ?? new();
                if ((bool?)j?["bIsIncompleteInstall"] == true || !cats.Contains("games")) continue;
                if ((string)j?["MainGameAppName"] is string main && main.Length > 0 && main != app) continue; // DLC
                var link = "epic:" + string.Join(":", new[] { ns, item, app }.Where(s => !string.IsNullOrEmpty(s)));
                if (string.IsNullOrWhiteSpace(name) || !EpicOk(link)) continue;
                list.Add(new Shortcut(name.Trim(), link, "epic"));
            }
            catch { }
        }
        return list.OrderBy(s => s.Name, StringComparer.CurrentCultureIgnoreCase).ToList();
    }
    // Plain ids only, so a link from an imported list can't smuggle anything else into the launcher URL.
    static bool EpicOk(string link) => System.Text.RegularExpressions.Regex.IsMatch(link, @"^epic:[A-Za-z0-9._-]{1,100}(:[A-Za-z0-9._-]{1,100}){0,2}$");

    // "Ryujinx - Shortcut.lnk" -> "Ryujinx"
    public static string CleanName(string path)
    {
        var n = System.IO.Path.GetFileNameWithoutExtension(path);
        foreach (var tail in new[] { " - Shortcut", " - Snelkoppeling", " - Verknüpfung", " - Raccourci", " - kopie", " - Copy" })
            if (n.EndsWith(tail, StringComparison.OrdinalIgnoreCase)) n = n[..^tail.Length];
        return n.Trim();
    }

    // Shortcuts on your desktop and the shared (Public) desktop. Steam's own game shortcuts are left out,
    // because those games already come in through the Steam scan.
    public static List<Shortcut> DesktopShortcuts()
    {
        var list = new List<Shortcut>();
        var dirs = new[] { Environment.GetFolderPath(Environment.SpecialFolder.DesktopDirectory), Environment.GetFolderPath(Environment.SpecialFolder.CommonDesktopDirectory) };
        foreach (var d in dirs.Where(Directory.Exists).Distinct(StringComparer.OrdinalIgnoreCase))
            foreach (var f in Directory.EnumerateFiles(d))
            {
                var ext = System.IO.Path.GetExtension(f).ToLowerInvariant();
                if (ext is not (".lnk" or ".url" or ".exe")) continue;
                if (System.IO.Path.GetFileName(f).Equals("Play next.lnk", StringComparison.OrdinalIgnoreCase)) continue;
                if (ext == ".url")
                {
                    try { if (File.ReadAllText(f).Contains("steam://", StringComparison.OrdinalIgnoreCase)) continue; } catch { continue; }
                }
                list.Add(new Shortcut(CleanName(f), f));
            }
        return list.OrderBy(s => s.Name, StringComparer.CurrentCultureIgnoreCase).ToList();
    }

    public static string Run(string dataFile, string id)
    {
        if (string.IsNullOrEmpty(id)) return "Unknown game.";
        string path = null;
        try
        {
            if (JsonNode.Parse(File.ReadAllText(dataFile)) is JsonArray games)
                foreach (var g in games)
                    if ((string)g?["id"] == id) { path = (string)g["launch"]; break; }
        }
        catch { return "Couldn't read your game list."; }
        if (string.IsNullOrWhiteSpace(path)) return "This game has no program or shortcut to start yet. Open it and choose one.";
        if (path.StartsWith("epic:"))
        {
            if (!EpicOk(path)) return "That Epic Games link isn't valid. Add the game again from Add games.";
            try
            {
                Process.Start(new ProcessStartInfo("com.epicgames.launcher://apps/" + path[5..].Replace(":", "%3A") + "?action=launch&silent=true") { UseShellExecute = true });
                return null;
            }
            catch { return "Couldn't open the Epic Games Launcher. Is it installed?"; }
        }
        // Only files on this PC's own drives: never a network share (\\server\...), which an imported list could point at.
        if (path.StartsWith(@"\\") || path.StartsWith("//") || !System.IO.Path.IsPathFullyQualified(path) || new DriveInfo(System.IO.Path.GetPathRoot(path)).DriveType == DriveType.Network)
            return "Play next only starts programs on this PC's own drives. Open the game and choose its shortcut again.";
        if (!File.Exists(path)) return $"Couldn't find {System.IO.Path.GetFileName(path)} anymore. Open the game and choose its shortcut again.";
        try
        {
            Process.Start(new ProcessStartInfo(path) { UseShellExecute = true, WorkingDirectory = System.IO.Path.GetDirectoryName(path) });
            return null;
        }
        catch (Exception ex) { return "Windows couldn't start it: " + ex.Message; }
    }
}
