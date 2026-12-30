using System.Diagnostics;
using System.Text.Json.Nodes;

// Non-Steam games: emulators, other launchers, anything with a shortcut or a program to start.
static class CustomGames
{
    public record Shortcut(string Name, string Path);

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
