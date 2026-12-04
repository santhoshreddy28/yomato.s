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
    @PluginMethod public void start(PluginCall call) {
        try { Context c = getContext(); ContextCompat.startForegroundService(c, new Intent(c, KeepAliveService.class)); call.resolve(); }
        catch (Exception e) { call.reject(e.getMessage()); }
    }
    @PluginMethod public void stop(PluginCall call) {
        Context c = getContext(); c.stopService(new Intent(c, KeepAliveService.class)); call.resolve();
    }
}
