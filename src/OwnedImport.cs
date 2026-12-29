using System.Text.Json;
using System.Text.Json.Nodes;

// One-time "import my whole Steam library": asks Steam's Web API for every game the account owns.
// The API key is used for this single request only. It is never written to disk, logged or kept in memory
// afterwards; only the resulting list of games (app id, name, playtime) is saved, to owned.json.
class OwnedGame
{
    public string Appid { get; set; }
    public string Name { get; set; }
    public int Minutes { get; set; }
    public long Last { get; set; }   // unix ms
}

class OwnedList
{
    public string SteamId { get; set; }
    public long Fetched { get; set; } // unix ms
    public List<OwnedGame> Games { get; set; } = new();
}

static class OwnedImport
{
    static string FilePath => Path.Combine(MainForm.Root, "owned.json");

    // The saved list, if it belongs to the Steam user who is signed in on this PC now.
    public static OwnedList Load()
    {
        try
        {
            if (!File.Exists(FilePath)) return null;
            var o = JsonSerializer.Deserialize<OwnedList>(File.ReadAllText(FilePath));
            var me = SteamScan.SteamId64();
            return o != null && (me == null || o.SteamId == me) ? o : null;
        }
        catch { return null; }
    }

    public static async Task<(int count, string error)> Run(string key)
    {
        key = key?.Trim();
        if (string.IsNullOrEmpty(key) || key.Length != 32 || !key.All(Uri.IsHexDigit))
            return (0, "That doesn't look like a Steam Web API key. It's 32 letters and numbers.");
        var sid = SteamScan.SteamId64();
        if (sid == null) return (0, "Couldn't tell which Steam account is signed in on this PC.");
        try
        {
            using var http = new HttpClient { Timeout = TimeSpan.FromSeconds(30) };
            var url = "https://api.steampowered.com/IPlayerService/GetOwnedGames/v1/?key=" + Uri.EscapeDataString(key)
                    + "&steamid=" + sid + "&include_appinfo=true&include_played_free_games=true&skip_unvetted_apps=false";
            using var resp = await http.GetAsync(url);
            key = null; url = null;
            if ((int)resp.StatusCode is 401 or 403) return (0, "Steam didn't accept that key. Check that you copied all of it, or make a new one.");
            if (!resp.IsSuccessStatusCode) return (0, $"Steam answered with an error ({(int)resp.StatusCode}). Try again in a minute.");
            var games = JsonNode.Parse(await resp.Content.ReadAsStringAsync())?["response"]?["games"]?.AsArray();
            if (games == null || games.Count == 0)
                return (0, "Steam returned no games. Your profile's game details may be private: in Steam, open your profile, Edit Profile, Privacy Settings, and set Game details to Public.");
            var list = new OwnedList
            {
                SteamId = sid, Fetched = DateTimeOffset.UtcNow.ToUnixTimeMilliseconds(),
                Games = games.Select(g => new OwnedGame
                {
                    Appid = g?["appid"]?.ToString(), Name = (string)g?["name"],
                    Minutes = (int?)g?["playtime_forever"] ?? 0,
                    Last = ((long?)g?["rtime_last_played"] ?? 0) * 1000
                }).Where(g => !string.IsNullOrEmpty(g.Appid)).ToList()
            };
            File.WriteAllText(FilePath, JsonSerializer.Serialize(list));
            return (list.Games.Count, null);
        }
        catch (TaskCanceledException) { return (0, "Steam took too long to answer. Try again in a minute."); }
        catch (HttpRequestException) { return (0, "Couldn't reach Steam. Check your internet connection."); }
        catch (Exception) { return (0, "Something went wrong reading Steam's answer."); }
    }
}
