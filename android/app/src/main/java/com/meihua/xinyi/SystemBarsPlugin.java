package com.meihua.xinyi;

import android.graphics.Color;
import android.os.Build;
import android.view.Window;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.JSObject;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "SystemBars")
public class SystemBarsPlugin extends Plugin {

    @PluginMethod
    public void getInfo(PluginCall call) {
        JSObject ret = new JSObject();
        ret.put("sdkInt", Build.VERSION.SDK_INT);
        call.resolve(ret);
    }

    @SuppressWarnings("deprecation")
    @PluginMethod
    public void setNavigationBar(PluginCall call) {
        String color = call.getString("color", "#f4eee4");
        boolean lightTheme = Boolean.TRUE.equals(call.getBoolean("light", true));
        getActivity().runOnUiThread(() -> {
            Window window = getActivity().getWindow();
            // Android 8.0 以下不支持导航栏深色图标，浅色背景上白图标会看不清，统一用深色底
            boolean darkBg = !lightTheme || Build.VERSION.SDK_INT < Build.VERSION_CODES.O;
            window.setNavigationBarColor(Color.parseColor(darkBg ? "#14110e" : color));
            WindowInsetsControllerCompat controller = WindowCompat.getInsetsController(window, window.getDecorView());
            controller.setAppearanceLightNavigationBars(!darkBg);
        });
        call.resolve();
    }
}
