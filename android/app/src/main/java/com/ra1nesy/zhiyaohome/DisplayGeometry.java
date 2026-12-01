package com.ra1nesy.zhiyaohome;

import android.os.Build;
import android.view.RoundedCorner;
import android.view.View;
import android.view.WindowInsets;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowInsetsCompat;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "DisplayGeometry")
public class DisplayGeometry extends Plugin {
    @PluginMethod
    public void read(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            View decor = getActivity().getWindow().getDecorView();
            WindowInsetsCompat insets = ViewCompat.getRootWindowInsets(decor);
            JSObject result = new JSObject();
            if (insets != null) {
                float density = decor.getResources().getDisplayMetrics().density;
                Insets bars = insets.getInsets(WindowInsetsCompat.Type.systemBars() | WindowInsetsCompat.Type.displayCutout());
                result.put("top", bars.top / density);
                result.put("right", bars.right / density);
                result.put("bottom", bars.bottom / density);
                result.put("left", bars.left / density);
                boolean imeVisible = insets.isVisible(WindowInsetsCompat.Type.ime());
                result.put("keyboard", imeVisible);
                if (imeVisible) result.put("ime", insets.getInsets(WindowInsetsCompat.Type.ime()).bottom / density);
                WindowInsets nativeInsets = decor.getRootWindowInsets();
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S && nativeInsets != null) {
                    RoundedCorner left = nativeInsets.getRoundedCorner(RoundedCorner.POSITION_BOTTOM_LEFT);
                    RoundedCorner right = nativeInsets.getRoundedCorner(RoundedCorner.POSITION_BOTTOM_RIGHT);
                    if (left != null || right != null) {
                        result.put("radius", Math.max(left == null ? 0 : left.getRadius(), right == null ? 0 : right.getRadius()) / density);
                    }
                }
            }
            call.resolve(result);
        });
    }
}
