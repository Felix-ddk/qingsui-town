package com.qingsuitown.game;

import android.app.Activity;
import android.content.ContentValues;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.provider.MediaStore;
import android.view.View;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Collections;
import java.util.HashSet;
import java.util.Set;

public class MainActivity extends Activity {
    private WebView web;
    private ValueCallback<Uri[]> filePathCallback;
    private static final int REQ_FILE = 1001;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);

        // 允许通过 chrome://inspect 调试 WebView（单机游戏，便于 adb 真机排查，不影响玩家）
        WebView.setWebContentsDebuggingEnabled(true);
        web = new WebView(this);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(true);
        s.setAllowContentAccess(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setTextZoom(100);
        s.setSupportZoom(false);
        s.setBuiltInZoomControls(false);
        s.setDisplayZoomControls(false);
        web.setBackgroundColor(0xFF0F0D0B);
        web.setWebViewClient(new WebViewClient());
        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback, FileChooserParams params) {
                if (filePathCallback != null) filePathCallback.onReceiveValue(null);
                filePathCallback = callback;
                Intent i = new Intent(Intent.ACTION_GET_CONTENT);
                i.addCategory(Intent.CATEGORY_OPENABLE);
                i.setType("*/*");
                try {
                    startActivityForResult(Intent.createChooser(i, "选择存档文件"), REQ_FILE);
                } catch (Exception e) {
                    filePathCallback = null;
                    return false;
                }
                return true;
            }
        });
        web.addJavascriptInterface(new Native(), "FarmNative");

        FrameLayout root = new FrameLayout(this);
        root.setBackgroundColor(0xFF0F0D0B);
        root.addView(web, new FrameLayout.LayoutParams(FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT));
        setContentView(root);
        hideSystemBars();
        web.loadUrl("file:///android_asset/web/index.html");
    }

    private void hideSystemBars() {
        if (Build.VERSION.SDK_INT >= 30) {
            getWindow().setDecorFitsSystemWindows(false);
            WindowInsetsController c = getWindow().getInsetsController();
            if (c != null) {
                c.hide(WindowInsets.Type.systemBars());
                c.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
            }
        } else {
            getWindow().getDecorView().setSystemUiVisibility(
                    View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
                            | View.SYSTEM_UI_FLAG_FULLSCREEN
                            | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                            | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                            | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION
                            | View.SYSTEM_UI_FLAG_LAYOUT_STABLE);
        }
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) hideSystemBars();
    }

    @Override
    public void onBackPressed() {
        if (web != null) web.evaluateJavascript("window.__handleBack && window.__handleBack()", null);
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        if (requestCode == REQ_FILE) {
            if (filePathCallback != null) {
                Uri[] result = null;
                if (resultCode == RESULT_OK && data != null && data.getData() != null) {
                    result = new Uri[]{ data.getData() };
                }
                filePathCallback.onReceiveValue(result);
                filePathCallback = null;
            }
            return;
        }
        super.onActivityResult(requestCode, resultCode, data);
    }

    @Override
    protected void onPause() {
        if (web != null) {
            web.evaluateJavascript("window.__onAppHide && window.__onAppHide()", null);
            web.onPause();
        }
        super.onPause();
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (web != null) web.onResume();
        hideSystemBars();
    }

    @Override
    protected void onDestroy() {
        if (web != null) {
            web.evaluateJavascript("window.__onAppHide && window.__onAppHide()", null);
            web.destroy();
        }
        super.onDestroy();
    }

    // ---------------- 存档读写（供网页层调用） ----------------
    private File internalSave() {
        return new File(getFilesDir(), "save.json");
    }

    private File externalDir() {
        File d = getExternalFilesDir(null);
        if (d == null) return null;
        if (!d.exists()) d.mkdirs();
        return d;
    }

    private File externalSave() {
        File d = externalDir();
        return d == null ? null : new File(d, "save.json");
    }

    private static String readFile(File f) {
        try (FileInputStream in = new FileInputStream(f)) {
            ByteArrayOutputStream bos = new ByteArrayOutputStream();
            byte[] buf = new byte[8192];
            int n;
            while ((n = in.read(buf)) > 0) bos.write(buf, 0, n);
            return new String(bos.toByteArray(), StandardCharsets.UTF_8);
        } catch (Exception e) {
            return "";
        }
    }

    private static boolean writeAtomic(File f, String text) {
        try {
            File tmp = new File(f.getParentFile(), f.getName() + ".tmp");
            try (FileOutputStream out = new FileOutputStream(tmp)) {
                out.write(text.getBytes(StandardCharsets.UTF_8));
                out.getFD().sync();
            }
            if (f.exists()) f.delete();
            return tmp.renameTo(f);
        } catch (Exception e) {
            return false;
        }
    }

    private File internalSavesDir() {
        File d = new File(getFilesDir(), "saves");
        if (!d.exists()) d.mkdirs();
        return d;
    }

    private File externalSavesDir() {
        File root = externalDir();
        if (root == null) return null;
        File d = new File(root, "saves");
        if (!d.exists()) d.mkdirs();
        return d;
    }

    /** 名称会直接作为文件名：不允许路径分隔符、控制字符和 Windows 保留字符。 */
    private static boolean validSaveName(String name) {
        if (name == null) return false;
        name = name.trim();
        if (name.isEmpty() || name.length() > 64 || name.equals(".") || name.equals("..") || name.startsWith(".")) return false;
        for (int i = 0; i < name.length(); i++) {
            char c = name.charAt(i);
            if (c < 32 || c == '\\' || c == '/' || c == ':' || c == '*' || c == '?' ||
                c == '"' || c == '<' || c == '>' || c == '|') return false;
        }
        return true;
    }

    private static File namedSave(File dir, String name) {
        return dir == null ? null : new File(dir, name + ".json");
    }

    private void addNames(File dir, Set<String> names) {
        if (dir == null) return;
        File[] files = dir.listFiles();
        if (files == null) return;
        for (File f : files) {
            if (!f.isFile()) continue;
            String n = f.getName();
            if (!n.endsWith(".json") || n.length() <= 5) continue;
            String stem = n.substring(0, n.length() - 5);
            if (validSaveName(stem)) names.add(stem);
        }
    }

    public class Native {
        /** 读档：外部存档（USB 可直接拖入/拖出）与内部存档谁新用谁 */
        @JavascriptInterface
        public String readSave() {
            try {
                File in = internalSave();
                File ex = externalSave();
                boolean hasIn = in.exists() && in.length() > 10;
                boolean hasEx = ex != null && ex.exists() && ex.length() > 10;
                if (hasEx && (!hasIn || ex.lastModified() >= in.lastModified())) return readFile(ex);
                if (hasIn) return readFile(in);
            } catch (Exception e) { /* ignore */ }
            return "";
        }

        @JavascriptInterface
        public boolean writeSave(String json) {
            boolean ok = writeAtomic(internalSave(), json);
            File ex = externalSave();
            if (ex != null) ok = writeAtomic(ex, json) || ok;
            return ok;
        }

        /** 命名存档列表（内部目录与外部可拷贝目录取并集） */
        @JavascriptInterface
        public String listSaves() {
            try {
                Set<String> names = new HashSet<>();
                addNames(internalSavesDir(), names);
                addNames(externalSavesDir(), names);
                ArrayList<String> sorted = new ArrayList<>(names);
                Collections.sort(sorted);
                StringBuilder sb = new StringBuilder();
                for (String n : sorted) sb.append(n).append('\n');
                return sb.toString();
            } catch (Exception e) { return ""; }
        }

        /** 读命名存档：外部目录较新则用外部（方便 USB 直接把 <名字>.json 拷进 saves/） */
        @JavascriptInterface
        public String readSaveNamed(String name) {
            try {
                name = name == null ? "" : name.trim();
                if (!validSaveName(name)) return "";
                File in = namedSave(internalSavesDir(), name);
                File ex = namedSave(externalSavesDir(), name);
                boolean hasIn = in != null && in.exists() && in.length() > 10;
                boolean hasEx = ex != null && ex.exists() && ex.length() > 10;
                if (hasEx && (!hasIn || ex.lastModified() >= in.lastModified())) return readFile(ex);
                if (hasIn) return readFile(in);
            } catch (Exception e) { /* ignore */ }
            return "";
        }

        /** 写命名存档，并镜像到外部 files/saves/，插 USB 后可直接拷贝 */
        @JavascriptInterface
        public boolean writeSaveNamed(String name, String json) {
            try {
                name = name == null ? "" : name.trim();
                if (!validSaveName(name)) return false;
                boolean ok = writeAtomic(namedSave(internalSavesDir(), name), json);
                File ex = namedSave(externalSavesDir(), name);
                if (ex != null) ok = writeAtomic(ex, json) || ok;
                return ok;
            } catch (Exception e) { return false; }
        }

        @JavascriptInterface
        public boolean deleteSaveNamed(String name) {
            try {
                name = name == null ? "" : name.trim();
                if (!validSaveName(name)) return false;
                File a = namedSave(internalSavesDir(), name);
                File b = namedSave(externalSavesDir(), name);
                boolean ok = false;
                if (a != null && a.exists()) ok = a.delete() || ok;
                if (b != null && b.exists()) ok = b.delete() || ok;
                return ok;
            } catch (Exception e) { return false; }
        }

        @JavascriptInterface
        public boolean renameSaveNamed(String oldName, String newName) {
            try {
                oldName = oldName == null ? "" : oldName.trim();
                newName = newName == null ? "" : newName.trim();
                if (!validSaveName(oldName) || !validSaveName(newName)) return false;
                if (oldName.equals(newName)) return false;
                File inDir = internalSavesDir(), exDir = externalSavesDir();
                File inNew = namedSave(inDir, newName), exNew = namedSave(exDir, newName);
                if ((inNew != null && inNew.exists()) || (exNew != null && exNew.exists())) return false;
                boolean ok = false;
                File inOld = namedSave(inDir, oldName), exOld = namedSave(exDir, oldName);
                if (inOld != null && inOld.exists()) ok = inOld.renameTo(inNew) || ok;
                if (exOld != null && exOld.exists()) ok = exOld.renameTo(exNew) || ok;
                return ok;
            } catch (Exception e) { return false; }
        }

        /** 导出副本到公共 Download/青穗小镇/save.json（免存储权限） */
        @JavascriptInterface
        public String exportSave(String json) {
            return exportSaveNamed("存档", json);
        }

        /**
         * 导出命名副本到公共 Download/青穗小镇/<名字>.json，同时镜像到外部 files/saves/。
         * 成功返回保存位置；彻底失败返回空串（由网页层提示「导出失败」），不再在失败时谎报路径。
         */
        @JavascriptInterface
        public String exportSaveNamed(String name, String json) {
            try {
                if (json == null) json = "";
                name = name == null ? "存档" : name.trim();
                if (!validSaveName(name)) name = "存档";
                writeSaveNamed(name, json);
                String fileName = name + ".json";
                if (Build.VERSION.SDK_INT >= 29) {
                    Uri uri = null;
                    try {
                        ContentValues v = new ContentValues();
                        v.put(MediaStore.MediaColumns.DISPLAY_NAME, fileName);
                        v.put(MediaStore.MediaColumns.MIME_TYPE, "application/json");
                        v.put(MediaStore.MediaColumns.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS + "/青穗小镇");
                        uri = getContentResolver().insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, v);
                        if (uri != null) {
                            try (OutputStream os = getContentResolver().openOutputStream(uri)) {
                                if (os == null) throw new IOException("openOutputStream returned null");
                                os.write(json.getBytes(StandardCharsets.UTF_8));
                            }
                            return "Download/青穗小镇/" + fileName;
                        }
                    } catch (Exception e) {
                        // 清掉可能留下的空条目，避免公共目录出现 0 字节文件
                        if (uri != null) {
                            try { getContentResolver().delete(uri, null, null); } catch (Exception ignored) { }
                        }
                    }
                }
                // 兜底：应用外部专属目录（插 USB 可在 Android/data/.../files/saves 找到，无需权限）
                File ex = namedSave(externalSavesDir(), name);
                if (ex != null && ex.exists() && ex.length() > 10) {
                    return "Android/data/com.qingsuitown.game/files/saves/" + fileName;
                }
                return "";
            } catch (Exception e) {
                return "";
            }
        }

        @JavascriptInterface
        public void openFolder() {
            // 无第三方文件管理器依赖：仅提示路径（由 JS 显示）
        }

        @JavascriptInterface
        public void exitApp() {
            runOnUiThread(new Runnable() {
                @Override public void run() { finish(); }
            });
        }
    }
}
