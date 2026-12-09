package in.yomato.app;

import android.content.Context;
import android.content.Intent;
import androidx.core.content.ContextCompat;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "KeepAlive")
public class KeepAlivePlugin extends Plugin {
    /** start({ url, key, token }) — url/key/token let the service check for new orders itself, even while the page is frozen. */
    @PluginMethod public void start(PluginCall call) {
        try {
            Context c = getContext();
            Intent i = new Intent(c, KeepAliveService.class);
            String url = call.getString("url"), key = call.getString("key"), token = call.getString("token");
            if (url != null && key != null && token != null) { i.putExtra("url", url); i.putExtra("key", key); i.putExtra("token", token); i.putExtra("mode", call.getString("mode", "staff")); }
            ContextCompat.startForegroundService(c, i);
            call.resolve();
        } catch (Exception e) { call.reject(e.getMessage()); }
    }
    @PluginMethod public void stop(PluginCall call) {
        Context c = getContext();
        c.getSharedPreferences("yomato_alert", Context.MODE_PRIVATE).edit().clear().apply();
        c.stopService(new Intent(c, KeepAliveService.class)); call.resolve();
    }
}
