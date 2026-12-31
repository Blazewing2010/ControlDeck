# Presses keys, types, and manages windows for Control Deck. Reads one JSON command per line and answers each one.
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
[Console]::OutputEncoding = New-Object System.Text.UTF8Encoding $false
Add-Type -TypeDefinition @'
using System;
using System.Collections.Generic;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading;
public static class DeckPc {
  [StructLayout(LayoutKind.Sequential)] struct MOUSEINPUT { public int dx; public int dy; public uint data; public uint flags; public uint time; public IntPtr extra; }
  [StructLayout(LayoutKind.Sequential)] struct KEYBDINPUT { public ushort vk; public ushort scan; public uint flags; public uint time; public IntPtr extra; }
  [StructLayout(LayoutKind.Explicit)] struct UNION { [FieldOffset(0)] public MOUSEINPUT mi; [FieldOffset(0)] public KEYBDINPUT ki; }
  [StructLayout(LayoutKind.Sequential)] struct INPUT { public uint type; public UNION u; }
  delegate bool EnumProc(IntPtr h, IntPtr p);
  [DllImport("user32.dll", SetLastError = true)] static extern uint SendInput(uint n, INPUT[] i, int size);
  [DllImport("user32.dll")] static extern uint MapVirtualKey(uint c, uint t);
  [DllImport("user32.dll")] static extern short VkKeyScan(char c);
  [DllImport("user32.dll")] static extern IntPtr GetForegroundWindow();
  [DllImport("user32.dll")] static extern bool SetForegroundWindow(IntPtr h);
  [DllImport("user32.dll")] static extern bool BringWindowToTop(IntPtr h);
  [DllImport("user32.dll")] static extern bool ShowWindow(IntPtr h, int c);
  [DllImport("user32.dll")] static extern bool IsIconic(IntPtr h);
  [DllImport("user32.dll")] static extern bool IsWindow(IntPtr h);
  [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr h);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetWindowText(IntPtr h, StringBuilder s, int n);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetClassName(IntPtr h, StringBuilder s, int n);
  [DllImport("user32.dll")] static extern bool EnumWindows(EnumProc f, IntPtr p);
  [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr h, out uint pid);
  [DllImport("user32.dll")] static extern bool AttachThreadInput(uint a, uint b, bool on);
  [DllImport("user32.dll")] static extern bool SetWindowPos(IntPtr h, IntPtr after, int x, int y, int w, int t, uint f);
  [DllImport("user32.dll")] public static extern bool LockWorkStation();
  [DllImport("kernel32.dll")] static extern uint GetCurrentThreadId();
  static IntPtr last = IntPtr.Zero;
  static string Title(IntPtr h) { StringBuilder s = new StringBuilder(512); GetWindowText(h, s, 512); return s.ToString(); }
  static string Class(IntPtr h) { StringBuilder s = new StringBuilder(256); GetClassName(h, s, 256); return s.ToString(); }
  static bool IsDeck(IntPtr h) { string t = Title(h); return (t == "Control Deck" || t.StartsWith("Control Deck - ")) && Class(h) != "CabinetWClass"; }
  // Remembers the window used before the deck, so that a tap on the deck's own window still reaches it.
  public static void Watch() {
    Thread t = new Thread(delegate() {
      while (true) {
        try {
          IntPtr h = GetForegroundWindow();
          if (h != IntPtr.Zero && IsWindowVisible(h) && !IsDeck(h)) {
            string c = Class(h);
            if (c != "Shell_TrayWnd" && c != "Shell_SecondaryTrayWnd" && c != "ForegroundStaging" && Title(h) != "") last = h;
          }
        } catch { }
        Thread.Sleep(120);
      }
    });
    t.IsBackground = true; t.Start();
  }
  static bool Focus(IntPtr h) {
    if (IsIconic(h)) ShowWindow(h, 9);
    uint pid; uint me = GetCurrentThreadId(); uint fg = GetWindowThreadProcessId(GetForegroundWindow(), out pid);
    bool tied = fg != me && AttachThreadInput(me, fg, true);
    BringWindowToTop(h); SetForegroundWindow(h);
    if (tied) AttachThreadInput(me, fg, false);
    for (int i = 0; i < 20 && GetForegroundWindow() != h; i++) Thread.Sleep(15);
    return GetForegroundWindow() == h;
  }
  public static void Back() {
    IntPtr now = GetForegroundWindow();
    if (now == IntPtr.Zero || !IsDeck(now)) return;
    if (last == IntPtr.Zero || !IsWindow(last)) throw new Exception("Click the window that should get the keys once, then try again");
    if (!Focus(last)) throw new Exception("Windows would not switch back to your other window");
    Thread.Sleep(40);
  }
  static IntPtr Find(Predicate<IntPtr> ok) {
    IntPtr hit = IntPtr.Zero;
    EnumWindows(delegate(IntPtr h, IntPtr p) { if (IsWindowVisible(h) && ok(h)) { hit = h; return false; } return true; }, IntPtr.Zero);
    return hit;
  }
  public static void Front(string words) {
    IntPtr h = Find(delegate(IntPtr w) { return !IsDeck(w) && Title(w).IndexOf(words, StringComparison.OrdinalIgnoreCase) >= 0; });
    if (h == IntPtr.Zero) throw new Exception("No open window has \"" + words + "\" in its title");
    if (!Focus(h)) throw new Exception("Windows would not bring that window forward");
  }
  public static void OnTop(bool on) {
    IntPtr h = Find(IsDeck);
    if (h == IntPtr.Zero) throw new Exception("Open the deck on this computer first");
    SetWindowPos(h, new IntPtr(on ? -1 : -2), 0, 0, 0, 0, 0x0013);
  }
  static readonly Dictionary<string, int> Names = new Dictionary<string, int>(StringComparer.OrdinalIgnoreCase) {
    {"ctrl",0x11},{"control",0x11},{"shift",0x10},{"alt",0x12},{"win",0x5B},{"windows",0x5B},{"meta",0x5B},{"enter",0x0D},{"return",0x0D},{"tab",0x09},{"esc",0x1B},{"escape",0x1B},
    {"space",0x20},{"backspace",0x08},{"delete",0x2E},{"del",0x2E},{"insert",0x2D},{"home",0x24},{"end",0x23},{"pageup",0x21},{"pagedown",0x22},{"up",0x26},{"down",0x28},{"left",0x25},{"right",0x27},
    {"printscreen",0x2C},{"capslock",0x14},{"numlock",0x90},{"scrolllock",0x91},{"pause",0x13},{"menu",0x5D},{"plus",0xBB},{"minus",0xBD},{"comma",0xBC},{"period",0xBE},
    {"numpadadd",0x6B},{"numpadsubtract",0x6D},{"numpadmultiply",0x6A},{"numpaddivide",0x6F},{"numpaddecimal",0x6E},
    {"volumeup",0xAF},{"volumedown",0xAE},{"volumemute",0xAD},{"medianext",0xB0},{"medialast",0xB1},{"mediastop",0xB2},{"mediaplay",0xB3}
  };
  static int Vk(string k) {
    int v;
    if (Names.TryGetValue(k, out v)) return v;
    if (k.Length > 1 && (k[0] == 'F' || k[0] == 'f') && int.TryParse(k.Substring(1), out v) && v >= 1 && v <= 24) return 0x6F + v;
    if (k.StartsWith("numpad", StringComparison.OrdinalIgnoreCase) && k.Length == 7 && char.IsDigit(k[6])) return 0x60 + (k[6] - '0');
    if (k.Length == 1) { short s = VkKeyScan(char.ToLowerInvariant(k[0])); if (s != -1) return s & 0xFF; }
    throw new Exception("I do not know a key called \"" + k + "\"");
  }
  static bool Extended(int v) { return (v >= 0x21 && v <= 0x28) || v == 0x2D || v == 0x2E || v == 0x5B || v == 0x5D || v == 0x6F || v == 0x2C || (v >= 0xAD && v <= 0xB3); }
  static void Key(int v, bool up) {
    INPUT[] i = new INPUT[1];
    i[0].type = 1; i[0].u.ki.vk = (ushort)v; i[0].u.ki.scan = (ushort)MapVirtualKey((uint)v, 0);
    i[0].u.ki.flags = (up ? 2u : 0u) | (Extended(v) ? 1u : 0u);
    if (SendInput(1, i, Marshal.SizeOf(typeof(INPUT))) == 0) throw new Exception("Windows blocked the key press. The window in front may be running as administrator.");
  }
  // "Ctrl+Shift+M", or several in a row separated by spaces
  public static void Press(string combos) {
    foreach (string combo in combos.Split(new char[] { ' ' }, StringSplitOptions.RemoveEmptyEntries)) {
      List<int> keys = new List<int>();
      foreach (string part in combo.Split(new char[] { '+' }, StringSplitOptions.RemoveEmptyEntries)) keys.Add(Vk(part.Trim()));
      int down = 0;
      try { foreach (int k in keys) { Key(k, false); down++; Thread.Sleep(15); } Thread.Sleep(35); }
      finally { for (int n = down - 1; n >= 0; n--) Key(keys[n], true); }
      Thread.Sleep(30);
    }
  }
  public static void Type(string text) {
    foreach (char c in text.Replace("\r\n", "\n")) {
      if (c == '\n') { Key(0x0D, false); Key(0x0D, true); Thread.Sleep(5); continue; }
      INPUT[] i = new INPUT[2];
      i[0].type = 1; i[0].u.ki.scan = c; i[0].u.ki.flags = 4;
      i[1].type = 1; i[1].u.ki.scan = c; i[1].u.ki.flags = 6;
      if (SendInput(2, i, Marshal.SizeOf(typeof(INPUT))) == 0) throw new Exception("Windows blocked the typing");
      Thread.Sleep(3);
    }
  }
}
'@
function Shortcut($file, $target, $folder, $extra) {
  $s = (New-Object -ComObject WScript.Shell).CreateShortcut($file)
  $s.TargetPath = $target; $s.WorkingDirectory = $folder; $s.WindowStyle = 7; $s.Arguments = $extra
  $s.IconLocation = (Join-Path $folder 'app\icon.ico'); $s.Save()
}
function Run($m) {
  switch ($m.do) {
    'keys' { if ($m.back) { [DeckPc]::Back() }; [DeckPc]::Press($m.text) }
    'type' { [DeckPc]::Back(); [DeckPc]::Type($m.text) }
    'front' { [DeckPc]::Front($m.text) }
    'ontop' { [DeckPc]::OnTop([bool]$m.on) }
    'lock' { [void][DeckPc]::LockWorkStation() }
    'open' { Start-Process -FilePath $m.text }
    'apps' { @(Get-StartApps | Sort-Object Name | ForEach-Object { @{ name = $_.Name; path = 'shell:AppsFolder\' + $_.AppID } }) }
    'browse' {
      Add-Type -AssemblyName System.Windows.Forms
      $d = New-Object System.Windows.Forms.OpenFileDialog
      $d.Title = 'Choose what this button opens'; $d.DereferenceLinks = $false
      $w = New-Object System.Windows.Forms.Form -Property @{ TopMost = $true; ShowInTaskbar = $false }
      if ($d.ShowDialog($w) -eq 'OK') { $d.FileName } else { '' }
      $w.Dispose()
    }
    'login' {
      $f = Join-Path ([Environment]::GetFolderPath('Startup')) 'Control Deck.lnk'
      if ($m.on) { Shortcut $f $m.text $m.folder '--background' } elseif (Test-Path -LiteralPath $f) { Remove-Item -LiteralPath $f }
    }
    'login?' { Test-Path -LiteralPath (Join-Path ([Environment]::GetFolderPath('Startup')) 'Control Deck.lnk') }
    'shortcut' { Shortcut (Join-Path ([Environment]::GetFolderPath('Desktop')) 'Control Deck.lnk') $m.text $m.folder '' }
    default { throw "Unknown command $($m.do)" }
  }
}
if ($env:OS -eq 'Windows_NT') { [DeckPc]::Watch() }
[Console]::Out.WriteLine('ready')
while ($null -ne ($line = [Console]::In.ReadLine())) {
  $id = 0
  try {
    $m = [Text.Encoding]::UTF8.GetString([Convert]::FromBase64String($line)) | ConvertFrom-Json
    $id = $m.id
    $v = Run $m
    $out = @{ id = $id; ok = $true; value = $v }
  } catch {
    $e = $_.Exception; while ($e.InnerException) { $e = $e.InnerException }
    $out = @{ id = $id; ok = $false; error = $e.Message }
  }
  [Console]::Out.WriteLine((ConvertTo-Json $out -Compress -Depth 5))
}
