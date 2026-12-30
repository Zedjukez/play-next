using System.Text;
using System.Text.Json;
using System.Text.Json.Nodes;

// Achievements, read from Steam's own files on this PC (read-only):
//   appcache\stats\UserGameStatsSchema_<app>.bin        every achievement of a game (name, description, icon, hidden)
//   appcache\stats\UserGameStats_<account>_<app>.bin    which ones you unlocked, and when
//   userdata\<account>\config\librarycache\<app>.json   Steam's library page cache: progress bars and how rare each one is
// How many players have each achievement can also come from Steam's public, keyless global-percentages API
// (only the app number is sent).
static class Achievements
{
    public class Summary
    {
        public int Got { get; set; }
        public int Total { get; set; }
        public long Last { get; set; }   // newest unlock, unix ms
        public int Year { get; set; }    // unlocks this calendar year
    }

    public class Item
    {
        public string Id { get; set; }
        public string Name { get; set; }
        public string Desc { get; set; }
        public string Icon { get; set; }
        public bool Got { get; set; }
        public long At { get; set; }       // unix ms, 0 = locked
        public bool Hidden { get; set; }
        public double? Pct { get; set; }   // % of players who have it
        public double? Cur { get; set; }   // progress, for achievements with a counter
        public double? Max { get; set; }
    }

    class Schema { public List<(string stat, int bit, string id, string name, string desc, string icon, bool hidden)> List = new(); }

    static readonly object Lock = new();
    static readonly Dictionary<string, (DateTime t, Schema s)> Schemas = new();
    // Kept per game until Steam's files change, or the year does (Year counts this year's unlocks).
    static readonly Dictionary<string, (DateTime ts, DateTime tu, int y, Summary sum)> Sums = new();

    static string StatsDir => Path.Combine(SteamScan.SteamPath(), "appcache", "stats");
    static string Account()
    {
        var u = SteamScan.FindUserDir(SteamScan.SteamPath());
        return u == null ? null : Path.GetFileName(u);
    }

    // Got / total for every game that has achievements. Cached by file dates, so rescans stay quick.
    public static Dictionary<string, Summary> Summaries(IEnumerable<string> appids)
    {
        var res = new Dictionary<string, Summary>();
        var acct = Account();
        var dir = StatsDir;
        if (!Directory.Exists(dir)) return res;
        int year = DateTime.Now.Year;
        foreach (var app in appids)
        {
            try
            {
                var sf = Path.Combine(dir, $"UserGameStatsSchema_{app}.bin");
                if (!File.Exists(sf)) continue;
                var uf = acct == null ? null : Path.Combine(dir, $"UserGameStats_{acct}_{app}.bin");
                DateTime ts = File.GetLastWriteTimeUtc(sf), tu = uf != null && File.Exists(uf) ? File.GetLastWriteTimeUtc(uf) : DateTime.MinValue;
                lock (Lock) if (Sums.TryGetValue(app, out var c) && c.ts == ts && c.tu == tu && c.y == year) { if (c.sum != null) res[app] = c.sum; continue; }
                var schema = LoadSchema(app, sf, ts);
                Summary sum = null;
                if (schema.List.Count > 0)
                {
                    var (bits, times) = LoadUser(uf);
                    sum = new Summary { Total = schema.List.Count };
                    foreach (var a in schema.List)
                        if (Has(bits, a.stat, a.bit))
                        {
                            sum.Got++;
                            long at = times.TryGetValue((a.stat, a.bit), out var t) ? t * 1000L : 0;
                            if (at > sum.Last) sum.Last = at;
                            if (at > 0 && DateTimeOffset.FromUnixTimeMilliseconds(at).LocalDateTime.Year == year) sum.Year++;
                        }
                }
                lock (Lock) Sums[app] = (ts, tu, year, sum);
                if (sum != null) res[app] = sum;
            }
            catch { }
        }
        return res;
    }

    // Every achievement of one game, with what's unlocked, rarity and progress where Steam has it.
    public static List<Item> Detail(string app, Dictionary<string, double> global)
    {
        var dir = StatsDir;
        var sf = Path.Combine(dir, $"UserGameStatsSchema_{app}.bin");
        if (!File.Exists(sf)) return new();
        var schema = LoadSchema(app, sf, File.GetLastWriteTimeUtc(sf));
        var acct = Account();
        var (bits, times) = LoadUser(acct == null ? null : Path.Combine(dir, $"UserGameStats_{acct}_{app}.bin"));
        var lib = LibraryCache(app);
        var list = new List<Item>();
        foreach (var a in schema.List)
        {
            var it = new Item
            {
                Id = a.id, Name = a.name ?? a.id, Desc = a.desc ?? "", Hidden = a.hidden,
                Icon = a.icon == null ? null : $"https://shared.steamstatic.com/community_assets/images/apps/{app}/{a.icon}",
                Got = Has(bits, a.stat, a.bit),
            };
            if (it.Got && times.TryGetValue((a.stat, a.bit), out var t)) it.At = t * 1000L;
            if (lib.TryGetValue(a.id, out var l)) { it.Pct = l.pct; if (l.max > 0) { it.Cur = l.cur; it.Max = l.max; } }
            if (global != null && global.TryGetValue(a.id, out var gp)) it.Pct = gp;
            list.Add(it);
        }
        return list;
    }

    static bool Has(Dictionary<string, long> bits, string stat, int bit) => bits.TryGetValue(stat, out var v) && bit is >= 0 and < 64 && ((v >> bit) & 1) == 1;

    static Schema LoadSchema(string app, string file, DateTime t)
    {
        lock (Lock) if (Schemas.TryGetValue(app, out var c) && c.t == t) return c.s;
        var s = new Schema();
        var root = BinKv.Parse(File.ReadAllBytes(file));
        var game = root.Values.OfType<BinKv.Node>().FirstOrDefault();
        if (game?.Get("stats") is BinKv.Node stats)
            foreach (var (statId, sv) in stats)
                if (sv is BinKv.Node st && st.Get("bits") is BinKv.Node bitsNode)
                    foreach (var (bitKey, bv) in bitsNode)
                        if (bv is BinKv.Node b && int.TryParse(bitKey, out var bit))
                        {
                            var disp = b.Get("display") as BinKv.Node;
                            var hidden = disp?.Get("hidden") switch { int i => i != 0, string x => x == "1" || x.Equals("true", StringComparison.OrdinalIgnoreCase), _ => false };
                            s.List.Add((statId, bit, b.Get("name") as string ?? $"{statId}_{bit}", Text(disp?.Get("name")), Text(disp?.Get("desc")), disp?.Get("icon") as string, hidden));
                        }
        lock (Lock) { Schemas[app] = (t, s); if (Schemas.Count > 900) Schemas.Clear(); }
        return s;
    }

    // Display texts are either a plain string or one per language.
    static string Text(object o) => o switch
    {
        string s => s,
        BinKv.Node n => n.Get("english") as string ?? n.Values.OfType<string>().FirstOrDefault(v => !v.Contains("_NAME") && !v.Contains("_DESC")),
        _ => null,
    };

    static (Dictionary<string, long> bits, Dictionary<(string, int), long> times) LoadUser(string file)
    {
        var bits = new Dictionary<string, long>();
        var times = new Dictionary<(string, int), long>();
        if (file == null || !File.Exists(file)) return (bits, times);
        var root = BinKv.Parse(File.ReadAllBytes(file));
        var cache = root.Get("cache") as BinKv.Node ?? root;
        foreach (var (statId, sv) in cache)
            if (sv is BinKv.Node st)
            {
                bits[statId] = st.Get("data") switch { int i => (uint)i, long l => l, _ => 0 };
                if (st.Get("AchievementTimes") is BinKv.Node at)
                    foreach (var (k, v) in at)
                        if (int.TryParse(k, out var bit) && v is int ti) times[(statId, bit)] = (uint)ti;
            }
        return (bits, times);
    }

    // Rarity and progress from Steam's library page cache, keyed by achievement id.
    static Dictionary<string, (double? pct, double cur, double max)> LibraryCache(string app)
    {
        var res = new Dictionary<string, (double?, double, double)>();
        try
        {
            var u = SteamScan.FindUserDir(SteamScan.SteamPath());
            var f = u == null ? null : Path.Combine(u, "config", "librarycache", app + ".json");
            if (f == null || !File.Exists(f)) return res;
            foreach (var sec in JsonNode.Parse(File.ReadAllText(f)).AsArray())
            {
                var key = (string)sec?[0];
                if (key == "achievements")
                {
                    var d = sec[1]?["data"];
                    foreach (var vec in new[] { "vecHighlight", "vecUnachieved", "vecAchievedHidden" })
                        foreach (var a in d?[vec]?.AsArray() ?? new JsonArray())
                        {
                            var id = (string)a?["strID"];
                            if (id == null) continue;
                            res[id] = ((double?)a["flAchieved"], (double?)a["flCurrentProgress"] ?? 0, (double?)a["flMaxProgress"] ?? 0);
                        }
                }
                else if (key == "achievementmap" && sec[1]?["data"] is JsonValue mv && mv.TryGetValue<string>(out var ms))
                {
                    foreach (var appEntry in JsonNode.Parse(ms)?.AsArray() ?? new JsonArray())
                        foreach (var pair in appEntry?[1]?.AsArray() ?? new JsonArray())
                        {
                            var id = (string)pair?[0];
                            if (id != null && !res.ContainsKey(id)) res[id] = ((double?)pair[1]?["flAchieved"], 0, 0);
                        }
                }
            }
        }
        catch { }
        return res;
    }

    // ---- How many players have each achievement (Steam's public API, no key; only the app number is sent) ----
    static readonly HttpClient Http = new() { Timeout = TimeSpan.FromSeconds(15) };
    public static async Task<Dictionary<string, double>> Global(string app, string cacheDir)
    {
        var file = Path.Combine(cacheDir, app + ".json");
        try
        {
            if (File.Exists(file) && DateTime.UtcNow - File.GetLastWriteTimeUtc(file) < TimeSpan.FromDays(14))
                return JsonSerializer.Deserialize<Dictionary<string, double>>(File.ReadAllText(file));
        }
        catch { }
        try
        {
            var j = JsonNode.Parse(await Http.GetStringAsync($"https://api.steampowered.com/ISteamUserStats/GetGlobalAchievementPercentagesForApp/v2/?gameid={app}"));
            var d = new Dictionary<string, double>();
            foreach (var a in j?["achievementpercentages"]?["achievements"]?.AsArray() ?? new JsonArray())
            {
                var name = (string)a?["name"];
                var p = a?["percent"];
                if (name == null || p == null) continue;
                // Steam sends this as a number or as text, depending on the day.
                if (p is JsonValue v && (v.TryGetValue<double>(out var dv) || (v.TryGetValue<string>(out var sv) && double.TryParse(sv, System.Globalization.NumberStyles.Float, System.Globalization.CultureInfo.InvariantCulture, out dv))))
                    d[name] = Math.Round(dv, 1);
            }
            Directory.CreateDirectory(cacheDir);
            File.WriteAllText(file, JsonSerializer.Serialize(d));
            return d;
        }
        catch { return null; }
    }
}

// Steam's binary KeyValues (appcache files).
static class BinKv
{
    public class Node : Dictionary<string, object>
    {
        public Node() : base(StringComparer.OrdinalIgnoreCase) { }
        public object Get(string k) => TryGetValue(k, out var v) ? v : null;
    }

    public static Node Parse(byte[] b) { int i = 0; return Read(b, ref i, 0); }

    static Node Read(byte[] b, ref int i, int depth)
    {
        var n = new Node();
        if (depth > 32) throw new InvalidDataException("too deep");
        while (i < b.Length)
        {
            byte t = b[i++];
            if (t == 8 || t == 11) break;
            var name = CStr(b, ref i);
            switch (t)
            {
                case 0: n[name] = Read(b, ref i, depth + 1); break;
                case 1: n[name] = CStr(b, ref i); break;
                case 2: case 4: case 6: n[name] = BitConverter.ToInt32(b, i); i += 4; break;
                case 3: n[name] = BitConverter.ToSingle(b, i); i += 4; break;
                case 5:
                {
                    int s = i;
                    while (i + 1 < b.Length && (b[i] != 0 || b[i + 1] != 0)) i += 2;
                    n[name] = Encoding.Unicode.GetString(b, s, i - s); i += 2; break;
                }
                case 7: case 10: n[name] = BitConverter.ToInt64(b, i); i += 8; break;
                default: throw new InvalidDataException("unknown type " + t);
            }
        }
        return n;
    }

    static string CStr(byte[] b, ref int i)
    {
        int s = i;
        while (i < b.Length && b[i] != 0) i++;
        var str = Encoding.UTF8.GetString(b, s, i - s);
        i++;
        return str;
    }
}
