package com.arshavin.homeschool;

import java.security.GeneralSecurityException;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.util.Arrays;
import java.util.Base64;
import javax.crypto.SecretKeyFactory;
import javax.crypto.spec.PBEKeySpec;

/** No cleartext PIN is persisted, returned through the bridge, or logged. */
public final class PinSecrets {
    public static final int ITERATIONS = 210_000;
    public static final int SALT_BYTES = 32;
    private PinSecrets() {}
    public static boolean valid(char[] pin) {
        if (pin == null || pin.length < 6 || pin.length > 12) return false;
        for (char digit : pin) if (digit < '0' || digit > '9') return false;
        return true;
    }
    public static String newSalt() {
        byte[] salt = new byte[SALT_BYTES];
        new SecureRandom().nextBytes(salt);
        return Base64.getEncoder().encodeToString(salt);
    }
    public static String derive(char[] pin, String salt) throws GeneralSecurityException {
        byte[] saltBytes;
        try { saltBytes = Base64.getDecoder().decode(salt); }
        catch (IllegalArgumentException failure) { throw new GeneralSecurityException("Invalid credential encoding"); }
        if (saltBytes.length != SALT_BYTES || !valid(pin)) throw new GeneralSecurityException("Invalid credential");
        PBEKeySpec spec = new PBEKeySpec(pin, saltBytes, ITERATIONS, 256);
        try {
            byte[] result = SecretKeyFactory.getInstance("PBKDF2WithHmacSHA256").generateSecret(spec).getEncoded();
            try { return Base64.getEncoder().encodeToString(result); }
            finally { Arrays.fill(result, (byte)0); }
        } finally { spec.clearPassword(); Arrays.fill(saltBytes, (byte)0); }
    }
    public static boolean matches(char[] pin, String salt, String stored) throws GeneralSecurityException {
        if (!valid(pin) || stored == null || salt == null) return false;
        try {
            byte[] actual = Base64.getDecoder().decode(derive(pin,salt));
            byte[] expected = Base64.getDecoder().decode(stored);
            try { return expected.length == 32 && MessageDigest.isEqual(actual, expected); }
            finally { Arrays.fill(actual, (byte)0); Arrays.fill(expected, (byte)0); }
        } catch (IllegalArgumentException failure) { return false; }
    }
    public static long retryDelayMillis(int failures) {
        if (failures < 5) return 0;
        return Math.min(1_800_000L, 30_000L * (1L << Math.min(6, failures - 5)));
    }
}
