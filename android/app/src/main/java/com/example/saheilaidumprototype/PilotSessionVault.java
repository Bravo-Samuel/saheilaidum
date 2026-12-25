package com.example.saheilaidumprototype;

import android.content.Context;
import android.content.SharedPreferences;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import android.util.Base64;
import org.json.JSONObject;
import java.nio.charset.StandardCharsets;
import java.security.KeyStore;
import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;

/** Pilot access token only, protected with an app-local Android Keystore key. No refresh token or password. */
final class PilotSessionVault {
    private static final String ALIAS="saheilaidum-v8-test-session";
    private final SharedPreferences prefs;
    PilotSessionVault(Context c){prefs=c.getSharedPreferences("v8_encrypted_session",Context.MODE_PRIVATE);}
    private SecretKey key(boolean create)throws Exception{
        KeyStore ks=KeyStore.getInstance("AndroidKeyStore");ks.load(null);
        if(ks.containsAlias(ALIAS))return (SecretKey)ks.getKey(ALIAS,null);
        if(!create)throw new IllegalStateException();
        KeyGenerator kg=KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES,"AndroidKeyStore");
        kg.init(new KeyGenParameterSpec.Builder(ALIAS,KeyProperties.PURPOSE_ENCRYPT|KeyProperties.PURPOSE_DECRYPT)
            .setBlockModes(KeyProperties.BLOCK_MODE_GCM).setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
            .setKeySize(256).setRandomizedEncryptionRequired(true).build());
        return kg.generateKey();
    }
    boolean save(String actor,String uid,String token){
        try{
            Cipher cipher=Cipher.getInstance("AES/GCM/NoPadding");cipher.init(Cipher.ENCRYPT_MODE,key(true));
            JSONObject j=new JSONObject().put("actor",actor).put("uid",uid).put("token",token).put("scope",CloudPilotClient.scope());
            byte[] bytes=j.toString().getBytes(StandardCharsets.UTF_8);
            byte[] enc=cipher.doFinal(bytes);java.util.Arrays.fill(bytes,(byte)0);
            return prefs.edit().putString("iv",Base64.encodeToString(cipher.getIV(),Base64.NO_WRAP))
                .putString("cipher",Base64.encodeToString(enc,Base64.NO_WRAP)).commit();
        }catch(Exception e){clear();return false;}
    }
    JSONObject load(){
        try{
            String iv=prefs.getString("iv",null),enc=prefs.getString("cipher",null);
            if(iv==null||enc==null)return null;
            Cipher cipher=Cipher.getInstance("AES/GCM/NoPadding");
            cipher.init(Cipher.DECRYPT_MODE,key(false),new GCMParameterSpec(128,Base64.decode(iv,Base64.NO_WRAP)));
            byte[] decoded=cipher.doFinal(Base64.decode(enc,Base64.NO_WRAP));
            try{JSONObject value=new JSONObject(new String(decoded,StandardCharsets.UTF_8));if(!CloudPilotClient.enabled()||!CloudPilotClient.scope().equals(value.optString("scope"))){clear();return null;}return value;}finally{java.util.Arrays.fill(decoded,(byte)0);}
        }catch(Exception e){clear();return null;}
    }
    void clear(){
        prefs.edit().clear().commit();
        try{KeyStore ks=KeyStore.getInstance("AndroidKeyStore");ks.load(null);if(ks.containsAlias(ALIAS))ks.deleteEntry(ALIAS);}catch(Exception ignored){}
    }
}
