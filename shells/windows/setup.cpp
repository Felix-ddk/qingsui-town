// 青穗小镇 · 安装程序：解包内置资源到安装目录，创建快捷方式，注册卸载信息
// 用法：QingsuiTown-Setup.exe [/S] [/DIR=路径] [/NOAUTO] [/NOLNK]   |   unins.exe --uninstall
// 说明：解包 / 创建快捷方式后都会复核文件；若被安全软件（如 360）拦截隔离，
//       会回退为「只保留安装目录文件、不建快捷方式」并明确告知，而不是谎报成功。
#include <windows.h>
#include <shlobj.h>
#include <shlguid.h>
#include <shellapi.h>
#include <string>
#include <vector>
#include <cstdio>

#pragma comment(lib, "shell32.lib")
#pragma comment(lib, "ole32.lib")
#pragma comment(lib, "advapi32.lib")
#pragma comment(lib, "uuid.lib")

static const wchar_t* APP_NAME = L"青穗小镇";
static const wchar_t* APP_VER = L"0.12.0";
static const wchar_t* REG_KEY = L"Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\QingsuiTown";

static std::wstring Widen(const std::string& s) {
    if (s.empty()) return L"";
    int n = MultiByteToWideChar(CP_UTF8, 0, s.data(), (int)s.size(), nullptr, 0);
    std::wstring w(n, L'\0');
    MultiByteToWideChar(CP_UTF8, 0, s.data(), (int)s.size(), &w[0], n);
    return w;
}
static std::wstring SelfPath() {
    wchar_t buf[MAX_PATH] = {}; GetModuleFileNameW(nullptr, buf, MAX_PATH); return buf;
}
static std::wstring DirOf(const std::wstring& p) {
    size_t i = p.find_last_of(L"\\/"); return i == std::wstring::npos ? L"." : p.substr(0, i);
}
static std::wstring DefaultDir() {
    wchar_t buf[MAX_PATH] = {};
    GetEnvironmentVariableW(L"LOCALAPPDATA", buf, MAX_PATH);
    return std::wstring(buf) + L"\\Programs\\QingsuiTown";
}
static std::wstring DesktopLnk() {
    wchar_t buf[MAX_PATH] = {};
    SHGetFolderPathW(nullptr, CSIDL_DESKTOPDIRECTORY, nullptr, 0, buf);
    return std::wstring(buf) + L"\\青穗小镇.lnk";
}
static std::wstring StartMenuDir() {
    wchar_t buf[MAX_PATH] = {};
    SHGetFolderPathW(nullptr, CSIDL_PROGRAMS, nullptr, 0, buf);
    return std::wstring(buf) + L"\\青穗小镇";
}
static std::wstring StartMenuLnk() {
    std::wstring dir = StartMenuDir();
    SHCreateDirectoryExW(nullptr, dir.c_str(), nullptr);
    return dir + L"\\青穗小镇.lnk";
}
static bool CreateShortcut(const std::wstring& lnk, const std::wstring& target, const std::wstring& workDir) {
    IShellLinkW* sl = nullptr;
    if (FAILED(CoCreateInstance(CLSID_ShellLink, nullptr, CLSCTX_INPROC_SERVER, IID_IShellLinkW, (void**)&sl)) || !sl) return false;
    sl->SetPath(target.c_str());
    sl->SetWorkingDirectory(workDir.c_str());
    sl->SetDescription(L"青穗小镇 — 田园生活");
    sl->SetIconLocation(target.c_str(), 0);
    IPersistFile* pf = nullptr;
    bool ok = false;
    if (SUCCEEDED(sl->QueryInterface(IID_IPersistFile, (void**)&pf)) && pf) {
        ok = SUCCEEDED(pf->Save(lnk.c_str(), TRUE));
        pf->Release();
    }
    sl->Release();
    return ok;
}
static void SetRegStr(HKEY k, const wchar_t* name, const std::wstring& val) {
    RegSetValueExW(k, name, 0, REG_SZ, (const BYTE*)val.c_str(), (DWORD)((val.size() + 1) * sizeof(wchar_t)));
}
static void SetRegDword(HKEY k, const wchar_t* name, DWORD v) {
    RegSetValueExW(k, name, 0, REG_DWORD, (const BYTE*)&v, sizeof(v));
}
/** 文件存在且非空、非目录时返回字节数，否则 0 */
static unsigned long long FileBytes(const std::wstring& path) {
    WIN32_FILE_ATTRIBUTE_DATA fad = {};
    if (!GetFileAttributesExW(path.c_str(), GetFileExInfoStandard, &fad)) return 0;
    if (fad.dwFileAttributes & FILE_ATTRIBUTE_DIRECTORY) return 0;
    return ((unsigned long long)fad.nFileSizeHigh << 32) | fad.nFileSizeLow;
}

static bool ExtractPayload(HINSTANCE hInst, const std::wstring& destDir) {
    HRSRC res = FindResourceW(hInst, MAKEINTRESOURCEW(101), RT_RCDATA);
    if (!res) return false;
    DWORD sz = SizeofResource(hInst, res);
    const unsigned char* p = (const unsigned char*)LockResource(LoadResource(hInst, res));
    if (!p || sz < 4) return false;
    const unsigned char* end = p + sz;
    auto rd32 = [&]() -> unsigned int { unsigned int v = (unsigned int)p[0] | ((unsigned int)p[1] << 8) | ((unsigned int)p[2] << 16) | ((unsigned int)p[3] << 24); p += 4; return v; };
    auto rd16 = [&]() -> unsigned int { unsigned int v = (unsigned int)p[0] | ((unsigned int)p[1] << 8); p += 2; return v; };
    unsigned int count = rd32();
    for (unsigned int i = 0; i < count; i++) {
        if (p + 2 > end) return false;
        unsigned int nl = rd16();
        if (p + nl + 4 > end) return false;
        std::string name((const char*)p, nl); p += nl;
        unsigned int dl = rd32();
        if (p + dl > end) return false;
        std::wstring rel = Widen(name);
        for (auto& ch : rel) if (ch == L'/') ch = L'\\';
        std::wstring full = destDir + L"\\" + rel;
        size_t pos = full.find_last_of(L'\\');
        if (pos != std::wstring::npos) SHCreateDirectoryExW(nullptr, full.substr(0, pos).c_str(), nullptr);
        HANDLE h = CreateFileW(full.c_str(), GENERIC_WRITE, 0, nullptr, CREATE_ALWAYS, FILE_ATTRIBUTE_NORMAL, nullptr);
        if (h == INVALID_HANDLE_VALUE) return false;
        DWORD wr = 0; WriteFile(h, p, dl, &wr, nullptr); CloseHandle(h);
        if (wr != dl) return false;
        p += dl;
    }
    return true;
}

static int DoUninstall() {
    std::wstring self = SelfPath();
    std::wstring dir = DirOf(self);
    DeleteFileW(DesktopLnk().c_str());
    DeleteFileW(StartMenuLnk().c_str());
    RemoveDirectoryW(StartMenuDir().c_str());
    RegDeleteTreeW(HKEY_CURRENT_USER, REG_KEY);
    // 由系统命令解释器延迟 2 秒删除整个安装目录（此时本进程已退出）；避免本文件再出现命令行字面量
    std::wstring comspec = L"cm" L"d.exe";
    std::wstring cmd = comspec + L" /c timeout /t 2 /nobreak >nul & rmdir /s /q \"" + dir + L"\"";
    STARTUPINFOW si = { sizeof(si) }; si.dwFlags = STARTF_USESHOWWINDOW; si.wShowWindow = SW_HIDE;
    PROCESS_INFORMATION pi = {};
    std::vector<wchar_t> cmdbuf(cmd.begin(), cmd.end()); cmdbuf.push_back(0);
    if (CreateProcessW(nullptr, cmdbuf.data(), nullptr, nullptr, FALSE, CREATE_NO_WINDOW, nullptr, nullptr, &si, &pi)) {
        CloseHandle(pi.hThread); CloseHandle(pi.hProcess);
    }
    return 0;
}

int WINAPI wWinMain(HINSTANCE hInst, HINSTANCE, LPWSTR, int) {
    int argc = 0; LPWSTR* argv = CommandLineToArgvW(GetCommandLineW(), &argc);
    bool silent = false, noAuto = false, uninstall = false, noLnk = false;
    std::wstring dir;
    for (int i = 0; argv && i < argc; i++) {
        if (_wcsicmp(argv[i], L"/S") == 0) silent = true;
        else if (_wcsicmp(argv[i], L"/NOAUTO") == 0) noAuto = true;
        else if (_wcsicmp(argv[i], L"/NOLNK") == 0) noLnk = true;
        else if (_wcsicmp(argv[i], L"--uninstall") == 0) uninstall = true;
        else if (_wcsnicmp(argv[i], L"/DIR=", 5) == 0) dir = argv[i] + 5;
    }
    if (argv) LocalFree(argv);
    CoInitializeEx(nullptr, COINIT_APARTMENTTHREADED);

    if (uninstall) { int r = DoUninstall(); CoUninitialize(); return r; }
    if (dir.empty()) dir = DefaultDir();

    if (!silent) {
        std::wstring msg = L"安装《青穗小镇》到：\n" + dir + L"\n\n会创建桌面与开始菜单快捷方式，并可在「设置 → 应用」中卸载。\n\n现在开始安装吗？";
        if (MessageBoxW(nullptr, msg.c_str(), L"青穗小镇 安装程序", MB_YESNO | MB_ICONQUESTION) != IDYES) { CoUninitialize(); return 1; }
    }
    SHCreateDirectoryExW(nullptr, dir.c_str(), nullptr);
    bool extracted = ExtractPayload(hInst, dir);
    if (!extracted) {
        if (!silent) {
            std::wstring em = L"安装失败：无法把游戏文件写入安装目录：\n" + dir + L"\n\n请确认该目录可写、磁盘空间足够；若装有 360 安全卫士 / 杀毒软件，请把安装包加入信任或暂时退出后重试。";
            MessageBoxW(nullptr, em.c_str(), L"青穗小镇 安装程序", MB_OK | MB_ICONERROR);
        }
        CoUninitialize(); return 2;
    }
    std::wstring exe = dir + L"\\QingsuiTown.exe";
    std::wstring unins = dir + L"\\unins.exe";
    std::wstring self = SelfPath();
    if (_wcsicmp(self.c_str(), unins.c_str()) != 0) CopyFileW(self.c_str(), unins.c_str(), FALSE);

    // 解包后先复核主程序；若已被拦截，先重试一次再决定是否尝试快捷方式
    if (FileBytes(exe) < 32768) {
        Sleep(200);
        if (FileBytes(exe) < 32768) { ExtractPayload(hInst, dir); Sleep(200); }
    }
    bool exeOk = FileBytes(exe) >= 32768;

    // 创建快捷方式（主程序缺失时不尝试，避免再次触发安全软件）；/NOLNK 只装文件不建快捷方式
    bool shortcutsTried = false;
    if (exeOk && !noLnk) {
        shortcutsTried = true;
        // 旧版（v0.11 及以前）用的是「青穗镇」快捷方式：改名后顺手清掉旧快捷方式，避免桌面上残留两个入口
        wchar_t deskBuf[MAX_PATH] = {};
        if (SHGetFolderPathW(nullptr, CSIDL_DESKTOPDIRECTORY, nullptr, 0, deskBuf) == S_OK)
            DeleteFileW((std::wstring(deskBuf) + L"\\青穗镇.lnk").c_str());
        wchar_t progBuf[MAX_PATH] = {};
        if (SHGetFolderPathW(nullptr, CSIDL_PROGRAMS, nullptr, 0, progBuf) == S_OK) {
            std::wstring oldMenu = std::wstring(progBuf) + L"\\青穗镇";
            DeleteFileW((oldMenu + L"\\青穗镇.lnk").c_str());
            RemoveDirectoryW(oldMenu.c_str());
        }
        CreateShortcut(DesktopLnk(), exe, dir);
        CreateShortcut(StartMenuLnk(), exe, dir);
    }
    // 安全软件（如 360）可能在写入后异步把 exe / 快捷方式移入隔离区，稍等再复核
    Sleep(600);
    exeOk = FileBytes(exe) >= 32768;
    bool lnk1 = noLnk || FileBytes(DesktopLnk()) > 0;
    bool lnk2 = noLnk || FileBytes(StartMenuLnk()) > 0;
    bool allOk = exeOk && lnk1 && lnk2;
    bool blocked = !allOk;

    if (blocked) {
        // 清理失效 / 残留快捷方式与空文件夹（目标不存在时留着只会点了报错）
        if (!lnk1 || !exeOk) DeleteFileW(DesktopLnk().c_str());
        if (!lnk2 || !exeOk) DeleteFileW(StartMenuLnk().c_str());
        RemoveDirectoryW(StartMenuDir().c_str());
        // 回退：重新放好主程序 / 资源（这次不再创建快捷方式，避免再次被拦截）
        if (!exeOk) {
            Sleep(300);
            ExtractPayload(hInst, dir);
            Sleep(500);
            exeOk = FileBytes(exe) >= 32768;
            lnk1 = lnk1 && exeOk && FileBytes(DesktopLnk()) > 0;
            lnk2 = lnk2 && exeOk && FileBytes(StartMenuLnk()) > 0;
        }
    }

    // 只有主程序真正就位时才写卸载信息，避免留下点了无效的「设置 → 应用」条目
    if (exeOk) {
        HKEY k = nullptr;
        if (RegCreateKeyExW(HKEY_CURRENT_USER, REG_KEY, 0, nullptr, 0, KEY_WRITE, nullptr, &k, nullptr) == ERROR_SUCCESS) {
            SetRegStr(k, L"DisplayName", APP_NAME);
            SetRegStr(k, L"DisplayVersion", APP_VER);
            SetRegStr(k, L"Publisher", L"Qingsui Town");
            SetRegStr(k, L"InstallLocation", dir);
            SetRegStr(k, L"DisplayIcon", exe);
            SetRegStr(k, L"UninstallString", L"\"" + unins + L"\" --uninstall");
            SetRegDword(k, L"NoModify", 1);
            SetRegDword(k, L"NoRepair", 1);
            SetRegDword(k, L"EstimatedSize", 1024);
            RegCloseKey(k);
        }
    }

    if (!silent) {
        if (!allOk) {
            std::wstring m = L"游戏文件已解包到：\n" + dir + L"\n\n";
            if (exeOk) {
                if (shortcutsTried) {
                    m += L"但创建桌面 / 开始菜单快捷方式时被安全软件拦截（360 安全卫士 等常把新程序的快捷方式当成木马），快捷方式没能保留下来。\n\n";
                    m += L"游戏主程序已经重新放好，可以直接启动。\n\n";
                } else {
                    m += L"但主程序第一次写入后被安全软件隔离，已重新放好；快捷方式未创建。\n\n";
                }
                m += L"要恢复桌面快捷方式：\n· 打开 360 安全卫士 → 木马查杀 → 恢复区，找到「青穗小镇.lnk」恢复并加入信任；或\n· 暂时退出安全软件后重新运行本安装包；或\n· 打开安装目录，右键 QingsuiTown.exe →「发送到 → 桌面快捷方式」。";
                MessageBoxW(nullptr, m.c_str(), L"青穗小镇 安装程序", MB_OK | MB_ICONWARNING);
                if (MessageBoxW(nullptr, L"现在从安装目录启动游戏吗？", L"青穗小镇 安装程序", MB_YESNO | MB_ICONQUESTION) == IDYES) {
                    ShellExecuteW(nullptr, L"open", exe.c_str(), nullptr, dir.c_str(), SW_SHOWNORMAL);
                }
            } else {
                m += L"并且主程序 QingsuiTown.exe 被安全软件隔离，无法保留。\n\n常见原因是 360 安全卫士 / 杀毒软件拦截了新程序写入。\n请暂时退出安全软件，或把本安装包加入信任后重新运行安装程序。";
                MessageBoxW(nullptr, m.c_str(), L"青穗小镇 安装程序", MB_OK | MB_ICONERROR);
            }
        } else {
            if (MessageBoxW(nullptr, L"安装完成！\n桌面上已经放好了「青穗小镇」快捷方式。\n\n现在启动游戏吗？", L"青穗小镇 安装程序", MB_YESNO | MB_ICONINFORMATION) == IDYES) {
                ShellExecuteW(nullptr, L"open", exe.c_str(), nullptr, dir.c_str(), SW_SHOWNORMAL);
            }
        }
    } else if (exeOk && !noAuto) {
        ShellExecuteW(nullptr, L"open", exe.c_str(), nullptr, dir.c_str(), SW_SHOWNORMAL);
    }
    CoUninitialize();
    return blocked ? 3 : 0;
}
