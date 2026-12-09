package in.yomato.app;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.ServiceInfo;
import android.os.Build;
import android.os.IBinder;
import android.os.PowerManager;
import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;
import androidx.core.app.ServiceCompat;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import org.json.JSONArray;
import org.json.JSONObject;

/**
 * Keeps the staff app alive while they are signed in AND checks for new orders by itself.
 * Android freezes the web page when the app is in the background, so alerts must not depend on it.
 */
public class KeepAliveService extends Service {
    private static final String CH_ONLINE = "yomato_online", CH_ORDERS = "yomato_orders_alert", CH_UPDATES = "yomato_order_updates";
    private PowerManager.WakeLock wake;
    private volatile Thread poller;
    private volatile boolean running;

    @Override public int onStartCommand(Intent intent, int flags, int startId) {
        SharedPreferences sp = getSharedPreferences("yomato_alert", MODE_PRIVATE);
        if (intent != null && intent.hasExtra("token")) {   // a fresh start from the app: remember the settings and begin from "now"
            sp.edit().putString("url", intent.getStringExtra("url")).putString("key", intent.getStringExtra("key"))
              .putString("token", intent.getStringExtra("token")).putString("mode", intent.getStringExtra("mode")).remove("cursor").remove("seen").remove("ostat").apply();
        }
        NotificationManager nm = (NotificationManager) getSystemService(NOTIFICATION_SERVICE);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationChannel ch = new NotificationChannel(CH_ONLINE, "Order alerts running", NotificationManager.IMPORTANCE_LOW);
            ch.setDescription("Shown while Yomato is watching for new orders");
            nm.createNotificationChannel(ch);
            NotificationChannel orders = new NotificationChannel(CH_ORDERS, "New orders", NotificationManager.IMPORTANCE_HIGH);
            orders.setDescription("A new order has arrived");
            orders.enableVibration(true);
            nm.createNotificationChannel(orders);
            NotificationChannel upd = new NotificationChannel(CH_UPDATES, "Order updates", NotificationManager.IMPORTANCE_HIGH);
            upd.setDescription("Your order was accepted, is on the way, or was delivered");
            upd.enableVibration(true);
            nm.createNotificationChannel(upd);
        }
        boolean student = "student".equals(sp.getString("mode", "staff"));
        Notification n = new NotificationCompat.Builder(this, CH_ONLINE)
            .setSmallIcon(R.drawable.ic_stat_yomato).setContentTitle(student ? "Tracking your order" : "Yomato is online")
            .setContentText(student ? "You will get a notification when your order status changes" : "You will be alerted when a new order arrives").setOngoing(true).setContentIntent(openApp()).build();
        int type = Build.VERSION.SDK_INT >= 29 ? ServiceInfo.FOREGROUND_SERVICE_TYPE_DATA_SYNC : 0;
        ServiceCompat.startForeground(this, 4101, n, type);
        if (wake == null) {
            PowerManager pm = (PowerManager) getSystemService(POWER_SERVICE);
            wake = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "yomato:online");
            wake.acquire();
        }
        startPolling();
        return START_STICKY;
    }

    private PendingIntent openApp() {
        Intent open = new Intent(this, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_NEW_TASK);
        return PendingIntent.getActivity(this, 0, open, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
    }

    private synchronized void startPolling() {
        if (running) return;
        SharedPreferences sp = getSharedPreferences("yomato_alert", MODE_PRIVATE);
        if (sp.getString("token", null) == null) return;   // no settings: only keep the app alive
        running = true;
        poller = new Thread(() -> {
            while (running) {
                try { pollOnce(); } catch (Exception ignored) { /* offline: try again */ }
                try { Thread.sleep(5000); } catch (InterruptedException e) { return; }
            }
        }, "yomato-poll");
        poller.setDaemon(true);
        poller.start();
    }

    private void pollOnce() throws Exception {
        SharedPreferences sp = getSharedPreferences("yomato_alert", MODE_PRIVATE);
        String base = sp.getString("url", null), key = sp.getString("key", null), token = sp.getString("token", null);
        if (base == null || key == null || token == null) { running = false; return; }
        String cursor = sp.getString("cursor", null);
        JSONObject body = new JSONObject().put("p_token", token).put("p_since", cursor == null ? JSONObject.NULL : cursor);
        HttpURLConnection c = (HttpURLConnection) new URL(base + "/rest/v1/rpc/poll_alerts").openConnection();
        c.setConnectTimeout(10000); c.setReadTimeout(15000); c.setRequestMethod("POST"); c.setDoOutput(true);
        c.setRequestProperty("apikey", key); c.setRequestProperty("Authorization", "Bearer " + key); c.setRequestProperty("Content-Type", "application/json");
        try (OutputStream os = c.getOutputStream()) { os.write(body.toString().getBytes(StandardCharsets.UTF_8)); }
        int code = c.getResponseCode();
        if (code == 400 || code == 401 || code == 403) { running = false; return; }   // token revoked (signed out elsewhere): stop checking
        if (code != 200) return;
        StringBuilder sb = new StringBuilder();
        try (java.io.BufferedReader r = new java.io.BufferedReader(new java.io.InputStreamReader(c.getInputStream(), StandardCharsets.UTF_8))) { String l; while ((l = r.readLine()) != null) sb.append(l); }
        JSONObject res = new JSONObject(sb.toString());
        JSONArray mine = res.optJSONArray("mine");
        if ("student".equals(sp.getString("mode", "staff"))) { handleMine(sp, mine); return; }
        JSONArray orders = res.optJSONArray("orders");
        String seen = sp.getString("seen", "");
        if (cursor != null && orders != null) {
            for (int i = 0; i < orders.length(); i++) {
                JSONObject o = orders.getJSONObject(i);
                String id = o.optString("id");
                if (seen.contains(id)) continue;
                seen = (seen + "," + id);
                notifyOrder(o);
            }
            if (seen.length() > 1500) seen = seen.substring(seen.length() - 900);
        }
        // the server hands back its clock minus 15 s, so an order committed a moment late is never missed (de-duplicated by id)
        String next = res.optString("now", null);
        sp.edit().putString("cursor", next).putString("seen", seen).apply();
    }

    /** Student: compare each recent order's status with the last one we saw and notify on a change. */
    private void handleMine(SharedPreferences sp, JSONArray mine) throws Exception {
        if (mine == null) return;
        String saved = sp.getString("ostat", null);
        JSONObject last = saved == null ? new JSONObject() : new JSONObject(saved);
        boolean baseline = saved == null;   // first check: remember the current statuses, never alert for them
        boolean active = false;
        JSONObject now = new JSONObject();
        for (int i = 0; i < mine.length(); i++) {
            JSONObject o = mine.getJSONObject(i);
            String id = o.optString("id"), st = o.optString("status");
            now.put(id, st);
            if (!"Delivered".equals(st) && !"Cancelled".equals(st)) active = true;
            if (!baseline && !st.equals(last.optString(id, st))) notifyStatus(o, st);
        }
        sp.edit().putString("ostat", now.toString()).apply();
        if (!active && !baseline) {   // everything is finished: stop watching and drop the ongoing notification
            running = false;
            sp.edit().clear().apply();
            stopForeground(true); stopSelf();
        }
    }

    private void notifyStatus(JSONObject o, String st) {
        String title, text;
        switch (st) {
            case "Accepted": title = "Order accepted"; text = "We have accepted your order."; break;
            case "Preparing": title = "Preparing your order"; text = "Your food is being prepared."; break;
            case "Ready for pickup": title = "Order is ready"; text = "Your order is packed and ready."; break;
            case "Out for delivery": title = "Out for delivery"; text = "Your order is on the way. Keep your OTP ready."; break;
            case "Delivered": title = "Order delivered"; text = "Enjoy! Tap to rate your order."; break;
            case "Cancelled": title = "Order cancelled"; text = "Your order was cancelled."; break;
            default: return;
        }
        String items = o.optString("summary", "");
        if (!items.isEmpty()) text = text + " " + items;
        Notification n = new NotificationCompat.Builder(this, CH_UPDATES)
            .setSmallIcon(R.drawable.ic_stat_yomato).setContentTitle(title).setContentText(text)
            .setStyle(new NotificationCompat.BigTextStyle().bigText(text)).setPriority(NotificationCompat.PRIORITY_HIGH)
            .setCategory(NotificationCompat.CATEGORY_STATUS).setDefaults(Notification.DEFAULT_ALL).setAutoCancel(true)
            .setContentIntent(openApp()).build();
        try { NotificationManagerCompat.from(this).notify(Math.abs((o.optString("id") + st).hashCode()), n); } catch (SecurityException ignored) { /* permission not granted */ }
    }

    private void notifyOrder(JSONObject o) {
        String sec = o.optString("section", "rice");
        String name = "maggie".equals(sec) ? "Maggie" : "juices".equals(sec) ? "Fresh juice" : "Snacks";
        String text = o.optString("summary", "New order") + (o.optString("room").isEmpty() ? "" : " · Room " + o.optString("room"));
        Notification n = new NotificationCompat.Builder(this, CH_ORDERS)
            .setSmallIcon(R.drawable.ic_stat_yomato).setContentTitle("New " + name + " order").setContentText(text)
            .setStyle(new NotificationCompat.BigTextStyle().bigText(text)).setPriority(NotificationCompat.PRIORITY_HIGH)
            .setCategory(NotificationCompat.CATEGORY_MESSAGE).setDefaults(Notification.DEFAULT_ALL).setAutoCancel(true)
            .setContentIntent(openApp()).build();
        try { NotificationManagerCompat.from(this).notify(Math.abs(o.optString("id").hashCode()), n); } catch (SecurityException ignored) { /* notification permission not granted */ }
    }

    @Override public void onDestroy() { running = false; if (poller != null) poller.interrupt(); if (wake != null && wake.isHeld()) wake.release(); wake = null; super.onDestroy(); }
    @Override public IBinder onBind(Intent intent) { return null; }
}
