package com.deskdock.companion;

import android.content.Context;
import android.content.SharedPreferences;
import android.net.ConnectivityManager;
import android.net.Network;
import android.net.NetworkCapabilities;
import android.net.nsd.NsdManager;
import android.net.nsd.NsdServiceInfo;
import androidx.security.crypto.EncryptedSharedPreferences;
import androidx.security.crypto.MasterKey;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.IOException;
import java.net.InetAddress;
import java.security.MessageDigest;
import java.security.cert.CertificateException;
import java.security.cert.X509Certificate;
import java.util.Iterator;
import java.util.concurrent.TimeUnit;
import javax.net.SocketFactory;
import javax.net.ssl.SSLContext;
import javax.net.ssl.TrustManager;
import javax.net.ssl.X509TrustManager;
import okhttp3.MediaType;
import okhttp3.OkHttpClient;
import okhttp3.Request;
import okhttp3.RequestBody;
import okhttp3.Response;
import okhttp3.WebSocket;
import okhttp3.WebSocketListener;
import org.json.JSONObject;

@CapacitorPlugin(name = "DeskDockTransport")
public class DeskDockTransportPlugin extends Plugin {
    private static final String PREFS_NAME = "deskdock_secure_prefs";
    private static final MediaType JSON_MEDIA = MediaType.get("application/json; charset=utf-8");

    private WebSocket activeWs;
    private OkHttpClient activeWsClient;
    private final Object wsLock = new Object();

    private SharedPreferences getSecurePrefs() {
        Context ctx = getContext();
        try {
            MasterKey masterKey = new MasterKey.Builder(ctx)
                    .setKeyScheme(MasterKey.KeyScheme.AES256_GCM)
                    .build();
            return EncryptedSharedPreferences.create(
                    ctx,
                    PREFS_NAME,
                    masterKey,
                    EncryptedSharedPreferences.PrefKeyEncryptionScheme.AES256_SIV,
                    EncryptedSharedPreferences.PrefValueEncryptionScheme.AES256_GCM
            );
        } catch (Exception e) {
            return ctx.getSharedPreferences(PREFS_NAME + "_fallback", Context.MODE_PRIVATE);
        }
    }

    private Network findWifiNetwork() {
        ConnectivityManager cm = (ConnectivityManager) getContext().getSystemService(Context.CONNECTIVITY_SERVICE);
        if (cm == null) return null;
        for (Network net : cm.getAllNetworks()) {
            NetworkCapabilities caps = cm.getNetworkCapabilities(net);
            if (caps != null && caps.hasTransport(NetworkCapabilities.TRANSPORT_WIFI)) {
                return net;
            }
        }
        return null;
    }

    private static String sha256Hex(byte[] data) throws Exception {
        MessageDigest md = MessageDigest.getInstance("SHA-256");
        byte[] digest = md.digest(data);
        StringBuilder sb = new StringBuilder(digest.length * 2);
        for (byte b : digest) {
            sb.append(String.format("%02x", b));
        }
        return sb.toString();
    }

    private OkHttpClient buildPinnedClient(String url, String expectedFingerprint, long timeoutMs) throws Exception {
        final String normalizedPin = expectedFingerprint == null ? "" : expectedFingerprint.replace(":", "").trim().toLowerCase();
        final String[] seenPin = new String[]{""};

        X509TrustManager trustManager = new X509TrustManager() {
            @Override
            public void checkClientTrusted(X509Certificate[] chain, String authType) throws CertificateException {
                throw new CertificateException("Client certificates are not used.");
            }

            @Override
            public void checkServerTrusted(X509Certificate[] chain, String authType) throws CertificateException {
                if (chain == null || chain.length == 0) {
                    throw new CertificateException("Empty TLS certificate chain.");
                }
                try {
                    String actual = sha256Hex(chain[0].getEncoded());
                    seenPin[0] = actual;
                    if (!normalizedPin.isEmpty() && !normalizedPin.equals(actual)) {
                        throw new CertificateException("Pinned TLS certificate mismatch.");
                    }
                } catch (CertificateException ce) {
                    throw ce;
                } catch (Exception e) {
                    throw new CertificateException("Failed to verify certificate fingerprint.", e);
                }
            }

            @Override
            public X509Certificate[] getAcceptedIssuers() {
                return new X509Certificate[0];
            }
        };

        SSLContext sslContext = SSLContext.getInstance("TLS");
        sslContext.init(null, new TrustManager[]{trustManager}, null);

        OkHttpClient.Builder builder = new OkHttpClient.Builder()
                .sslSocketFactory(sslContext.getSocketFactory(), trustManager)
                .hostnameVerifier((hostname, session) -> true)
                .connectTimeout(timeoutMs, TimeUnit.MILLISECONDS)
                .readTimeout(timeoutMs, TimeUnit.MILLISECONDS)
                .writeTimeout(timeoutMs, TimeUnit.MILLISECONDS);

        boolean isLoopback = url.contains("://127.0.0.1") || url.contains("://localhost");
        if (!isLoopback) {
            ConnectivityManager cm = (ConnectivityManager) getContext().getSystemService(Context.CONNECTIVITY_SERVICE);
            Network active = cm != null ? cm.getActiveNetwork() : null;
            NetworkCapabilities activeCaps = (cm != null && active != null) ? cm.getNetworkCapabilities(active) : null;
            boolean activeIsWifiOrVpn = activeCaps != null
                    && (activeCaps.hasTransport(NetworkCapabilities.TRANSPORT_WIFI)
                        || activeCaps.hasTransport(NetworkCapabilities.TRANSPORT_VPN));
            if (!activeIsWifiOrVpn) {
                Network wifi = findWifiNetwork();
                if (wifi != null) {
                    SocketFactory sf = wifi.getSocketFactory();
                    builder.socketFactory(sf);
                }
            }
        }
        return builder.build();
    }

    @PluginMethod
    public void saveSecureData(PluginCall call) {
        String key = call.getString("key");
        String value = call.getString("value", "");
        if (key == null || key.isEmpty()) {
            call.reject("Missing key");
            return;
        }
        getSecurePrefs().edit().putString(key, value).apply();
        call.resolve();
    }

    @PluginMethod
    public void loadSecureData(PluginCall call) {
        String key = call.getString("key");
        if (key == null || key.isEmpty()) {
            call.reject("Missing key");
            return;
        }
        String val = getSecurePrefs().getString(key, null);
        JSObject ret = new JSObject();
        ret.put("value", val);
        call.resolve(ret);
    }

    @PluginMethod
    public void deleteSecureData(PluginCall call) {
        String key = call.getString("key");
        if (key == null || key.isEmpty()) {
            call.reject("Missing key");
            return;
        }
        getSecurePrefs().edit().remove(key).apply();
        call.resolve();
    }

    @PluginMethod
    public void pinnedRequest(PluginCall call) {
        String url = call.getString("url");
        String method = call.getString("method", "GET").toUpperCase();
        String expectedFp = call.getString("expectedFingerprint", "");
        String bodyStr = call.getString("body", null);
        long timeoutMs = call.getInt("timeoutMs", 5000);
        JSObject headersObj = call.getObject("headers", new JSObject());

        if (url == null || url.isEmpty()) {
            call.reject("Missing url");
            return;
        }

        getBridge().execute(() -> {
            try {
                OkHttpClient client = buildPinnedClient(url, expectedFp, timeoutMs);
                Request.Builder reqBuilder = new Request.Builder().url(url);
                Iterator<String> keys = headersObj.keys();
                while (keys.hasNext()) {
                    String k = keys.next();
                    String v = headersObj.optString(k, "");
                    if (!v.isEmpty()) {
                        reqBuilder.header(k, v);
                    }
                }
                if ("POST".equals(method) || "PUT".equals(method) || "PATCH".equals(method)) {
                    RequestBody rb = RequestBody.create(bodyStr == null ? "{}" : bodyStr, JSON_MEDIA);
                    reqBuilder.method(method, rb);
                } else {
                    reqBuilder.method(method, null);
                }

                try (Response resp = client.newCall(reqBuilder.build()).execute()) {
                    String respBody = resp.body() != null ? resp.body().string() : "";
                    String certFp = "";
                    if (resp.handshake() != null && !resp.handshake().peerCertificates().isEmpty()) {
                        certFp = sha256Hex(resp.handshake().peerCertificates().get(0).getEncoded());
                    }
                    JSObject ret = new JSObject();
                    ret.put("status", resp.code());
                    ret.put("body", respBody);
                    ret.put("certFingerprint", certFp);
                    call.resolve(ret);
                }
            } catch (Exception e) {
                call.reject(e.getMessage() != null ? e.getMessage() : "HTTPS request failed");
            }
        });
    }

    @PluginMethod
    public void connectWs(PluginCall call) {
        String url = call.getString("url");
        String expectedFp = call.getString("expectedFingerprint", "");
        if (url == null || url.isEmpty()) {
            call.reject("Missing url");
            return;
        }

        synchronized (wsLock) {
            if (activeWs != null) {
                activeWs.close(1000, "Reconnecting");
                activeWs = null;
            }
        }

        try {
            OkHttpClient client = buildPinnedClient(url, expectedFp, 6000)
                    .newBuilder()
                    .readTimeout(0, TimeUnit.MILLISECONDS)
                    .pingInterval(15, TimeUnit.SECONDS)
                    .build();

            Request request = new Request.Builder().url(url).build();
            WebSocket ws = client.newWebSocket(request, new WebSocketListener() {
                @Override
                public void onOpen(WebSocket webSocket, Response response) {
                    notifyListeners("wsOpen", new JSObject());
                }

                @Override
                public void onMessage(WebSocket webSocket, String text) {
                    JSObject data = new JSObject();
                    data.put("data", text);
                    notifyListeners("wsMessage", data);
                }

                @Override
                public void onClosed(WebSocket webSocket, int code, String reason) {
                    JSObject data = new JSObject();
                    data.put("code", code);
                    data.put("reason", reason);
                    notifyListeners("wsClose", data);
                }

                @Override
                public void onFailure(WebSocket webSocket, Throwable t, Response response) {
                    JSObject data = new JSObject();
                    data.put("code", response != null ? response.code() : 1006);
                    data.put("reason", t.getMessage() != null ? t.getMessage() : "Connection failed");
                    notifyListeners("wsClose", data);
                }
            });

            synchronized (wsLock) {
                activeWs = ws;
                activeWsClient = client;
            }
            call.resolve();
        } catch (Exception e) {
            call.reject(e.getMessage() != null ? e.getMessage() : "Failed to open pinned WebSocket");
        }
    }

    @PluginMethod
    public void sendWs(PluginCall call) {
        String text = call.getString("data", "");
        boolean sent = false;
        synchronized (wsLock) {
            if (activeWs != null && text != null) {
                sent = activeWs.send(text);
            }
        }
        JSObject ret = new JSObject();
        ret.put("sent", sent);
        call.resolve(ret);
    }

    @PluginMethod
    public void disconnectWs(PluginCall call) {
        synchronized (wsLock) {
            if (activeWs != null) {
                activeWs.close(1000, "Client closed");
                activeWs = null;
            }
            if (activeWsClient != null) {
                activeWsClient.dispatcher().executorService().shutdown();
                activeWsClient = null;
            }
        }
        call.resolve();
    }

    @PluginMethod
    public void discoverPcs(PluginCall call) {
        int timeoutMs = call.getInt("timeoutMs", 2500);
        NsdManager nsdManager = (NsdManager) getContext().getSystemService(Context.NSD_SERVICE);
        if (nsdManager == null) {
            JSObject ret = new JSObject();
            ret.put("pcs", new JSArray());
            call.resolve(ret);
            return;
        }

        JSArray found = new JSArray();
        NsdManager.DiscoveryListener listener = new NsdManager.DiscoveryListener() {
            @Override public void onStartDiscoveryFailed(String serviceType, int errorCode) {}
            @Override public void onStopDiscoveryFailed(String serviceType, int errorCode) {}
            @Override public void onDiscoveryStarted(String serviceType) {}
            @Override public void onDiscoveryStopped(String serviceType) {}
            @Override public void onServiceLost(NsdServiceInfo serviceInfo) {}

            @Override
            public void onServiceFound(NsdServiceInfo serviceInfo) {
                nsdManager.resolveService(serviceInfo, new NsdManager.ResolveListener() {
                    @Override public void onResolveFailed(NsdServiceInfo info, int errorCode) {}
                    @Override
                    public void onServiceResolved(NsdServiceInfo info) {
                        InetAddress host = info.getHost();
                        if (host != null && host.getHostAddress() != null) {
                            JSObject item = new JSObject();
                            item.put("pcName", info.getServiceName());
                            item.put("host", host.getHostAddress());
                            item.put("port", info.getPort());
                            synchronized (found) {
                                found.put(item);
                            }
                        }
                    }
                });
            }
        };

        getBridge().execute(() -> {
            try {
                nsdManager.discoverServices("_deskdock._tcp.", NsdManager.PROTOCOL_DNS_SD, listener);
                Thread.sleep(timeoutMs);
                nsdManager.stopServiceDiscovery(listener);
            } catch (Exception ignored) {
            }
            JSObject ret = new JSObject();
            ret.put("pcs", found);
            call.resolve(ret);
        });
    }
}
