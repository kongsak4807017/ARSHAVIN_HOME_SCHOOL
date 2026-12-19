package com.arshavin.homeschool;

import android.content.Context;
import android.content.SharedPreferences;
import android.os.SystemClock;
import android.provider.Settings;
import java.security.GeneralSecurityException;

/** Separate native credential; never reuses or trusts a web/localStorage PIN. */
final class ParentPinStore {
    private final SharedPreferences prefs;
    private final Context context;
    ParentPinStore(Context context) {
        this.context = context.getApplicationContext();
        prefs = context.getSharedPreferences("native_parent_v1", Context.MODE_PRIVATE);
    }
    boolean configured() { return prefs.contains("hash") && prefs.contains("salt"); }
    private int bootCount() {
        return Settings.Global.getInt(context.getContentResolver(), Settings.Global.BOOT_COUNT, -1);
    }
    synchronized long retryDelay() {
        long wall = Math.max(0, prefs.getLong("blockedWall",0) - System.currentTimeMillis());
        long elapsed = prefs.getInt("boot",-2) == bootCount()
            ? Math.max(0, prefs.getLong("blockedElapsed",0) - SystemClock.elapsedRealtime()) : 0;
        return Math.min(1_800_000L, Math.max(wall,elapsed));
    }
    synchronized void set(char[] pin) throws GeneralSecurityException {
        String salt = PinSecrets.newSalt();
        String hash = PinSecrets.derive(pin,salt);
        if (!prefs.edit().putString("salt",salt).putString("hash",hash)
                .putInt("failures",0).putLong("blockedWall",0).putLong("blockedElapsed",0).commit())
            throw new GeneralSecurityException("Cannot save native parent PIN");
    }
    synchronized boolean verify(char[] pin) throws GeneralSecurityException {
        if (!configured() || retryDelay() > 0) return false;
        boolean valid = PinSecrets.matches(pin,prefs.getString("salt",null),prefs.getString("hash",null));
        int failures = valid ? 0 : Math.min(99, prefs.getInt("failures",0)+1);
        long delay = PinSecrets.retryDelayMillis(failures);
        if (!prefs.edit().putInt("failures",failures)
                .putLong("blockedWall", delay == 0 ? 0 : System.currentTimeMillis()+delay)
                .putLong("blockedElapsed", delay == 0 ? 0 : SystemClock.elapsedRealtime()+delay)
                .putInt("boot",bootCount()).commit())
            throw new GeneralSecurityException("Cannot save native authorization state");
        return valid;
    }
}
