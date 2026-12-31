/* Control Deck.exe: starts the deck's server without a console window. The server opens the deck window itself. */
#include <windows.h>
#include <wchar.h>

static int say(const wchar_t *text) { MessageBoxW(NULL, text, L"Control Deck", MB_ICONERROR); return 1; }

int WINAPI wWinMain(HINSTANCE a, HINSTANCE b, LPWSTR args, int show) {
  static wchar_t dir[32768], node[33000], script[33000], app[33000], cmd[32768];
  (void)a; (void)b; (void)show;
  DWORD n = GetModuleFileNameW(NULL, dir, 32768);
  if (!n || n >= 32768) return say(L"Windows did not say where Control Deck is.");
  wchar_t *end = wcsrchr(dir, L'\\');
  if (!end) return say(L"Windows did not say where Control Deck is.");
  *end = 0;
  swprintf(app, 33000, L"%ls\\app", dir);
  swprintf(node, 33000, L"%ls\\app\\node.exe", dir);
  swprintf(script, 33000, L"%ls\\app\\server\\main.js", dir);
  if (GetFileAttributesW(node) == INVALID_FILE_ATTRIBUTES || GetFileAttributesW(script) == INVALID_FILE_ATTRIBUTES)
    return say(L"Some files are missing. Extract the whole zip first: right-click it and choose Extract All. Then start Control Deck from the new folder.");
  if (swprintf(cmd, 32768, L"\"%ls\" \"%ls\"%ls", node, script, wcsstr(args, L"--background") ? L" --background" : L"") < 0)
    return say(L"The folder name is too long. Move Control Deck to a shorter one, such as Documents.");
  STARTUPINFOW s = { sizeof s }; PROCESS_INFORMATION p;
  if (!CreateProcessW(node, cmd, NULL, NULL, FALSE, CREATE_NO_WINDOW, NULL, app, &s, &p))
    return say(L"Windows would not start the deck. An antivirus program may have blocked app\\node.exe.");
  /* Tell the person if the server stops at once, for example because another program uses its port. */
  DWORD code = 0;
  if (WaitForSingleObject(p.hProcess, 4000) == WAIT_OBJECT_0 && GetExitCodeProcess(p.hProcess, &code) && code)
    say(L"The deck could not start. Another program may be using port 4747. Restart the computer and try again. Details are in log.txt in the Control Deck folder inside %LOCALAPPDATA%.");
  CloseHandle(p.hThread); CloseHandle(p.hProcess);
  return (int)code;
}
