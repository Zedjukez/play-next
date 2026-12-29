using System.Text.Json.Nodes;

// Store details for each app (name, type, tags, artwork, Steam reviews, Metacritic score), fetched from
// Steam's public store API and kept in store.json so each game is looked up once. Only app ids are sent.
class StoreInfo
{
    public int V { get; set; }                // data version; older entries are fetched again
    public string Name { get; set; }
    public string Type { get; set; }          // "game", "other" or "unavailable"
    public List<string> Tags { get; set; } = new();
    public string Img { get; set; }           // header image on Steam's CDN
    public string Hero { get; set; }          // wide library artwork on Steam's CDN
    public string Cover { get; set; }         // tall 600x900 library cover on Steam's CDN
    public string Desc { get; set; }
    public int Pct { get; set; }              // % positive Steam reviews
    public int Count { get; set; }            // number of Steam reviews
    public string Label { get; set; }         // e.g. "Overwhelmingly Positive"
    public int Year { get; set; }
    public int? Mc { get; set; }              // Metacritic score, when the store lists one
    public bool McDone { get; set; }
    public int Couch { get; set; }            // 2 = split/shared-screen co-op, 1 = split/shared-screen multiplayer (maybe versus only), 0 = neither
    public bool Rpt { get; set; }             // Steam Remote Play Together
    public DateTime Fetched { get; set; }
}

static class StoreCache
{
    public const int Version = 3;   // 3: co-op categories
    static readonly string FilePath = Path.Combine(MainForm.Root, "store.json");
    static readonly object Lock = new();
    static readonly HttpClient Http = new() { Timeout = TimeSpan.FromSeconds(30) };
    const string Cdn = "https://shared.akamai.steamstatic.com/store_item_assets/";

    public static Dictionary<string, StoreInfo> Load()
    {
        lock (Lock)
        {
            try
            {
                if (File.Exists(FilePath))
                    return System.Text.Json.JsonSerializer.Deserialize<Dictionary<string, StoreInfo>>(File.ReadAllText(FilePath)) ?? new();
            }
            catch { }
            return new();
        }
    }

    static void Save(Dictionary<string, StoreInfo> d)
    {
        lock (Lock)
        {
            var tmp = FilePath + ".tmp";
            File.WriteAllText(tmp, System.Text.Json.JsonSerializer.Serialize(d));
            File.Move(tmp, FilePath, true);
        }
    }

    // Needs a (re)fetch: never fetched, older data version, or reviews older than 30 days.
    public static bool Stale(StoreInfo s) => s == null || s.V < Version || (s.Type == "game" && s.Fetched < DateTime.UtcNow.AddDays(-30));

    static Dictionary<int, string> tagNames;

    static async Task<Dictionary<int, string>> TagNames()
    {
        if (tagNames != null) return tagNames;
        var file = Path.Combine(MainForm.Root, "tags.json");
        try
        {
            if (!File.Exists(file) || File.GetLastWriteTimeUtc(file) < DateTime.UtcNow.AddDays(-30))
                File.WriteAllText(file, await Http.GetStringAsync("https://api.steampowered.com/IStoreService/GetTagList/v1/?language=english"));
            var d = new Dictionary<int, string>();
            foreach (var t in JsonNode.Parse(File.ReadAllText(file))["response"]["tags"].AsArray())
                d[(int)t["tagid"]] = (string)t["name"];
            return tagNames = d;
        }
        catch { return new(); }
    }

    public static async Task Resolve(List<string> ids, Func<Task> progress)
    {
        var names = await TagNames();
        var d = Load();
        var todo = ids.Where(id => uint.TryParse(id, out _) && Stale(d.GetValueOrDefault(id))).Distinct().ToList();
        for (int i = 0; i < todo.Count; i += 50)
        {
            var batch = todo.Skip(i).Take(50).ToList();
            var req = new JsonObject
            {
                ["ids"] = new JsonArray(batch.Select(id => (JsonNode)new JsonObject { ["appid"] = uint.Parse(id) }).ToArray()),
                ["context"] = new JsonObject { ["language"] = "english", ["country_code"] = "US" },
                ["data_request"] = new JsonObject
                {
                    ["include_tag_count"] = 8, ["include_assets"] = true, ["include_basic_info"] = true,
                    ["include_reviews"] = true, ["include_release"] = true
                }
            };
            JsonNode res = null;
            for (int attempt = 0; attempt < 3 && res == null; attempt++)
            {
                try
                {
                    var url = "https://api.steampowered.com/IStoreBrowseService/GetItems/v1/?input_json=" + Uri.EscapeDataString(req.ToJsonString());
                    res = JsonNode.Parse(await Http.GetStringAsync(url));
                }
                catch { await Task.Delay(3000 * (attempt + 1)); }
            }
            if (res == null) continue; // tried again on the next scan
            var seen = new HashSet<string>();
            foreach (var it in res["response"]?["store_items"]?.AsArray() ?? new JsonArray())
            {
                var id = it?["appid"]?.ToString() ?? it?["id"]?.ToString();
                if (id == null) continue;
                seen.Add(id);
                var old = d.GetValueOrDefault(id);
                if ((int?)it["success"] != 1) { d[id] = new StoreInfo { V = Version, Type = "unavailable", Fetched = DateTime.UtcNow, Name = old?.Name }; continue; }
                var fmt = (string)it["assets"]?["asset_url_format"];
                string asset(string key) { var f = (string)it["assets"]?[key]; return fmt != null && f != null ? Cdn + fmt.Replace("${FILENAME}", f) : null; }
                var rv = it["reviews"]?["summary_filtered"];
                // Steam category ids: 39 shared/split-screen co-op, 24 shared/split-screen, 37 shared/split-screen PvP, 44 Remote Play Together
                var cats = (it["categories"]?["supported_player_categoryids"]?.AsArray() ?? new JsonArray()).Select(c => (int)c).ToHashSet();
                var feats = (it["categories"]?["feature_categoryids"]?.AsArray() ?? new JsonArray()).Select(c => (int)c).ToHashSet();
                long rel = (long?)it["release"]?["original_steam_release_date"] ?? (long?)it["release"]?["steam_release_date"] ?? 0;
                d[id] = new StoreInfo
                {
                    V = Version,
                    Name = (string)it["name"],
                    Type = (int?)it["type"] == 0 ? "game" : "other",
                    Tags = (it["tagids"]?.AsArray() ?? new JsonArray()).Select(t => names.TryGetValue((int)t, out var n) ? n : null).Where(n => n != null).ToList(),
                    Img = asset("header"), Hero = asset("library_hero"), Cover = asset("library_capsule"),
                    Desc = (string)it["basic_info"]?["short_description"],
                    Pct = (int?)rv?["percent_positive"] ?? 0,
                    Count = (int?)rv?["review_count"] ?? 0,
                    Label = (string)rv?["review_score_label"],
                    Year = rel > 0 ? DateTimeOffset.FromUnixTimeSeconds(rel).Year : 0,
                    Mc = old?.Mc, McDone = old?.McDone ?? false,
                    Couch = cats.Contains(39) ? 2 : cats.Contains(24) || cats.Contains(37) ? 1 : 0,
                    Rpt = feats.Contains(44),
                    Fetched = DateTime.UtcNow
                };
            }
            foreach (var id in batch) if (!seen.Contains(id)) d[id] = new StoreInfo { V = Version, Type = "unavailable", Fetched = DateTime.UtcNow };
            Save(d);
            await Task.Delay(500);
        }
        if (todo.Count > 0) await progress();

        // Metacritic scores: one request per game, slowly (the store allows about 200 per 5 minutes).
        var mc = ids.Where(id => d.TryGetValue(id, out var s) && s.Type == "game" && !s.McDone).Distinct().ToList();
        int n = 0;
        foreach (var id in mc)
        {
            try
            {
                var resp = await Http.GetAsync($"https://store.steampowered.com/api/appdetails?appids={id}&filters=metacritic");
                if ((int)resp.StatusCode == 429 || (int)resp.StatusCode == 403) { await Task.Delay(65000); continue; }
                if (!resp.IsSuccessStatusCode) continue;
                var j = JsonNode.Parse(await resp.Content.ReadAsStringAsync())?[id];
                // "data" is an empty array when the game has no Metacritic score
                d[id].Mc = j?["data"] is JsonObject data ? (int?)data["metacritic"]?["score"] : null;
                d[id].McDone = true;
            }
            catch { }
            if (++n % 10 == 0) { Save(d); await progress(); }
            await Task.Delay(1500);
        }
        if (mc.Count > 0) { Save(d); await progress(); }
    }
}
