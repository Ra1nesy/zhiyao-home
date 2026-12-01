package com.ra1nesy.zhiyaohome;

import android.os.Bundle;
import android.view.View;
import android.view.animation.DecelerateInterpolator;
import androidx.core.splashscreen.SplashScreen;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        SplashScreen splash = SplashScreen.installSplashScreen(this);
        registerPlugin(LocalDocuments.class);
        registerPlugin(DisplayGeometry.class);
        super.onCreate(savedInstanceState);
        splash.setOnExitAnimationListener(provider -> {
            View view = provider.getView();
            view.animate().alpha(0f).setDuration(160)
                .setInterpolator(new DecelerateInterpolator())
                .withEndAction(provider::remove).start();
        });
    }
}
