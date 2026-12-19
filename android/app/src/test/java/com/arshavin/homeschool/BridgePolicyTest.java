package com.arshavin.homeschool;

import org.junit.Test;
import static org.junit.Assert.*;

public class BridgePolicyTest {
    @Test public void rejectsUntrustedFrameAndOrigins() {
        assertTrue(BridgePolicy.isTrustedOrigin(BridgePolicy.ORIGIN, true));
        assertTrue(BridgePolicy.isTrustedOrigin(BridgePolicy.ORIGIN+":443", true));
        assertFalse(BridgePolicy.isTrustedOrigin(BridgePolicy.ORIGIN, false));
        for(String origin : new String[]{"http://appassets.androidplatform.net","https://appassets.androidplatform.net.evil.test",
            "https://evil.test@appassets.androidplatform.net","https://appassets.androidplatform.net:8443",
            "https://appassets.androidplatform.net/assets/site/index.html","null","file:///android_asset/site/index.html"})
            assertFalse(origin, BridgePolicy.isTrustedOrigin(origin,true));
    }
    @Test public void assetsStayWithinBundledSite() {
        assertTrue(BridgePolicy.isLocalAsset(BridgePolicy.ORIGIN+"/assets/site/family/index.html"));
        assertTrue(BridgePolicy.isLocalAsset(BridgePolicy.ORIGIN+"/assets/site/wordcraft/ui.css?v=1"));
        assertFalse(BridgePolicy.isLocalAsset(BridgePolicy.ORIGIN+"/assets/site/../secret"));
        assertFalse(BridgePolicy.isLocalAsset(BridgePolicy.ORIGIN+"/assets/site/%2e%2e/secret"));
        assertFalse(BridgePolicy.isLocalAsset(BridgePolicy.ORIGIN+"/assets/another/file"));
        assertFalse(BridgePolicy.isLocalAsset("https://github.com/index.html"));
    }
    @Test public void exportsRequireMatchingTypeAndBoundedBytes() {
        BridgePolicy.validateExport("answers-2026.json","application/json","{}");
        BridgePolicy.validateExport("answers.csv","text/csv","question,correct\na,true\n");
        for(String name : new String[]{"../answers.json","answer.html","answer.csv.exe","dir/answer.json","<script>.json"}) {
            assertThrows(IllegalArgumentException.class,()->BridgePolicy.validateExport(name,"application/json","{}"));
        }
        assertThrows(IllegalArgumentException.class,()->BridgePolicy.validateExport("answer.json","text/csv","{}"));
        assertThrows(IllegalArgumentException.class,()->BridgePolicy.validateExport("answer.json","application/json","ท".repeat(3_000_000)));
    }
    @Test public void idsCannotCarryExecutableData() {
        assertTrue(BridgePolicy.isValidRequestId("native-1:abc_2"));
        assertFalse(BridgePolicy.isValidRequestId("<script>"));
        assertFalse(BridgePolicy.isValidRequestId("a".repeat(81)));
    }
}
