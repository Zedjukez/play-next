using System.Net.Http.Headers;
using System.Text;
using System.Text.Json;
using System.Text.Json.Nodes;

// HowLongToBeat lookup, one game at a time and only when you click "Fetch" in a game's Progress tab.
// HowLongToBeat has no official API: this uses the same search its own website uses, so it can stop
// working when they change their site. Only the game's name is sent. The app says who it is
// (an honest User-Agent), and never signs in or sends cookies.
static class Hltb
{
    public class Hit
    {
        public int Id { get; set; }
        public string Name { get; set; }
        public int Year { get; set; }
        public double Main { get; set; }   // hours
        public double Plus { get; set; }   // main + extras, hours
        public double All { get; set; }    // completionist, hours
    }

    const string Site = "https://howlongtobeat.com";
    const string UA = "PlayNext (+https://github.com/Zedjukez/play-next)";
    static readonly HttpClient http = new() { Timeout = TimeSpan.FromSeconds(20) };
    static DateTime lastCall = DateTime.MinValue;

    public static async Task<(List<Hit> hits, string error)> Search(string name)
    {
        name = (name ?? "").Replace("™", "").Replace("®", "").Replace("©", "").Trim();
        if (name.Length == 0) return (null, "This game has no name to search for.");
        if (name.Length > 100) name = name[..100];
        // At most one search a second, to be gentle with their site.
        // The slot is claimed before waiting, so clicks made during a wait queue up a second apart.
        var now = DateTime.UtcNow;
        var at = lastCall.AddSeconds(1) > now ? lastCall.AddSeconds(1) : now;
        lastCall = at;
        if (at > now) await Task.Delay(at - now);
        try
        {
            // 1. A short-lived search token, the same way their website gets one.
            using var ini = new HttpRequestMessage(HttpMethod.Get, $"{Site}/api/search/site/init?t={DateTimeOffset.UtcNow.ToUnixTimeMilliseconds()}");
            Headers(ini);
            using var ir = await http.SendAsync(ini);
            if (!ir.IsSuccessStatusCode) return (null, Changed);
            var token = (string)TryParse(await ir.Content.ReadAsStringAsync())?["token"];
            if (string.IsNullOrEmpty(token)) return (null, Changed);

            // 2. The search itself.
            var body = new JsonObject
            {
                ["searchType"] = "games",
                ["searchTerms"] = new JsonArray(name.Split(' ', StringSplitOptions.RemoveEmptyEntries).Select(w => (JsonNode)w).ToArray()),
                ["searchPage"] = 1,
                ["size"] = 8,
                ["searchOptions"] = new JsonObject
                {
                    ["games"] = new JsonObject
                    {
                        ["userId"] = 0, ["platform"] = "", ["sortCategory"] = "popular", ["rangeCategory"] = "main",
                        ["rangeTime"] = new JsonObject { ["min"] = null, ["max"] = null },
                        ["gameplay"] = new JsonObject { ["perspective"] = "", ["flow"] = "", ["genre"] = "", ["difficulty"] = "" },
                        ["rangeYear"] = new JsonObject { ["min"] = "", ["max"] = "" },
                        ["modifier"] = ""
                    },
                    ["users"] = new JsonObject { ["sortCategory"] = "postcount" },
                    ["lists"] = new JsonObject { ["sortCategory"] = "follows" },
                    ["filter"] = "", ["sort"] = 0, ["randomizer"] = 0
                },
                ["useCache"] = true
            };
            using var req = new HttpRequestMessage(HttpMethod.Post, $"{Site}/api/search/site")
            {
                Content = new StringContent(body.ToJsonString(), Encoding.UTF8, "application/json")
            };
            Headers(req);
            req.Headers.Add("x-auth-token", token);
            using var sr = await http.SendAsync(req);
            if (!sr.IsSuccessStatusCode) return (null, Changed);
            var data = TryParse(await sr.Content.ReadAsStringAsync())?["data"]?.AsArray();
            if (data == null) return (null, Changed);
            double H(JsonNode n) => Math.Round(((double?)n ?? 0) / 3600.0, 1);
            var hits = data.Select(d => new Hit
            {
                Id = (int?)d?["game_id"] ?? 0,
                Name = (string)d?["game_name"] ?? "",
                Year = (int?)d?["release_world"] ?? 0,
                Main = H(d?["comp_main"]), Plus = H(d?["comp_plus"]), All = H(d?["comp_100"])
            }).Where(h => h.Id > 0 && h.Name.Length > 0).Take(6).ToList();
            return (hits, null);
        }
        catch (TaskCanceledException) { return (null, "HowLongToBeat took too long to answer. Try again in a minute."); }
        catch (HttpRequestException) { return (null, "Couldn't reach HowLongToBeat. Check your internet connection."); }
        catch (Exception) { return (null, Changed); }
    }

    const string Changed = "HowLongToBeat didn't answer the way Play next expects. They may have changed their site. Use the link to look it up instead.";

    static void Headers(HttpRequestMessage m)
    {
        m.Headers.UserAgent.ParseAdd(UA);
        m.Headers.Referrer = new Uri(Site + "/");
        m.Headers.Add("Origin", Site);
        m.Headers.Accept.Add(new MediaTypeWithQualityHeaderValue("application/json"));
    }

    static JsonNode TryParse(string s) { try { return JsonNode.Parse(s); } catch { return null; } }
}
