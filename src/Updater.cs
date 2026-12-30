using System.Diagnostics;
using System.IO.Compression;
using System.Security.Cryptography;
using System.Text.Json.Nodes;

// Updates the downloadable app from its GitHub releases.
// The only request is to GitHub, for the latest release's version number and download;
// nothing about you or your library is sent.
static class Updater
{
    const string Repo = "Zedjukez/play-next";
    const string Feed = "https://api.github.com/repos/" + Repo + "/releases/latest";
    const string DownloadPrefix = "https://github.com/" + Repo + "/releases/download/";
    const string Asset = "PlayNext-win64.zip";

    // Test runs can point the check at a local copy of a release instead of GitHub.
    static readonly string TestFeed = string.IsNullOrEmpty(Environment.GetEnvironmentVariable("PLAYNEXT_TEST")) ? null
        : Environment.GetEnvironmentVariable("PLAYNEXT_UPDATE_FEED") is { Length: > 0 } f ? f : null;

    static readonly HttpClient Http = new(new HttpClientHandler { AllowAutoRedirect = true }) { Timeout = TimeSpan.FromMinutes(10) };
    static Updater()
    {
        Http.DefaultRequestHeaders.UserAgent.ParseAdd("PlayNext/" + Text(Current));
        Http.DefaultRequestHeaders.Accept.ParseAdd("application/vnd.github+json");
    }

    public record Release(Version Version, string Tag, string Page, string Url, string Sha256, long Size);

    public static Version Current => Norm(typeof(Updater).Assembly.GetName().Version ?? new Version(0, 0));
    public static string Text(Version v) => v.Build > 0 ? $"{v.Major}.{v.Minor}.{v.Build}" : $"{v.Major}.{v.Minor}";

    // Only the single-file app people download can replace itself. A build that runs from a
    // folder of DLLs (a developer's copy) is updated by whoever builds it.
    // (The single-file app has no PlayNext.dll beside its exe; a developer build does.)
    public static bool CanUpdate => Environment.ProcessPath is { } exe
        && Path.GetFileName(exe).Equals("PlayNext.exe", StringComparison.OrdinalIgnoreCase)
        && !File.Exists(Path.Combine(Path.GetDirectoryName(exe), "PlayNext.dll"));

    // When this copy was built: the newest of the app file and its page files (a page-only fix leaves the dll alone). Shown in Settings, About.
    public static long Built
    {
        get
        {
            try
            {
                var f = typeof(Updater).Assembly.Location is { Length: > 0 } l ? l : Environment.ProcessPath;
                var t = File.GetLastWriteTimeUtc(f);
                var web = Path.Combine(AppContext.BaseDirectory, "web");
                if (Directory.Exists(web))
                    foreach (var w in Directory.EnumerateFiles(web)) { var x = File.GetLastWriteTimeUtc(w); if (x > t) t = x; }
                return new DateTimeOffset(t).ToUnixTimeMilliseconds();
            }
            catch { return 0; }
        }
    }

    static Version Norm(Version v) => new(v.Major, Math.Max(v.Minor, 0), Math.Max(v.Build, 0));
    static bool TryVersion(string tag, out Version v)
    {
        v = null;
        if (tag == null) return false;
        var t = tag.Trim().TrimStart('v', 'V');
        if (!Version.TryParse(t.Contains('.') ? t : t + ".0", out var p)) return false;
        v = Norm(p);
        return true;
    }

    public static async Task<Release> Latest()
    {
        var j = JsonNode.Parse(await Http.GetStringAsync(TestFeed ?? Feed));
        var tag = (string)j?["tag_name"];
        if (!TryVersion(tag, out var v)) throw new Exception("GitHub sent a version number Play next doesn't understand.");
        var page = (string)j["html_url"] ?? $"https://github.com/{Repo}/releases/latest";
        if (!page.StartsWith("https://github.com/" + Repo + "/")) page = $"https://github.com/{Repo}/releases/latest";
        var a = (j["assets"] as JsonArray)?.FirstOrDefault(x => (string)x?["name"] == Asset);
        string url = (string)a?["browser_download_url"], digest = (string)a?["digest"];
        // Only download from this repository's own releases, and only when GitHub gives a checksum to verify it with.
        if (url != null && TestFeed == null && !url.StartsWith(DownloadPrefix)) url = null;
        var sha = digest != null && digest.StartsWith("sha256:") ? digest[7..].ToLowerInvariant() : null;
        if (sha == null || sha.Length != 64) url = null;
        return new Release(v, tag, page, url, sha, (long?)a?["size"] ?? 0);
    }

    // Downloads the release, checks it, and puts the new PlayNext.exe in place of this one.
    // The running exe is renamed to PlayNext.exe.old (Windows allows that), and removed on the next start.
    public static async Task<string> Apply(Release r, Action<int> progress)
    {
        if (!CanUpdate) throw new Exception("This copy of Play next can't update itself.");
        if (r?.Url == null) throw new Exception("This release can't be installed from inside the app.");
        var exe = Environment.ProcessPath;
        var zip = Path.Combine(Path.GetTempPath(), "PlayNext-update-" + r.Version + ".zip");
        try
        {
            using (var res = await Http.GetAsync(r.Url, HttpCompletionOption.ResponseHeadersRead))
            {
                res.EnsureSuccessStatusCode();
                long total = res.Content.Headers.ContentLength ?? r.Size, done = 0;
                await using var src = await res.Content.ReadAsStreamAsync();
                await using var dst = File.Create(zip);
                var buf = new byte[1 << 16];
                int n, last = -1;
                while ((n = await src.ReadAsync(buf)) > 0)
                {
                    await dst.WriteAsync(buf.AsMemory(0, n));
                    done += n;
                    if (total > 0) { int pct = (int)(done * 100 / total); if (pct != last) { last = pct; progress?.Invoke(pct); } }
                }
            }
            string hash;
            await using (var f = File.OpenRead(zip)) hash = Convert.ToHexString(await SHA256.HashDataAsync(f)).ToLowerInvariant();
            if (hash != r.Sha256) throw new Exception("The download didn't match GitHub's checksum, so it wasn't used.");

            var fresh = exe + ".new";
            using (var z = ZipFile.OpenRead(zip))
            {
                var e = z.Entries.FirstOrDefault(x => x.Name.Equals("PlayNext.exe", StringComparison.OrdinalIgnoreCase))
                    ?? throw new Exception("The download doesn't contain PlayNext.exe.");
                e.ExtractToFile(fresh, true);
            }
            await using (var f = File.OpenRead(fresh))
                if (f.Length < 1_000_000 || f.ReadByte() != 'M' || f.ReadByte() != 'Z') { f.Close(); File.Delete(fresh); throw new Exception("The downloaded app looks damaged, so it wasn't used."); }

            var old = exe + ".old";
            try { File.Delete(old); } catch { }
            File.Move(exe, old);
            try { File.Move(fresh, exe); }
            catch { File.Move(old, exe); throw; }
            return exe;
        }
        catch (UnauthorizedAccessException)
        {
            throw new Exception("Windows didn't let Play next replace itself in " + Path.GetDirectoryName(exe) + ".");
        }
        finally { try { File.Delete(zip); } catch { } }
    }

    // Starts the new version. It waits for this one to close first (see Main).
    public static void Restart(string exe) =>
        Process.Start(new ProcessStartInfo(exe) { UseShellExecute = false, WorkingDirectory = Path.GetDirectoryName(exe), ArgumentList = { "--after", Environment.ProcessId.ToString() } });

    // On start: wait for the version that launched this one to close, then remove its leftover exe.
    public static void AfterStart(string[] args)
    {
        var i = Array.IndexOf(args, "--after");
        if (i >= 0 && i + 1 < args.Length && int.TryParse(args[i + 1], out var pid))
            try { using var p = Process.GetProcessById(pid); p.WaitForExit(20000); } catch { }
        var exe = Environment.ProcessPath;
        if (exe == null) return;
        foreach (var leftover in new[] { exe + ".old", exe + ".new" })
            for (int t = 0; t < 5 && File.Exists(leftover); t++)
                try { File.Delete(leftover); } catch { Thread.Sleep(400); }
    }
}
