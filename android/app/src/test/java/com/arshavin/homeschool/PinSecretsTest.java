package com.arshavin.homeschool;

import java.util.Arrays;
import org.junit.Test;
import static org.junit.Assert.*;

public class PinSecretsTest {
    @Test public void pinPolicyRejectsShortOrNonAsciiCredentials() {
        assertFalse(PinSecrets.valid("12345".toCharArray()));
        assertFalse(PinSecrets.valid("12345a".toCharArray()));
        assertFalse(PinSecrets.valid("๑๒๓๔๕๖".toCharArray()));
        assertFalse(PinSecrets.valid("1234567890123".toCharArray()));
        assertTrue(PinSecrets.valid("539208".toCharArray()));
    }
    @Test public void saltsDifferAndCorrectPinVerifies() throws Exception {
        char[] pin="539208".toCharArray();
        String salt=PinSecrets.newSalt(), second=PinSecrets.newSalt();
        assertNotEquals(salt,second);
        String hash=PinSecrets.derive(pin,salt);
        assertTrue(PinSecrets.matches(pin,salt,hash));
        assertFalse(PinSecrets.matches("539209".toCharArray(),salt,hash));
        assertFalse(PinSecrets.matches(pin,second,hash));
        assertNotEquals(new String(pin),hash);
        Arrays.fill(pin,'\0');
    }
    @Test public void delayEscalatesButRemainsBounded() {
        assertEquals(0,PinSecrets.retryDelayMillis(4));
        assertEquals(30_000,PinSecrets.retryDelayMillis(5));
        assertEquals(60_000,PinSecrets.retryDelayMillis(6));
        assertEquals(1_800_000,PinSecrets.retryDelayMillis(99));
    }
}
