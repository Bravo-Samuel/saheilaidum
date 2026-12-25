package com.example.saheilaidumprototype;

import android.content.Intent;
import android.content.res.ColorStateList;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.graphics.drawable.RippleDrawable;
import android.os.Bundle;
import android.view.Gravity;
import android.view.View;
import android.widget.*;
import androidx.activity.OnBackPressedCallback;
import androidx.appcompat.app.AppCompatActivity;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;

/** First-run local tour, no registration or data permissions. */
public final class OnboardingActivity extends AppCompatActivity {
    private int step=0;private boolean replay;private LinearLayout content;
    private int dp(int v){return Math.round(v*getResources().getDisplayMetrics().density);}
    private static final int BG=MoonlitHome.BG,SURFACE=MoonlitHome.SURFACE,INK=MoonlitHome.INK,GOLD=MoonlitHome.GOLD,MUTED=MoonlitHome.MUTED,LINE=MoonlitHome.LINE,ACCENT=MoonlitHome.ACCENT;
    @Override public void onCreate(Bundle state){
        super.onCreate(state);replay=getIntent().getBooleanExtra("replay",false);
        if(state!=null)step=state.getInt("step",0);
        getOnBackPressedDispatcher().addCallback(this,new OnBackPressedCallback(true){@Override public void handleOnBackPressed(){if(step>0){step=0;render();}else finish();}});
        render();
    }
    @Override protected void onSaveInstanceState(Bundle b){super.onSaveInstanceState(b);b.putInt("step",step);}
    private TextView text(String s,int size,int color,boolean medium){TextView t=new TextView(this);t.setText(s);t.setTextColor(color);t.setTextSize(size);if(medium)t.setTypeface(Typeface.create("sans-serif-medium",0));t.setLineSpacing(dp(2),1.04f);return t;}
    private GradientDrawable shape(int color,int border,int radius){GradientDrawable g=new GradientDrawable();g.setColor(color);g.setCornerRadius(dp(radius));if(border!=0)g.setStroke(dp(1),border);return g;}
    private void add(LinearLayout p,View v,int top){LinearLayout.LayoutParams l=new LinearLayout.LayoutParams(-1,-2);l.topMargin=dp(top);p.addView(v,l);}
    private LinearLayout col(){LinearLayout l=new LinearLayout(this);l.setOrientation(LinearLayout.VERTICAL);return l;}
    private LinearLayout row(){LinearLayout l=new LinearLayout(this);l.setOrientation(LinearLayout.HORIZONTAL);l.setGravity(Gravity.CENTER_VERTICAL);return l;}
    private void button(String title,boolean primary,Runnable action){
        Button b=new Button(this);b.setText(title);b.setAllCaps(false);b.setTextSize(16);b.setMinHeight(dp(52));b.setTextColor(primary?MoonlitHome.ACCENT_INK:INK);b.setPadding(dp(14),dp(10),dp(14),dp(10));
        b.setBackgroundTintList(null);b.setStateListAnimator(null);b.setBackground(new RippleDrawable(ColorStateList.valueOf(0x33ffffff),shape(primary?ACCENT:SURFACE,primary?0:LINE,17),null));
        b.setOnClickListener(v->action.run());add(content,b,10);
    }
    private void benefit(int glyph,String title,String copy){
        LinearLayout card=row();card.setPadding(dp(13),dp(10),dp(13),dp(10));card.setBackground(shape(0xff103b34,LINE,15));
        ImageView icon=new ImageView(this);icon.setImageResource(glyph);icon.setColorFilter(GOLD);icon.setPadding(dp(9),dp(9),dp(9),dp(9));icon.setBackground(shape(0xff254d43,0,13));icon.setImportantForAccessibility(View.IMPORTANT_FOR_ACCESSIBILITY_NO);
        LinearLayout.LayoutParams ip=new LinearLayout.LayoutParams(dp(42),dp(42));ip.rightMargin=dp(12);card.addView(icon,ip);
        LinearLayout words=col();add(words,text(title,15,INK,true),0);add(words,text(copy,12,MUTED,false),2);card.addView(words,new LinearLayout.LayoutParams(0,-2,1));add(content,card,8);
    }
    private void finishTour(boolean room){getSharedPreferences("welcome",MODE_PRIVATE).edit().putBoolean("seen",true).apply();if(room&&!replay)startActivity(new Intent(this,RoomActivity.class));finish();}
    private void render(){
        WindowCompat.setDecorFitsSystemWindows(getWindow(),false);WindowCompat.getInsetsController(getWindow(),getWindow().getDecorView()).setAppearanceLightStatusBars(false);
        ScrollView scroll=new ScrollView(this);scroll.setFillViewport(true);scroll.setBackgroundColor(BG);
        ViewCompat.setOnApplyWindowInsetsListener(scroll,(v,insets)->{Insets i=insets.getInsets(WindowInsetsCompat.Type.systemBars()|WindowInsetsCompat.Type.displayCutout());scroll.setPadding(i.left,i.top,i.right,i.bottom);return insets;});
        content=col();content.setPadding(dp(22),dp(20),dp(22),dp(24));scroll.addView(content,new ScrollView.LayoutParams(-1,-2));setContentView(scroll);scroll.post(()->ViewCompat.requestApplyInsets(scroll));
        LinearLayout header=row();TextView brand=text("SAHEILAIDUM  ✦",13,GOLD,true);brand.setLetterSpacing(.13f);header.addView(brand,new LinearLayout.LayoutParams(0,-2,1));
        TextView number=text((step+1)+" / 2",12,MUTED,true);header.addView(number);add(content,header,0);
        FrameLayout art=new FrameLayout(this);art.setBackground(new RoomArt(false));art.setOutlineProvider(android.view.ViewOutlineProvider.BACKGROUND);art.setImportantForAccessibility(View.IMPORTANT_FOR_ACCESSIBILITY_NO);
        // Clip decorative artwork to a rounded card; custom outline independent of Drawable.
        art.setClipToOutline(true);art.setOutlineProvider(new android.view.ViewOutlineProvider(){public void getOutline(View v,android.graphics.Outline o){o.setRoundRect(0,0,v.getWidth(),v.getHeight(),dp(23));}});
        LinearLayout.LayoutParams ap=new LinearLayout.LayoutParams(-1,dp(step==0?204:146));ap.topMargin=dp(19);content.addView(art,ap);
        TextView kicker=text(step==0?"A LITTLE CLOSER":"YOUR SPACE, YOUR PACE",12,GOLD,true);kicker.setLetterSpacing(.12f);add(content,kicker,18);
        TextView heading=text(step==0?"Little moments.\nLasting memories.":"Make it yours.",35,INK,false);heading.setTypeface(Typeface.create("serif",0));heading.setAccessibilityHeading(true);add(content,heading,4);
        add(content,text(step==0?"A thoughtful space for the moments, plans and words that matter.":"Explore the room at your own pace. This preview works without signing in.",15,MUTED,false),9);
        if(step==0){
            benefit(R.drawable.room_heart,"Our room","Daily questions, notes and little rituals.");
            benefit(R.drawable.room_book,"Your journal","Keep meaningful memories close.");
            button("Continue",true,()->{step=1;render();});
            button(replay?"Close guide":"Skip to journal",false,()->finishTour(false));
        }else{
            benefit(R.drawable.room_lock,"On your device","Journal and room drafts never leave this device.");
            benefit(R.drawable.room_spark,"Practice only","Only fixed dummy samples can enter the cloud lab.");
            benefit(R.drawable.room_heart,"Create or join a room","One test sign-in and partner confirmation. Not end-to-end encrypted.");
            button("Explore the room",true,()->finishTour(true));
            button("Back",false,()->{step=0;render();});
        }
        TextView foot=text("V7.1 TEST PREVIEW  •  JOURNAL WORKS OFFLINE",11,MUTED,true);foot.setGravity(Gravity.CENTER);add(content,foot,13);
    }
}
