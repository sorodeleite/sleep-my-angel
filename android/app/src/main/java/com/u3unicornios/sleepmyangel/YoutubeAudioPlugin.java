package com.u3unicornios.sleepmyangel;

import android.util.Log;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.yausername.youtubedl_android.YoutubeDL;
import com.yausername.youtubedl_android.YoutubeDLRequest;
import com.yausername.ffmpeg.FFmpeg;
import kotlin.Unit;

import java.io.File;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

@CapacitorPlugin(name = "YoutubeAudio")
public class YoutubeAudioPlugin extends Plugin {
    private static final String TAG = "YoutubeAudioPlugin";
    private final ExecutorService executor = Executors.newSingleThreadExecutor();
    private volatile boolean engineReady = false;
    private volatile boolean updateDone = false;

    @PluginMethod
    public void download(PluginCall call) {
        String videoId = call.getString("videoId", "").trim();
        if (!videoId.matches("[A-Za-z0-9_-]{11}")) {
            call.reject("ID de vídeo do YouTube inválido.");
            return;
        }

        executor.execute(() -> {
            File outputDir = new File(getContext().getFilesDir(), "youtube-audio");
            if (!outputDir.exists() && !outputDir.mkdirs()) {
                call.reject("Não foi possível preparar o armazenamento de áudio.");
                return;
            }

            File[] oldFiles = outputDir.listFiles((dir, name) -> name.startsWith(videoId + "."));
            if (oldFiles != null) {
                for (File oldFile : oldFiles) {
                    if (!oldFile.delete()) Log.w(TAG, "Não foi possível remover arquivo anterior: " + oldFile);
                }
            }

            try {
                if (!engineReady) {
                    YoutubeDL.getInstance().init(getContext());
                    FFmpeg.getInstance().init(getContext());
                    engineReady = true;
                }
                if (!updateDone) {
                    try {
                        YoutubeDL.UpdateStatus status = YoutubeDL.getInstance()
                            .updateYoutubeDL(getContext(), YoutubeDL.UpdateChannel._NIGHTLY);
                        updateDone = true;
                        Log.i(TAG, "yt-dlp pronto (" + status + "), versão " + safe(YoutubeDL.getInstance().version(getContext())));
                    } catch (Exception updateError) {
                        // Se a atualização falhar (rede, limite do GitHub), tentamos de novo
                        // no próximo download e usamos o yt-dlp embutido nesta build.
                        Log.w(TAG, "atualização do yt-dlp falhou; vou tentar de novo no próximo download", updateError);
                    }
                }

                String outputTemplate = new File(outputDir, "%(id)s.%(ext)s").getAbsolutePath();
                YoutubeDLRequest request = new YoutubeDLRequest("https://www.youtube.com/watch?v=" + videoId);
                request.addOption("--no-playlist");
                request.addOption("--no-warnings");
                request.addOption("--no-mtime");
                request.addOption("--socket-timeout", "30");
                request.addOption("--force-ipv4");
                request.addOption("--extractor-args", "youtube:player_client=default,-android_sdkless;formats=missing_pot");
                request.addOption("--retries", "3");
                request.addOption("--fragment-retries", "3");
                request.addOption("-f", "bestaudio[ext=m4a]/bestaudio/18");
                request.addOption("-x");
                request.addOption("--audio-format", "m4a");
                request.addOption("-o", outputTemplate);

                YoutubeDL.getInstance().execute(request, "sma-youtube-" + videoId, (progress, etaInSeconds, line) -> {
                    Log.d(TAG, "Download " + videoId + ": " + progress + "% " + line);
                    return Unit.INSTANCE;
                });

                File[] downloaded = outputDir.listFiles((dir, name) ->
                    name.startsWith(videoId + ".") && !name.endsWith(".part") && !name.endsWith(".ytdl")
                );
                if (downloaded == null || downloaded.length == 0 || downloaded[0].length() == 0) {
                    throw new IllegalStateException("O YouTube não gerou um arquivo de áudio.");
                }

                File audioFile = downloaded[0];
                JSObject result = new JSObject();
                result.put("path", audioFile.getAbsolutePath());
                result.put("name", audioFile.getName());
                result.put("size", audioFile.length());
                result.put("mimeType", audioFile.getName().endsWith(".m4a") ? "audio/mp4" : "audio/webm");
                result.put("engineVersion", safe(YoutubeDL.getInstance().version(getContext())));
                call.resolve(result);
            } catch (Exception error) {
                Log.e(TAG, "Falha ao baixar áudio " + videoId, error);
                String message = error.getMessage();
                call.reject(message == null || message.trim().isEmpty()
                    ? "Falha ao baixar o áudio com o mecanismo nativo."
                    : message);
            }
        });
    }

    private static String safe(String value) {
        return value == null ? "" : value;
    }

    @Override
    protected void handleOnDestroy() {
        executor.shutdownNow();
    }
}
