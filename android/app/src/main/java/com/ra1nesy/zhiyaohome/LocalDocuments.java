package com.ra1nesy.zhiyaohome;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.util.Base64;
import androidx.activity.result.ActivityResult;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.IOException;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;

@CapacitorPlugin(name = "LocalDocuments")
public class LocalDocuments extends Plugin {
    @PluginMethod
    public void save(PluginCall call) {
        String name = call.getString("name");
        String mime = call.getString("mime");
        if (name == null || name.trim().isEmpty() || mime == null ||
            (call.getString("text") == null && call.getString("base64") == null)) {
            call.reject("缺少文件名、类型或内容");
            return;
        }
        Intent picker = new Intent(Intent.ACTION_CREATE_DOCUMENT);
        picker.addCategory(Intent.CATEGORY_OPENABLE);
        picker.putExtra(Intent.EXTRA_LOCAL_ONLY, true);
        picker.putExtra(Intent.EXTRA_TITLE, name);
        picker.setType(mime);
        startActivityForResult(call, picker, "documentPicked");
    }

    @ActivityCallback
    private void documentPicked(PluginCall call, ActivityResult result) {
        if (call == null) return;
        Uri uri = result.getData() == null ? null : result.getData().getData();
        if (result.getResultCode() != Activity.RESULT_OK || uri == null) {
            JSObject response = new JSObject();
            response.put("saved", false);
            call.resolve(response);
            return;
        }
        getBridge().execute(() -> {
            try (OutputStream output = getContext().getContentResolver().openOutputStream(uri, "wt")) {
                if (output == null) throw new IOException("无法打开目标文件");
                String text = call.getString("text");
                if (text != null) {
                    output.write(text.getBytes(StandardCharsets.UTF_8));
                } else {
                    output.write(Base64.decode(call.getString("base64"), Base64.DEFAULT));
                }
            } catch (IOException | IllegalArgumentException | SecurityException error) {
                call.reject("无法写入所选文件", error);
                return;
            }
            JSObject response = new JSObject();
            response.put("saved", true);
            call.resolve(response);
        });
    }
}
