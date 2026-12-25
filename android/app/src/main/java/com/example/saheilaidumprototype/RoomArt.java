package com.example.saheilaidumprototype;
import android.graphics.*;
import android.graphics.drawable.Drawable;

/** Decorative native artwork: two moons, tiny stars and the hills of home. */
final class RoomArt extends Drawable {
    private final Paint p=new Paint(Paint.ANTI_ALIAS_FLAG);
    private final boolean subtle;
    RoomArt(boolean subtle){this.subtle=subtle;}
    @Override public void draw(Canvas canvas){
        Rect b=getBounds();if(b.isEmpty())return;
        canvas.save();canvas.translate(b.left,b.top);canvas.scale(b.width()/360f,b.height()/200f);
        p.setShader(new LinearGradient(0,0,360,200,new int[]{0xff174e43,0xff103b38,0xff082b29},null,Shader.TileMode.CLAMP));canvas.drawRect(0,0,360,200,p);
        float mx=subtle?280:180,my=subtle?72:78;
        p.setShader(new RadialGradient(mx,my,85,new int[]{0x557bb4a4,0x0084ac9e},null,Shader.TileMode.CLAMP));canvas.drawCircle(mx,my,85,p);
        p.setShader(null);
        hill(canvas,new float[]{0,151,48,126,93,146,140,97,183,128,231,105,272,145,315,120,360,149,360,200,0,200},0xff154b3e);
        hill(canvas,new float[]{0,173,62,155,112,167,174,151,231,166,289,142,360,163,360,200,0,200},0xff0c382f);
        hill(canvas,new float[]{0,185,73,174,142,192,231,174,285,185,360,171,360,200,0,200},0xff092c29);
        // Preserve circular proportions even in a wide or short hero.
        canvas.save();canvas.translate(mx,my);canvas.scale(1f,(b.width()/360f)/(b.height()/200f));canvas.translate(-mx,-my);
        // Warm and lavender moons in a shared halo.
        p.setShader(new RadialGradient(mx-12,my-10,39,new int[]{0xfffff1c8,0xffe4c48d,0xffad8056},null,Shader.TileMode.CLAMP));canvas.drawCircle(mx-12,my,30,p);
        p.setShader(new RadialGradient(mx+18,my-17,33,new int[]{0xfff2e3ff,0xffb39bd8,0xff735f9c},null,Shader.TileMode.CLAMP));canvas.drawCircle(mx+20,my-6,24,p);
        p.setShader(null);star(canvas,mx-64,my-35,6,0xffe2c48b);star(canvas,mx+58,my-25,5,0xfff0d9fc);star(canvas,mx+43,my+35,3,0xffe2c48b);
        p.setColor(0xffb6cdc1);canvas.drawCircle(mx-49,my+28,1.6f,p);canvas.drawCircle(mx+70,my+6,1.5f,p);
        canvas.restore();canvas.restore();
    }
    private void hill(Canvas c,float[] xy,int col){p.setColor(col);Path x=new Path();x.moveTo(xy[0],xy[1]);for(int i=2;i<xy.length;i+=2)x.lineTo(xy[i],xy[i+1]);x.close();c.drawPath(x,p);}
    private void star(Canvas c,float x,float y,float r,int col){p.setColor(col);Path a=new Path();a.moveTo(x,y-r);a.lineTo(x+r*.28f,y-r*.28f);a.lineTo(x+r,y);a.lineTo(x+r*.28f,y+r*.28f);a.lineTo(x,y+r);a.lineTo(x-r*.28f,y+r*.28f);a.lineTo(x-r,y);a.lineTo(x-r*.28f,y-r*.28f);a.close();c.drawPath(a,p);}
    @Override public void setAlpha(int a){p.setAlpha(a);}
    @Override public void setColorFilter(ColorFilter f){p.setColorFilter(f);}
    @Override public int getOpacity(){return PixelFormat.OPAQUE;}
}
