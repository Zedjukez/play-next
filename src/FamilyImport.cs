using System.Text.Json;
using System.Text.Json.Nodes;
using System.Text.RegularExpressions;

// "From your Steam Family": the games a family member owns, through Steam's public Web API.
// Uses only a Web API key and their public profile, the same way as the one-time import of your own library.
// The key is used for these requests only and never stored. No sign-in, cookie or login token is ever used:
// Steam's own family-library endpoint needs those, so Play next doesn't use it.
class FamilyMember
{
    public string SteamId { get; set; }
    public string Name { get; set; }
    public long Fetched { get; set; } // unix ms
    public List<OwnedGame> Games { get; set; } = new();
}

class FamilyList
{
    public string ForUser { get; set; } // the Steam account on this PC these were added for
    public List<FamilyMember> Members { get; set; } = new();
}

class FamilyInfo
{
    public string SteamId { get; set; }
    public string Name { get; set; }
    public int Count { get; set; }
    public long At { get; set; }
}

static class FamilyImport
{
    static string FilePath => Path.Combine(MainForm.Root, "family.json");

    public static FamilyList Load()
    {
        try
        {
            if (!File.Exists(FilePath)) return null;
            var f = JsonSerializer.Deserialize<FamilyList>(File.ReadAllText(FilePath));
            var me = SteamScan.SteamId64();
            return f != null && (me == null || f.ForUser == null || f.ForUser == me) ? f : null;
        }
        catch { return null; }
    }

    static void Save(FamilyList f) => File.WriteAllText(FilePath, JsonSerializer.Serialize(f));

    public static List<FamilyInfo> Summary() =>
        Load()?.Members.Select(m => new FamilyInfo { SteamId = m.SteamId, Name = m.Name, Count = m.Games.Count, At = m.Fetched }).ToList() ?? new();

    public static void Remove(string steamId)
    {
        var f = Load();
        if (f == null) return;
        f.Members.RemoveAll(m => m.SteamId == steamId);
        Save(f);
    }

    // A profile link (steamcommunity.com/profiles/7656… or /id/name), a bare 17-digit SteamID, or a custom URL name.
    static (string id, string vanity) Parse(string who)
    {
        who = (who ?? "").Trim().TrimEnd('/');
        var m = Regex.Match(who, @"steamcommunity\.com/profiles/(\d{17})", RegexOptions.IgnoreCase);
        if (m.Success) return (m.Groups[1].Value, null);
        m = Regex.Match(who, @"steamcommunity\.com/id/([A-Za-z0-9_-]{2,32})", RegexOptions.IgnoreCase);
        if (m.Success) return (null, m.Groups[1].Value);
        if (Regex.IsMatch(who, @"^7656\d{13}$")) return (who, null);
        if (Regex.IsMatch(who, @"^[A-Za-z0-9_-]{2,32}$")) return (null, who);
        return (null, null);
    }

    public static async Task<(string name, int count, string error)> Run(string key, string who)
    {
        key = key?.Trim();
        if (string.IsNullOrEmpty(key) || key.Length != 32 || !key.All(Uri.IsHexDigit))
            return (null, 0, "That doesn't look like a Steam Web API key. It's 32 letters and numbers.");
        var (sid, vanity) = Parse(who);
        if (sid == null && vanity == null)
            return (null, 0, "Paste a link to their Steam profile, like steamcommunity.com/id/name or steamcommunity.com/profiles/7656…");
        var me = SteamScan.SteamId64();
        try
        {
            using var http = new HttpClient { Timeout = TimeSpan.FromSeconds(30) };
            async Task<JsonNode> Get(string url)
            {
                using var resp = await http.GetAsync(url);
                if ((int)resp.StatusCode is 401 or 403) throw new UnauthorizedAccessException();
                resp.EnsureSuccessStatusCode();
                return JsonNode.Parse(await resp.Content.ReadAsStringAsync());
            }
            var k = Uri.EscapeDataString(key);
            if (sid == null)
            {
                var r = (await Get($"https://api.steampowered.com/ISteamUser/ResolveVanityURL/v1/?key={k}&vanityurl={Uri.EscapeDataString(vanity)}"))?["response"];
                sid = (int?)r?["success"] == 1 ? (string)r?["steamid"] : null;
                if (sid == null) return (null, 0, "Steam doesn't know that profile. Check the link: open their profile in Steam, right-click the page and copy its address.");
            }
            if (sid == me) return (null, 0, "That's your own profile. Use \"Import your whole Steam library\" for your own games.");
            var p = (await Get($"https://api.steampowered.com/ISteamUser/GetPlayerSummaries/v2/?key={k}&steamids={sid}"))?["response"]?["players"]?.AsArray().FirstOrDefault();
            var name = ((string)p?["personaname"])?.Trim();
            if (string.IsNullOrEmpty(name)) name = "Family member";
            var games = (await Get($"https://api.steampowered.com/IPlayerService/GetOwnedGames/v1/?key={k}&steamid={sid}&include_appinfo=true&include_played_free_games=false&skip_unvetted_apps=false"))?["response"]?["games"]?.AsArray();
            key = null; k = null;
            if (games == null || games.Count == 0)
                return (null, 0, $"Steam returned no games for {name}. Their game details are probably private: they can set Game details to Public under Edit Profile, Privacy Settings in Steam.");
            var mem = new FamilyMember
            {
                SteamId = sid, Name = name, Fetched = DateTimeOffset.UtcNow.ToUnixTimeMilliseconds(),
                Games = games.Select(g => new OwnedGame { Appid = g?["appid"]?.ToString(), Name = (string)g?["name"] })
                             .Where(g => !string.IsNullOrEmpty(g.Appid)).ToList()
            };
            var f = Load() ?? new FamilyList();
            f.ForUser ??= me;
            f.Members.RemoveAll(x => x.SteamId == sid);
            f.Members.Add(mem);
            Save(f);
            return (name, mem.Games.Count, null);
        }
        catch (UnauthorizedAccessException) { return (null, 0, "Steam didn't accept that key. Check that you copied all of it, or make a new one."); }
        catch (TaskCanceledException) { return (null, 0, "Steam took too long to answer. Try again in a minute."); }
        catch (HttpRequestException) { return (null, 0, "Couldn't reach Steam. Check your internet connection."); }
        catch (Exception) { return (null, 0, "Something went wrong reading Steam's answer."); }
    }
}
