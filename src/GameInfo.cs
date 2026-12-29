using System.Globalization;
using System.Text;
using System.Text.Json.Nodes;
using System.Text.RegularExpressions;

// Game info for non-Steam games (emulated games, other launchers). Looked up by the game's name on
// Steam's store (many games are sold there too) and on Wikipedia + Wikidata (everything else, like
// Nintendo games). Only the game's name is sent. The result is saved with the game in your list.
static class GameInfo
{
    static readonly HttpClient Http = MakeClient();
    static HttpClient MakeClient()
    {
        var h = new HttpClient { Timeout = TimeSpan.FromSeconds(20) };
        // Wikipedia asks API clients to name themselves.
        h.DefaultRequestHeaders.UserAgent.ParseAdd("PlayNext/1.0 (personal game library app)");
        return h;
    }

    public static Action<string> Log; // set only in test runs

    // Requests go one at a time with a small gap, as Wikipedia asks. On "too many requests" it waits
    // as long as the site says (up to 15 s) and tries once more; other blips get one quick retry.
    static readonly SemaphoreSlim Gate = new(1, 1);
    static async Task<string> Get(string url)
    {
        await Gate.WaitAsync();
        try
        {
            for (int attempt = 0; ; attempt++)
            {
                HttpResponseMessage r = null;
                try { r = await Http.GetAsync(url); }
                catch when (attempt == 0) { await Task.Delay(1500); continue; }
                using (r)
                {
                    if (r.IsSuccessStatusCode) { var s = await r.Content.ReadAsStringAsync(); await Task.Delay(250); return s; }
                    if (attempt > 0 || ((int)r.StatusCode != 429 && (int)r.StatusCode < 500)) r.EnsureSuccessStatusCode();
                    var wait = r.Headers.RetryAfter?.Delta ?? TimeSpan.FromSeconds(5);
                    await Task.Delay(wait > TimeSpan.FromSeconds(15) ? TimeSpan.FromSeconds(15) : wait);
                }
            }
        }
        finally { Gate.Release(); }
    }
    public record Candidate(string Src, string Ref, string Name, string Img, string Note);

    // "The Legend of Zelda: Ocarina of Time" and "Legend of Zelda - Ocarina of Time" -> "legendofzeldaocarinaoftime"
    public static string Norm(string s)
    {
        if (string.IsNullOrEmpty(s)) return "";
        var d = s.Normalize(NormalizationForm.FormD);
        var sb = new StringBuilder();
        foreach (var ch in d)
            if (CharUnicodeInfo.GetUnicodeCategory(ch) != UnicodeCategory.NonSpacingMark && char.IsLetterOrDigit(ch)) sb.Append(char.ToLowerInvariant(ch));
        var n = sb.ToString();
        if (n.StartsWith("the")) n = n[3..];
        return n.Replace("™", "").Replace("®", "");
    }

    public static async Task<List<Candidate>> Search(string name)
    {
        var list = new List<Candidate>();
        if (string.IsNullOrWhiteSpace(name)) return list;
        var steam = SearchSteam(name);
        var wiki = SearchWiki(name);
        Exception wikiErr = null;
        try { list.AddRange(await wiki); } catch (Exception ex) { wikiErr = ex; Log?.Invoke("search " + name + ": " + ex.Message); }
        try { list.AddRange(await steam); } catch (Exception ex) { Log?.Invoke("steam search " + name + ": " + ex.Message); }
        // Nothing at all and Wikipedia couldn't be reached: say so instead of "nothing found".
        if (list.Count == 0 && wikiErr != null) throw wikiErr;
        return list;
    }

    static async Task<List<Candidate>> SearchSteam(string name)
    {
        var j = JsonNode.Parse(await Get("https://store.steampowered.com/api/storesearch/?l=english&cc=US&term=" + Uri.EscapeDataString(name)));
        return (j?["items"]?.AsArray() ?? new JsonArray()).Where(i => (string)i?["type"] == "app").Take(5)
            .Select(i => new Candidate("steam", i["id"]!.ToString(), (string)i["name"], (string)i["tiny_image"], "Steam store")).ToList();
    }

    static async Task<List<Candidate>> SearchWiki(string name)
    {
        var q = name + " hastemplate:\"Infobox video game\"";
        var j = JsonNode.Parse(await Get("https://en.wikipedia.org/w/api.php?action=query&format=json&list=search&srnamespace=0&srlimit=5&srprop=snippet&srsearch=" + Uri.EscapeDataString(q)));
        return (j?["query"]?["search"]?.AsArray() ?? new JsonArray())
            .Select(i => new Candidate("wiki", (string)i["title"], (string)i["title"], null, "Wikipedia")).ToList();
    }

    // Picks a match on its own only when the name is (nearly) the same, so a launcher or tool on
    // your desktop doesn't get some random game's info.
    public static async Task<JsonObject> Auto(string name)
    {
        var want = Norm(name);
        if (want.Length < 2) return null;
        // If Wikipedia can't be reached this throws, so the game is tried again next time instead of
        // being marked as "nothing found".
        var c = new List<Candidate>();
        var steam = SearchSteam(name);
        c.AddRange(await SearchWiki(name));
        try { c.AddRange(await steam); } catch { }
        bool close(Candidate x) { var n = Norm(Regex.Replace(x.Name ?? "", @"\s*\((?:video )?game\)$", "", RegexOptions.IgnoreCase)); return n == want || (n.Length > 4 && want.Length > 4 && (n.StartsWith(want) || want.StartsWith(n)) && Math.Abs(n.Length - want.Length) <= 8); }
        var pick = c.FirstOrDefault(x => x.Src == "steam" && Norm(x.Name) == want)
                ?? c.FirstOrDefault(x => x.Src == "wiki" && close(x))
                ?? c.FirstOrDefault(x => x.Src == "steam" && close(x));
        return pick == null ? null : await Fetch(pick.Src, pick.Ref);
    }

    public static async Task<JsonObject> Fetch(string src, string reference)
    {
        if (src == "steam" && uint.TryParse(reference, out _))
        {
            await StoreCache.Resolve(new List<string> { reference }, () => Task.CompletedTask);
            var s = StoreCache.Load().GetValueOrDefault(reference);
            if (s == null || s.Type == "unavailable") return null;
            return new JsonObject
            {
                ["src"] = "steam", ["ref"] = reference, ["name"] = s.Name, ["url"] = "https://store.steampowered.com/app/" + reference,
                ["tags"] = new JsonArray(s.Tags.Select(t => (JsonNode)t).ToArray()), ["desc"] = s.Desc, ["year"] = s.Year,
                ["cover"] = s.Cover, ["hero"] = s.Hero, ["img"] = s.Img, ["pct"] = s.Pct, ["count"] = s.Count, ["label"] = s.Label,
                ["mc"] = s.Mc, ["couch"] = s.Couch, ["rpt"] = s.Rpt, ["at"] = DateTimeOffset.UtcNow.ToUnixTimeMilliseconds(),
            };
        }
        if (src == "wiki" && !string.IsNullOrWhiteSpace(reference)) return await FetchWiki(reference);
        return null;
    }

    static async Task<JsonObject> FetchWiki(string title)
    {
        var url = "https://en.wikipedia.org/w/api.php?action=query&format=json&redirects=1&prop=extracts|pageimages|pageprops|info"
                + "&exintro=1&explaintext=1&piprop=thumbnail|original&pithumbsize=600&pilicense=any&ppprop=wikibase_item&inprop=url&titles=" + Uri.EscapeDataString(title);
        var j = JsonNode.Parse(await Get(url));
        var page = j?["query"]?["pages"]?.AsObject().Select(p => p.Value).FirstOrDefault();
        if (page == null || page["missing"] != null) return null;
        var o = new JsonObject
        {
            ["src"] = "wiki", ["ref"] = (string)page["title"], ["name"] = (string)page["title"], ["url"] = (string)page["fullurl"],
            ["desc"] = Short((string)page["extract"]),
            ["at"] = DateTimeOffset.UtcNow.ToUnixTimeMilliseconds(),
        };
        var img = (string)page["thumbnail"]?["source"] ?? (string)page["original"]?["source"];
        if (img != null) { o["cover"] = img; o["hero"] = img; o["img"] = img; }

        // Wikidata: genres, game modes, release year and the Metacritic score.
        var qid = (string)page["pageprops"]?["wikibase_item"];
        if (qid != null && Regex.IsMatch(qid, @"^Q\d+$"))
        {
            try
            {
                var ent = JsonNode.Parse(await Get($"https://www.wikidata.org/w/api.php?action=wbgetentities&format=json&props=claims&ids={qid}"))?["entities"]?[qid]?["claims"];
                List<string> ids(string p) => (ent?[p]?.AsArray() ?? new JsonArray()).Select(c => (string)c?["mainsnak"]?["datavalue"]?["value"]?["id"]).Where(x => x != null).ToList();
                var genres = ids("P136");
                var modes = ids("P404");
                var year = (ent?["P577"]?.AsArray() ?? new JsonArray()).Select(c => (string)c?["mainsnak"]?["datavalue"]?["value"]?["time"])
                    .Select(t => t != null && t.Length > 5 && int.TryParse(t.Substring(1, 4), out var y) ? y : 0).Where(y => y > 0).DefaultIfEmpty(0).Min();
                // Review scores, each with the outlet that gave it (P447 "review score by")
                var scores = new List<(string by, string val)>();
                foreach (var c in ent?["P444"]?.AsArray() ?? new JsonArray())
                {
                    var v = (string)c?["mainsnak"]?["datavalue"]?["value"];
                    var by = c?["qualifiers"]?["P447"]?.AsArray().Select(q => (string)q?["datavalue"]?["value"]?["id"]).FirstOrDefault();
                    if (v != null && by != null) scores.Add((by, v));
                }
                var need = genres.Concat(modes).Concat(scores.Select(s => s.by)).Distinct().Take(50).ToList();
                var labels = new Dictionary<string, string>();
                if (need.Count > 0)
                {
                    // Names like "Metacritic" are often only stored as a language-neutral ("mul") label.
                    var lj = JsonNode.Parse(await Get("https://www.wikidata.org/w/api.php?action=wbgetentities&format=json&props=labels&languages=en%7Cmul&ids=" + string.Join("%7C", need)));
                    foreach (var id in need)
                    {
                        var ls = lj?["entities"]?[id]?["labels"];
                        var l = (string)ls?["en"]?["value"] ?? (string)ls?["mul"]?["value"];
                        if (l != null) labels[id] = l;
                    }
                }
                var tags = new List<string>();
                foreach (var g in genres) if (labels.TryGetValue(g, out var l)) { var t = Tag(l); if (t != null && !tags.Contains(t)) tags.Add(t); }
                foreach (var m in modes)
                    if (labels.TryGetValue(m, out var l))
                    {
                        l = l.ToLowerInvariant();
                        if (l.Contains("co-op") || l.Contains("cooperative")) { if (!tags.Contains("Co-op")) tags.Add("Co-op"); }
                        else if (l.Contains("multiplayer") && !tags.Contains("Multiplayer")) tags.Add("Multiplayer");
                        else if (l.Contains("single-player") && !tags.Contains("Singleplayer")) tags.Add("Singleplayer");
                    }
                o["tags"] = new JsonArray(tags.Select(t => (JsonNode)t).ToArray());
                if (year > 0) o["year"] = year;
                var mc = scores.Where(s => labels.TryGetValue(s.by, out var l) && l.Equals("Metacritic", StringComparison.OrdinalIgnoreCase))
                    .Select(s => Regex.Match(s.val, @"^\s*(\d{1,3})\s*(?:/\s*100)?\s*$")).Where(m => m.Success).Select(m => int.Parse(m.Groups[1].Value)).Where(v => v > 0 && v <= 100).DefaultIfEmpty(0).Max();
                if (mc > 0) o["mc"] = mc;
            }
            catch (Exception ex) { Log?.Invoke(title + ": " + ex); }
        }
        return o;
    }

    // First few sentences of the article's intro.
    static string Short(string s)
    {
        if (string.IsNullOrWhiteSpace(s)) return null;
        s = Regex.Replace(s.Split('\n')[0], @"\s+", " ").Trim();
        if (s.Length <= 600) return s;
        var cut = s.LastIndexOf(". ", 600, StringComparison.Ordinal);
        return cut > 200 ? s[..(cut + 1)] : s[..600] + "…";
    }

    // Wikidata genre names -> the Steam-style tags the app sorts by.
    static readonly Dictionary<string, string> Map = new(StringComparer.OrdinalIgnoreCase)
    {
        ["action-adventure game"] = "Action-Adventure", ["action game"] = "Action", ["adventure game"] = "Adventure",
        ["role-playing video game"] = "RPG", ["Japanese role-playing game"] = "JRPG", ["action role-playing game"] = "Action RPG",
        ["tactical role-playing game"] = "Strategy RPG", ["life simulation game"] = "Life Sim", ["social simulation game"] = "Life Sim",
        ["simulation video game"] = "Simulation", ["construction and management simulation"] = "Building", ["city-building game"] = "City Builder",
        ["platform game"] = "Platformer", ["puzzle video game"] = "Puzzle", ["puzzle-platform game"] = "Puzzle Platformer",
        ["fighting game"] = "Fighting", ["racing video game"] = "Racing", ["kart racing game"] = "Racing", ["sports video game"] = "Sports",
        ["strategy video game"] = "Strategy", ["real-time strategy"] = "RTS", ["turn-based strategy"] = "Turn-Based Strategy",
        ["metroidvania"] = "Metroidvania", ["roguelike"] = "Roguelike", ["roguelite"] = "Roguelite", ["survival game"] = "Survival",
        ["rhythm game"] = "Rhythm", ["music video game"] = "Rhythm", ["visual novel"] = "Visual Novel", ["party video game"] = "Party Game",
        ["sandbox game"] = "Sandbox", ["open world"] = "Open World", ["stealth game"] = "Stealth", ["hack and slash"] = "Hack and Slash",
        ["beat 'em up"] = "Beat 'em up", ["shoot 'em up"] = "Shoot 'Em Up", ["first-person shooter"] = "FPS", ["third-person shooter"] = "Third-Person Shooter",
        ["survival horror"] = "Survival Horror", ["farming simulation game"] = "Farming Sim", ["monster-taming game"] = "Creature Collector",
        ["dating sim"] = "Dating Sim", ["card game"] = "Card Game", ["digital collectible card game"] = "Card Battler",
    };
    static string Tag(string label)
    {
        if (Map.TryGetValue(label, out var t)) return t;
        var s = Regex.Replace(label, @"\s*(video )?game$", "", RegexOptions.IgnoreCase).Trim();
        return s.Length is < 2 or > 30 ? null : char.ToUpperInvariant(s[0]) + s[1..];
    }
}
