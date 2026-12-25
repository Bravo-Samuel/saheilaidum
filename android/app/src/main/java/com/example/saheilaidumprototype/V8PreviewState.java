package com.example.saheilaidumprototype;
final class V8PreviewState {
    static boolean demoCode(String value){return value!=null&&value.trim().replace("-","").replace(" ","").equalsIgnoreCase("MUNA2468");}
    static boolean validActivation(String token){return token!=null&&token.matches("[A-Za-z0-9_-]{32,128}")&&!demoCode(token);}
}
