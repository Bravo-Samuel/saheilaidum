package com.example.saheilaidumprototype;
import org.junit.Test;
import static org.junit.Assert.*;
public class PublicOfflineConfigTest {
    @Test public void defaultDoesNotIdentifyAnyCloudAccount(){
        assertFalse(CloudPilotClient.enabled());
        assertEquals("",BuildConfig.SAHEILAIDUM_PILOT_URL);
        assertEquals("",BuildConfig.SAHEILAIDUM_PILOT_PUBLIC_KEY);
        assertEquals("",BuildConfig.SAHEILAIDUM_PILOT_ACTOR_A);
        assertEquals("",BuildConfig.SAHEILAIDUM_PILOT_ACTOR_B);
        assertEquals("",BuildConfig.SAHEILAIDUM_PILOT_RPC);
        assertNull(CloudPilotClient.actor("00000000-0000-0000-0000-000000000000"));
    }
    @Test public void defaultNetworkFailsClosed() throws Exception{
        try {new CloudPilotClient().activate("a".repeat(56));fail("Network activation must be disabled");}
        catch(CloudPilotClient.ApiFailure e){assertEquals("disabled",e.kind);}
    }
}
