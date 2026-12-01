package com.ra1nesy.zhiyaohome;

import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertTrue;

import android.content.Context;
import androidx.test.ext.junit.runners.AndroidJUnit4;
import androidx.test.platform.app.InstrumentationRegistry;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import org.json.JSONObject;
import org.junit.Test;
import org.junit.runner.RunWith;

@RunWith(AndroidJUnit4.class)
public class BundledContentTest {
    @Test
    public void usesPackagedWebAppWithLocalOrigin() throws Exception {
        Context context = InstrumentationRegistry.getInstrumentation().getTargetContext();
        assertTrue(context.getPackageName().matches("com\\.ra1nesy\\.zhiyaohome(\\.debug)?"));
        JSONObject server = new JSONObject(readAsset(context, "capacitor.config.json")).getJSONObject("server");
        assertFalse(server.has("url"));
        assertTrue("localhost".equals(server.getString("hostname")));
        assertTrue("https".equals(server.getString("androidScheme")));
        String html = readAsset(context, "public/index.html");
        assertTrue(html.contains("Content-Security-Policy"));
        assertTrue(html.contains("connect-src &#39;none&#39;"));
    }

    private String readAsset(Context context, String name) throws IOException {
        try (InputStream input = context.getAssets().open(name);
             ByteArrayOutputStream output = new ByteArrayOutputStream()) {
            byte[] buffer = new byte[4096];
            int count;
            while ((count = input.read(buffer)) != -1) output.write(buffer, 0, count);
            return output.toString(StandardCharsets.UTF_8.name());
        }
    }
}
