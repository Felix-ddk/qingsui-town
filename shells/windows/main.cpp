// 青穗小镇 · Windows 壳：Win32 窗口 + WebView2（系统自带运行时）
// 负责：窗口、全屏(F11)、多存档文件读写（文档\青穗小镇\<存档名>.json）、消息桥
#include <windows.h>
#include <wrl.h>
#include <WebView2.h>
#include <shlobj.h>
#include <shellapi.h>
#include <string>
#include <fstream>
#include <sstream>
#include <vector>
#include <cstdio>
#include <cstdarg>

using namespace Microsoft::WRL;

static HWND g_hwnd = nullptr;
static ComPtr<ICoreWebView2Controller> g_controller;
static ComPtr<ICoreWebView2> g_webview;
static std::wstring g_saveDir;
static std::wstring g_savePath;
static std::wstring g_webDir;
static bool g_fullscreen = false;
static LONG_PTR g_savedStyle = 0;
static RECT g_savedRect = {};
static EventRegistrationToken g_navToken = {};
static std::wstring g_query;      // 调试用：--dev=xxx → 追加到启动 URL
static std::wstring g_extraArgs;  // 调试用：--debug-port=9229

static std::wstring Widen(const std::string& s) {
    if (s.empty()) return L"";
    int n = MultiByteToWideChar(CP_UTF8, 0, s.data(), (int)s.size(), nullptr, 0);
    std::wstring w(n, L'\0');
    MultiByteToWideChar(CP_UTF8, 0, s.data(), (int)s.size(), &w[0], n);
    return w;
}
static std::string Narrow(const std::wstring& w) {
    if (w.empty()) return "";
    int n = WideCharToMultiByte(CP_UTF8, 0, w.data(), (int)w.size(), nullptr, 0, nullptr, nullptr);
    std::string s(n, '\0');
    WideCharToMultiByte(CP_UTF8, 0, w.data(), (int)w.size(), &s[0], n, nullptr, nullptr);
    return s;
}
static std::wstring ExeDir() {
    wchar_t buf[MAX_PATH] = {};
    GetModuleFileNameW(nullptr, buf, MAX_PATH);
    std::wstring p(buf);
    size_t i = p.find_last_of(L"\\/");
    return i == std::wstring::npos ? L"." : p.substr(0, i);
}
static std::string ReadFileAll(const std::wstring& path) {
    std::ifstream f(path, std::ios::binary);
    if (!f) return "";
    std::ostringstream ss; ss << f.rdbuf();
    return ss.str();
}
static bool WriteFileAtomic(const std::wstring& path, const std::string& data) {
    std::wstring tmp = path + L".tmp";
    HANDLE h = CreateFileW(tmp.c_str(), GENERIC_WRITE, 0, nullptr, CREATE_ALWAYS, FILE_ATTRIBUTE_NORMAL, nullptr);
    if (h == INVALID_HANDLE_VALUE) return false;
    DWORD wr = 0;
    BOOL ok = WriteFile(h, data.data(), (DWORD)data.size(), &wr, nullptr);
    CloseHandle(h);
    if (!ok || wr != data.size()) { DeleteFileW(tmp.c_str()); return false; }
    return MoveFileExW(tmp.c_str(), path.c_str(), MOVEFILE_REPLACE_EXISTING | MOVEFILE_WRITE_THROUGH) != 0;
}

static bool ValidSaveName(const std::wstring& name) {
    if (name.empty() || name.size() > 64 || name == L"." || name == L".." || name[0] == L'.') return false;
    for (wchar_t c : name) {
        if (c < 32 || c == L'\\' || c == L'/' || c == L':' || c == L'*' || c == L'?' ||
            c == L'"' || c == L'<' || c == L'>' || c == L'|') return false;
    }
    return true;
}
static std::wstring SaveFileForName(const std::wstring& name) {
    return g_saveDir + L"\\" + name + L".json";
}
static bool SplitNamePayload(const std::string& payload, std::wstring& name, std::string& rest) {
    size_t p = payload.find('\n');
    if (p == std::string::npos) return false;
    name = Widen(payload.substr(0, p));
    rest = payload.substr(p + 1);
    return ValidSaveName(name);
}

static void HandleBridgeMessage(const std::string& msg) {
    if (msg.size() < 3 || msg[0] != '#') return;
    size_t p1 = msg.find('|', 1);
    if (p1 == std::string::npos) return;
    size_t p2 = msg.find('|', p1 + 1);
    if (p2 == std::string::npos) return;
    std::string id = msg.substr(1, p1 - 1);
    std::string cmd = msg.substr(p1 + 1, p2 - p1 - 1);
    std::string payload = msg.substr(p2 + 1);
    std::string reply = "#" + id + "|1|";

    if (cmd == "load") {
        // 旧版单存档：仅用于升级后首次迁移到“旧存档.json”
        reply += ReadFileAll(g_savePath);
    } else if (cmd == "list") {
        std::wstring pattern = g_saveDir + L"\\*.json";
        WIN32_FIND_DATAW fd{};
        HANDLE hf = FindFirstFileW(pattern.c_str(), &fd);
        std::string list;
        if (hf != INVALID_HANDLE_VALUE) {
            do {
                if (fd.dwFileAttributes & FILE_ATTRIBUTE_DIRECTORY) continue;
                std::wstring full(fd.cFileName);
                if (full == L"save.json") continue; // 旧存档不是命名槽位
                if (full.size() <= 5) continue;
                std::wstring stem = full.substr(0, full.size() - 5);
                if (!ValidSaveName(stem)) continue;
                list += Narrow(stem) + "\n";
            } while (FindNextFileW(hf, &fd));
            FindClose(hf);
        }
        reply += list;
    } else if (cmd == "read") {
        std::wstring name = Widen(payload);
        if (!ValidSaveName(name)) reply = "#" + id + "|0|";
        else {
            std::string data = ReadFileAll(SaveFileForName(name));
            reply = "#" + id + (data.empty() ? "|0|" : "|1|") + data;
        }
    } else if (cmd == "write" || cmd == "export") {
        std::wstring name; std::string data;
        bool ok = SplitNamePayload(payload, name, data) && WriteFileAtomic(SaveFileForName(name), data);
        reply = "#" + id + (ok ? "|1|" : "|0|");
        if (ok) reply += Narrow(SaveFileForName(name));
    } else if (cmd == "delete") {
        std::wstring name = Widen(payload);
        bool ok = ValidSaveName(name) && DeleteFileW(SaveFileForName(name).c_str()) != 0;
        reply = "#" + id + (ok ? "|1|" : "|0|");
    } else if (cmd == "rename") {
        std::wstring oldName, newName; std::string ignored;
        bool ok = SplitNamePayload(payload, oldName, ignored);
        std::string rest = ignored;
        newName = Widen(rest);
        ok = ok && ValidSaveName(newName);
        if (ok) {
            std::wstring oldPath = SaveFileForName(oldName), newPath = SaveFileForName(newName);
            ok = MoveFileExW(oldPath.c_str(), newPath.c_str(), MOVEFILE_WRITE_THROUGH) != 0;
        }
        reply = "#" + id + (ok ? "|1|" : "|0|");
    } else if (cmd == "openFolder") {
        ShellExecuteW(nullptr, L"open", g_saveDir.c_str(), nullptr, nullptr, SW_SHOWNORMAL);
        reply = "#" + id + "|1|" + Narrow(g_savePath);
    } else if (cmd == "quit") {
        PostMessageW(g_hwnd, WM_CLOSE, 0, 0);
        return;
    } else {
        reply = "#" + id + "|0|";
    }
    if (g_webview) {
        std::wstring wr = Widen(reply);
        g_webview->PostWebMessageAsString(wr.c_str());
    }
}

static void ToggleFullscreen() {
    DWORD style = (DWORD)GetWindowLongPtrW(g_hwnd, GWL_STYLE);
    if (!g_fullscreen) {
        g_savedStyle = GetWindowLongPtrW(g_hwnd, GWL_STYLE);
        GetWindowRect(g_hwnd, &g_savedRect);
        MONITORINFO mi = { sizeof(mi) };
        GetMonitorInfoW(MonitorFromWindow(g_hwnd, MONITOR_DEFAULTTONEAREST), &mi);
        SetWindowLongPtrW(g_hwnd, GWL_STYLE, (LONG_PTR)(style & ~(WS_CAPTION | WS_THICKFRAME)));
        SetWindowPos(g_hwnd, HWND_TOP, mi.rcMonitor.left, mi.rcMonitor.top,
                     mi.rcMonitor.right - mi.rcMonitor.left, mi.rcMonitor.bottom - mi.rcMonitor.top, SWP_FRAMECHANGED);
        g_fullscreen = true;
    } else {
        SetWindowLongPtrW(g_hwnd, GWL_STYLE, g_savedStyle);
        SetWindowPos(g_hwnd, nullptr, g_savedRect.left, g_savedRect.top,
                     g_savedRect.right - g_savedRect.left, g_savedRect.bottom - g_savedRect.top, SWP_FRAMECHANGED | SWP_NOZORDER);
        g_fullscreen = false;
    }
}

static void ResizeController() {
    if (g_controller) {
        RECT rc; GetClientRect(g_hwnd, &rc);
        g_controller->put_Bounds(rc);
    }
}

static LRESULT CALLBACK WndProc(HWND hwnd, UINT msg, WPARAM wp, LPARAM lp) {
    switch (msg) {
    case WM_SIZE:
        ResizeController();
        return 0;
    case WM_GETMINMAXINFO: {
        MINMAXINFO* mmi = (MINMAXINFO*)lp;
        mmi->ptMinTrackSize.x = 480;
        mmi->ptMinTrackSize.y = 320;
        return 0;
    }
    case WM_SYSKEYDOWN:
        if (wp == VK_RETURN && (GetKeyState(VK_MENU) & 0x8000)) { ToggleFullscreen(); return 0; }
        break;
    case WM_KEYDOWN:
        if (wp == VK_F11) { ToggleFullscreen(); return 0; }
        break;
    case WM_DESTROY:
        PostQuitMessage(0);
        return 0;
    }
    return DefWindowProcW(hwnd, msg, wp, lp);
}

static LRESULT CALLBACK Dummy() { return 0; }

static void Log(const char* fmt, ...) {
    wchar_t tmp[MAX_PATH] = {};
    GetTempPathW(MAX_PATH, tmp);
    std::wstring lp = std::wstring(tmp) + L"qingsui_shell.log";
    FILE* f = nullptr;
    if (_wfopen_s(&f, lp.c_str(), L"a") == 0 && f) {
        va_list ap; va_start(ap, fmt);
        vfprintf(f, fmt, ap);
        va_end(ap);
        fprintf(f, "\n");
        fclose(f);
    }
}

int WINAPI WinMain(HINSTANCE hInst, HINSTANCE, LPSTR, int) {
    Log("== shell start ==");
    // 单实例（调试参数不参与单实例）
    {
        int argc = 0; LPWSTR* argv = CommandLineToArgvW(GetCommandLineW(), &argc);
        for (int i = 0; argv && i < argc; i++) {
            if (wcsncmp(argv[i], L"--debug-port=", 13) == 0) g_extraArgs = std::wstring(L"--remote-debugging-port=") + (argv[i] + 13);
            else if (wcsncmp(argv[i], L"--dev=", 6) == 0) g_query = std::wstring(L"?dev=") + (argv[i] + 6);
            else if (wcsncmp(argv[i], L"--dlg=", 6) == 0) g_query += (g_query.empty() ? L"?" : L"&") + std::wstring(L"dlg=") + (argv[i] + 6);
        }
        if (argv) LocalFree(argv);
    }
    // 开发调试：exe 同目录的 QingsuiTown.dev（每行 key=value：debug-port / dev）
    {
        std::ifstream df(ExeDir() + L"\\QingsuiTown.dev");
        std::string line;
        while (std::getline(df, line)) {
            if (!line.empty() && line.back() == '\r') line.pop_back();
            if (line.rfind("debug-port=", 0) == 0) g_extraArgs = Widen("--remote-debugging-port=" + line.substr(11));
            else if (line.rfind("dev=", 0) == 0) g_query = Widen("?dev=" + line.substr(4));
        }
    }
    // 单实例
    HANDLE mutex = CreateMutexW(nullptr, TRUE, L"QingsuiTown_SingleInstance");
    if (mutex && GetLastError() == ERROR_ALREADY_EXISTS) {
        HWND old = FindWindowW(L"QingsuiTownWnd", nullptr);
        if (old) { ShowWindow(old, SW_RESTORE); SetForegroundWindow(old); }
        return 0;
    }
    SetProcessDPIAware();

    // 目录：web 与 exe 同级；存档在 文档\青穗小镇\save.json；WebView2 数据在 LocalAppData
    std::wstring exeDir = ExeDir();
    g_webDir = exeDir + L"\\web";
    if (GetFileAttributesW((g_webDir + L"\\index.html").c_str()) == INVALID_FILE_ATTRIBUTES) {
        MessageBoxW(nullptr, L"找不到游戏资源目录 web\\index.html，请重新安装。", L"青穗小镇", MB_ICONERROR);
        return 1;
    }
    // 隔离测试/便携运行可用 QINGSUI_SAVE_DIR 覆盖存档目录；正常启动仍写 Documents\青穗小镇。
    wchar_t saveOverride[32768] = {};
    DWORD saveOverrideLen = GetEnvironmentVariableW(L"QINGSUI_SAVE_DIR", saveOverride, 32768);
    if (saveOverrideLen > 0 && saveOverrideLen < 32768) {
        g_saveDir.assign(saveOverride, saveOverrideLen);
    } else {
        PWSTR docs = nullptr;
        if (SUCCEEDED(SHGetKnownFolderPath(FOLDERID_Documents, 0, nullptr, &docs)) && docs) {
            std::wstring newDir = std::wstring(docs) + L"\\青穗小镇";
            std::wstring oldDir = std::wstring(docs) + L"\\青穗镇";
            // v0.12.0 游戏改名：旧存档目录「文档\青穗镇」整目录改名为「文档\青穗小镇」，老存档原样接上
            if (GetFileAttributesW(newDir.c_str()) == INVALID_FILE_ATTRIBUTES &&
                GetFileAttributesW(oldDir.c_str()) != INVALID_FILE_ATTRIBUTES) {
                MoveFileW(oldDir.c_str(), newDir.c_str());
            }
            g_saveDir = newDir;
            CoTaskMemFree(docs);
        } else {
            g_saveDir = exeDir;
        }
    }
    SHCreateDirectoryExW(nullptr, g_saveDir.c_str(), nullptr);
    g_savePath = g_saveDir + L"\\save.json";
    Log("saveDir len=%d exists=%d", (int)g_saveDir.size(), (int)(GetFileAttributesW(g_saveDir.c_str()) != INVALID_FILE_ATTRIBUTES));

    wchar_t localApp[MAX_PATH] = {};
    GetEnvironmentVariableW(L"LOCALAPPDATA", localApp, MAX_PATH);
    std::wstring userData = std::wstring(localApp) + L"\\QingsuiTown\\WebView2";
    SHCreateDirectoryExW(nullptr, userData.c_str(), nullptr);

    // 窗口类
    WNDCLASSEXW wc = { sizeof(wc) };
    wc.lpfnWndProc = WndProc;
    wc.hInstance = hInst;
    wc.hCursor = LoadCursor(nullptr, IDC_ARROW);
    wc.hIcon = (HICON)LoadImageW(hInst, MAKEINTRESOURCEW(1), IMAGE_ICON, 32, 32, 0);
    wc.hIconSm = (HICON)LoadImageW(hInst, MAKEINTRESOURCEW(1), IMAGE_ICON, 16, 16, 0);
    wc.hbrBackground = (HBRUSH)GetStockObject(BLACK_BRUSH);
    wc.lpszClassName = L"QingsuiTownWnd";
    RegisterClassExW(&wc);

    RECT wr = { 0, 0, 960, 640 };
    AdjustWindowRect(&wr, WS_OVERLAPPEDWINDOW, FALSE);
    int ww = wr.right - wr.left, wh = wr.bottom - wr.top;
    int sx = (GetSystemMetrics(SM_CXSCREEN) - ww) / 2, sy = (GetSystemMetrics(SM_CYSCREEN) - wh) / 2;
    g_hwnd = CreateWindowExW(0, L"QingsuiTownWnd", L"青穗小镇", WS_OVERLAPPEDWINDOW, sx, sy, ww, wh, nullptr, nullptr, hInst, nullptr);
    if (!g_hwnd) return 1;
    ShowWindow(g_hwnd, SW_SHOW);
    UpdateWindow(g_hwnd);

    CoInitializeEx(nullptr, COINIT_APARTMENTTHREADED);
    if (!g_extraArgs.empty()) SetEnvironmentVariableW(L"WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS", g_extraArgs.c_str());
    HRESULT hr = CreateCoreWebView2EnvironmentWithOptions(nullptr, userData.c_str(), nullptr,
        Callback<ICoreWebView2CreateCoreWebView2EnvironmentCompletedHandler>(
            [hInst](HRESULT result, ICoreWebView2Environment* env) -> HRESULT {
                Log("env callback hr=0x%08lX env=%p", (unsigned long)result, env);
                if (FAILED(result) || !env) {
                    MessageBoxW(g_hwnd, L"无法初始化 WebView2 运行时（系统组件缺失）。", L"青穗小镇", MB_ICONERROR);
                    PostQuitMessage(1);
                    return result;
                }
                env->CreateCoreWebView2Controller(g_hwnd,
                    Callback<ICoreWebView2CreateCoreWebView2ControllerCompletedHandler>(
                        [env](HRESULT result, ICoreWebView2Controller* controller) -> HRESULT {
                            Log("controller callback hr=0x%08lX ctrl=%p", (unsigned long)result, controller);
                            if (FAILED(result) || !controller) { PostQuitMessage(1); return result; }
                            g_controller = controller;
                            g_controller->get_CoreWebView2(&g_webview);
                            ResizeController();
                            ComPtr<ICoreWebView2Settings> st;
                            if (SUCCEEDED(g_webview->get_Settings(&st)) && st) {
                                st->put_IsStatusBarEnabled(FALSE);
                                st->put_AreDefaultContextMenusEnabled(FALSE);
                                st->put_AreDevToolsEnabled(FALSE);
                                st->put_IsZoomControlEnabled(FALSE);
                                st->put_IsBuiltInErrorPageEnabled(TRUE);
                            }
                            // 关闭浏览器快捷键（保留 F11 由窗口处理）
                            ComPtr<ICoreWebView2Controller> ctrl = controller;
                            EventRegistrationToken tok;
                            g_webview->add_WebMessageReceived(
                                Callback<ICoreWebView2WebMessageReceivedEventHandler>(
                                    [](ICoreWebView2*, ICoreWebView2WebMessageReceivedEventArgs* args) -> HRESULT {
                                        LPWSTR s = nullptr;
                                        if (SUCCEEDED(args->TryGetWebMessageAsString(&s)) && s) {
                                            HandleBridgeMessage(Narrow(s));
                                            CoTaskMemFree(s);
                                        }
                                        return S_OK;
                                    }).Get(), &tok);
                            g_webview->add_NavigationCompleted(
                                Callback<ICoreWebView2NavigationCompletedEventHandler>(
                                    [](ICoreWebView2* sender, ICoreWebView2NavigationCompletedEventArgs* args) -> HRESULT {
                                        BOOL ok = FALSE; args->get_IsSuccess(&ok);
                                        COREWEBVIEW2_WEB_ERROR_STATUS es = COREWEBVIEW2_WEB_ERROR_STATUS_UNKNOWN;
                                        args->get_WebErrorStatus(&es);
                                        Log("nav completed ok=%d err=%d", (int)ok, (int)es);
                                        static bool triedFile = false;
                                        if (!ok && !triedFile) {
                                            triedFile = true;
                                            std::wstring url = L"file:///" + g_webDir + L"/index.html";
                                            for (auto& ch : url) if (ch == L'\\') ch = L'/';
                                            Log("fallback file url len=%d", (int)url.size());
                                            sender->Navigate(url.c_str());
                                        }
                                        return S_OK;
                                    }).Get(), &g_navToken);
                            g_webview->AddScriptToExecuteOnDocumentCreated(L"window.__isShell = 'win';", nullptr);
                            ComPtr<ICoreWebView2_3> wv3;
                            HRESULT hr3 = g_webview.As(&wv3);
                            Log("QI ICoreWebView2_3 hr=0x%08lX", (unsigned long)hr3);
                            if (SUCCEEDED(hr3) && wv3) {
                                HRESULT hm = wv3->SetVirtualHostNameToFolderMapping(L"game.qingsui.local", g_webDir.c_str(), COREWEBVIEW2_HOST_RESOURCE_ACCESS_KIND_ALLOW);
                                Log("SetVirtualHost hr=0x%08lX", (unsigned long)hm);
                                std::wstring startUrl = L"https://game.qingsui.local/index.html" + g_query;
                                HRESULT hn = g_webview->Navigate(startUrl.c_str());
                                Log("Navigate hr=0x%08lX", (unsigned long)hn);
                            } else {
                                std::wstring url = L"file:///" + g_webDir + L"/index.html";
                                for (auto& ch : url) if (ch == L'\\') ch = L'/';
                                g_webview->Navigate(url.c_str());
                            }
                            return S_OK;
                        }).Get());
                return S_OK;
            }).Get());

    if (FAILED(hr)) {
        MessageBoxW(nullptr, L"无法创建 WebView2 环境。请确认系统已安装 Microsoft Edge WebView2 运行时。", L"青穗小镇", MB_ICONERROR);
        return 1;
    }

    MSG msg;
    while (GetMessageW(&msg, nullptr, 0, 0)) {
        TranslateMessage(&msg);
        DispatchMessageW(&msg);
    }
    if (g_controller) g_controller->Close();
    g_webview.Reset(); g_controller.Reset();
    CoUninitialize();
    return 0;
}
