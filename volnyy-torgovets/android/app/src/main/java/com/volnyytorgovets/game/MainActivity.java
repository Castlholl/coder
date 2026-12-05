package com.volnyytorgovets.game;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.res.AssetManager;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.util.Log;
import android.view.View;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.webkit.ConsoleMessage;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.TextView;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.util.Locale;

public class MainActivity extends Activity {
    private static final String TAG = "VTWeb";
    private static final String HOST = "appassets.androidplatform.net";
    private static final String GAME_URL = "https://appassets.androidplatform.net/assets/www/index.html";
    private static final String SAVE_JS =
            "window.VT && VT.Game && VT.Game.saveNow && VT.Game.saveNow()";
    private static final String BACK_JS =
            "(function(){if(window.VT&&VT.Game&&typeof VT.Game.closeTop==='function'){VT.Game.closeTop();return true;}return false;})()";

    private WebView web;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_FULLSCREEN);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_HARDWARE_ACCELERATED);
        hideSystemUi();
        setContentView(R.layout.activity_main);
        web = findViewById(R.id.web);
        try {
            configureWebView();
            web.loadUrl(GAME_URL);
        } catch (Throwable t) {
            Log.e(TAG, "boot", t);
            showFatal(t);
        }
    }

    private void showFatal(Throwable t) {
        TextView tv = new TextView(this);
        tv.setText("Не удалось открыть край:\n" + t.getMessage());
        tv.setTextColor(Color.parseColor("#E8D8BC"));
        tv.setBackgroundColor(Color.parseColor("#1A1410"));
        tv.setPadding(48, 48, 48, 48);
        tv.setTextSize(16);
        setContentView(tv);
    }

    @SuppressLint({"SetJavaScriptEnabled", "deprecation"})
    @SuppressWarnings("deprecation")
    private void configureWebView() {
        web.setBackgroundColor(Color.parseColor("#1A1410"));
        web.setLayerType(View.LAYER_TYPE_HARDWARE, null);
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);

        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(true);
        s.setAllowFileAccessFromFileURLs(false);
        s.setAllowUniversalAccessFromFileURLs(false);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setLoadWithOverviewMode(true);
        s.setUseWideViewPort(true);
        s.setSupportZoom(false);
        s.setBuiltInZoomControls(false);
        s.setDisplayZoomControls(false);
        s.setTextZoom(100);
        s.setCacheMode(WebSettings.LOAD_DEFAULT);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
            s.setMixedContentMode(WebSettings.MIXED_CONTENT_ALWAYS_ALLOW);
        }

        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onConsoleMessage(ConsoleMessage consoleMessage) {
                Log.d(TAG, consoleMessage.messageLevel() + ": " + consoleMessage.message()
                        + " -- " + consoleMessage.sourceId() + ":" + consoleMessage.lineNumber());
                return true;
            }
        });

        final AssetManager assets = getAssets();
        web.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                return serveAsset(assets, request.getUrl());
            }

            @Override
            public void onReceivedError(WebView view, WebResourceRequest request, WebResourceError error) {
                Log.e(TAG, "error " + error.getErrorCode() + " " + error.getDescription()
                        + " url=" + request.getUrl());
                if (request.isForMainFrame()) {
                    String html = "<html><body style='background:#1a140e;color:#e8d8bc;"
                            + "font-family:serif;padding:32px'>Не удалось открыть край.<br><small>"
                            + error.getDescription() + "</small></body></html>";
                    view.loadDataWithBaseURL(GAME_URL, html, "text/html", "utf-8", null);
                }
            }
        });
    }

    private WebResourceResponse serveAsset(AssetManager assets, Uri uri) {
        if (uri == null) return emptyResponse();
        String host = uri.getHost();
        if (host != null && !HOST.equals(host)) return null;
        String path = uri.getPath();
        if (path == null) return emptyResponse();
        if (!path.startsWith("/assets/")) return emptyResponse();
        String asset = path.substring("/assets/".length());
        if (asset.contains("..") || asset.startsWith("/")) return emptyResponse();
        try {
            InputStream in = assets.open(asset);
            String mime = mimeFor(asset);
            String encoding = isText(mime) ? "utf-8" : null;
            return new WebResourceResponse(mime, encoding, in);
        } catch (IOException e) {
            Log.w(TAG, "asset miss " + asset);
            return emptyResponse();
        }
    }

    private static WebResourceResponse emptyResponse() {
        return new WebResourceResponse("text/plain", "utf-8",
                new ByteArrayInputStream(new byte[0]));
    }

    private static boolean isText(String mime) {
        return mime.startsWith("text/") || mime.contains("javascript")
                || mime.contains("json") || mime.contains("xml") || mime.contains("svg");
    }

    private static String mimeFor(String path) {
        String p = path.toLowerCase(Locale.US);
        if (p.endsWith(".html") || p.endsWith(".htm")) return "text/html";
        if (p.endsWith(".js")) return "application/javascript";
        if (p.endsWith(".css")) return "text/css";
        if (p.endsWith(".png")) return "image/png";
        if (p.endsWith(".jpg") || p.endsWith(".jpeg")) return "image/jpeg";
        if (p.endsWith(".gif")) return "image/gif";
        if (p.endsWith(".webp")) return "image/webp";
        if (p.endsWith(".svg")) return "image/svg+xml";
        if (p.endsWith(".woff2")) return "font/woff2";
        if (p.endsWith(".woff")) return "font/woff";
        if (p.endsWith(".ttf")) return "font/ttf";
        if (p.endsWith(".json")) return "application/json";
        if (p.endsWith(".wasm")) return "application/wasm";
        if (p.endsWith(".mp3")) return "audio/mpeg";
        if (p.endsWith(".ogg")) return "audio/ogg";
        return "application/octet-stream";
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
        if (hasFocus) {
            hideSystemUi();
        }
    }

    @Override
    protected void onResume() {
        super.onResume();
        hideSystemUi();
        if (web != null) {
            web.onResume();
        }
    }

    @Override
    protected void onPause() {
        saveGame();
        if (web != null) {
            web.onPause();
        }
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
            if (!handled) {
                moveTaskToBack(true);
            }
        });
    }

    @Override
    protected void onDestroy() {
        saveGame();
        if (web != null) {
            web.loadUrl("about:blank");
            web.stopLoading();
            web.setWebChromeClient(null);
            web.setWebViewClient(null);
            web.destroy();
            web = null;
        }
        super.onDestroy();
    }
}
