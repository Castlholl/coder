package com.volnyytorgovets.game;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.graphics.Color;
import android.graphics.Typeface;
import android.net.http.SslError;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.util.Log;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.webkit.ConsoleMessage;
import android.webkit.JavascriptInterface;
import android.webkit.SslErrorHandler;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.TextView;

import androidx.webkit.WebViewAssetLoader;

public class MainActivity extends Activity {
    private static final String TAG = "VTWeb";
    private static final String HTTPS_URL =
            "https://appassets.androidplatform.net/assets/www/index.html";
    private static final String FILE_URL = "file:///android_asset/www/index.html";
    private static final String SAVE_JS =
            "window.VT && VT.Game && VT.Game.saveNow && VT.Game.saveNow()";
    private static final String BACK_JS =
            "(function(){if(window.VT&&VT.Game&&typeof VT.Game.closeTop==='function'){VT.Game.closeTop();return true;}return false;})()";

    private final Handler handler = new Handler(Looper.getMainLooper());
    private FrameLayout root;
    private TextView splash;
    private WebView web;
    private WebViewAssetLoader assetLoader;
    private boolean pageOk;
    private boolean usedFile;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_FULLSCREEN);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_HARDWARE_ACCELERATED);
        hideSystemUi();
        try {
            setContentView(R.layout.activity_main);
            root = findViewById(R.id.root);
            splash = findViewById(R.id.splash);
            attachWebView();
        } catch (Throwable t) {
            Log.e(TAG, "boot", t);
            showFatal("Оболочка не открылась:\n" + t.getMessage());
        }
    }

    private void showFatal(String msg) {
        TextView tv = new TextView(this);
        tv.setText(msg);
        tv.setTextColor(Color.parseColor("#E8D8BC"));
        tv.setBackgroundColor(Color.parseColor("#1A1410"));
        tv.setPadding(48, 48, 48, 48);
        tv.setTextSize(16);
        tv.setGravity(Gravity.CENTER);
        setContentView(tv);
    }

    @SuppressLint({"SetJavaScriptEnabled", "deprecation"})
    @SuppressWarnings("deprecation")
    private void attachWebView() {
        try {
            web = new WebView(this);
        } catch (Throwable t) {
            Log.e(TAG, "webview create", t);
            setSplash("Нужен системный Android System WebView.\n"
                    + "Откройте Play Маркет → Android System WebView → Обновить.\n\n"
                    + t.getMessage());
            return;
        }

        FrameLayout.LayoutParams lp = new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT);
        root.addView(web, 0, lp);
        web.setBackgroundColor(Color.parseColor("#1A1410"));
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);

        assetLoader = new WebViewAssetLoader.Builder()
                .setDomain("appassets.androidplatform.net")
                .addPathHandler("/assets/", new WebViewAssetLoader.AssetsPathHandler(this))
                .build();

        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setAllowFileAccess(true);
        s.setAllowContentAccess(true);
        s.setAllowFileAccessFromFileURLs(true);
        s.setAllowUniversalAccessFromFileURLs(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setLoadWithOverviewMode(true);
        s.setUseWideViewPort(true);
        s.setSupportZoom(false);
        s.setBuiltInZoomControls(false);
        s.setDisplayZoomControls(false);
        s.setTextZoom(100);
        s.setCacheMode(WebSettings.LOAD_NO_CACHE);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
            s.setMixedContentMode(WebSettings.MIXED_CONTENT_ALWAYS_ALLOW);
        }

        web.addJavascriptInterface(new Bridge(), "VTAndroid");

        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onConsoleMessage(ConsoleMessage consoleMessage) {
                Log.d(TAG, consoleMessage.messageLevel() + ": " + consoleMessage.message()
                        + " -- " + consoleMessage.sourceId() + ":" + consoleMessage.lineNumber());
                return true;
            }
        });

        web.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                if (request == null || request.getUrl() == null) return null;
                String host = request.getUrl().getHost();
                if (host == null || !"appassets.androidplatform.net".equals(host)) return null;
                return assetLoader.shouldInterceptRequest(request.getUrl());
            }

            @Override
            public void onPageFinished(WebView view, String url) {
                pageOk = true;
                Log.d(TAG, "page finished " + url);
                handler.postDelayed(() -> {
                    if (splash != null && splash.getVisibility() == View.VISIBLE) {
                        splash.setVisibility(View.GONE);
                    }
                }, 250);
            }

            @Override
            public void onReceivedError(WebView view, WebResourceRequest request, WebResourceError error) {
                String desc = error != null ? String.valueOf(error.getDescription()) : "unknown";
                Log.e(TAG, "error " + desc + " url=" + (request != null ? request.getUrl() : ""));
                if (request != null && request.isForMainFrame()) {
                    handler.post(() -> fallbackToFile("страница: " + desc));
                }
            }

            @Override
            @SuppressLint("WebViewClientOnReceivedSslError")
            public void onReceivedSslError(WebView view, SslErrorHandler sslHandler, SslError error) {
                String url = error != null ? error.getUrl() : "";
                if (url != null && url.contains("appassets.androidplatform.net")) {
                    sslHandler.proceed();
                    return;
                }
                sslHandler.cancel();
            }
        });

        web.loadUrl(HTTPS_URL);
        handler.postDelayed(() -> {
            if (!pageOk) fallbackToFile("нет ответа от встроенных файлов");
        }, 4000);
        handler.postDelayed(() -> {
            if (splash != null && splash.getVisibility() == View.VISIBLE && !pageOk) {
                setSplash("Край не открылся.\nПроверьте, что установлен Android System WebView.");
            }
        }, 12000);
    }

    private void fallbackToFile(String why) {
        if (usedFile || web == null) return;
        usedFile = true;
        Log.w(TAG, "file fallback: " + why);
        setSplash("Открываем край…");
        try {
            web.loadUrl(FILE_URL);
        } catch (Throwable t) {
            setSplash("Не удалось открыть край:\n" + why + "\n" + t.getMessage());
        }
    }

    private void setSplash(String msg) {
        if (splash == null) return;
        splash.setVisibility(View.VISIBLE);
        splash.setTypeface(Typeface.SERIF);
        splash.setText(msg);
        splash.bringToFront();
    }

    private void hideSplash() {
        pageOk = true;
        if (splash != null) splash.setVisibility(View.GONE);
    }

    public class Bridge {
        @JavascriptInterface
        public void ready() {
            handler.post(MainActivity.this::hideSplash);
        }

        @JavascriptInterface
        public void fail(final String msg) {
            handler.post(() -> setSplash("Не удалось открыть край\n\n" + msg));
        }
    }

    private void hideSystemUi() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            getWindow().setDecorFitsSystemWindows(false);
            WindowInsetsController controller = getWindow().getInsetsController();
            if (controller != null) {
                controller.hide(WindowInsets.Type.statusBars() | WindowInsets.Type.navigationBars());
                controller.setSystemBarsBehavior(
                        WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
            }
        } else {
            View decor = getWindow().getDecorView();
            decor.setSystemUiVisibility(
                    View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
                            | View.SYSTEM_UI_FLAG_FULLSCREEN
                            | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                            | View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                            | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                            | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
        }
    }

    private void saveGame() {
        if (web != null) {
            web.evaluateJavascript(SAVE_JS, null);
        }
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) hideSystemUi();
    }

    @Override
    protected void onResume() {
        super.onResume();
        hideSystemUi();
        if (web != null) web.onResume();
    }

    @Override
    protected void onPause() {
        saveGame();
        if (web != null) web.onPause();
        super.onPause();
    }

    @Override
    protected void onStop() {
        saveGame();
        super.onStop();
    }

    @Override
    @SuppressWarnings("deprecation")
    public void onBackPressed() {
        if (web == null) {
            moveTaskToBack(true);
            return;
        }
        web.evaluateJavascript(BACK_JS, value -> {
            boolean handled = "true".equals(value) || "\"true\"".equals(value);
            if (!handled) moveTaskToBack(true);
        });
    }

    @Override
    protected void onDestroy() {
        saveGame();
        handler.removeCallbacksAndMessages(null);
        if (web != null) {
            try {
                web.loadUrl("about:blank");
                web.stopLoading();
                web.setWebChromeClient(null);
                web.setWebViewClient(null);
                web.destroy();
            } catch (Throwable ignored) {
            }
            web = null;
        }
        super.onDestroy();
    }
}
