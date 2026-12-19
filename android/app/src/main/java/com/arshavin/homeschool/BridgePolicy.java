package com.arshavin.homeschool;

import java.net.URI;
import java.net.URISyntaxException;
import java.nio.charset.StandardCharsets;

/** Small pure-Java trust boundary shared by the WebView host and JVM tests. */
public final class BridgePolicy {
    public static final String ORIGIN = "https://appassets.androidplatform.net";
    public static final String ASSET_PREFIX = "/assets/site/";
    public static final int MAX_EXPORT_BYTES = 8 * 1024 * 1024;
    private BridgePolicy() {}

    public static boolean isTrustedOrigin(String value, boolean mainFrame) {
        if (!mainFrame || value == null) return false;
        try {
            URI uri = new URI(value);
            return "https".equals(uri.getScheme())
                && "appassets.androidplatform.net".equals(uri.getHost())
                && (uri.getPort() == -1 || uri.getPort() == 443)
                && uri.getRawUserInfo() == null
                && uri.getRawQuery() == null && uri.getRawFragment() == null
                && (uri.getRawPath() == null || uri.getRawPath().isEmpty() || "/".equals(uri.getRawPath()));
        } catch (URISyntaxException ignored) { return false; }
    }
    public static boolean isLocalAsset(String value) {
        if (value == null) return false;
        try {
            URI uri = new URI(value);
            String origin = uri.getScheme() + "://" + uri.getRawAuthority();
            String route = uri.getPath();
            return isTrustedOrigin(origin, true) && route != null
                && route.startsWith(ASSET_PREFIX) && !route.contains("\\")
                && !route.contains("/../") && !route.endsWith("/..")
                && !route.contains("/./") && !route.contains("\u0000");
        } catch (URISyntaxException ignored) { return false; }
    }
    public static boolean isValidRequestId(String value) {
        return value != null && value.matches("[A-Za-z0-9_.:-]{1,80}");
    }
    public static void validateExport(String filename, String mimeType, String content) {
        if (filename == null || !filename.matches("[A-Za-z0-9][A-Za-z0-9_.-]{0,100}\\.(json|csv)"))
            throw new IllegalArgumentException("Use an ASCII .json or .csv filename without folders");
        boolean json = filename.endsWith(".json") && "application/json".equals(mimeType);
        boolean csv = filename.endsWith(".csv") && "text/csv".equals(mimeType);
        if (!json && !csv) throw new IllegalArgumentException("Filename and MIME type must match");
        if (content == null || content.isEmpty() || content.length() > MAX_EXPORT_BYTES
                || content.getBytes(StandardCharsets.UTF_8).length > MAX_EXPORT_BYTES)
            throw new IllegalArgumentException("Export must contain 1 to 8 MiB of UTF-8 data");
    }
}
