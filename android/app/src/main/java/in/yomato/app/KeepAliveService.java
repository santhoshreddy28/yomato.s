package in.yomato.app;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.os.Build;
import android.os.IBinder;
import android.os.PowerManager;
import androidx.core.app.NotificationCompat;
import androidx.core.app.ServiceCompat;

/** Keeps the delivery app alive (screen off / app in background) so new orders can still alert the rider. */
public class KeepAliveService extends Service {
    private PowerManager.WakeLock wake;

    @Override public int onStartCommand(Intent intent, int flags, int startId) {
        NotificationManager nm = (NotificationManager) getSystemService(NOTIFICATION_SERVICE);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationChannel ch = new NotificationChannel("yomato_online", "Delivery online", NotificationManager.IMPORTANCE_LOW);
            ch.setDescription("Shown while you are online to receive new orders");
            nm.createNotificationChannel(ch);
        }
        Intent open = new Intent(this, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_NEW_TASK);
        PendingIntent pi = PendingIntent.getActivity(this, 0, open, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        Notification n = new NotificationCompat.Builder(this, "yomato_online")
            .setSmallIcon(R.drawable.ic_stat_yomato).setContentTitle("Yomato Delivery is online")
            .setContentText("You will be alerted when a new order arrives").setOngoing(true).setContentIntent(pi).build();
        int type = Build.VERSION.SDK_INT >= 29 ? ServiceInfo.FOREGROUND_SERVICE_TYPE_DATA_SYNC : 0;
        ServiceCompat.startForeground(this, 4101, n, type);
        if (wake == null) {
            PowerManager pm = (PowerManager) getSystemService(POWER_SERVICE);
            wake = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "yomato:online");
            wake.acquire();
        }
        return START_STICKY;
    }

    @Override public void onDestroy() { if (wake != null && wake.isHeld()) wake.release(); wake = null; super.onDestroy(); }
    @Override public IBinder onBind(Intent intent) { return null; }
}
