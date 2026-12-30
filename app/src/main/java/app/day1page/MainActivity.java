package app.day1page;

import android.Manifest;
import android.app.Activity;
import android.app.KeyguardManager;
import android.app.NotificationManager;
import android.content.ActivityNotFoundException;
import android.content.ContentValues;
import android.content.Intent;
import android.content.pm.ApplicationInfo;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.graphics.Insets;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.provider.MediaStore;
import android.provider.Settings;
import android.view.View;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.Toast;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.Base64;
import java.util.Collections;
import java.util.Date;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import org.json.JSONArray;
import org.json.JSONObject;

/**
 * Shows the planner page that ships inside the app. The page itself has no way onto the internet: every address except
 * its own files is refused here. Only the backup email (Mail.java) uses the connection.
 */
public final class MainActivity extends Activity {
    private static final String HOME = "https://appassets.androidplatform.net/";
    private static final int PICTURE = 41, SAVE = 42, OPEN = 43, UNLOCK = 44;
    private static final ExecutorService work = Executors.newSingleThreadExecutor();

    private WebView web;
    private FrameLayout root;
    private ValueCallback<Uri[]> picture;
    private byte[] saving, opened;
    private String restoreText = "";

    @Override
    protected void onCreate(Bundle saved) {
        super.onCreate(saved);
        Reminders.channels(this);
        if ((getApplicationInfo().flags & ApplicationInfo.FLAG_DEBUGGABLE) != 0) WebView.setWebContentsDebuggingEnabled(true);
        root = new FrameLayout(this);
        web = new WebView(this);
        web.setBackgroundColor(Color.TRANSPARENT);
        root.addView(web, new FrameLayout.LayoutParams(-1, -1));
        setContentView(root);
        // Keeps the page clear of the status bar, the gesture bar, the camera notch and the keyboard.
        if (Build.VERSION.SDK_INT >= 30) {
            getWindow().setDecorFitsSystemWindows(false);
            root.setOnApplyWindowInsetsListener((v, i) -> {
                Insets b = i.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
                v.setPadding(b.left, b.top, b.right, b.bottom);
                return WindowInsets.CONSUMED;
            });
        } else {
            root.setFitsSystemWindows(true);
        }
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setSupportZoom(false);
        web.setWebViewClient(new Client());
        web.setWebChromeClient(new Chrome());
        web.addJavascriptInterface(new Bridge(), "Phone");
        web.loadUrl(HOME + "index.html" + place(getIntent()));
        BackupJob.plan(this);
        work.execute(() -> { Store.dailyCopy(this, Store.day(new Date())); Reminders.next(this); });
    }

    private static String place(Intent i) {
        String go = i == null ? null : i.getStringExtra("go");
        return go != null && go.matches("[a-z]{1,12}") ? "#" + go : "";
    }

    @Override
    protected void onNewIntent(Intent i) {
        super.onNewIntent(i);
        String p = place(i);
        if (!p.isEmpty()) tell("go", JSONObject.quote(p.substring(1)));
    }

    @Override
    protected void onResume() {
        super.onResume();
        web.onResume();
        tell("resume", "null");
        backUpIfDue();
    }

    @Override
    protected void onPause() {
        super.onPause();
        tell("pause", "null");
        web.onPause();
    }

    /** In case the phone's battery saver holds the background job back. */
    private void backUpIfDue() {
        if (!Mail.on(this) || !Mail.dueToday(this)) return;
        work.execute(() -> { Mail.send(getApplicationContext(), false); tell("mail", Mail.state(this)); });
    }

    @Override
    public void onBackPressed() {
        web.evaluateJavascript("window.phoneBack?phoneBack():false", r -> { if (!"true".equals(r)) moveTaskToBack(true); });
    }

    /** Calls phone(kind, value) in the page. The value is already JSON. */
    private void tell(String kind, String json) {
        runOnUiThread(() -> web.evaluateJavascript("window.phone&&phone(" + JSONObject.quote(kind) + "," + json.replace("\u2028", "").replace("\u2029", "") + ")", null));
    }

    private void toast(String s) {
        runOnUiThread(() -> Toast.makeText(this, s, Toast.LENGTH_LONG).show());
    }

    private void open(Intent i, int code) {
        try { startActivityForResult(i, code); } catch (ActivityNotFoundException e) { toast("This phone has no app for that."); }
    }

    private void saveAs(byte[] data, String name, String mime) {
        saving = data;
        open(new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType(mime).putExtra(Intent.EXTRA_TITLE, name), SAVE);
    }

    @Override
    protected void onActivityResult(int req, int res, Intent data) {
        super.onActivityResult(req, res, data);
        Uri uri = res == RESULT_OK && data != null ? data.getData() : null;
        if (req == PICTURE) {
            if (picture != null) picture.onReceiveValue(uri == null ? null : new Uri[]{uri});
            picture = null;
        } else if (req == SAVE) {
            byte[] b = saving;
            saving = null;
            if (uri == null || b == null) return;
            work.execute(() -> {
                try (OutputStream o = getContentResolver().openOutputStream(uri, "wt")) { o.write(b); tell("saved", "true"); }
                catch (Exception e) { tell("saved", "false"); }
            });
        } else if (req == OPEN && uri != null) {
            work.execute(() -> {
                try (InputStream in = getContentResolver().openInputStream(uri)) {
                    opened = Store.all(in, 128 << 20);
                    if (Crypt.isLocked(opened)) { tell("restore", "\"locked\""); return; }
                    restoreText = new String(opened, StandardCharsets.UTF_8);
                    opened = null;
                    tell("restore", "\"ready\"");
                } catch (Exception e) { tell("restore", "\"unreadable\""); }
            });
        } else if (req == UNLOCK && res == RESULT_OK) {
            Vault.clearPin(this);
            recents(true);
            tell("pin", "\"cleared\"");
        }
    }

    /** With a PIN set, the recent-apps screen shows no picture of your planner. */
    private void recents(boolean show) {
        if (Build.VERSION.SDK_INT >= 33) runOnUiThread(() -> setRecentsScreenshotEnabled(show));
    }

    private final class Client extends WebViewClient {
        @Override
        public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
            Uri u = r.getUrl();
            String path = u.getPath() == null ? "" : u.getPath().substring(1);
            if (u.toString().startsWith(HOME) && path.matches("[a-zA-Z0-9/_.-]+") && !path.contains("..")) {
                try {
                    String type = path.endsWith(".html") ? "text/html" : path.endsWith(".js") ? "text/javascript" : path.endsWith(".css") ? "text/css" : path.endsWith(".woff2") ? "font/woff2" : "application/octet-stream";
                    return new WebResourceResponse(type, type.startsWith("text") ? "utf-8" : null, getAssets().open(path));
                } catch (IOException ignored) { }
            }
            return new WebResourceResponse("text/plain", "utf-8", 404, "Not here", Collections.emptyMap(), new ByteArrayInputStream(new byte[0]));
        }

        @Override
        public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
            Uri u = r.getUrl();
            if (u.toString().startsWith(HOME)) return false;
            // Call, WhatsApp and help links open in the phone's own apps.
            if ("tel".equals(u.getScheme()) || "https".equals(u.getScheme())) {
                try { startActivity(new Intent("tel".equals(u.getScheme()) ? Intent.ACTION_DIAL : Intent.ACTION_VIEW, u)); }
                catch (ActivityNotFoundException e) { toast("This phone has no app for that."); }
            }
            return true;
        }
    }

    private final class Chrome extends WebChromeClient {
        @Override
        public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> cb, FileChooserParams p) {
            if (picture != null) picture.onReceiveValue(null);
            picture = cb;
            try {
                startActivityForResult(new Intent(Intent.ACTION_GET_CONTENT).addCategory(Intent.CATEGORY_OPENABLE).setType("image/*"), PICTURE);
                return true;
            } catch (ActivityNotFoundException e) {
                picture = null;
                return false;
            }
        }
    }

    /** What the page can ask the phone to do. */
    private final class Bridge {
        // ---- data ----
        @JavascriptInterface public String keys() { return Store.keys(MainActivity.this); }
        @JavascriptInterface public String get(String k) { return Store.get(MainActivity.this, k, false); }
        @JavascriptInterface public String spare(String k) { return Store.get(MainActivity.this, k, true); }
        @JavascriptInterface public boolean put(String k, String v) { return Store.put(MainActivity.this, k, v); }
        @JavascriptInterface public void del(String k) { Store.del(MainActivity.this, k); }
        @JavascriptInterface public String copies() { return new JSONArray(java.util.Arrays.asList(Store.copies(MainActivity.this))).toString(); }
        @JavascriptInterface public String copy(String name) { return Store.copy(MainActivity.this, name); }
        @JavascriptInterface public void keepCopy() {
            Store.dailyCopy(MainActivity.this, Store.day(new Date()) + "-before-restore-" + System.currentTimeMillis() % 100000);
        }

        // ---- the phone ----
        @JavascriptInterface public String version() {
            try { return getPackageManager().getPackageInfo(getPackageName(), 0).versionName; } catch (PackageManager.NameNotFoundException e) { return ""; }
        }
        @JavascriptInterface public String region() { return java.util.Locale.getDefault().getCountry(); }
        @JavascriptInterface public void buzz(int ms) {
            Vibrator v = getSystemService(Vibrator.class);
            if (v != null && v.hasVibrator()) v.vibrate(VibrationEffect.createOneShot(Math.max(1, Math.min(ms, 1500)), VibrationEffect.DEFAULT_AMPLITUDE));
        }
        @JavascriptInterface public void awake(boolean on) { runOnUiThread(() -> web.setKeepScreenOn(on)); }
        @JavascriptInterface public void bars(String paper, boolean dark) {
            if (paper == null || !paper.matches("#[0-9a-fA-F]{6}")) return;
            runOnUiThread(() -> {
                root.setBackgroundColor(Color.parseColor(paper));
                if (Build.VERSION.SDK_INT >= 30) {
                    int light = WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS | WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS;
                    WindowInsetsController w = getWindow().getInsetsController();
                    if (w != null) w.setSystemBarsAppearance(dark ? 0 : light, light);
                } else {
                    getWindow().setStatusBarColor(Color.parseColor(paper));
                    getWindow().setNavigationBarColor(Color.parseColor(paper));
                    getWindow().getDecorView().setSystemUiVisibility(dark ? 0 : View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR | View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR);
                }
            });
        }

        // ---- reminders ----
        @JavascriptInterface public void remind(String list) { Reminders.set(MainActivity.this, list); }
        @JavascriptInterface public boolean canNotify() { return getSystemService(NotificationManager.class).areNotificationsEnabled(); }
        @JavascriptInterface public void askNotify() {
            runOnUiThread(() -> {
                if (Build.VERSION.SDK_INT >= 33 && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED
                    && (shouldShowRequestPermissionRationale(Manifest.permission.POST_NOTIFICATIONS) || !getPreferences(MODE_PRIVATE).getBoolean("asked", false))) {
                    getPreferences(MODE_PRIVATE).edit().putBoolean("asked", true).apply();
                    requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS}, 1);
                } else if (!canNotify()) {
                    open(new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE, getPackageName()), 0);
                }
            });
        }
        @JavascriptInterface public void testNotify() { Reminders.show(MainActivity.this, "daily", "test", "Reminders are working", "This is what a Day 1 reminder looks like.", "page"); }

        // ---- PIN ----
        @JavascriptInterface public boolean hasPin() { return Vault.hasPin(MainActivity.this); }
        @JavascriptInterface public boolean setPin(String p) { boolean ok = Vault.setPin(MainActivity.this, p); if (ok) recents(false); return ok; }
        @JavascriptInterface public String checkPin(String p) { return Vault.checkPin(MainActivity.this, p); }
        @JavascriptInterface public void clearPin(String p) { if ("ok".equals(Vault.checkPin(MainActivity.this, p))) { Vault.clearPin(MainActivity.this); recents(true); tell("pin", "\"cleared\""); } }
        @JavascriptInterface public void forgotPin() {
            Intent i = getSystemService(KeyguardManager.class).createConfirmDeviceCredentialIntent("Reset your Day 1 PIN", "Unlock with your phone's own screen lock to remove the PIN.");
            if (i == null) toast("This phone has no screen lock, so there is nothing to check who you are.");
            else runOnUiThread(() -> open(i, UNLOCK));
        }

        // ---- backup ----
        @JavascriptInterface public String mail() { return Mail.state(MainActivity.this); }
        @JavascriptInterface public void mailStart(String json) { work.execute(() -> mailDone("code", Mail.start(MainActivity.this, json))); }
        @JavascriptInterface public void mailApprove(String code) { work.execute(() -> mailDone("approved", Mail.approve(MainActivity.this, code))); }
        @JavascriptInterface public void mailNow() { work.execute(() -> mailDone("sent", Mail.send(MainActivity.this, true))); }
        /** Today's backup, unless the background job has already sent it. */
        @JavascriptInterface public void mailToday() { work.execute(() -> mailDone("sent", Mail.send(MainActivity.this, false))); }
        @JavascriptInterface public String mailOption(String name, String value) { Mail.option(MainActivity.this, name, value); return mail(); }
        private void mailDone(String step, String err) { tell("mailDone", "{\"step\":\"" + step + "\",\"err\":" + JSONObject.quote(err) + "}"); }

        @JavascriptInterface public void saveBackup(String password) {
            work.execute(() -> {
                try {
                    byte[] b = Store.snapshot(MainActivity.this, true);
                    boolean lock = password != null && !password.isEmpty();
                    byte[] file = lock ? Crypt.lock(b, password) : b;
                    runOnUiThread(() -> saveAs(file, "day1-backup-" + Store.day(new Date()) + (lock ? "-locked" : "") + ".json", "application/json"));
                } catch (Exception e) { tell("saved", "false"); }
            });
        }
        @JavascriptInterface public void openBackup() { runOnUiThread(() -> open(new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("*/*"), OPEN)); }
        @JavascriptInterface public void unlockBackup(String password) {
            work.execute(() -> {
                try {
                    restoreText = new String(Crypt.unlock(opened, password), StandardCharsets.UTF_8);
                    opened = null;
                    tell("restore", "\"ready\"");
                } catch (Exception e) { tell("restore", "\"wrong\""); }
            });
        }
        @JavascriptInterface public String takeBackup() { String s = restoreText; restoreText = ""; return s; }

        /** Puts the journey picture in Pictures/Day 1 and opens the share sheet. Before Android 10 it saves it as a file instead. */
        @JavascriptInterface public void sharePicture(String b64) {
            byte[] png = Base64.getDecoder().decode(b64);
            String name = "day1-" + System.currentTimeMillis() + ".png";
            if (Build.VERSION.SDK_INT < 29) { runOnUiThread(() -> saveAs(png, name, "image/png")); return; }
            try {
                ContentValues v = new ContentValues();
                v.put(MediaStore.Images.Media.DISPLAY_NAME, name);
                v.put(MediaStore.Images.Media.MIME_TYPE, "image/png");
                v.put(MediaStore.Images.Media.RELATIVE_PATH, Environment.DIRECTORY_PICTURES + "/Day 1");
                Uri u = getContentResolver().insert(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, v);
                try (OutputStream o = getContentResolver().openOutputStream(u)) { o.write(png); }
                Intent i = new Intent(Intent.ACTION_SEND).setType("image/png").putExtra(Intent.EXTRA_STREAM, u).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                runOnUiThread(() -> startActivity(Intent.createChooser(i, "Share your Day 1")));
            } catch (Exception e) { toast("The picture couldn't be saved. Try again."); }
        }
    }

    @Override
    public void onRequestPermissionsResult(int code, String[] names, int[] results) {
        super.onRequestPermissionsResult(code, names, results);
        tell("notify", results.length > 0 && results[0] == PackageManager.PERMISSION_GRANTED ? "true" : "false");
    }
}
