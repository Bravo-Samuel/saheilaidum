package com.example.saheilaidumprototype;
import com.google.zxing.*;
import com.google.zxing.common.*;
import com.google.zxing.qrcode.*;
import org.junit.Test;
import static org.junit.Assert.*;
public class QrInviteTest {
 @Test public void invitationRoundTrip()throws Exception{
   String payload="SAHEILAIDUM-V71:"+"a".repeat(64);
   BitMatrix bits=new QRCodeWriter().encode(payload,BarcodeFormat.QR_CODE,280,280);
   int[] px=new int[280*280];for(int y=0;y<280;y++)for(int x=0;x<280;x++)px[y*280+x]=bits.get(x,y)?0xff000000:0xffffffff;
   Result decoded=new QRCodeReader().decode(new BinaryBitmap(new HybridBinarizer(new RGBLuminanceSource(280,280,px))));
   assertEquals(payload,decoded.getText());
 }
}
