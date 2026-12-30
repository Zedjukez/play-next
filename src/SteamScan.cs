using System.Text;
using System.Text.Json.Nodes;
using Microsoft.Win32;

// Reads the Steam library from Steam's own files on this PC. Read-only: nothing in the Steam folder is changed.
class SteamGame
{
    public string Appid { get; set; }
    public string Name { get; set; }
    public int Minutes { get; set; }
    public long Last { get; set; }      // unix ms, 0 = never
    public bool Installed { get; set; }
    public List<string> Tags { get; set; }
    public string Img { get; set; }
    public string Hero { get; set; }
    public string Desc { get; set; }
    public string Cover { get; set; }
    public int Pct { get; set; }
    public int Count { get; set; }
    public string Label { get; set; }
    public int Year { get; set; }
    public int? Mc { get; set; }
    public int Couch { get; set; }
    public bool Rpt { get; set; }
    public Achievements.Summary Ach { get; set; }   // null = no achievements
    public int Min2w { get; set; }      // minutes in the last two weeks, as Steam last noted it (0 = none)
    public string Family { get; set; }  // shared by this family member (from "From your Steam Family"), null = yours
    // Not in your full-library import, and not installed, in a collection or shared by family: Steam's playtime history
    // also lists free weekends and refunds, which Steam can't install, so Play next never suggests them. Only set when
    // there is an import to check against: nothing on this PC says what you own, so without one every game counts as yours.
    public bool Unsure { get; set; }
}

class SteamCollection
{
    public string Name { get; set; }
    public List<string> Apps { get; set; } = new();
}

class ScanResult
{
    public bool Ok { get; set; }
    public string Error { get; set; }
    public List<SteamGame> Games { get; set; } = new();
    public List<SteamCollection> Collections { get; set; } = new();
    [System.Text.Json.Serialization.JsonIgnore] public List<string> Missing { get; set; } = new();
    public int Pending { get; set; }       // games still waiting for store details
    public int McPending { get; set; }     // games still waiting for a Metacritic check
    public int Owned { get; set; }         // games in the last full-library import (0 = never imported)
    public long OwnedAt { get; set; }      // when that import ran, unix ms
    public List<FamilyInfo> Family { get; set; } = new(); // family members whose games were added
}

static class SteamScan
{
    public static string SteamPath()
    {
        var s = (Registry.GetValue(@"HKEY_CURRENT_USER\Software\Valve\Steam", "SteamPath", null) as string)?.Replace('/', '\\');
        return !string.IsNullOrEmpty(s) && Directory.Exists(s) ? s : Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFilesX86), "Steam");
    }

    public static ScanResult Run()
    {
        var res = new ScanResult();
        try
        {
            var steam = SteamPath();
            if (!Directory.Exists(steam)) { res.Error = "Couldn't find Steam on this PC."; return res; }

            // 1. Installed games from every library folder
            var installed = new Dictionary<string, (string name, long last)>();
            var libs = new List<string> { steam };
            var lf = Path.Combine(steam, "steamapps", "libraryfolders.vdf");
            if (File.Exists(lf))
                foreach (var v in Vdf.Parse(File.ReadAllText(lf)).Child("libraryfolders")?.Values ?? Enumerable.Empty<object>())
                    if (v is Vdf.Node n && n.Str("path") is string p) libs.Add(p.Replace("\\\\", "\\"));
            foreach (var lib in libs.Distinct(StringComparer.OrdinalIgnoreCase))
            {
                var sa = Path.Combine(lib, "steamapps");
                if (!Directory.Exists(sa)) continue;
                foreach (var f in Directory.GetFiles(sa, "appmanifest_*.acf"))
                {
                    try
                    {
                        var a = Vdf.Parse(File.ReadAllText(f)).Child("AppState");
                        var id = a?.Str("appid");
                        if (id == null) continue;
                        long.TryParse(a.Str("LastPlayed"), out var lp);
                        installed[id] = (a.Str("name"), lp * 1000);
                    }
                    catch { }
                }
            }

            // 2. The most recent Steam user's playtime and collections
            var played = new Dictionary<string, (int min, long last)>();
            var twoWeeks = new Dictionary<string, int>();
            var user = FindUserDir(steam);
            var hidden = new HashSet<string>();
            if (user != null)
            {
                var lc = Path.Combine(user, "config", "localconfig.vdf");
                if (File.Exists(lc))
                {
                    var apps = Vdf.Parse(File.ReadAllText(lc)).Child("UserLocalConfigStore")?.Child("Software")?.Child("Valve")?.Child("Steam")?.Child("apps");
                    if (apps != null)
                        foreach (var kv in apps)
                            if (kv.Value is Vdf.Node a)
                            {
                                int.TryParse(a.Str("Playtime"), out var min);
                                long.TryParse(a.Str("LastPlayed"), out var lp);
                                if (min > 0 || lp > 0) played[kv.Key] = (min, lp * 1000);
                                if (int.TryParse(a.Str("Playtime2wks"), out var w2) && w2 > 0) twoWeeks[kv.Key] = w2;
                            }
                }
                var cs = Path.Combine(user, "config", "cloudstorage", "cloud-storage-namespace-1.json");
                if (File.Exists(cs))
                {
                    try
                    {
                        foreach (var item in JsonNode.Parse(File.ReadAllText(cs)).AsArray())
                        {
                            var key = (string)item[0];
                            var o = item[1];
                            if (key == null || !key.StartsWith("user-collections.") || (bool?)o?["is_deleted"] == true) continue;
                            var val = JsonNode.Parse((string)o["value"] ?? "{}");
                            var added = val["added"]?.AsArray().Select(x => x?.ToString()).Where(x => x != null).ToList() ?? new();
                            var cid = (string)val["id"];
                            if (cid == "hidden") { foreach (var x in added) hidden.Add(x); continue; }
                            if (added.Count == 0) continue; // dynamic collections store filters, not games
                            res.Collections.Add(new SteamCollection { Name = (string)val["name"] ?? (cid == "favorite" ? "Favorites" : cid), Apps = added });
                        }
                    }
                    catch { }
                }
            }

            // 3. Games you own but never launched here, from a one-time "import full library" (owned.json)
            var owned = OwnedImport.Load();
            if (owned != null)
            {
                res.Owned = owned.Games.Count; res.OwnedAt = owned.Fetched;
                foreach (var o in owned.Games)
                {
                    // Steam's account-wide playtime also counts other PCs, so keep whichever is higher.
                    played.TryGetValue(o.Appid, out var pl0);
                    if (o.Minutes > pl0.min || o.Last > pl0.last) played[o.Appid] = (Math.Max(o.Minutes, pl0.min), Math.Max(o.Last, pl0.last));
                }
            }

            // 3b. Games family members own, from "From your Steam Family" (family.json). A game counts as shared
            // when it isn't one of yours: not in your own full-library import, or (without one) not installed or played here.
            var fam = FamilyImport.Load();
            var famOf = new Dictionary<string, (string who, string name)>();
            if (fam != null)
            {
                var mine = owned != null ? new HashSet<string>(owned.Games.Select(o => o.Appid)) : null;
                foreach (var mem in fam.Members)
                {
                    res.Family.Add(new FamilyInfo { SteamId = mem.SteamId, Name = mem.Name, Count = mem.Games.Count, At = mem.Fetched });
                    foreach (var g in mem.Games)
                        if (!famOf.ContainsKey(g.Appid) && (mine != null ? !mine.Contains(g.Appid) : !installed.ContainsKey(g.Appid) && !played.ContainsKey(g.Appid)))
                            famOf[g.Appid] = (mem.Name, g.Name);
                }
            }

            // 4. Names and types from Steam's app cache
            var wanted = new HashSet<string>(installed.Keys.Concat(played.Keys).Concat(res.Collections.SelectMany(c => c.Apps)).Concat(owned?.Games.Select(o => o.Appid) ?? Enumerable.Empty<string>()).Concat(famOf.Keys));
            var info = AppInfo.Read(Path.Combine(steam, "appcache", "appinfo.vdf"), wanted);
            var inColl = new HashSet<string>(res.Collections.SelectMany(c => c.Apps));
            var mineAll = owned != null ? new HashSet<string>(owned.Games.Select(o => o.Appid)) : null;
            var store = StoreCache.Load();
            var live = wanted.Where(id => !hidden.Contains(id)).ToList();
            res.Pending = live.Count(id => StoreCache.Stale(store.GetValueOrDefault(id)));
            res.McPending = live.Count(id => store.TryGetValue(id, out var s) && s.Type == "game" && !s.McDone);
            res.Missing = live.Where(id => StoreCache.Stale(store.GetValueOrDefault(id)) || (store.TryGetValue(id, out var s) && s.Type == "game" && !s.McDone)).ToList();

            foreach (var id in wanted)
            {
                if (hidden.Contains(id)) continue;
                info.TryGetValue(id, out var ai);
                store.TryGetValue(id, out var si);
                var type = si?.Type != null && si.Type != "unavailable" ? si.Type : ai.type;
                if (type != null && !type.Equals("game", StringComparison.OrdinalIgnoreCase)) continue;
                installed.TryGetValue(id, out var ins);
                played.TryGetValue(id, out var pl);
                var name = si?.Name ?? ai.name ?? ins.name ?? owned?.Games.FirstOrDefault(o => o.Appid == id)?.Name ?? famOf.GetValueOrDefault(id).name;
                if (string.IsNullOrWhiteSpace(name)) continue;
                res.Games.Add(new SteamGame
                {
                    Appid = id, Name = name.Trim(), Minutes = pl.min, Min2w = twoWeeks.GetValueOrDefault(id),
                    Last = Math.Max(pl.last, ins.last), Installed = installed.ContainsKey(id),
                    Tags = si?.Tags ?? new(), Img = si?.Img, Hero = si?.Hero, Desc = si?.Desc,
                    Cover = si?.Cover, Pct = si?.Pct ?? 0, Count = si?.Count ?? 0, Label = si?.Label, Year = si?.Year ?? 0, Mc = si?.Mc, Couch = si?.Couch ?? 0, Rpt = si?.Rpt ?? false,
                    Family = famOf.TryGetValue(id, out var fm) ? fm.who : null,
                    Unsure = mineAll != null && !mineAll.Contains(id) && !installed.ContainsKey(id) && !inColl.Contains(id) && !famOf.ContainsKey(id)
                });
            }
            // 5. Achievement progress, from Steam's stats files
            try
            {
                var ach = Achievements.Summaries(res.Games.Select(g => g.Appid));
                foreach (var g in res.Games) g.Ach = ach.GetValueOrDefault(g.Appid);
            }
            catch { }
            foreach (var c in res.Collections) c.Apps = c.Apps.Where(a => res.Games.Any(g => g.Appid == a)).ToList();
            res.Collections.RemoveAll(c => c.Apps.Count == 0);
            res.Games.Sort((a, b) => b.Last.CompareTo(a.Last));
            res.Ok = true;
        }
        catch (Exception ex) { res.Error = ex.Message; }
        return res;
    }

    // The most recent Steam user's 64-bit id, from Steam's login file.
    public static string SteamId64()
    {
        // 1. The account Steam is signed in to right now (set while Steam runs).
        try
        {
            if (Registry.GetValue(@"HKEY_CURRENT_USER\Software\Valve\Steam\ActiveProcess", "ActiveUser", null) is int au && au > 0)
                return ((ulong)(uint)au + 76561197960265728UL).ToString();
        }
        catch { }
        // 2. Otherwise the login marked most recent, or the one used last (newer Steam versions only keep a timestamp).
        try
        {
            var lu = Path.Combine(SteamPath(), "config", "loginusers.vdf");
            if (!File.Exists(lu)) return null;
            string best = null; long bestTs = -1;
            foreach (var kv in Vdf.Parse(File.ReadAllText(lu)).Child("users") ?? new Vdf.Node())
                if (kv.Value is Vdf.Node n && ulong.TryParse(kv.Key, out _))
                {
                    if (n.Str("MostRecent") == "1") return kv.Key;
                    long.TryParse(n.Str("Timestamp"), out var ts);
                    if (ts > bestTs) { bestTs = ts; best = kv.Key; }
                }
            return best;
        }
        catch { }
        return null;
    }

    public static string FindUserDir(string steam)
    {
        var ud = Path.Combine(steam, "userdata");
        if (!Directory.Exists(ud)) return null;
        // Same account as the full-library import uses, so playtime and owned games match up.
        if (ulong.TryParse(SteamId64(), out var me))
        {
            var mine = Path.Combine(ud, (me - 76561197960265728UL).ToString());
            if (File.Exists(Path.Combine(mine, "config", "localconfig.vdf"))) return mine;
        }
        try
        {
            var lu = Path.Combine(steam, "config", "loginusers.vdf");
            if (File.Exists(lu))
            {
                var users = Vdf.Parse(File.ReadAllText(lu)).Child("users");
                if (users != null)
                    foreach (var kv in users)
                        if (kv.Value is Vdf.Node n && n.Str("MostRecent") == "1" && ulong.TryParse(kv.Key, out var sid))
                        {
                            var dir = Path.Combine(ud, (sid - 76561197960265728UL).ToString());
                            if (Directory.Exists(dir)) return dir;
                        }
            }
        }
        catch { }
        return Directory.GetDirectories(ud)
            .Where(d => File.Exists(Path.Combine(d, "config", "localconfig.vdf")))
            .OrderByDescending(d => File.GetLastWriteTimeUtc(Path.Combine(d, "config", "localconfig.vdf")))
            .FirstOrDefault();
    }
}

// Text KeyValues (.vdf / .acf)
static class Vdf
{
    public class Node : Dictionary<string, object>
    {
        public Node() : base(StringComparer.OrdinalIgnoreCase) { }
        public Node Child(string k) => TryGetValue(k, out var v) ? v as Node : null;
        public string Str(string k) => TryGetValue(k, out var v) ? v as string : null;
    }

    public static Node Parse(string s)
    {
        int i = 0;
        return ReadNode(s, ref i);
    }

    static Node ReadNode(string s, ref int i)
    {
        var n = new Node();
        while (true)
        {
            var key = Token(s, ref i);
            if (key == null || key == "}") return n;
            var next = Token(s, ref i);
            if (next == "{") n[key] = ReadNode(s, ref i);
            else if (next == null) return n;
            else n[key] = next;
        }
    }

    static string Token(string s, ref int i)
    {
        while (i < s.Length)
        {
            char c = s[i];
            if (char.IsWhiteSpace(c)) { i++; continue; }
            if (c == '/' && i + 1 < s.Length && s[i + 1] == '/') { while (i < s.Length && s[i] != '\n') i++; continue; }
            if (c == '{' || c == '}') { i++; return c.ToString(); }
            if (c == '"')
            {
                var sb = new StringBuilder(); i++;
                while (i < s.Length && s[i] != '"')
                {
                    if (s[i] == '\\' && i + 1 < s.Length) { i++; sb.Append(s[i] switch { 'n' => '\n', 't' => '\t', _ => s[i] }); }
                    else sb.Append(s[i]);
                    i++;
                }
                i++;
                return sb.ToString();
            }
            int st = i;
            while (i < s.Length && !char.IsWhiteSpace(s[i]) && s[i] != '{' && s[i] != '}' && s[i] != '"') i++;
            return s.Substring(st, i - st);
        }
        return null;
    }
}

// Binary appinfo.vdf: only the name and type of the apps we ask for.
static class AppInfo
{
    public static Dictionary<string, (string name, string type)> Read(string path, HashSet<string> wanted)
    {
        var res = new Dictionary<string, (string, string)>();
        if (!File.Exists(path)) return res;
        try
        {
            using var fs = new FileStream(path, FileMode.Open, FileAccess.Read, FileShare.ReadWrite, 1 << 16);
            using var br = new BinaryReader(fs);
            uint magic = br.ReadUInt32();
            br.ReadUInt32(); // universe
            string[] table = null;
            int headerSkip;
            if (magic == 0x07564429)
            {
                long off = br.ReadInt64();
                long pos = fs.Position;
                fs.Position = off;
                uint cnt = br.ReadUInt32();
                table = new string[cnt];
                for (int k = 0; k < cnt; k++) table[k] = CStr(br);
                fs.Position = pos;
                headerSkip = 60;
            }
            else if (magic == 0x07564428) headerSkip = 60;
            else if (magic == 0x07564427) headerSkip = 40;
            else return res;

            while (fs.Position < fs.Length)
            {
                uint appid = br.ReadUInt32();
                if (appid == 0) break;
                uint size = br.ReadUInt32();
                long end = fs.Position + size;
                var id = appid.ToString();
                if (wanted.Contains(id))
                {
                    try
                    {
                        fs.Position += headerSkip;
                        var root = ReadMap(br, table);
                        var common = (root.GetValueOrDefault("appinfo") as Dictionary<string, object>)?.GetValueOrDefault("common") as Dictionary<string, object>;
                        if (common != null) res[id] = (common.GetValueOrDefault("name") as string, common.GetValueOrDefault("type") as string);
                    }
                    catch { }
                }
                fs.Position = end;
            }
        }
        catch { }
        return res;
    }

    static Dictionary<string, object> ReadMap(BinaryReader br, string[] table)
    {
        var d = new Dictionary<string, object>(StringComparer.OrdinalIgnoreCase);
        while (true)
        {
            byte t = br.ReadByte();
            if (t == 8 || t == 11) return d;
            string key = table != null ? table[br.ReadInt32()] : CStr(br);
            object v = t switch
            {
                0 => ReadMap(br, table),
                1 => CStr(br),
                2 => br.ReadInt32(),
                3 => br.ReadSingle(),
                4 => br.ReadInt32(),
                5 => WStr(br),
                6 => br.ReadInt32(),
                7 => br.ReadUInt64(),
                10 => br.ReadInt64(),
                _ => throw new InvalidDataException("unknown type " + t)
            };
            d[key] = v;
        }
    }

    static string CStr(BinaryReader br)
    {
        var bytes = new List<byte>();
        byte b;
        while ((b = br.ReadByte()) != 0) bytes.Add(b);
        return Encoding.UTF8.GetString(bytes.ToArray());
    }

    static string WStr(BinaryReader br)
    {
        var sb = new StringBuilder();
        char c;
        while ((c = (char)br.ReadUInt16()) != 0) sb.Append(c);
        return sb.ToString();
    }
}
