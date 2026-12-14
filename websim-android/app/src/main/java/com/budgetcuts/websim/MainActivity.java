package com.budgetcuts.websim;

import android.Manifest;
import android.app.Activity;
import android.app.AlertDialog;
import android.app.DownloadManager;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.os.Message;
import android.view.MotionEvent;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowManager;
import android.webkit.CookieManager;
import android.webkit.PermissionRequest;
import android.webkit.URLUtil;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.Toast;

import java.util.ArrayList;

/**
 * WebSim with no browser UI: one full-screen WebView.
 *  - Back = go back (press twice on the first page to exit)
 *  - Tap with THREE fingers anywhere = little menu (home, reload, copy link, open in Chrome...)
 */
public class MainActivity extends Activity {
    private static final String HOME = "https://websim.com/";
    private static final int PICK_FILE = 42;
    private static final int ASK_PERMS = 43;

    private FrameLayout root;
    private WebView web;          // the main page
    private WebView popup;        // window.open() popups (sign-in windows etc.)
    private View fullView;        // fullscreen video / canvas
    private WebChromeClient.CustomViewCallback fullCallback;
    private ValueCallback<Uri[]> fileCallback;
    private PermissionRequest pendingPerm;
    private SharedPreferences prefs;
    private long lastBack;
    private boolean threeFinger;
    private int aboutTaps;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        prefs = getSharedPreferences("sim", MODE_PRIVATE);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        if (Build.VERSION.SDK_INT >= 28) {
            getWindow().getAttributes().layoutInDisplayCutoutMode =
                    WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
        }
        root = new FrameLayout(this);
        root.setBackgroundColor(Color.parseColor("#0E0E12"));
        web = makeWebView();
        root.addView(web, new FrameLayout.LayoutParams(-1, -1));
        setContentView(root);
        hideSystemBars();

        CookieManager cm = CookieManager.getInstance();
        cm.setAcceptCookie(true);
        cm.setAcceptThirdPartyCookies(web, true);

        if (state != null) {
            web.restoreState(state);
        } else {
            Uri link = getIntent() != null ? getIntent().getData() : null;
            web.loadUrl(link != null ? link.toString() : prefs.getString("last", HOME));
        }
    }

    @Override
    protected void onNewIntent(Intent i) {
        super.onNewIntent(i);
        if (i.getData() != null) web.loadUrl(i.getData().toString());
    }

    private WebView makeWebView() {
        WebView w = new WebView(this);
        w.setBackgroundColor(Color.parseColor("#0E0E12"));
        WebSettings s = w.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setJavaScriptCanOpenWindowsAutomatically(true);
        s.setSupportMultipleWindows(true);
        s.setLoadWithOverviewMode(true);
        s.setUseWideViewPort(true);
        s.setBuiltInZoomControls(true);
        s.setDisplayZoomControls(false);
        s.setAllowFileAccess(false);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_COMPATIBILITY_MODE);
        // Look like normal Chrome (drop the "wv" WebView marker) so Google sign-in doesn't refuse us.
        s.setUserAgentString(s.getUserAgentString()
                .replace("; wv)", ")")
                .replaceAll("Version/\\d+\\.\\d+ ", ""));
        CookieManager.getInstance().setAcceptThirdPartyCookies(w, true);

        w.setWebViewClient(new Client());
        w.setWebChromeClient(new Chrome());
        w.setDownloadListener((url, ua, disposition, mime, len) -> download(url, ua, disposition, mime));
        return w;
    }

    // ---------- page loading ----------
    private class Client extends WebViewClient {
        @Override
        public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest req) {
            Uri u = req.getUrl();
            String scheme = u.getScheme() == null ? "" : u.getScheme();
            if (scheme.equals("http") || scheme.equals("https") || scheme.equals("about") || scheme.equals("blob") || scheme.equals("data")) {
                return false; // stay in the app
            }
            // mailto:, intent:, market:, discord: ... hand to the phone
            try {
                Intent i = scheme.equals("intent") ? Intent.parseUri(u.toString(), Intent.URI_INTENT_SCHEME) : new Intent(Intent.ACTION_VIEW, u);
                startActivity(i);
            } catch (Exception e) { toast("No app can open that link"); }
            return true;
        }

        @Override
        public void onPageFinished(WebView v, String url) {
            if (v == web && url != null && url.startsWith("http")) prefs.edit().putString("last", url).apply();
            CookieManager.getInstance().flush();
        }

        @Override
        public void onReceivedError(WebView v, WebResourceRequest req, WebResourceError err) {
            if (!req.isForMainFrame()) return;
            String failed = req.getUrl().toString().replace("'", "%27");
            v.loadDataWithBaseURL(null,
                    "<html><body style='background:#0E0E12;color:#ddd;font-family:sans-serif;display:flex;flex-direction:column;"
                            + "align-items:center;justify-content:center;height:100vh;margin:0;text-align:center'>"
                            + "<div style='font-size:64px'>&#128225;</div><h2>No signal</h2>"
                            + "<p style='opacity:.7;max-width:80%'>" + err.getDescription() + "</p>"
                            + "<button style='font-size:18px;padding:12px 28px;border-radius:24px;border:0;background:#7c5cff;color:#fff' "
                            + "onclick=\"location.href='" + failed + "'\">Try again</button></body></html>",
                    "text/html", "UTF-8", failed);
        }
    }

    // ---------- popups, fullscreen, uploads, camera/mic ----------
    private class Chrome extends WebChromeClient {
        @Override
        public boolean onCreateWindow(WebView v, boolean dialog, boolean userGesture, Message msg) {
            closePopup();
            popup = makeWebView();
            root.addView(popup, new FrameLayout.LayoutParams(-1, -1));
            ((WebView.WebViewTransport) msg.obj).setWebView(popup);
            msg.sendToTarget();
            return true;
        }

        @Override
        public void onCloseWindow(WebView w) {
            if (w == popup) closePopup();
        }

        @Override
        public void onShowCustomView(View view, CustomViewCallback cb) {
            if (fullView != null) { cb.onCustomViewHidden(); return; }
            fullView = view;
            fullCallback = cb;
            root.addView(view, new FrameLayout.LayoutParams(-1, -1));
            hideSystemBars();
        }

        @Override
        public void onHideCustomView() { exitFullscreen(); }

        @Override
        public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> cb, FileChooserParams p) {
            if (fileCallback != null) fileCallback.onReceiveValue(null);
            fileCallback = cb;
            Intent i;
            try { i = p.createIntent(); } catch (Exception e) { i = new Intent(Intent.ACTION_GET_CONTENT).setType("*/*"); }
            i.addCategory(Intent.CATEGORY_OPENABLE);
            if (p.getMode() == FileChooserParams.MODE_OPEN_MULTIPLE) i.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true);
            try { startActivityForResult(Intent.createChooser(i, "Choose file"), PICK_FILE); }
            catch (Exception e) { fileCallback = null; return false; }
            return true;
        }

        @Override
        public void onPermissionRequest(PermissionRequest req) {
            runOnUiThread(() -> {
                ArrayList<String> need = new ArrayList<>();
                for (String r : req.getResources()) {
                    if (r.equals(PermissionRequest.RESOURCE_VIDEO_CAPTURE)) need.add(Manifest.permission.CAMERA);
                    if (r.equals(PermissionRequest.RESOURCE_AUDIO_CAPTURE)) need.add(Manifest.permission.RECORD_AUDIO);
                }
                ArrayList<String> missing = new ArrayList<>();
                for (String n : need) if (checkSelfPermission(n) != PackageManager.PERMISSION_GRANTED) missing.add(n);
                if (missing.isEmpty()) { req.grant(req.getResources()); return; }
                pendingPerm = req;
                requestPermissions(missing.toArray(new String[0]), ASK_PERMS);
            });
        }
    }

    @Override
    public void onRequestPermissionsResult(int code, String[] perms, int[] results) {
        if (code == ASK_PERMS && pendingPerm != null) {
            boolean ok = true;
            for (int r : results) ok &= r == PackageManager.PERMISSION_GRANTED;
            if (ok) pendingPerm.grant(pendingPerm.getResources()); else pendingPerm.deny();
            pendingPerm = null;
        }
    }

    @Override
    protected void onActivityResult(int req, int res, Intent data) {
        if (req == PICK_FILE && fileCallback != null) {
            Uri[] out = null;
            if (res == RESULT_OK && data != null) {
                if (data.getClipData() != null) {
                    out = new Uri[data.getClipData().getItemCount()];
                    for (int i = 0; i < out.length; i++) out[i] = data.getClipData().getItemAt(i).getUri();
                } else if (data.getData() != null) out = new Uri[]{data.getData()};
            }
            fileCallback.onReceiveValue(out);
            fileCallback = null;
        } else super.onActivityResult(req, res, data);
    }

    private void download(String url, String ua, String disposition, String mime) {
        if (!url.startsWith("http")) { toast("That download only works in a normal browser"); return; }
        try {
            String name = URLUtil.guessFileName(url, disposition, mime);
            DownloadManager.Request r = new DownloadManager.Request(Uri.parse(url));
            r.setMimeType(mime);
            r.addRequestHeader("Cookie", CookieManager.getInstance().getCookie(url));
            r.addRequestHeader("User-Agent", ua);
            r.setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED);
            r.setDestinationInExternalPublicDir(Environment.DIRECTORY_DOWNLOADS, name);
            ((DownloadManager) getSystemService(DOWNLOAD_SERVICE)).enqueue(r);
            toast("Downloading " + name);
        } catch (Exception e) { toast("Download failed"); }
    }

    // ---------- three-finger tap menu ----------
    @Override
    public boolean dispatchTouchEvent(MotionEvent e) {
        int a = e.getActionMasked();
        if (a == MotionEvent.ACTION_POINTER_DOWN && e.getPointerCount() == 3 && !threeFinger) {
            threeFinger = true;
            MotionEvent cancel = MotionEvent.obtain(e);
            cancel.setAction(MotionEvent.ACTION_CANCEL);
            super.dispatchTouchEvent(cancel); // stop the page reacting to the gesture
            cancel.recycle();
            showMenu();
            return true;
        }
        if (threeFinger) {
            if (a == MotionEvent.ACTION_UP || a == MotionEvent.ACTION_CANCEL) threeFinger = false;
            return true;
        }
        return super.dispatchTouchEvent(e);
    }

    private void showMenu() {
        final WebView w = popup != null ? popup : web;
        String[] items = {"Home", "Reload", "Go forward", "Copy link", "Share link", "Open in browser", "Clear cache", "About"};
        new AlertDialog.Builder(this, android.R.style.Theme_DeviceDefault_Dialog_Alert)
                .setTitle(w.getTitle() == null || w.getTitle().isEmpty() ? "WebSim" : w.getTitle())
                .setItems(items, (d, which) -> {
                    String url = w.getUrl() == null ? HOME : w.getUrl();
                    switch (which) {
                        case 0: closePopup(); web.loadUrl(HOME); break;
                        case 1: w.reload(); break;
                        case 2: if (w.canGoForward()) w.goForward(); else toast("Nowhere to go forward"); break;
                        case 3:
                            ((ClipboardManager) getSystemService(CLIPBOARD_SERVICE)).setPrimaryClip(ClipData.newPlainText("link", url));
                            toast("Link copied");
                            break;
                        case 4:
                            startActivity(Intent.createChooser(new Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, url), "Share"));
                            break;
                        case 5:
                            try { startActivity(Intent.createChooser(new Intent(Intent.ACTION_VIEW, Uri.parse(url)), "Open with")); }
                            catch (Exception ex) { toast("No browser found"); }
                            break;
                        case 6: w.clearCache(true); toast("Cache cleared (you're still signed in)"); w.reload(); break;
                        case 7: about(); break;
                    }
                })
                .show();
    }

    private void about() {
        aboutTaps++;
        if (aboutTaps >= 7) {
            aboutTaps = 0;
            new AlertDialog.Builder(this, android.R.style.Theme_DeviceDefault_Dialog_Alert)
                    .setTitle("🦐 Doctor Florp has entered the sim")
                    .setMessage("Doctor Florp moves like a knight, a bishop and a shrimp at the same time.\n\n"
                            + "Funding for this easter egg was cut. — BudgetCutsModding")
                    .setPositiveButton("Florp", null)
                    .show();
            return;
        }
        toast("WebSim app by BudgetCutsModding · v" + versionName()
                + (aboutTaps >= 3 ? "  (" + (7 - aboutTaps) + " more...)" : ""));
    }

    private String versionName() {
        try { return getPackageManager().getPackageInfo(getPackageName(), 0).versionName; }
        catch (Exception e) { return "?"; }
    }

    // ---------- back button ----------
    @Override
    public void onBackPressed() {
        if (fullView != null) { exitFullscreen(); return; }
        if (popup != null) {
            if (popup.canGoBack()) popup.goBack(); else closePopup();
            return;
        }
        if (web.canGoBack()) { web.goBack(); return; }
        long now = System.currentTimeMillis();
        if (now - lastBack < 2000) { finish(); return; }
        lastBack = now;
        toast("Press back again to exit");
    }

    private void closePopup() {
        if (popup == null) return;
        root.removeView(popup);
        popup.destroy();
        popup = null;
    }

    private void exitFullscreen() {
        if (fullView == null) return;
        root.removeView(fullView);
        fullView = null;
        if (fullCallback != null) fullCallback.onCustomViewHidden();
        fullCallback = null;
        hideSystemBars();
    }

    // ---------- immersive full screen ----------
    @Override
    public void onWindowFocusChanged(boolean focus) {
        super.onWindowFocusChanged(focus);
        if (focus) hideSystemBars();
    }

    @SuppressWarnings("deprecation")
    private void hideSystemBars() {
        getWindow().getDecorView().setSystemUiVisibility(
                View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                        | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LAYOUT_STABLE);
    }

    private void toast(String s) { Toast.makeText(this, s, Toast.LENGTH_SHORT).show(); }

    @Override protected void onPause() { super.onPause(); web.onPause(); CookieManager.getInstance().flush(); }
    @Override protected void onResume() { super.onResume(); web.onResume(); hideSystemBars(); }
    @Override protected void onSaveInstanceState(Bundle out) { super.onSaveInstanceState(out); web.saveState(out); }
    @Override protected void onDestroy() {
        closePopup();
        if (web != null) { ((ViewGroup) web.getParent()).removeView(web); web.destroy(); }
        super.onDestroy();
    }
}
