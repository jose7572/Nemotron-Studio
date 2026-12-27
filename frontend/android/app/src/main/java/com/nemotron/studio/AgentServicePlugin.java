package com.nemotron.studio;

import android.content.ContentValues;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.provider.MediaStore;
import android.speech.RecognizerIntent;
import android.util.Base64;
import androidx.activity.result.ActivityResult;
import com.getcapacitor.JSObject;
import com.getcapacitor.annotation.ActivityCallback;
import java.io.File;
import java.io.FileOutputStream;
import java.io.OutputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import org.json.JSONObject;
import java.util.ArrayList;
import androidx.core.content.ContextCompat;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "AgentService")
public class AgentServicePlugin extends Plugin {

    @PluginMethod
    public void start(PluginCall call) {
        try {
            ContextCompat.startForegroundService(getContext(), new Intent(getContext(), AgentService.class));
            call.resolve();
        } catch (Exception e) {
            call.reject(e.getMessage());
        }
    }

    @PluginMethod
    public void stop(PluginCall call) {
        getContext().stopService(new Intent(getContext(), AgentService.class));
        call.resolve();
    }

    /** Baixa o áudio do Telegram e transcreve na Groq, fora da thread dos plugins. */
    @PluginMethod
    public void transcribe(PluginCall call) {
        final String url = call.getString("url", "");
        final String key = call.getString("key", "");
        final String name = call.getString("name", "audio.ogg").replaceAll("[^A-Za-z0-9._-]", "_");
        new Thread(() -> {
            try {
                HttpURLConnection download = (HttpURLConnection) new URL(url).openConnection();
                download.setConnectTimeout(30000);
                download.setReadTimeout(120000);
                if (download.getResponseCode() != 200) throw new Exception("Não consegui baixar o áudio do Telegram.");
                byte[] audio = readAll(download.getInputStream());

                String boundary = "----nemotron" + System.currentTimeMillis();
                HttpURLConnection upload = (HttpURLConnection) new URL("https://api.groq.com/openai/v1/audio/transcriptions").openConnection();
                upload.setConnectTimeout(30000);
                upload.setReadTimeout(120000);
                upload.setDoOutput(true);
                upload.setRequestProperty("Authorization", "Bearer " + key);
                upload.setRequestProperty("Content-Type", "multipart/form-data; boundary=" + boundary);
                try (OutputStream out = upload.getOutputStream()) {
                    String head = "--" + boundary + "\r\nContent-Disposition: form-data; name=\"model\"\r\n\r\nwhisper-large-v3\r\n"
                        + "--" + boundary + "\r\nContent-Disposition: form-data; name=\"language\"\r\n\r\npt\r\n"
                        + "--" + boundary + "\r\nContent-Disposition: form-data; name=\"file\"; filename=\"" + name + "\"\r\nContent-Type: application/octet-stream\r\n\r\n";
                    out.write(head.getBytes("UTF-8"));
                    out.write(audio);
                    out.write(("\r\n--" + boundary + "--\r\n").getBytes("UTF-8"));
                }
                int code = upload.getResponseCode();
                if (code != 200) throw new Exception("A Groq recusou o áudio (erro " + code + ").");
                JSObject result = new JSObject();
                result.put("text", new JSONObject(new String(readAll(upload.getInputStream()), "UTF-8")).optString("text"));
                call.resolve(result);
            } catch (Exception e) {
                // a mensagem de erro de rede pode trazer o endereço com o token
                String reason = String.valueOf(e.getMessage());
                call.reject(reason.contains("http") ? "Falha de rede ao transcrever o áudio." : reason);
            }
        }).start();
    }

    private static byte[] readAll(InputStream in) throws IOException {
        try (InputStream stream = in; ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            byte[] chunk = new byte[8192];
            for (int n; (n = stream.read(chunk)) > 0; ) out.write(chunk, 0, n);
            return out.toByteArray();
        }
    }

    @PluginMethod
    public void save(PluginCall call) {
        try {
            String name = call.getString("name", "arquivo").replaceAll("[\\\\/:*?\"<>|]", "_");
            byte[] bytes = Base64.decode(call.getString("data", ""), Base64.DEFAULT);
            String path;
            if (Build.VERSION.SDK_INT >= 29) {
                ContentValues values = new ContentValues();
                values.put(MediaStore.Downloads.DISPLAY_NAME, name);
                values.put(MediaStore.Downloads.MIME_TYPE, call.getString("mime", "application/octet-stream"));
                Uri uri = getContext().getContentResolver().insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values);
                try (OutputStream out = getContext().getContentResolver().openOutputStream(uri)) {
                    out.write(bytes);
                }
                path = "Downloads/" + name;
            } else {
                File file = new File(getContext().getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS), name);
                try (FileOutputStream out = new FileOutputStream(file)) {
                    out.write(bytes);
                }
                path = file.getAbsolutePath();
            }
            JSObject result = new JSObject();
            result.put("path", path);
            call.resolve(result);
        } catch (Exception e) {
            call.reject(e.getMessage());
        }
    }

    @PluginMethod
    public void listen(PluginCall call) {
        Intent intent = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
        intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
        intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE, "pt-BR");
        try {
            startActivityForResult(call, intent, "heard");
        } catch (Exception e) {
            call.reject("este aparelho não tem reconhecimento de voz");
        }
    }

    @ActivityCallback
    private void heard(PluginCall call, ActivityResult result) {
        if (call == null) return;
        String text = "";
        if (result.getData() != null) {
            ArrayList<String> matches = result.getData().getStringArrayListExtra(RecognizerIntent.EXTRA_RESULTS);
            if (matches != null && !matches.isEmpty()) text = matches.get(0);
        }
        JSObject out = new JSObject();
        out.put("text", text);
        call.resolve(out);
    }
}
