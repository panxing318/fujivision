package app.fujivision;

import android.app.Activity;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.hardware.usb.UsbDevice;
import android.hardware.usb.UsbManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.provider.MediaStore;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import org.json.JSONObject;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.IOException;
import java.io.InputStream;
import java.net.URI;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Collections;
import java.util.UUID;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import javax.net.ssl.HttpsURLConnection;

public final class MainActivity extends Activity {
    private static final String HOST = "appassets.androidplatform.net";
    private static final String START = "https://" + HOST + "/index.html";
    private static final String USB_PERMISSION = "app.fujivision.USB_PERMISSION";
    private static final int PICK_PHOTO = 20, TAKE_PHOTO = 21;
    private static final int COLOR = 0xFF14161B;
    private final ExecutorService usbQueue = Executors.newSingleThreadExecutor();
    private final ExecutorService networkQueue = Executors.newFixedThreadPool(2);

    private WebView web;
    private UsbManager usb;
    private PtpCamera ptp;
    private CameraBanks banks;
    private int permissionRequest = -1;
    private UsbDevice permissionDevice;
    private ValueCallback<Uri[]> chooser;
    private File captured;
    private Uri captureUri;
    private boolean destroyed;

    private final BroadcastReceiver usbReceiver = new BroadcastReceiver() {
        @Override public void onReceive(Context context, Intent intent) {
            UsbDevice device;
            if (Build.VERSION.SDK_INT >= 33) device = intent.getParcelableExtra(UsbManager.EXTRA_DEVICE, UsbDevice.class);
            else device = intent.getParcelableExtra(UsbManager.EXTRA_DEVICE);
            if (USB_PERMISSION.equals(intent.getAction())) {
                if (permissionRequest == -1) return;
                int id = permissionRequest;
                UsbDevice chosen = permissionDevice;
                permissionRequest = -1;
                permissionDevice = null;
                if (chosen != null && chosen.equals(device) && usb.hasPermission(chosen)) connect(id, chosen);
                else reply(id, null, "USB 权限未授予或相机已断开。");
            } else if (UsbManager.ACTION_USB_DEVICE_DETACHED.equals(intent.getAction()) && device != null) {
                if (device.equals(permissionDevice)) {
                    reply(permissionRequest, null, "授权前 USB 已断开。");
                    permissionRequest = -1;
                    permissionDevice = null;
                }
                usbQueue.execute(() -> {
                    if (ptp != null && ptp.device.equals(device)) {
                        disconnect();
                        eval("window.fujiDeviceDetached?.()");
                    }
                });
            }
        }
    };

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        getWindow().setStatusBarColor(COLOR);
        getWindow().setNavigationBarColor(COLOR);
        File[] stalePhotos = getCacheDir().listFiles((dir, name) -> name.startsWith("capture-") && name.endsWith(".jpg"));
        if (stalePhotos != null) for (File photo : stalePhotos) photo.delete();
        usb = getSystemService(UsbManager.class);
        IntentFilter filter = new IntentFilter(USB_PERMISSION);
        filter.addAction(UsbManager.ACTION_USB_DEVICE_DETACHED);
        if (Build.VERSION.SDK_INT >= 33) registerReceiver(usbReceiver, filter, Context.RECEIVER_NOT_EXPORTED);
        else registerReceiver(usbReceiver, filter);

        web = new WebView(this);
        web.setBackgroundColor(COLOR);
        web.getSettings().setJavaScriptEnabled(true);
        web.getSettings().setDomStorageEnabled(true);
        web.getSettings().setAllowFileAccess(false);
        web.getSettings().setJavaScriptCanOpenWindowsAutomatically(false);
        web.addJavascriptInterface(new Bridge(), "FujiNative");
        web.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                return !START.equals(request.getUrl().toString());
            }

            @Override public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                Uri url = request.getUrl();
                if (!HOST.equals(url.getHost()) || !"https".equals(url.getScheme())) return blocked();
                String path = url.getPath();
                if (path == null) return blocked();
                String mime;
                switch (path) {
                    case "/index.html": mime = "text/html"; break;
                    case "/styles.css": mime = "text/css"; break;
                    case "/app.js": case "/recipe.js": mime = "text/javascript"; break;
                    case "/assets/kyoto.jpg": mime = "image/jpeg"; break;
                    default: return blocked();
                }
                try {
                    return new WebResourceResponse(mime, mime.equals("image/jpeg") ? null : "UTF-8", 200, "OK",
                        Collections.singletonMap("Content-Security-Policy", "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' blob: data:; base-uri 'none'; form-action 'none'; frame-ancestors 'none'"),
                        getAssets().open(path.substring(1)));
                } catch (IOException e) { return blocked(); }
            }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback, FileChooserParams params) {
                if (chooser != null) chooser.onReceiveValue(null);
                chooser = callback;
                if (params.isCaptureEnabled()) openPhotoCamera();
                else openPicker();
                return true;
            }
        });
        setContentView(web);
        web.loadUrl(START);
    }

    private static WebResourceResponse blocked() {
        return new WebResourceResponse("text/plain", "UTF-8", 404, "Not Found", Collections.emptyMap(),
            new ByteArrayInputStream(new byte[0]));
    }

    private void openPhotoCamera() {
        captured = new File(getCacheDir(), "capture-" + UUID.randomUUID() + ".jpg");
        captureUri = Uri.parse("content://" + PhotoProvider.AUTHORITY + "/" + captured.getName());
        Intent intent = new Intent(MediaStore.ACTION_IMAGE_CAPTURE);
        intent.putExtra(MediaStore.EXTRA_OUTPUT, captureUri);
        intent.setClipData(ClipData.newRawUri("场景参考", captureUri));
        intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION);
        try { startActivityForResult(intent, TAKE_PHOTO); }
        catch (android.content.ActivityNotFoundException e) { openPicker(); }
    }

    private void openPicker() {
        Intent picker = new Intent(Intent.ACTION_GET_CONTENT).setType("image/*").addCategory(Intent.CATEGORY_OPENABLE);
        try { startActivityForResult(picker, PICK_PHOTO); }
        catch (android.content.ActivityNotFoundException e) { finishChooser(null); }
    }

    @Override protected void onActivityResult(int request, int result, Intent data) {
        super.onActivityResult(request, result, data);
        if (request == TAKE_PHOTO) {
            boolean valid = result == RESULT_OK && captured != null && captured.length() > 0;
            if (!valid && captured != null) captured.delete();
            if (captureUri != null) revokeUriPermission(captureUri, Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION);
            finishChooser(valid ? captureUri : null);
            captured = null;
            captureUri = null;
        } else if (request == PICK_PHOTO) {
            finishChooser(result == RESULT_OK && data != null ? data.getData() : null);
        }
    }

    private void finishChooser(Uri uri) {
        if (chooser == null) return;
        chooser.onReceiveValue(uri == null ? null : new Uri[]{uri});
        chooser = null;
    }

    private final class Bridge {
        @JavascriptInterface public void request(int id, String action, String data) {
            runOnUiThread(() -> {
                if (destroyed) return;
                try {
                    JSONObject payload = new JSONObject(data);
                    switch (action) {
                        case "connect": chooseDevice(id); break;
                        case "copy":
                            ClipboardManager clip = getSystemService(ClipboardManager.class);
                            clip.setPrimaryClip(ClipData.newPlainText("FujiVision", payload.getString("text")));
                            reply(id, null, null);
                            break;
                        case "vision": networkQueue.execute(() -> generate(id, payload)); break;
                        case "disconnect": case "inspect": case "write": case "restore": case "restoreLive":
                            usbQueue.execute(() -> cameraAction(id, action, payload));
                            break;
                        default: reply(id, null, "未知操作。");
                    }
                } catch (Exception e) { reply(id, null, readable(e)); }
            });
        }
    }

    private void chooseDevice(int id) {
        if (permissionRequest != -1) { reply(id, null, "还有一个 USB 授权请求。"); return; }
        ArrayList<UsbDevice> candidates = new ArrayList<>();
        for (UsbDevice device : usb.getDeviceList().values()) {
            if (device.getVendorId() == PtpCamera.FUJIFILM) candidates.add(device);
        }
        if (candidates.size() != 1) {
            reply(id, null, candidates.isEmpty() ? "未检测到富士相机。请检查 OTG、数据线、相机电源和 USB 模式。" : "请只保留一台富士相机连接。");
            return;
        }
        UsbDevice selected = candidates.get(0);
        if (usb.hasPermission(selected)) { connect(id, selected); return; }
        Intent permission = new Intent(USB_PERMISSION).setPackage(getPackageName());
        int flags = PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= 31 ? PendingIntent.FLAG_MUTABLE : 0);
        permissionRequest = id;
        permissionDevice = selected;
        try { usb.requestPermission(selected, PendingIntent.getBroadcast(this, id, permission, flags)); }
        catch (RuntimeException e) { permissionRequest = -1; permissionDevice = null; throw e; }
    }

    private void connect(int id, UsbDevice device) {
        usbQueue.execute(() -> {
            disconnect();
            try {
                ptp = PtpCamera.open(usb, device);
                banks = new CameraBanks(ptp, getSharedPreferences("camera-snapshots", MODE_PRIVATE));
                reply(id, banks.status(), null);
            } catch (Exception e) {
                disconnect();
                reply(id, null, readable(e));
            }
        });
    }

    private void cameraAction(int id, String action, JSONObject data) {
        try {
            if (action.equals("disconnect")) {
                disconnect();
                reply(id, null, null);
                return;
            }
            if (banks == null || !ptp.usable()) throw new IOException("相机未连接。");
            JSONObject response;
            switch (action) {
                case "inspect": response = banks.inspect(data.getInt("slot"), data.getJSONObject("recipe")); break;
                case "write":
                    response = banks.write(data.getInt("slot"), data.getJSONObject("recipe"), data.optBoolean("applyLive"));
                    break;
                case "restore": response = banks.restore(data.getInt("slot")); break;
                case "restoreLive": response = banks.restoreLive(); break;
                default: throw new IOException("未知相机操作。");
            }
            if (!ptp.usable()) disconnect();
            reply(id, response, null);
        } catch (Exception e) {
            if (ptp != null && !ptp.usable()) {
                disconnect();
                eval("window.fujiDeviceDetached?.()");
            } else if (banks != null) {
                try { eval("window.fujiRefreshCamera?.(" + banks.status() + ")"); } catch (Exception ignored) { }
            }
            reply(id, null, readable(e));
        }
    }

    private void disconnect() {
        if (ptp != null) ptp.close();
        ptp = null;
        banks = null;
    }

    private void generate(int id, JSONObject data) {
        HttpsURLConnection request = null;
        try {
            URI target = new URI(data.getString("url"));
            if (!"https".equalsIgnoreCase(target.getScheme()) || target.getHost() == null
                || target.getUserInfo() != null || target.getFragment() != null) throw new IOException("视觉服务必须使用有效的 HTTPS 地址。");
            URL url = target.toURL();
            request = (HttpsURLConnection) url.openConnection();
            request.setConnectTimeout(12000);
            request.setReadTimeout(45000);
            request.setInstanceFollowRedirects(false);
            request.setRequestMethod("POST");
            request.setDoOutput(true);
            request.setRequestProperty("Content-Type", "application/json; charset=UTF-8");
            request.setRequestProperty("Authorization", "Bearer " + data.getString("key"));
            byte[] payload = data.getJSONObject("payload").toString().getBytes(StandardCharsets.UTF_8);
            if (payload.length > 2_000_000) throw new IOException("参考图请求过大。");
            request.setFixedLengthStreamingMode(payload.length);
            try (java.io.OutputStream stream = request.getOutputStream()) { stream.write(payload); }
            int code = request.getResponseCode();
            if (code < 200 || code >= 300) throw new IOException("视觉服务返回 HTTP " + code + "，请检查模型、额度和密钥。");
            try (InputStream stream = request.getInputStream(); ByteArrayOutputStream bytes = new ByteArrayOutputStream()) {
                byte[] chunk = new byte[8192];
                int length;
                while ((length = stream.read(chunk)) != -1) {
                    if (bytes.size() + length > 1_000_000) throw new IOException("视觉服务响应过大。");
                    bytes.write(chunk, 0, length);
                }
                reply(id, new JSONObject(new String(bytes.toByteArray(), StandardCharsets.UTF_8)), null);
            }
        } catch (Exception e) {
            String message = readable(e);
            if (!(e instanceof IOException) || !message.matches("^(视觉服务|参考图).*")) message = "视觉服务请求失败，请检查网络、HTTPS 地址及模型配置。";
            reply(id, null, message);
        } finally {
            if (request != null) request.disconnect();
        }
    }

    private static String readable(Exception e) {
        return e.getMessage() == null ? "操作未完成，请重试。" : e.getMessage();
    }

    private void reply(int id, JSONObject data, String error) {
        try {
            JSONObject result = new JSONObject().put("ok", error == null);
            if (error == null) result.put("data", data == null ? JSONObject.NULL : data);
            else result.put("error", error);
            eval("window.fujiReply?.(" + id + "," + result + ")");
        } catch (org.json.JSONException ignored) { }
    }

    private void eval(String script) {
        runOnUiThread(() -> { if (!destroyed) web.evaluateJavascript(script, null); });
    }

    @Override public void onDestroy() {
        destroyed = true;
        unregisterReceiver(usbReceiver);
        finishChooser(null);
        usbQueue.execute(this::disconnect);
        usbQueue.shutdown();
        networkQueue.shutdownNow();
        web.destroy();
        super.onDestroy();
    }
}
