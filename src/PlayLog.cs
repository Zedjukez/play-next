using System.Globalization;
using System.Text.Json;
using System.Text.Json.Nodes;

// Playtime per day, for the weekly mirror. Steam only keeps a running total per game, so every scan
// compares each game's total with the one seen last time and books the difference on the day Steam
// says the game was last played. Kept in playlog.json; nothing leaves this PC.
static class PlayLog
{
    static readonly object Gate = new();
    const int KeepDays = 400;

    public sealed class Result
    {
        public long Since { get; set; }                                   // unix ms when tracking started
        public Dictionary<string, Dictionary<string, int>> Days { get; set; } = new();   // "yyyy-MM-dd" -> appid -> minutes
    }

    public static Result Update(string root, IEnumerable<SteamGame> games)
    {
        lock (Gate)
        {
            var file = Path.Combine(root, "playlog.json");
            JsonObject doc = null;
            try { if (File.Exists(file)) doc = JsonNode.Parse(File.ReadAllText(file)) as JsonObject; } catch { }
            doc ??= new JsonObject();
            var bas = doc["base"] as JsonObject ?? new JsonObject();
            var days = doc["days"] as JsonObject ?? new JsonObject();
            long since = (long?)doc["since"] ?? 0;
            bool first = since == 0, changed = first;
            if (first) since = DateTimeOffset.UtcNow.ToUnixTimeMilliseconds();

            foreach (var g in games)
            {
                if (string.IsNullOrEmpty(g.Appid)) continue;
                var b = bas[g.Appid] as JsonArray;
                int bMin = b != null ? (int?)b[0] ?? 0 : 0;
                long bLast = b != null ? (long?)b[1] ?? 0 : 0;
                if (b != null && g.Minutes == bMin && g.Last == bLast) continue;
                // Only count time that came with a newer "last played" date. A jump without one is
                // playtime from another PC showing up (for example after a full-library import).
                if (b != null && g.Minutes > bMin && g.Last > bLast)
                {
                    var day = DateTimeOffset.FromUnixTimeMilliseconds(g.Last).ToLocalTime().ToString("yyyy-MM-dd", CultureInfo.InvariantCulture);
                    var d = days[day] as JsonObject;
                    if (d == null) days[day] = d = new JsonObject();
                    d[g.Appid] = ((int?)d[g.Appid] ?? 0) + (g.Minutes - bMin);
                }
                bas[g.Appid] = new JsonArray(g.Minutes, g.Last);
                changed = true;
            }

            var cutoff = DateTime.Today.AddDays(-KeepDays).ToString("yyyy-MM-dd", CultureInfo.InvariantCulture);
            foreach (var k in days.Select(kv => kv.Key).Where(k => string.CompareOrdinal(k, cutoff) < 0).ToList()) { days.Remove(k); changed = true; }

            if (changed)
            {
                doc["since"] = since; doc["base"] = bas; doc["days"] = days;
                var tmp = file + ".tmp";
                File.WriteAllText(tmp, doc.ToJsonString());
                if (File.Exists(file)) File.Replace(tmp, file, null); else File.Move(tmp, file);
            }

            var res = new Result { Since = since };
            foreach (var kv in days)
                if (kv.Value is JsonObject o)
                    res.Days[kv.Key] = o.Where(x => x.Value != null).ToDictionary(x => x.Key, x => (int)x.Value);
            return res;
        }
    }
}
