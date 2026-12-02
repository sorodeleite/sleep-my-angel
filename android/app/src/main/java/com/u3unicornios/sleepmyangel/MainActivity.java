package com.u3unicornios.sleepmyangel;

import android.Manifest;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.os.Build;
import android.os.Bundle;
import android.speech.tts.TextToSpeech;
import android.speech.tts.Voice;
import org.json.JSONArray;
import org.json.JSONObject;
import java.util.Locale;
import android.webkit.JavascriptInterface;

import androidx.core.app.ActivityCompat;
import androidx.core.content.ContextCompat;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    private static final int NOTIFICATION_PERMISSION = 501;
    private TextToSpeech affirmationTts;
    private volatile boolean affirmationTtsReady = false;

    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(AppUpdaterPlugin.class);
        super.onCreate(savedInstanceState);
        if (getBridge() != null && getBridge().getWebView() != null) {
            getBridge().getWebView().addJavascriptInterface(new PlaybackBridge(), "SleepPlayback");
            getBridge().getWebView().addJavascriptInterface(new AffirmationTtsBridge(), "SleepTTS");
            getBridge().getWebView().addJavascriptInterface(new RemindersBridge(), "SleepReminders");
        }
        affirmationTts = new TextToSpeech(this, status -> {
            affirmationTtsReady = status == TextToSpeech.SUCCESS;
            if (affirmationTtsReady) affirmationTts.setLanguage(new Locale("pt", "BR"));
        });
        ReminderScheduler.restore(this);
        requestNotificationPermission();
    }

    private void requestNotificationPermission() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU) return;
        if (ContextCompat.checkSelfPermission(this, Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED) return;
        ActivityCompat.requestPermissions(this, new String[] { Manifest.permission.POST_NOTIFICATIONS }, NOTIFICATION_PERMISSION);
    }


    @Override
    protected void onDestroy() {
        if (affirmationTts != null) {
            affirmationTts.stop();
            affirmationTts.shutdown();
        }
        super.onDestroy();
    }

    private class AffirmationTtsBridge {
        @JavascriptInterface
        public String getVoices() {
            JSONArray result = new JSONArray();
            if (!affirmationTtsReady || affirmationTts == null || affirmationTts.getVoices() == null) return result.toString();
            for (Voice voice : affirmationTts.getVoices()) {
                try {
                    JSONObject item = new JSONObject();
                    item.put("id", voice.getName());
                    item.put("name", voice.getName());
                    item.put("lang", voice.getLocale().toLanguageTag());
                    result.put(item);
                } catch (Exception ignored) { }
            }
            return result.toString();
        }

        @JavascriptInterface
        public void speak(String text, String voiceName, float volume) {
            runOnUiThread(() -> {
                if (!affirmationTtsReady || affirmationTts == null) return;
                if (voiceName != null && !voiceName.isEmpty()) {
                    for (Voice voice : affirmationTts.getVoices()) {
                        if (voice.getName().equals(voiceName)) {
                            affirmationTts.setVoice(voice);
                            break;
                        }
                    }
                } else {
                    affirmationTts.setLanguage(new Locale("pt", "BR"));
                }
                affirmationTts.setSpeechRate(0.9f);
                affirmationTts.setPitch(1.0f);
                android.os.Bundle params = new android.os.Bundle();
                params.putFloat(TextToSpeech.Engine.KEY_PARAM_VOLUME, Math.max(0f, Math.min(1f, volume)));
                affirmationTts.speak(text, TextToSpeech.QUEUE_FLUSH, params, "sma-affirmation");
            });
        }

        @JavascriptInterface
        public void stop() {
            runOnUiThread(() -> {
                if (affirmationTts != null) affirmationTts.stop();
            });
        }

        @JavascriptInterface
        public boolean isSpeaking() {
            return affirmationTts != null && affirmationTts.isSpeaking();
        }

        @JavascriptInterface
        public boolean isReady() {
            return affirmationTtsReady;
        }
    }

    private class RemindersBridge {
        @JavascriptInterface
        public void save(String reminders) {
            ReminderScheduler.save(MainActivity.this, reminders);
        }
    }

    private class PlaybackBridge {
        @JavascriptInterface
        public void start(String title) {
            Intent intent = new Intent(MainActivity.this, SleepService.class);
            intent.putExtra(SleepService.EXTRA_TITLE, title);
            try {
                ContextCompat.startForegroundService(MainActivity.this, intent);
            } catch (RuntimeException error) {
                try {
                    startService(intent);
                } catch (RuntimeException ignored) {
                    stopService(intent);
                }
            }
        }

        @JavascriptInterface
        public void stop() {
            try {
                stopService(new Intent(MainActivity.this, SleepService.class));
            } catch (RuntimeException ignored) {
                stopService(new Intent(MainActivity.this, SleepService.class));
            }
        }
    }
}