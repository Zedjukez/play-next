using System.Globalization;
using System.Text.Json.Nodes;

// Copies of your list (games.json, which also holds the diary and milestones) in Root\backups:
// one a day, the first time the list is saved that day, plus one just before an import or restore.
static class Backups
{
    const int Keep = 20;
    static readonly string[] Months = CultureInfo.InvariantCulture.DateTimeFormat.AbbreviatedMonthNames;

    public static string Dir(string root) => Path.Combine(root, "backups");

    public static void Daily(string root, string dataFile)
    {
        try
        {
            if (!File.Exists(dataFile)) return;
            var dir = Dir(root);
            Directory.CreateDirectory(dir);
            var file = Path.Combine(dir, "games-" + DateTime.Now.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture) + ".json");
            if (File.Exists(file)) return;
            File.Copy(dataFile, file);
            Prune(dir);
        }
        catch { }
    }

    public static void BeforeReplace(string root, string dataFile)
    {
        if (!File.Exists(dataFile)) return;
        var dir = Dir(root);
        Directory.CreateDirectory(dir);
        File.Copy(dataFile, Path.Combine(dir, "games-" + DateTime.Now.ToString("yyyy-MM-dd-HHmmss", CultureInfo.InvariantCulture) + "-before-import.json"), true);
        Prune(dir);
    }

    static void Prune(string dir)
    {
        foreach (var f in new DirectoryInfo(dir).GetFiles("games-*.json").OrderByDescending(f => f.Name, StringComparer.Ordinal).Skip(Keep))
            try { f.Delete(); } catch { }
    }

    // Newest first: the file name (used to restore it), a label, and how many games it holds.
    public static List<object> List(string root)
    {
        var res = new List<object>();
        var dir = Dir(root);
        if (!Directory.Exists(dir)) return res;
        foreach (var f in new DirectoryInfo(dir).GetFiles("games-*.json").OrderByDescending(f => f.Name, StringComparer.Ordinal))
        {
            int count = -1;
            try { if (JsonNode.Parse(File.ReadAllText(f.FullName)) is JsonArray a) count = a.Count; } catch { }
            var n = f.Name;
            var d = DateTime.TryParseExact(n.Substring(6, 10), "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out var dt) ? dt : f.LastWriteTime;
            var label = $"{d.Day} {Months[d.Month - 1]} {d.Year}" + (n.Contains("-before-import") ? $", {n.Substring(17, 2)}:{n.Substring(19, 2)} (just before an import)" : "");
            res.Add(new { file = n, label, count });
        }
        return res;
    }

    // Only a plain backup file name from List(), never a path.
    public static string PathOf(string root, string name)
    {
        if (string.IsNullOrEmpty(name) || name.Length > 64 || !name.StartsWith("games-") || !name.EndsWith(".json")
            || name.Any(c => !(char.IsLetterOrDigit(c) || c == '-' || c == '.'))) return null;
        var p = Path.Combine(Dir(root), name);
        return File.Exists(p) ? p : null;
    }

    // A list from an export file or a backup: either {games:[…], settings:{…}} or a plain games array.
    // Every game needs an id and a name, so a random JSON file is refused.
    public static (JsonArray games, JsonNode settings) Read(string path)
    {
        var info = new FileInfo(path);
        if (info.Length > 50_000_000) throw new InvalidDataException("That file is too big to be a Play next backup.");
        JsonNode n;
        try { n = JsonNode.Parse(File.ReadAllText(path)); } catch { throw new InvalidDataException("That file isn't a Play next backup (it isn't valid JSON)."); }
        var games = n as JsonArray ?? (n is JsonObject o0 ? o0["games"] as JsonArray : null);
        if (games == null) throw new InvalidDataException("That file has no Play next game list in it.");
        foreach (var g in games)
            if (g is not JsonObject o || o["id"] is not JsonValue || o["name"] is not JsonValue)
                throw new InvalidDataException("That file has a game list, but not one Play next can read.");
        return (games, n is JsonObject ? n["settings"] as JsonObject : null);
    }
}
