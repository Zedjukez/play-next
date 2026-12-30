using System.Diagnostics;
using System.Runtime.InteropServices;
using System.Text.Json;
using System.Text.Json.Nodes;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

static class Program
{
    [DllImport("user32.dll")] static extern bool SetForegroundWindow(IntPtr h);
    [DllImport("user32.dll")] static extern bool ShowWindow(IntPtr h, int n);

    [STAThread]
    static void Main(string[] args)
    {
        if (args.Contains("--scan"))
        {
            // Diagnostic: write what the Steam scan finds to scan.json and exit.
            Directory.CreateDirectory(MainForm.Root);
            var scan1 = SteamScan.Run();
            if (scan1.Pending > 0) StoreCache.Resolve(scan1.Missing, () => Task.CompletedTask).GetAwaiter().GetResult();
            File.WriteAllText(Path.Combine(MainForm.Root, "scan.json"), JsonSerializer.Serialize(SteamScan.Run(), new JsonSerializerOptions { WriteIndented = true }));
            return;
        }
        if (args.Contains("--ach"))
        {
            // Diagnostic: write the achievement summary of every game Steam has stats for to ach.json, and exit.
            Directory.CreateDirectory(MainForm.Root);
            var ids = Directory.GetFiles(Path.Combine(SteamScan.SteamPath(), "appcache", "stats"), "UserGameStatsSchema_*.bin").Select(f => Path.GetFileNameWithoutExtension(f)[20..]);
            var sw = Stopwatch.StartNew();
            var sums = Achievements.Summaries(ids);
            var ms1 = sw.ElapsedMilliseconds; sw.Restart();
            Achievements.Summaries(ids);
            File.WriteAllText(Path.Combine(MainForm.Root, "ach.json"), JsonSerializer.Serialize(new { firstMs = ms1, cachedMs = sw.ElapsedMilliseconds, sums }, new JsonSerializerOptions { WriteIndented = true }));
            return;
        }
        // "Try it as a new user": a separate, empty Play next in Root\trial, wiped each time it starts.
        // Your real list, settings and backups are never opened. Steam is still read, so the first-run screens show your own games.
        MainForm.Trial = args.Contains("--trial");
        // After an update: wait for the old version to close, then tidy up its leftover exe.
        if (!MainForm.Trial) Updater.AfterStart(args);
        using var mx = new Mutex(true, MainForm.Trial ? "PlayNext.Trial" : "PlayNext.SingleInstance", out bool first);
        if (!first && string.IsNullOrEmpty(Environment.GetEnvironmentVariable("PLAYNEXT_TEST")))
        {
            // Already running: bring the existing window to the front instead.
            var me = Process.GetCurrentProcess();
            if (!MainForm.Trial) foreach (var p in Process.GetProcessesByName(me.ProcessName))
                if (p.Id != me.Id && p.MainWindowHandle != IntPtr.Zero) { ShowWindow(p.MainWindowHandle, 9); SetForegroundWindow(p.MainWindowHandle); }
            return;
        }
        // Wiped only after the check above, so a second trial never deletes the files of one that is open.
        if (MainForm.Trial)
        {
            var real = MainForm.BaseRoot;
            var trial = Path.Combine(real, "trial");
            try { if (Directory.Exists(trial)) Directory.Delete(trial, true); } catch { }
            Directory.CreateDirectory(trial);
            // Steam store details and tags are a shared cache, not your data: copying them saves re-downloading everything.
            foreach (var f in new[] { "store.json", "tags.json" })
                try { if (File.Exists(Path.Combine(real, f))) File.Copy(Path.Combine(real, f), Path.Combine(trial, f), true); } catch { }
        }
        Application.SetHighDpiMode(HighDpiMode.PerMonitorV2);
        Application.EnableVisualStyles();
        Application.SetCompatibleTextRenderingDefault(false);
        Application.Run(new MainForm());
    }
}

class MainForm : Form
{
    // PLAYNEXT_ROOT points test runs at a copy of the data, so they never touch the real list.
    public static readonly string BaseRoot = Environment.GetEnvironmentVariable("PLAYNEXT_ROOT") is { Length: > 0 } r ? r
        : Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "PlayNext");
    // A trial run (--trial) keeps everything in BaseRoot\trial instead.
    public static bool Trial;
    public static string Root => Trial ? Path.Combine(BaseRoot, "trial") : BaseRoot;
    static string DataFile => Path.Combine(Root, "games.json");
    static string WindowFile => Path.Combine(Root, "window.json");
    static string SettingsFile => Path.Combine(Root, "settings.json");
    static string BgDir => Path.Combine(Root, "backgrounds");
    static string CoverDir => Path.Combine(Root, "covers");
    static bool SafeId(string s) => !string.IsNullOrEmpty(s) && s.Length <= 40 && s.All(ch => char.IsLetterOrDigit(ch) || ch == '-');
    static readonly JsonSerializerOptions Json = new() { PropertyNamingPolicy = JsonNamingPolicy.CamelCase };

    volatile bool resolving;
    Updater.Release latest; bool updating;
    readonly WebView2 web =new() { Dock = DockStyle.Fill, DefaultBackgroundColor = Color.FromArgb(14, 16, 22) };

    // ---- Borderless window: the page draws its own title bar ----
    [DllImport("user32.dll")] static extern bool ReleaseCapture();
    [DllImport("user32.dll")] static extern IntPtr SendMessage(IntPtr h, int msg, IntPtr w, IntPtr l);
    [DllImport("user32.dll")] static extern int GetSystemMetricsForDpi(int i, uint dpi);
    [DllImport("user32.dll")] static extern uint GetDpiForWindow(IntPtr h);
    [DllImport("user32.dll")] static extern bool IsZoomed(IntPtr h);
    [DllImport("user32.dll")] static extern bool IsIconic(IntPtr h);
    [DllImport("user32.dll")] static extern bool SetWindowPos(IntPtr h, IntPtr after, int x, int y, int cx, int cy, uint f);
    [StructLayout(LayoutKind.Sequential)] struct RECT { public int L, T, R, B; }
    const int WM_NCCALCSIZE = 0x83, WM_NCLBUTTONDOWN = 0xA1;

    // Test runs (PLAYNEXT_TEST set) open behind other windows without taking focus,
    // so screenshots can be taken without interrupting whatever is on screen.
    static readonly bool TestRun = !string.IsNullOrEmpty(Environment.GetEnvironmentVariable("PLAYNEXT_TEST"));
    protected override bool ShowWithoutActivation => TestRun;
    protected override void OnShown(EventArgs e)
    {
        base.OnShown(e);
        if (TestRun) SetWindowPos(Handle, (IntPtr)1, 0, 0, 0, 0, 0x0010 | 0x0002 | 0x0001); // HWND_BOTTOM, no activate/move/size
    }

    protected override void OnHandleCreated(EventArgs e)
    {
        base.OnHandleCreated(e);
        // Recalculate the frame so the caption goes away right from the start.
        SetWindowPos(Handle, IntPtr.Zero, 0, 0, 0, 0, 0x0020 | 0x0002 | 0x0001 | 0x0004);
    }

    protected override void WndProc(ref Message m)
    {
        if (m.Msg == WM_NCCALCSIZE && m.WParam != IntPtr.Zero)
        {
            // Drop the caption but keep Windows' own (invisible) resize borders and shadow
            // on the left, right and bottom. Maximized: fill the monitor's work area exactly.
            // Always work relative to the rectangle Windows proposes. (Snapping the client area
            // to the monitor's work area broke minimize/restore: mid-transition the client area
            // could end up outside the window, so it didn't draw when you alt-tabbed back.)
            var r = Marshal.PtrToStructure<RECT>(m.LParam);
            uint dpi = GetDpiForWindow(Handle);
            int pad = GetSystemMetricsForDpi(92, dpi);
            int fx = GetSystemMetricsForDpi(32, dpi) + pad, fy = GetSystemMetricsForDpi(33, dpi) + pad;
            if (IsIconic(Handle)) { /* minimized: leave it as Windows proposes */ }
            else if (IsZoomed(Handle)) { r.L += fx; r.T += fy; r.R -= fx; r.B -= fy; } // maximized windows hang over the screen edge by the frame size
            else { r.L += fx; r.R -= fx; r.B -= fy; }
            Marshal.StructureToPtr(r, m.LParam, false);
            m.Result = IntPtr.Zero;
            return;
        }
        base.WndProc(ref m);
    }

    // Hand a mouse press on the page's title bar or top edge to Windows (move or resize).
    void NcPress(int hit)
    {
        if (MouseButtons != MouseButtons.Left) return;
        ReleaseCapture();
        web.Capture = false;
        SendMessage(Handle, WM_NCLBUTTONDOWN, (IntPtr)hit, IntPtr.Zero);
    }

    public MainForm()
    {
        Text = Trial ? "Play next (trial)" : "Play next";
        Width = 1200; Height = 860; MinimumSize = new Size(420, 500);
        StartPosition = FormStartPosition.CenterScreen;
        BackColor = Color.FromArgb(14, 16, 22);
        Resize += (_, _) => { try { if (web.CoreWebView2 != null) Reply(new { type = "win", max = WindowState == FormWindowState.Maximized }); } catch { } };
        try
        {
            using var s = typeof(MainForm).Assembly.GetManifestResourceStream("PlayNext.playnext.ico");
            if (s != null) Icon = new Icon(s);
        }
        catch { }
        RestoreBounds_();
        Controls.Add(web);
        Load += async (_, _) =>
        {
            try { await Init(); }
            catch (WebView2RuntimeNotFoundException)
            {
                // Windows 10/11 usually has this already; on PCs that don't, point to Microsoft's free installer.
                var r = MessageBox.Show(this, "Play next needs the Microsoft Edge WebView2 Runtime, a free part of Windows that isn't on this PC yet.\n\nOpen Microsoft's download page now? Install it, then start Play next again.",
                    "Play next", MessageBoxButtons.YesNo, MessageBoxIcon.Information);
                if (r == DialogResult.Yes) Open("https://go.microsoft.com/fwlink/p/?LinkId=2124703");
                Close();
            }
        };
        FormClosing += (_, _) => { if (!TestRun && !Trial) SaveBounds(); };
    }

    void RestoreBounds_()
    {
        try
        {
            if (Trial || !File.Exists(WindowFile)) return;
            var b = JsonNode.Parse(File.ReadAllText(WindowFile));
            var r = new Rectangle((int)b["x"], (int)b["y"], (int)b["w"], (int)b["h"]);
            if (Screen.AllScreens.Any(sc => sc.WorkingArea.IntersectsWith(r)))
            {
                StartPosition = FormStartPosition.Manual; Bounds = r;
                if ((bool?)b["max"] == true && !TestRun) WindowState = FormWindowState.Maximized;
            }
        }
        catch { }
    }

    void SaveBounds()
    {
        try
        {
            var r = WindowState == FormWindowState.Normal ? Bounds : RestoreBounds;
            File.WriteAllText(WindowFile, JsonSerializer.Serialize(new { x = r.X, y = r.Y, w = r.Width, h = r.Height, max = WindowState == FormWindowState.Maximized }));
        }
        catch { }
    }

    async Task Init()
    {
        Directory.CreateDirectory(Root);
        if (TestRun) GameInfo.Log = s => { try { File.AppendAllText(Path.Combine(Root, "info-errors.log"), s + "\n"); } catch { } };
        // Turn off Chromium's "window is hidden" detection: with a borderless window it could
        // decide the page was covered and stop drawing it after alt-tab or minimize.
        var opts = new CoreWebView2EnvironmentOptions("--disable-features=CalculateNativeWinOcclusion");
        var env = await CoreWebView2Environment.CreateAsync(null, Path.Combine(Root, "webview"), opts);
        await web.EnsureCoreWebView2Async(env);
        var c = web.CoreWebView2;
        c.SetVirtualHostNameToFolderMapping("playnext.test", Path.Combine(AppContext.BaseDirectory, "web"), CoreWebView2HostResourceAccessKind.Deny);
        // Steam's own cached artwork, so thumbnails show instantly and offline
        var art = Path.Combine(SteamScan.SteamPath(), "appcache", "librarycache");
        if (Directory.Exists(art)) c.SetVirtualHostNameToFolderMapping("steamart.test", art, CoreWebView2HostResourceAccessKind.Allow);
        // Your own theme backgrounds
        Directory.CreateDirectory(BgDir);
        c.SetVirtualHostNameToFolderMapping("bg.test", BgDir, CoreWebView2HostResourceAccessKind.Allow);
        // Cover images you chose for non-Steam games
        Directory.CreateDirectory(CoverDir);
        c.SetVirtualHostNameToFolderMapping("covers.test", CoverDir, CoreWebView2HostResourceAccessKind.Allow);
        Activated += (_, _) => { try { Reply(new { type = "activated" }); } catch { } };
        c.Settings.IsStatusBarEnabled = false;
        c.Settings.AreDevToolsEnabled = false;
        c.Settings.IsZoomControlEnabled = true;
        // Nothing typed in the page is remembered by the browser part (API keys included).
        c.Settings.IsPasswordAutosaveEnabled = false;
        c.Settings.IsGeneralAutofillEnabled = false;
        // Lets the page mark its title bar with CSS app-region: drag (native move, snap, double-click).
        try { c.Settings.IsNonClientRegionSupportEnabled = true; } catch { }
        c.WebMessageReceived += OnMessage;
        c.NewWindowRequested += (_, a) => { a.Handled = true; OpenLink(a.Uri); };
        // No frames: the page never uses them, so none can load.
        c.FrameNavigationStarting += (_, a) => a.Cancel = true;
        c.NavigationStarting += (_, a) =>
        {
            if (!a.Uri.StartsWith("https://playnext.test/")) { a.Cancel = true; OpenLink(a.Uri); }
        };
        // Testing aid: a script given in PLAYNEXT_TEST runs once the page has loaded.
        var test = Environment.GetEnvironmentVariable("PLAYNEXT_TEST");
        if (!string.IsNullOrEmpty(test)) c.NavigationCompleted += async (_, _) => { await Task.Delay(4000); await c.ExecuteScriptAsync(test); };
        c.Navigate("https://playnext.test/index.html");
    }

    // Links clicked in the page open in your browser, but only to the sites the app itself links to.
    static readonly string[] LinkHosts = { "steampowered.com", "steamcommunity.com", "howlongtobeat.com", "wikipedia.org", "github.com" };
    static void OpenLink(string uri)
    {
        if (Uri.TryCreate(uri, UriKind.Absolute, out var u) && u.Scheme == "https"
            && LinkHosts.Any(h => u.Host.Equals(h, StringComparison.OrdinalIgnoreCase) || u.Host.EndsWith("." + h, StringComparison.OrdinalIgnoreCase)))
            Open(u.AbsoluteUri);
    }

    static void Open(string uri)
    {
        if (uri.StartsWith("https://") || uri.StartsWith("steam://"))
            try { Process.Start(new ProcessStartInfo(uri) { UseShellExecute = true }); } catch { }
    }

    void Reply(object o) => web.CoreWebView2.PostWebMessageAsJson(JsonSerializer.Serialize(o, Json));

    async void OnMessage(object sender, CoreWebView2WebMessageReceivedEventArgs e)
    {
        // Only the app's own page may ask for anything.
        if (!e.Source.StartsWith("https://playnext.test/")) return;
        JsonNode m;
        try { m = JsonNode.Parse(e.WebMessageAsJson); } catch { return; }
        string type = (string)m?["type"];
        try
        {
            switch (type)
            {
                case "load":
                    Backups.Daily(Root, DataFile);
                    var text = File.Exists(DataFile) ? File.ReadAllText(DataFile) : "[]";
                    JsonNode games;
                    try { games = JsonNode.Parse(text); } catch { games = new JsonArray(); }
                    JsonNode settings = null;
                    try { if (File.Exists(SettingsFile)) settings = JsonNode.Parse(File.ReadAllText(SettingsFile)); } catch { }
                    Reply(new { type = "loaded", games, settings, dataFile = DataFile, trial = Trial, app = new { version = Updater.Text(Updater.Current), canUpdate = Updater.CanUpdate && !Trial, dev = !Updater.CanUpdate, built = Updater.Built } });
                    break;
                case "ach":
                {
                    // One game's full achievement list. Only the app number goes to Steam, for how rare each one is.
                    var app = (string)m["appid"];
                    if (string.IsNullOrEmpty(app) || !app.All(char.IsDigit)) break;
                    var global = (bool?)m["noNet"] == true ? null : await Achievements.Global(app, Path.Combine(Root, "achglobal"));
                    var list = await Task.Run(() => Achievements.Detail(app, global));
                    Reply(new { type = "ach", appid = app, list });
                    break;
                }
                case "updCheck":
                {
                    // Asks GitHub for the latest release's version number. Nothing else is sent.
                    bool auto = (bool?)m["auto"] == true;
                    GameInfo.Log?.Invoke("update check requested, auto=" + auto);
                    try
                    {
                        latest = await Updater.Latest();
                        Reply(new { type = "upd", auto, ok = true, newer = latest.Version > Updater.Current, version = Updater.Text(latest.Version), page = latest.Page, canApply = Updater.CanUpdate && latest.Url != null });
                    }
                    catch (Exception ex) { GameInfo.Log?.Invoke("update check: " + ex); Reply(new { type = "upd", auto, ok = false, error = "Couldn't reach GitHub to check for updates. Check your internet connection." }); }
                    break;
                }
                case "updApply":
                {
                    if (updating) break;
                    updating = true;
                    try
                    {
                        // Uses the release the app found itself, never a link from the page.
                        latest ??= await Updater.Latest();
                        if (latest.Version <= Updater.Current) { Reply(new { type = "updErr", message = "You already have the latest version." }); break; }
                        var exe = await Updater.Apply(latest, pct => { if (IsHandleCreated && !IsDisposed) BeginInvoke(() => Reply(new { type = "updProg", pct })); });
                        Reply(new { type = "updDone" });
                        await Task.Delay(600);
                        Updater.Restart(exe);
                        Close();
                    }
                    catch (Exception ex) { GameInfo.Log?.Invoke("update apply: " + ex); Reply(new { type = "updErr", message = ex is HttpRequestException ? "The download stopped. Check your internet connection and try again." : ex.Message, page = latest?.Page }); }
                    finally { updating = false; }
                    break;
                }
                case "saveSettings":
                    File.WriteAllText(SettingsFile, m["settings"]?.ToJsonString() ?? "{}");
                    break;
                case "saveBg":
                {
                    var bid = (string)m["id"];
                    var b64 = (string)m["data"];
                    if (!SafeId(bid) || b64 == null || b64.Length > 12_000_000) break;
                    File.WriteAllBytes(Path.Combine(BgDir, bid + ".jpg"), Convert.FromBase64String(b64));
                    Reply(new { type = "bgSaved", id = bid });
                    break;
                }
                case "deleteBg":
                {
                    var bid = (string)m["id"];
                    if (SafeId(bid)) File.Delete(Path.Combine(BgDir, bid + ".jpg"));
                    break;
                }
                case "install":
                {
                    var iid = (string)m["appid"];
                    if (!string.IsNullOrEmpty(iid) && iid.All(char.IsDigit)) Open("steam://install/" + iid);
                    break;
                }
                case "store":
                {
                    var sid = (string)m["appid"];
                    if (!string.IsNullOrEmpty(sid) && sid.All(char.IsDigit)) Open("https://store.steampowered.com/app/" + sid);
                    break;
                }
                case "save":
                    var tmp = DataFile + ".tmp";
                    File.WriteAllText(tmp, m["games"]?.ToJsonString() ?? "[]");
                    if (File.Exists(DataFile)) File.Replace(tmp, DataFile, DataFile + ".bak");
                    else File.Move(tmp, DataFile);
                    Backups.Daily(Root, DataFile);
                    break;
                case "dataInfo":
                    Reply(new { type = "dataInfo", backups = Backups.List(Root), dir = Backups.Dir(Root) });
                    break;
                case "export":
                {
                    // Your list (with diary and milestones), settings and daily playtime, in one file you choose.
                    using var dlg = new SaveFileDialog
                    {
                        Title = "Export your Play next list",
                        Filter = "Play next backup|*.json",
                        FileName = "Play next backup " + DateTime.Now.ToString("yyyy-MM-dd") + ".json",
                        InitialDirectory = Environment.GetFolderPath(Environment.SpecialFolder.MyDocuments),
                    };
                    if (dlg.ShowDialog(this) != DialogResult.OK) { Reply(new { type = "exported", ok = false }); break; }
                    var bundle = new JsonObject
                    {
                        ["app"] = "Play next",
                        ["version"] = Updater.Text(Updater.Current),
                        ["exported"] = DateTimeOffset.UtcNow.ToUnixTimeMilliseconds(),
                        ["games"] = File.Exists(DataFile) ? JsonNode.Parse(File.ReadAllText(DataFile)) : new JsonArray(),
                        ["settings"] = File.Exists(SettingsFile) ? JsonNode.Parse(File.ReadAllText(SettingsFile)) : null,
                    };
                    File.WriteAllText(dlg.FileName, bundle.ToJsonString(new JsonSerializerOptions { WriteIndented = true }));
                    Reply(new { type = "exported", ok = true, name = Path.GetFileName(dlg.FileName) });
                    break;
                }
                case "import":
                case "restore":
                {
                    string path, from;
                    if (type == "import")
                    {
                        using var dlg = new OpenFileDialog
                        {
                            Title = "Import a Play next list",
                            Filter = "Play next backup|*.json|All files|*.*",
                            InitialDirectory = Environment.GetFolderPath(Environment.SpecialFolder.MyDocuments),
                        };
                        if (dlg.ShowDialog(this) != DialogResult.OK) break;
                        path = dlg.FileName; from = Path.GetFileName(path);
                    }
                    else
                    {
                        path = Backups.PathOf(Root, (string)m["file"]);
                        if (path == null) { Reply(new { type = "importErr", message = "That backup isn't there anymore." }); break; }
                        from = "the backup";
                    }
                    try
                    {
                        var (g, s) = Backups.Read(path);
                        Reply(new { type = "importData", games = g, settings = s, from, restore = type == "restore", count = g.Count });
                    }
                    catch (InvalidDataException ex) { Reply(new { type = "importErr", message = ex.Message }); }
                    break;
                }
                case "backupNow":
                    Backups.BeforeReplace(Root, DataFile);
                    Reply(new { type = "backedUp", id = (string)m["id"] });
                    break;
                case "win":
                    switch ((string)m["op"])
                    {
                        case "drag": NcPress(2); break;
                        case "resize": { int ht = (int?)m["ht"] ?? 0; if (ht is 12 or 13 or 14) NcPress(ht); break; }
                        case "min": WindowState = FormWindowState.Minimized; break;
                        case "max": WindowState = WindowState == FormWindowState.Maximized ? FormWindowState.Normal : FormWindowState.Maximized; break;
                        case "close": Close(); break;
                        case "state": Reply(new { type = "win", max = WindowState == FormWindowState.Maximized }); break;
                    }
                    break;
                case "trial":
                    // Opens a second, empty Play next for trying the first-run screens.
                    if (!Trial && Environment.ProcessPath is { } self)
                        try { Process.Start(new ProcessStartInfo(self, "--trial") { UseShellExecute = false }); } catch { }
                    break;
                case "familyImport":
                {
                    // The key goes straight to Steam for these requests and is not stored anywhere.
                    var (fname, fcount, ferr) = await FamilyImport.Run((string)m["key"], (string)m["who"]);
                    m = null;
                    Reply(new { type = "family", ok = ferr == null, name = fname, count = fcount, error = ferr });
                    break;
                }
                case "familyRemove":
                {
                    var sid = (string)m["steamid"];
                    if (!string.IsNullOrEmpty(sid) && sid.All(char.IsDigit)) FamilyImport.Remove(sid);
                    Reply(new { type = "family", ok = true, removed = true });
                    break;
                }
                case "hltb":
                {
                    // Only the game's name is sent, to HowLongToBeat, and only when you click Fetch.
                    var gid = (string)m["id"];
                    var (hits, herr) = await Hltb.Search((string)m["name"]);
                    Reply(new { type = "hltb", id = gid, hits, error = herr });
                    break;
                }
                case "ownedImport":
                {
                    // The key goes straight to Steam for this one request and is not stored anywhere.
                    var (count, err) = await OwnedImport.Run((string)m["key"]);
                    m = null;
                    Reply(new { type = "owned", ok = err == null, count, error = err });
                    break;
                }
                case "saveCover":
                {
                    var gid = (string)m["id"];
                    var b64 = (string)m["data"];
                    if (!SafeId(gid) || b64 == null || b64.Length > 6_000_000) break;
                    File.WriteAllBytes(Path.Combine(CoverDir, gid + ".jpg"), Convert.FromBase64String(b64));
                    Reply(new { type = "coverSaved", id = gid });
                    break;
                }
                case "pickFile":
                {
                    // You pick the program, shortcut or file that starts a non-Steam game.
                    using var dlg = new OpenFileDialog
                    {
                        Title = "Choose what starts this game",
                        Filter = "Games and shortcuts|*.exe;*.lnk;*.url;*.bat;*.cmd|All files|*.*",
                        DereferenceLinks = false, // keep the shortcut itself, so its settings (like which ROM) are kept
                        InitialDirectory = Environment.GetFolderPath(Environment.SpecialFolder.Desktop),
                    };
                    var ok = dlg.ShowDialog(this) == DialogResult.OK;
                    Reply(new { type = "picked", forId = (string)m["forId"], path = ok ? dlg.FileName : null, name = ok ? CustomGames.CleanName(dlg.FileName) : null });
                    break;
                }
                case "shortcuts":
                    Reply(new { type = "shortcuts", list = await Task.Run(() => CustomGames.DesktopShortcuts().Concat(CustomGames.EpicGames()).ToList()) });
                    break;
                case "infoAuto":
                {
                    // Only the game's name is sent (to Steam's store search and Wikipedia).
                    var gid = (string)m["id"];
                    JsonObject info = null; bool failed = false;
                    try { info = await GameInfo.Auto((string)m["name"]); }
                    catch (Exception ex) { failed = true; GameInfo.Log?.Invoke(m["name"] + " (auto): " + ex); } // network trouble: try again the next time the app opens
                    Reply(new { type = "info", id = gid, auto = true, info, failed });
                    break;
                }
                case "infoSearch":
                {
                    var gid = (string)m["id"];
                    List<GameInfo.Candidate> list = null; string err = null;
                    try { list = await GameInfo.Search((string)m["name"]); } catch { err = "Couldn't reach Wikipedia right now. It may be busy: try again in a minute."; }
                    Reply(new { type = "infoCands", id = gid, list, error = err });
                    break;
                }
                case "infoFetch":
                {
                    var gid = (string)m["id"];
                    JsonObject info = null; string err = null;
                    try { info = await GameInfo.Fetch((string)m["src"], (string)m["ref"]); } catch { err = "Couldn't load that page. Check your internet connection."; }
                    Reply(new { type = "info", id = gid, info, error = err ?? (info == null ? "No info found there." : null) });
                    break;
                }
                case "run":
                {
                    // Starts a non-Steam game. Only the launch path saved with that game in your list is used.
                    var err = CustomGames.Run(DataFile, (string)m["id"]);
                    if (err != null) Reply(new { type = "runError", id = (string)m["id"], message = err });
                    break;
                }
                case "launch":
                    var id = (string)m["appid"];
                    if (!string.IsNullOrEmpty(id) && id.All(char.IsDigit)) Open("steam://rungameid/" + id);
                    break;
                case "scan":
                    var r = await Task.Run(SteamScan.Run);
                    var play = r.Ok ? await Task.Run(() => PlayLog.Update(Root, r.Games)) : null;
                    Reply(new { type = "steam", silent = (bool?)m["silent"] == true, r.Ok, r.Error, r.Games, r.Collections, r.Pending, r.McPending, r.Owned, r.OwnedAt, r.Family, play });
                    if (r.Missing.Count > 0 && !resolving)
                    {
                        resolving = true;
                        _ = Task.Run(() => StoreCache.Resolve(r.Missing, async () =>
                        {
                            var u = await Task.Run(SteamScan.Run);
                            if (IsHandleCreated && !IsDisposed) BeginInvoke(() => Reply(new { type = "steam", silent = true, update = true, u.Ok, u.Error, u.Games, u.Collections, u.Pending, u.McPending, u.Owned, u.OwnedAt, u.Family }));
                        })).ContinueWith(_ => resolving = false);
                    }
                    break;
            }
        }
        catch (Exception ex)
        {
            Reply(new { type = "error", what = type, message = ex.Message });
        }
    }
}
