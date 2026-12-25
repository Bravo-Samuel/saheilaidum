package com.example.saheilaidumprototype;
import org.junit.Test;
import static org.junit.Assert.*;
public class V8PreviewStateTest {
    @Test public void demoCodeCannotActivate(){assertTrue(V8PreviewState.demoCode("muna 2468"));assertFalse(V8PreviewState.validActivation("MUNA-2468"));assertFalse(V8PreviewState.demoCode("AAAA-BBBB"));}
    @Test public void onlyTokenShapeAccepted(){assertTrue(V8PreviewState.validActivation("a".repeat(56)));assertFalse(V8PreviewState.validActivation("https://unsafe.example"));assertFalse(V8PreviewState.validActivation("a".repeat(129)));assertFalse(V8PreviewState.validActivation(null));}
}
