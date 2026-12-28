package com.u3unicornios.sleepmyangel;

import android.content.ClipData;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.content.pm.Signature;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;

import androidx.core.content.FileProvider;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.security.MessageDigest;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Locale;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

@CapacitorPlugin(name = "AppUpdater")
public class AppUpdaterPlugin extends Plugin {
    private static final String RELEASES_API = "https://api.github.com/repos/sorodeleite/sleep-my-angel/releases?per_page=100";
    private static final String UPDATE_DIR = "updates";
    private static final String APK_NAME = "sleep-my-angel.apk";
    private static final String VERSION_NAME = "downloaded-version.txt";
    private static final String DIGEST_NAME = "downloaded-sha256.txt";
    private static final long MAX_APK_BYTES = 512L * 1024L * 1024L;
    private static final int MAX_REDIRECTS = 5;

    private final ExecutorService executor = Executors.newSingleThreadExecutor();

    private File updateDir() {
        File dir = new File(getContext().getCacheDir(), UPDATE_DIR);
        if (!dir.exists() && !dir.mkdirs()) throw new IllegalStateException("não consegui preparar a pasta de atualização");
        return dir;
    }

    private File apkFile() {
        return new File(updateDir(), APK_NAME);
    }

    private String readTextFile(String name) {
        try {
            File file = new File(updateDir(), name);
            if (!file.exists() || file.length() > 256) return "";
            byte[] data = new byte[(int) file.length()];
            try (InputStream in = new java.io.FileInputStream(file)) {
                int read = in.read(data);
                return read > 0 ? new String(data, 0, read, "UTF-8").trim() : "";
            }
        } catch (Exception error) {
            return "";
        }
    }

    private String downloadedVersion() {
        return readTextFile(VERSION_NAME);
    }

    private String downloadedDigest() {
        return readTextFile(DIGEST_NAME);
    }

    private void writeTextFile(String name, String value) throws Exception {
        File target = new File(updateDir(), name);
        File temp = new File(updateDir(), name + ".part");
        try (FileOutputStream out = new FileOutputStream(temp)) {
            out.write(String.valueOf(value == null ? "" : value).getBytes("UTF-8"));
            out.getFD().sync();
        }
        if (target.exists() && !target.delete()) {
            temp.delete();
            throw new Exception("não consegui atualizar os dados do download");
        }
        if (!temp.renameTo(target)) {
            temp.delete();
            throw new Exception("não consegui salvar os dados do download");
        }
    }

    private JSObject appInfo() {
        JSObject info = new JSObject();
        Context context = getContext();
        try {
            PackageInfo packageInfo = context.getPackageManager().getPackageInfo(context.getPackageName(), 0);
            info.put("version", packageInfo.versionName == null ? "" : packageInfo.versionName);
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
                info.put("versionCode", packageInfo.getLongVersionCode());
            } else {
                info.put("versionCode", packageInfo.versionCode);
            }
        } catch (PackageManager.NameNotFoundException error) {
            info.put("version", "0");
            info.put("versionCode", 0);
        }
        info.put("packageName", context.getPackageName());
        info.put("canInstall", canInstall());
        info.put("downloaded", apkFile().exists());
        info.put("downloadedVersion", downloadedVersion());
        info.put("downloadedSha256", downloadedDigest());
        return info;
    }

    private boolean canInstall() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            return getContext().getPackageManager().canRequestPackageInstalls();
        }
        return true;
    }

    private boolean isSha256(String value) {
        return value != null && value.matches("(?i)[a-f0-9]{64}");
    }

    private URL validateReleaseAssetUrl(String value) throws Exception {
        URL url = new URL(value);
        if (!"https".equalsIgnoreCase(url.getProtocol()) ||
                !"github.com".equalsIgnoreCase(url.getHost()) ||
                url.getPort() != -1 && url.getPort() != 443 ||
                url.getUserInfo() != null ||
                !url.getPath().startsWith("/sorodeleite/sleep-my-angel/releases/download/")) {
            throw new Exception("o endereço da atualização não pertence às releases oficiais do Sleep My Angel");
        }
        return url;
    }

    private URL validateRedirectUrl(URL source, String location) throws Exception {
        URL target = new URL(source, location);
        String host = target.getHost().toLowerCase(Locale.ROOT);
        boolean allowedHost = host.equals("github.com") ||
                host.equals("release-assets.githubusercontent.com") ||
                host.equals("objects.githubusercontent.com");
        if (!"https".equalsIgnoreCase(target.getProtocol()) ||
                !allowedHost ||
                target.getPort() != -1 && target.getPort() != 443 ||
                target.getUserInfo() != null) {
            throw new Exception("o GitHub tentou redirecionar o download para um endereço não confiável");
        }
        if (host.equals("github.com") &&
                !target.getPath().startsWith("/sorodeleite/sleep-my-angel/releases/download/")) {
            throw new Exception("redirecionamento fora da página oficial de releases");
        }
        return target;
    }

    private HttpURLConnection openApkConnection(URL initialUrl) throws Exception {
        URL current = initialUrl;
        for (int redirect = 0; redirect <= MAX_REDIRECTS; redirect += 1) {
            HttpURLConnection connection = (HttpURLConnection) current.openConnection();
            connection.setRequestMethod("GET");
            connection.setInstanceFollowRedirects(false);
            connection.setRequestProperty("User-Agent", "sleep-my-angel");
            connection.setConnectTimeout(20000);
            connection.setReadTimeout(60000);
            int status = connection.getResponseCode();
            if (status == HttpURLConnection.HTTP_OK) return connection;
            if (status == 301 || status == 302 || status == 303 || status == 307 || status == 308) {
                String location = connection.getHeaderField("Location");
                connection.disconnect();
                if (location == null || location.trim().isEmpty() || redirect == MAX_REDIRECTS) {
                    throw new Exception("o download excedeu os redirecionamentos permitidos");
                }
                current = validateRedirectUrl(current, location);
                continue;
            }
            connection.disconnect();
            throw new Exception("o download respondeu " + status);
        }
        throw new Exception("não consegui abrir o endereço oficial do APK");
    }

    private String sha256(File file) throws Exception {
        MessageDigest digest = MessageDigest.getInstance("SHA-256");
        try (InputStream in = new java.io.FileInputStream(file)) {
            byte[] chunk = new byte[64 * 1024];
            int read;
            while ((read = in.read(chunk)) != -1) digest.update(chunk, 0, read);
        }
        StringBuilder result = new StringBuilder();
        for (byte value : digest.digest()) result.append(String.format(Locale.ROOT, "%02x", value & 0xff));
        return result.toString();
    }

    private List<String> signingCertificates(PackageInfo info) throws Exception {
        Signature[] signatures = null;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P && info.signingInfo != null) {
            try {
                signatures = info.signingInfo.getApkContentsSigners();
            } catch (Exception error) {
                signatures = null;
            }
            if (signatures == null || signatures.length == 0) {
                try {
                    signatures = info.signingInfo.getSigningCertificateHistory();
                } catch (Exception error) {
                    signatures = null;
                }
            }
        }
        // Some Android builds return null signingInfo for a downloaded archive even
        // though the legacy signatures array is populated. Fall back to it so the
        // pre-check does not block an otherwise valid update.
        if ((signatures == null || signatures.length == 0) && info.signatures != null) {
            signatures = info.signatures;
        }
        List<String> hashes = new ArrayList<>();
        if (signatures == null || signatures.length == 0) return hashes;
        MessageDigest digest = MessageDigest.getInstance("SHA-256");
        for (Signature signature : signatures) {
            hashes.add(toHex(digest.digest(signature.toByteArray())));
        }
        Collections.sort(hashes);
        return hashes;
    }

    private String toHex(byte[] bytes) {
        StringBuilder result = new StringBuilder();
        for (byte value : bytes) result.append(String.format(Locale.ROOT, "%02x", value & 0xff));
        return result.toString();
    }

    @SuppressWarnings("deprecation")
    private int signatureFlags() {
        return Build.VERSION.SDK_INT >= Build.VERSION_CODES.P
                ? PackageManager.GET_SIGNING_CERTIFICATES | PackageManager.GET_SIGNATURES
                : PackageManager.GET_SIGNATURES;
    }

    private PackageInfo archiveInfo(File file) throws Exception {
        PackageManager manager = getContext().getPackageManager();
        int flags = signatureFlags();
        PackageInfo info = manager.getPackageArchiveInfo(file.getAbsolutePath(), flags);
        if (info == null) throw new Exception("o arquivo baixado não é um APK Android válido");
        if (!getContext().getPackageName().equals(info.packageName)) {
            throw new Exception("o APK baixado pertence a outro aplicativo");
        }
        return info;
    }

    private void verifyApk(File file, String expectedVersion, String expectedDigest) throws Exception {
        if (!file.isFile() || file.length() <= 0 || file.length() > MAX_APK_BYTES) {
            throw new Exception("o arquivo APK está vazio ou excede o tamanho permitido");
        }
        if (!isSha256(expectedDigest) || !sha256(file).equalsIgnoreCase(expectedDigest)) {
            throw new Exception("a verificação de integridade SHA-256 do APK falhou");
        }

        PackageInfo archive = archiveInfo(file);
        if (expectedVersion != null && !expectedVersion.isEmpty() &&
                !expectedVersion.equals(archive.versionName)) {
            throw new Exception("a versão do APK não corresponde à versão anunciada");
        }

        PackageManager manager = getContext().getPackageManager();
        int flags = signatureFlags();
        PackageInfo installed = manager.getPackageInfo(getContext().getPackageName(), flags);
        List<String> installedCerts = signingCertificates(installed);
        List<String> archiveCerts = signingCertificates(archive);
        // When a device cannot expose certificate bytes for the downloaded archive
        // we let the Android installer do the final signature check instead of
        // aborting the whole update here.
        if (!installedCerts.isEmpty() && !archiveCerts.isEmpty()
                && !installedCerts.equals(archiveCerts)) {
            throw new Exception("a assinatura do APK não corresponde à versão instalada");
        }

        long installedCode = Build.VERSION.SDK_INT >= Build.VERSION_CODES.P
                ? installed.getLongVersionCode() : installed.versionCode;
        long archiveCode = Build.VERSION.SDK_INT >= Build.VERSION_CODES.P
                ? archive.getLongVersionCode() : archive.versionCode;
        if (archiveCode <= installedCode) {
            throw new Exception("a versão do APK não é mais recente que a versão instalada");
        }
    }

    @PluginMethod
    public void info(PluginCall call) {
        call.resolve(appInfo());
    }

    @PluginMethod
    public void check(final PluginCall call) {
        executor.execute(() -> {
            HttpURLConnection connection = null;
            try {
                URL url = new URL(RELEASES_API);
                connection = (HttpURLConnection) url.openConnection();
                connection.setRequestMethod("GET");
                connection.setInstanceFollowRedirects(false);
                connection.setRequestProperty("Accept", "application/vnd.github+json");
                connection.setRequestProperty("User-Agent", "sleep-my-angel");
                connection.setConnectTimeout(15000);
                connection.setReadTimeout(25000);
                int status = connection.getResponseCode();
                if (status == 404) {
                    call.reject("o repositório de atualizações está privado ou o release ainda não existe", "PRIVATE_REPO");
                    return;
                }
                if (status != 200) {
                    call.reject("o github respondeu " + status + " (tenta de novo em alguns minutos)");
                    return;
                }
                String body;
                try (InputStream in = connection.getInputStream()) {
                    ByteArrayOutputStream buffer = new ByteArrayOutputStream();
                    byte[] chunk = new byte[8192];
                    int read;
                    while ((read = in.read(chunk)) != -1) {
                        if (buffer.size() + read > 5 * 1024 * 1024) throw new Exception("resposta de releases grande demais");
                        buffer.write(chunk, 0, read);
                    }
                    body = buffer.toString("UTF-8");
                }
                JSONArray releases = new JSONArray(body);
                JSONObject release = null;
                String apkUrl = "";
                String apkDigest = "";

                // The beta app must track beta releases, not GitHub's "latest"
                // stable release endpoint. Releases are returned newest-first.
                for (int releaseIndex = 0; releaseIndex < releases.length(); releaseIndex += 1) {
                    JSONObject candidateRelease = releases.getJSONObject(releaseIndex);
                    if (candidateRelease.optBoolean("draft", false) ||
                            !candidateRelease.optBoolean("prerelease", false)) continue;

                    String candidateTag = candidateRelease.optString("tag_name", "").trim();
                    String candidateVersion = candidateTag.replaceFirst("^[vV]", "");
                    if (!candidateVersion.matches("\\d+\\.\\d+\\.\\d+-beta\\.\\d+")) continue;

                    JSONArray candidateAssets = candidateRelease.optJSONArray("assets");
                    if (candidateAssets == null) continue;
                    String candidateApkUrl = "";
                    String candidateApkDigest = "";
                    for (int assetIndex = 0; assetIndex < candidateAssets.length(); assetIndex += 1) {
                        JSONObject asset = candidateAssets.getJSONObject(assetIndex);
                        if (!asset.optString("name", "").equalsIgnoreCase("sleep-my-angel.apk")) continue;
                        String assetUrl = asset.optString("browser_download_url", "");
                        String assetDigest = asset.optString("digest", "");
                        if (!assetDigest.matches("(?i)^sha256:[a-f0-9]{64}$")) continue;
                        try {
                            validateReleaseAssetUrl(assetUrl);
                            candidateApkUrl = assetUrl;
                            candidateApkDigest = assetDigest.substring("sha256:".length());
                            break;
                        } catch (Exception ignored) {
                        }
                    }
                    if (!candidateApkUrl.isEmpty()) {
                        release = candidateRelease;
                        apkUrl = candidateApkUrl;
                        apkDigest = candidateApkDigest;
                        break;
                    }
                }

                if (release == null || apkUrl.isEmpty()) {
                    call.reject("não encontrei uma beta publicada com APK e hash SHA-256 válido");
                    return;
                }
                String tag = release.optString("tag_name", "").trim();
                String latest = tag.replaceFirst("^[vV]", "");
                JSObject result = appInfo();
                result.put("latestVersion", latest);
                result.put("tag", tag);
                result.put("notes", release.optString("body", ""));
                result.put("isPrerelease", release.optBoolean("prerelease", false));
                result.put("releaseUrl", release.optString("html_url", ""));
                result.put("apkUrl", apkUrl);
                result.put("apkSha256", apkDigest);
                result.put("hasUpdate", !apkUrl.isEmpty() && compareVersions(latest, result.getString("version", "0")) > 0);
                result.put("downloaded", apkFile().exists() && latest.equals(downloadedVersion()) &&
                        apkDigest.equalsIgnoreCase(downloadedDigest()));
                call.resolve(result);
            } catch (Exception error) {
                call.reject("não consegui verificar as atualizações: " + error.getMessage());
            } finally {
                if (connection != null) connection.disconnect();
            }
        });
    }

    @PluginMethod
    public void download(final PluginCall call) {
        final String apkUrl = call.getString("url", "");
        final String version = call.getString("version", "");
        final String expectedDigest = call.getString("sha256", "");
        if (apkUrl == null || apkUrl.isEmpty() || version == null || version.isEmpty() || !isSha256(expectedDigest)) {
            call.reject("o endereço, a versão ou o hash SHA-256 da atualização é inválido");
            return;
        }
        executor.execute(() -> {
            HttpURLConnection connection = null;
            File temp = new File(updateDir(), APK_NAME + ".part");
            try {
                URL initialUrl = validateReleaseAssetUrl(apkUrl);
                connection = openApkConnection(initialUrl);
                long total = connection.getContentLengthLong();
                if (total > MAX_APK_BYTES) throw new Exception("esse apk é grande demais");
                if (temp.exists() && !temp.delete()) throw new Exception("não consegui limpar o download antigo");

                long received = 0;
                long lastNotified = 0;
                MessageDigest digest = MessageDigest.getInstance("SHA-256");
                try (InputStream in = connection.getInputStream();
                     FileOutputStream out = new FileOutputStream(temp)) {
                    byte[] chunk = new byte[64 * 1024];
                    int read;
                    while ((read = in.read(chunk)) != -1) {
                        received += read;
                        if (received > MAX_APK_BYTES) throw new Exception("apk grande demais");
                        digest.update(chunk, 0, read);
                        out.write(chunk, 0, read);
                        long now = System.currentTimeMillis();
                        if (now - lastNotified > 180) {
                            lastNotified = now;
                            notifyProgress(total > 0 ? (int) Math.min(100, (received * 100) / total) : 0, received, total, version);
                        }
                    }
                    out.getFD().sync();
                }
                if (total >= 0 && received != total) throw new Exception("o download foi interrompido antes de terminar");
                StringBuilder actualDigest = new StringBuilder();
                for (byte value : digest.digest()) actualDigest.append(String.format(Locale.ROOT, "%02x", value & 0xff));
                if (!actualDigest.toString().equalsIgnoreCase(expectedDigest)) {
                    throw new Exception("o hash SHA-256 do APK não confere com o publicado pelo GitHub");
                }

                verifyApk(temp, version, expectedDigest);

                File target = apkFile();
                File previous = new File(updateDir(), APK_NAME + ".previous");
                if (previous.exists() && !previous.delete()) throw new Exception("não consegui limpar a atualização anterior");
                if (target.exists() && !target.renameTo(previous)) throw new Exception("não consegui preservar a atualização anterior");
                if (!temp.renameTo(target)) {
                    if (previous.exists()) previous.renameTo(target);
                    throw new Exception("não consegui guardar o APK verificado");
                }
                writeTextFile(VERSION_NAME, version);
                writeTextFile(DIGEST_NAME, expectedDigest.toLowerCase(Locale.ROOT));
                if (previous.exists()) previous.delete();

                notifyProgress(100, received, total, version);
                JSObject result = new JSObject();
                result.put("path", target.getAbsolutePath());
                result.put("version", version);
                result.put("sha256", expectedDigest.toLowerCase(Locale.ROOT));
                result.put("size", received);
                call.resolve(result);
            } catch (Exception error) {
                if (temp.exists()) temp.delete();
                call.reject("o download falhou: " + error.getMessage());
            } finally {
                if (connection != null) connection.disconnect();
            }
        });
    }

    private void notifyProgress(final int progress, final long received, final long total, final String version) {
        if (getActivity() == null) return;
        getActivity().runOnUiThread(() -> {
            JSObject data = new JSObject();
            data.put("progress", progress);
            data.put("received", received);
            data.put("total", total);
            data.put("version", version);
            notifyListeners("downloadProgress", data);
        });
    }

    private boolean hasPendingApk() {
        try {
            verifyApk(apkFile(), downloadedVersion(), downloadedDigest());
            return true;
        } catch (Exception error) {
            return false;
        }
    }

    @PluginMethod
    public void install(PluginCall call) {
        if (!hasPendingApk()) {
            call.reject("o APK baixado não passou pela verificação de integridade e assinatura; baixe novamente");
            return;
        }
        if (!canInstall()) {
            JSObject result = new JSObject();
            result.put("needsPermission", true);
            call.resolve(result);
            return;
        }
        try {
            Context context = getContext();
            Uri uri = FileProvider.getUriForFile(context, context.getPackageName() + ".fileprovider", apkFile());
            Intent intent = new Intent(Intent.ACTION_INSTALL_PACKAGE);
            intent.setDataAndType(uri, "application/vnd.android.package-archive");
            intent.setClipData(ClipData.newRawUri("Sleep My Angel update", uri));
            intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
            context.startActivity(intent);
            JSObject result = new JSObject();
            result.put("started", true);
            call.resolve(result);
        } catch (Exception error) {
            call.reject("não consegui abrir o instalador: " + error.getMessage());
        }
    }

    @PluginMethod
    public void openInstallSettings(PluginCall call) {
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                Intent intent = new Intent(
                    Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                    Uri.parse("package:" + getContext().getPackageName())
                );
                intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                getContext().startActivity(intent);
            }
            call.resolve();
        } catch (Exception error) {
            call.reject("não consegui abrir as permissões: " + error.getMessage());
        }
    }

    @PluginMethod
    public void openUrl(PluginCall call) {
        String url = call.getString("url", "");
        if (url == null || url.isEmpty()) {
            call.reject("url vazia");
            return;
        }
        try {
            Intent intent = new Intent(Intent.ACTION_VIEW, Uri.parse(url));
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(intent);
            call.resolve();
        } catch (Exception error) {
            call.reject("não consegui abrir o link: " + error.getMessage());
        }
    }

    private int compareVersions(String left, String right) {
        String[] leftParts = normalizeVersion(left).split("-", 2);
        String[] rightParts = normalizeVersion(right).split("-", 2);
        String[] leftCore = leftParts[0].split("\\.");
        String[] rightCore = rightParts[0].split("\\.");
        int length = Math.max(leftCore.length, rightCore.length);
        for (int index = 0; index < length; index++) {
            int one = index < leftCore.length ? parseVersionNumber(leftCore[index]) : 0;
            int two = index < rightCore.length ? parseVersionNumber(rightCore[index]) : 0;
            if (one != two) return one > two ? 1 : -1;
        }
        boolean leftPre = leftParts.length > 1;
        boolean rightPre = rightParts.length > 1;
        if (leftPre != rightPre) return leftPre ? -1 : 1;
        if (!leftPre) return 0;
        String[] leftIds = leftParts[1].split("\\.");
        String[] rightIds = rightParts[1].split("\\.");
        for (int index = 0; index < Math.max(leftIds.length, rightIds.length); index++) {
            if (index >= leftIds.length) return -1;
            if (index >= rightIds.length) return 1;
            String one = leftIds[index];
            String two = rightIds[index];
            boolean oneNumeric = one.matches("\\d+");
            boolean twoNumeric = two.matches("\\d+");
            if (oneNumeric && twoNumeric) {
                int comparison = Long.compare(parseVersionNumber(one), parseVersionNumber(two));
                if (comparison != 0) return comparison;
            } else if (oneNumeric != twoNumeric) {
                return oneNumeric ? -1 : 1;
            } else {
                int comparison = one.compareTo(two);
                if (comparison != 0) return comparison;
            }
        }
        return 0;
    }

    private String normalizeVersion(String value) {
        return String.valueOf(value == null ? "" : value).replaceFirst("^[vV]", "");
    }

    private int parseVersionNumber(String value) {
        try {
            return Integer.parseInt(value);
        } catch (NumberFormatException ignored) {
            return 0;
        }
    }
}
