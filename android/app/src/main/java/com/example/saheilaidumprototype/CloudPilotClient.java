package com.example.saheilaidumprototype;

import org.json.JSONObject;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import javax.net.ssl.HttpsURLConnection;

/** Synthetic-only client; no service key, password, refresh token or session saved to disk. */
final class CloudPilotClient {
    private static final String BASE=BuildConfig.SAHEILAIDUM_PILOT_URL;
    private static final String PUBLIC_KEY=BuildConfig.SAHEILAIDUM_PILOT_PUBLIC_KEY;
    private String accessToken, uid;
    static boolean enabled(){return BuildConfig.PILOT_ENABLED;}
    static String scope(){return BASE+"|"+BuildConfig.SAHEILAIDUM_PILOT_RPC+"|"+BuildConfig.SAHEILAIDUM_PILOT_ACTOR_A+"|"+BuildConfig.SAHEILAIDUM_PILOT_ACTOR_B;}
    static String actor(String id){
        if(!enabled()||id==null||id.isEmpty())return null;
        if(BuildConfig.SAHEILAIDUM_PILOT_ACTOR_A.equals(id))return "a";
        if(BuildConfig.SAHEILAIDUM_PILOT_ACTOR_B.equals(id))return "b";
        return null;
    }
    static String label(String id){String a=actor(id);return "a".equals(a)?"Dummy A":"b".equals(a)?"Dummy B":"Test partner";}

    static final class ApiFailure extends Exception {
        final String kind;
        ApiFailure(String kind){super(kind);this.kind=kind;}
    }
    static JSONObject args(Object... fields) throws Exception {
        JSONObject o=new JSONObject();
        for(int i=0;i<fields.length;i+=2)o.put((String)fields[i],fields[i+1]);
        return o;
    }
    String uid(){return uid;}
    String token(){return accessToken;}
    void restore(String id,String token){uid=id;accessToken=token;}
    boolean signedIn(){return accessToken!=null;}
    private JSONObject request(String path,JSONObject body,String token)throws Exception{
        if(!enabled())throw new ApiFailure("disabled");
        HttpsURLConnection c=(HttpsURLConnection)new URL(BASE+path).openConnection();
        c.setConnectTimeout(12000);c.setReadTimeout(12000);c.setInstanceFollowRedirects(false);
        c.setRequestMethod("POST");c.setRequestProperty("apikey",PUBLIC_KEY);
        c.setRequestProperty("Content-Type","application/json");c.setRequestProperty("Accept","application/json");
        if(token!=null)c.setRequestProperty("Authorization","Bearer "+token);
        c.setDoOutput(true);byte[] payload=body.toString().getBytes(StandardCharsets.UTF_8);c.setFixedLengthStreamingMode(payload.length);
        try{
            try(java.io.OutputStream o=c.getOutputStream()){o.write(payload);}
            int code=c.getResponseCode();
            if(code<200||code>=300)throw new ApiFailure(code==400||code==401||code==403?"denied":code==429?"rate_limited":"service");
            if(code==204)return new JSONObject();
            try(InputStream in=c.getInputStream();ByteArrayOutputStream out=new ByteArrayOutputStream()){
                byte[] buffer=new byte[4096];int n;
                while((n=in.read(buffer))!=-1){if(out.size()+n>65536)throw new ApiFailure("service");out.write(buffer,0,n);}
                return new JSONObject(out.toString("UTF-8"));
            }
        }finally{java.util.Arrays.fill(payload,(byte)0);c.disconnect();}
    }
    String activate(String tokenHash)throws Exception{
        if(!enabled())throw new ApiFailure("disabled");
        if(!V8PreviewState.validActivation(tokenHash))throw new ApiFailure("denied");
        JSONObject r=request("/auth/v1/verify",args("token_hash",tokenHash,"type","email"),null);
        String t=r.getString("access_token"),id=r.getJSONObject("user").getString("id");
        String actor=actor(id);
        if(actor==null||t.isEmpty())throw new ApiFailure("denied");
        accessToken=t;uid=id;return actor;
    }
    JSONObject rpc(String op,JSONObject args)throws Exception{
        if(!signedIn())throw new ApiFailure("denied");
        JSONObject r=request("/rest/v1/rpc/"+BuildConfig.SAHEILAIDUM_PILOT_RPC,args("op",op,"args",args),accessToken);
        if(!r.optBoolean("ok"))throw new ApiFailure("rate_limited".equals(r.optString("error"))?"rate_limited":"denied");
        return r;
    }
    boolean logout(){
        String t=accessToken;accessToken=null;uid=null;
        if(t==null)return true;
        try{request("/auth/v1/logout?scope=global",new JSONObject(),t);return true;}
        catch(Exception ignored){return false;}
    }
}
