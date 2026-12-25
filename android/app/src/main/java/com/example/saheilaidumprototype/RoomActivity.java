package com.example.saheilaidumprototype;

import android.app.AlertDialog;
import android.content.res.ColorStateList;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.graphics.drawable.RippleDrawable;
import android.os.Bundle;
import android.text.InputFilter;
import android.text.InputType;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.view.inputmethod.EditorInfo;
import android.widget.Button;
import android.widget.ImageView;
import android.widget.FrameLayout;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;
import android.widget.Toast;
import androidx.activity.OnBackPressedCallback;
import androidx.appcompat.app.AppCompatActivity;
import androidx.core.view.WindowCompat;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.graphics.Insets;

/** Native room prototype. All actions are explicitly local drafts. No connection is simulated. */
public final class RoomActivity extends AppCompatActivity {
    private RoomStore store;
    private String current="hub";
    private int page;
    private LinearLayout content;
    private static final String[] QUESTIONS={
        "What little moment made you smile today?",
        "What is something you appreciate about a person you love?",
        "What would make an ordinary day feel special?",
        "What is a memory you would like to keep forever?",
        "What is one kind thing you hope to do this week?",
        "What place would you love to visit together?",
        "What helps you feel supported?"
    };
    private static final int BG=MoonlitHome.BG, SURFACE=MoonlitHome.SURFACE, LINE=MoonlitHome.LINE,
            INK=MoonlitHome.INK, GOLD=MoonlitHome.GOLD, MUTED=MoonlitHome.MUTED, ACCENT=MoonlitHome.ACCENT;
    private int dp(int v){return Math.round(v*getResources().getDisplayMetrics().density);}
    @Override public void onCreate(Bundle state){
        super.onCreate(state);store=new RoomStore(this);
        getOnBackPressedDispatcher().addCallback(this,new OnBackPressedCallback(true){
            @Override public void handleOnBackPressed(){if("hub".equals(current))finish();else hub();}
        });
        if(state!=null&&RoomStore.validKind(state.getString("kind","")))feature(state.getString("kind"),state.getInt("page",0));else hub();
    }
    @Override protected void onSaveInstanceState(Bundle state){super.onSaveInstanceState(state);state.putString("kind",current);state.putInt("page",page);}
    @Override public void onDestroy(){store.close();super.onDestroy();}
    private TextView label(String value,int size,int color,boolean strong){
        TextView t=new TextView(this);t.setText(value);t.setTextSize(size);t.setTextColor(color);
        if(strong)t.setTypeface(Typeface.create("sans-serif-medium",Typeface.NORMAL));
        t.setLineSpacing(dp(2),1.03f);return t;
    }
    private GradientDrawable shape(int fill,int border,int radius){
        GradientDrawable d=new GradientDrawable();d.setColor(fill);d.setCornerRadius(dp(radius));if(border!=0)d.setStroke(dp(1),border);return d;
    }
    private Button action(String title,boolean primary,Runnable click){
        Button b=new Button(this);b.setText(title);b.setAllCaps(false);b.setTextSize(15);b.setMinHeight(dp(48));b.setPadding(dp(12),dp(8),dp(12),dp(8));
        b.setTextColor(primary?MoonlitHome.ACCENT_INK:INK);b.setBackgroundTintList(null);
        b.setBackground(new RippleDrawable(ColorStateList.valueOf(0x33ffffff),shape(primary?ACCENT:SURFACE,primary?0:LINE,15),null));
        b.setStateListAnimator(null);b.setOnClickListener(v->click.run());return b;
    }
    private void add(LinearLayout l,View v,int top){LinearLayout.LayoutParams p=new LinearLayout.LayoutParams(-1,-2);p.topMargin=dp(top);l.addView(v,p);}
    private LinearLayout column(){LinearLayout l=new LinearLayout(this);l.setOrientation(LinearLayout.VERTICAL);return l;}
    private LinearLayout row(){LinearLayout l=new LinearLayout(this);l.setOrientation(LinearLayout.HORIZONTAL);l.setGravity(Gravity.CENTER_VERTICAL);return l;}
    private TextView heading(String value,int size){TextView t=label(value,size,INK,false);t.setTypeface(Typeface.create("serif",Typeface.NORMAL));t.setAccessibilityHeading(true);return t;}
    private void layout(String title,String subtitle,boolean isHub){
        WindowCompat.setDecorFitsSystemWindows(getWindow(),false);
        WindowCompat.getInsetsController(getWindow(),getWindow().getDecorView()).setAppearanceLightStatusBars(false);
        ScrollView sc=new ScrollView(this);sc.setFillViewport(true);sc.setBackgroundColor(BG);
        ViewCompat.setOnApplyWindowInsetsListener(sc,(v,insets)->{Insets i=insets.getInsets(WindowInsetsCompat.Type.systemBars()|WindowInsetsCompat.Type.displayCutout());sc.setPadding(i.left,i.top,i.right,i.bottom);return insets;});
        content=column();content.setPadding(dp(22),dp(20),dp(22),dp(28));
        sc.addView(content,new ScrollView.LayoutParams(-1,-2));
        setContentView(sc);
        sc.post(()->ViewCompat.requestApplyInsets(sc));
        LinearLayout top=row();
        Button back=action(isHub?"‹ Journal":"‹ Our room",false,()->{if(isHub)finish();else hub();});
        top.addView(back,new LinearLayout.LayoutParams(-2,-2));
        TextView brand=label("SAHEILAIDUM  ✦",12,GOLD,true);brand.setGravity(Gravity.END);
        top.addView(brand,new LinearLayout.LayoutParams(0,-2,1));add(content,top,0);
        add(content,heading(title,36),18);add(content,label(subtitle,14,MUTED,false),3);
        LinearLayout notice=column();notice.setPadding(dp(14),dp(10),dp(14),dp(10));notice.setBackground(shape(0xff143f37,LINE,14));
        add(notice,label("LOCAL PREVIEW  •  NOT CONNECTED",12,GOLD,true),0);
        add(notice,label("Use sample data. Nothing is sent to a partner, synced or backed up.",12,MUTED,false),3);add(content,notice,13);
    }
    private LinearLayout panel(){LinearLayout p=column();p.setPadding(dp(15),dp(13),dp(15),dp(13));p.setBackground(shape(SURFACE,LINE,17));return p;}
    private ImageView glyph(int res,int tint,int size) {
        ImageView image=new ImageView(this);image.setImageResource(res);image.setColorFilter(tint);
        image.setPadding(dp(8),dp(8),dp(8),dp(8));image.setBackground(shape(0xff254d43,0,12));
        image.setLayoutParams(new LinearLayout.LayoutParams(dp(size),dp(size)));
        image.setImportantForAccessibility(View.IMPORTANT_FOR_ACCESSIBILITY_NO);return image;
    }
    private int iconFor(String kind) {
        switch(kind){case "question":return R.drawable.room_spark;case "note":return R.drawable.room_heart;case "letter":return R.drawable.room_letter;case "date":return R.drawable.room_calendar;case "countdown":return R.drawable.room_clock;default:return R.drawable.room_check;}
    }
    private void hub(){
        current="hub";page=0;
        WindowCompat.setDecorFitsSystemWindows(getWindow(),false);
        WindowCompat.getInsetsController(getWindow(),getWindow().getDecorView()).setAppearanceLightStatusBars(false);
        ScrollView sc=new ScrollView(this);sc.setFillViewport(true);sc.setBackgroundColor(BG);
        ViewCompat.setOnApplyWindowInsetsListener(sc,(v,insets)->{Insets i=insets.getInsets(WindowInsetsCompat.Type.systemBars()|WindowInsetsCompat.Type.displayCutout());sc.setPadding(i.left,i.top,i.right,i.bottom);return insets;});
        content=column();content.setPadding(dp(20),dp(16),dp(20),dp(22));sc.addView(content,new ScrollView.LayoutParams(-1,-2));setContentView(sc);sc.post(()->ViewCompat.requestApplyInsets(sc));
        LinearLayout top=row();TextView brand=label("SAHEILAIDUM  ✦",12,GOLD,true);brand.setLetterSpacing(.16f);top.addView(brand,new LinearLayout.LayoutParams(0,-2,1));
        Button journal=action("Journal",false,this::finish);top.addView(journal,new LinearLayout.LayoutParams(-2,-2));add(content,top,0);

        FrameLayout hero=new FrameLayout(this);hero.setBackground(new RoomArt(true));hero.setClipToOutline(true);
        hero.setOutlineProvider(new android.view.ViewOutlineProvider(){@Override public void getOutline(View v,android.graphics.Outline o){o.setRoundRect(0,0,v.getWidth(),v.getHeight(),dp(22));}});
        LinearLayout heroText=column();heroText.setPadding(dp(17),dp(17),dp(108),dp(18));
        TextView tag=label("YOUR LITTLE WORLD",11,GOLD,true);tag.setLetterSpacing(.06f);add(heroText,tag,0);
        add(heroText,heading("Our room",34),5);add(heroText,label("Little ways to feel closer, every day.",14,INK,false),6);
        hero.addView(heroText,new FrameLayout.LayoutParams(-1,-2));hero.setMinimumHeight(dp(145));add(content,hero,12);

        LinearLayout status=row();status.setPadding(dp(11),dp(8),dp(11),dp(8));status.setBackground(shape(0xff103b34,LINE,14));status.addView(glyph(R.drawable.room_lock,GOLD,35));
        LinearLayout words=column();words.setPadding(dp(9),0,dp(6),0);
        add(words,label("CREATE OR JOIN  •  TEST ONLY",11,GOLD,true),0);
        add(words,label("Meet them here. Drafts stay local.",12,MUTED,false),1);
        status.addView(words,new LinearLayout.LayoutParams(0,-2,1));TextView arrow=label("›",23,GOLD,true);status.addView(arrow);
        status.setContentDescription("Open create or join room");status.setClickable(true);status.setFocusable(true);status.setOnClickListener(v->startActivity(new android.content.Intent(this,CloudPilotActivity.class)));add(content,status,10);

        String today=RoomStore.today();String question=QUESTIONS[RoomStore.questionIndex(today,QUESTIONS.length)];RoomStore.Card saved=store.daily(today);
        LinearLayout daily=panel();daily.setPadding(dp(15),dp(13),dp(15),dp(12));daily.setBackground(shape(0xff183f39,0xff4d7160,18));
        LinearLayout dailyTop=row();dailyTop.addView(glyph(R.drawable.room_spark,GOLD,36));
        TextView dailyKicker=label("  TODAY'S QUESTION",11,GOLD,true);dailyKicker.setLetterSpacing(.09f);dailyTop.addView(dailyKicker,new LinearLayout.LayoutParams(0,-2,1));
        dailyTop.addView(label(saved==null?"NEW":"SAVED",11,MUTED,true));add(daily,dailyTop,0);
        add(daily,heading(question,21),7);
        add(daily,action(saved==null?"Reflect today":"Review your answer",true,()->feature("question",0)),10);
        daily.setContentDescription("Daily question");daily.setClickable(true);daily.setFocusable(true);daily.setOnClickListener(v->feature("question",0));add(content,daily,13);

        LinearLayout section=row();section.addView(heading("Together tools",24),new LinearLayout.LayoutParams(0,-2,1));section.addView(label("5 TOOLS",11,GOLD,true));add(content,section,17);
        pair("note","Love notes","Write a little note","letter","Open when","Save a letter");
        pair("date","Date plans","Plan a moment","countdown","Countdowns","Look ahead");
        LinearLayout finalRow=row();tile(finalRow,"bucket","Bucket list","Dream together",0);
        LinearLayout help=panel();help.setPadding(dp(12),dp(10),dp(12),dp(10));help.setMinimumHeight(dp(99));help.addView(glyph(R.drawable.room_book,GOLD,34));add(help,label("Room guide",15,INK,true),5);add(help,label("Replay welcome",12,MUTED,false),2);
        help.setContentDescription("Replay welcome");help.setClickable(true);help.setFocusable(true);help.setOnClickListener(v->startActivity(new android.content.Intent(this,OnboardingActivity.class).putExtra("replay",true)));
        LinearLayout.LayoutParams hp=new LinearLayout.LayoutParams(0,-2,1);hp.leftMargin=dp(9);finalRow.addView(help,hp);add(content,finalRow,9);
        TextView footer=label("Room drafts stay on this device. Cloud lab sends fixed synthetic samples only.",12,MUTED,false);footer.setGravity(Gravity.CENTER);add(content,footer,15);
    }
    private void pair(String k1,String title1,String sub1,String k2,String title2,String sub2){
        LinearLayout r=row();r.setGravity(Gravity.TOP);
        tile(r,k1,title1,sub1,0);tile(r,k2,title2,sub2,9);add(content,r,9);
    }
    private void tile(LinearLayout r,String kind,String title,String sub,int gap){
        LinearLayout p=panel();p.setPadding(dp(12),dp(10),dp(12),dp(10));p.setMinimumHeight(dp(99));p.setClickable(true);p.setFocusable(true);p.setContentDescription(title);
        p.addView(glyph(iconFor(kind),kind.equals("note")?ACCENT:GOLD,34));add(p,label(title,15,INK,true),5);add(p,label(sub,12,MUTED,false),2);
        p.setOnClickListener(v->feature(kind,0));LinearLayout.LayoutParams size=new LinearLayout.LayoutParams(0,-2,1);size.leftMargin=dp(gap);r.addView(p,size);
    }
    private String symbol(String k){switch(k){case "question":return "✦";case "note":return "♡";case "letter":return "✉";case "date":return "◈";case "countdown":return "◷";default:return "✓";}}
    private String name(String k){switch(k){case "question":return "Daily question";case "note":return "Love notes";case "letter":return "Open when";case "date":return "Date plans";case "countdown":return "Countdowns";default:return "Bucket list";}}
    private String addName(String k){switch(k){case "note":return "Write a practice note";case "letter":return "Write a practice letter";case "date":return "Add a date plan";case "countdown":return "Add a countdown";case "bucket":return "Add a wish";default:return "Write an answer";}}
    private void info(){dialog(new AlertDialog.Builder(this).setTitle("Real pairing is not enabled")
        .setMessage("This build has no internet access or partner identity. A future connected version must verify both partners, restrict every message to that pair, and support revocation. No room code, account, or messages are transmitted by this preview.")
        .setPositiveButton("Close",null));}
    private void feature(String kind,int requested){
        current=kind;RoomStore.Page result=store.page(kind,requested);page=result.page;
        layout(name(kind),kind.equals("question")?"One thoughtful prompt each day.":"Keep your "+name(kind).toLowerCase(java.util.Locale.ROOT)+" as local practice drafts.",false);
        if("question".equals(kind)){
            String today=RoomStore.today(),q=QUESTIONS[RoomStore.questionIndex(today,QUESTIONS.length)];RoomStore.Card existing=store.daily(today);
            LinearLayout card=panel();add(card,label("TODAY  •  "+today,12,GOLD,true),0);add(card,heading(q,23),5);
            if(existing!=null)add(card,label("Your saved practice answer: "+existing.body,15,INK,false),10);
            add(card,action(existing==null?"Write an answer":"Edit today's answer",true,()->editor(kind,existing,q,today)),12);add(content,card,14);
        }else add(content,action(addName(kind),true,()->editor(kind,null,"",RoomStore.today())),16);
        LinearLayout section=row();TextView h=heading(kind.equals("question")?"Answer history":"Your drafts",23);section.addView(h,new LinearLayout.LayoutParams(0,-2,1));
        section.addView(label(result.total+" saved",12,MUTED,true));add(content,section,23);
        if(result.total==0){LinearLayout empty=panel();add(empty,label("Nothing saved yet",16,INK,true),0);add(empty,label("Add a sample to explore this tool.",13,MUTED,false),4);add(content,empty,10);}
        for(RoomStore.Card c:result.cards)entry(c);
        if(result.total>RoomStore.PAGE_SIZE){
            LinearLayout nav=row();Button prev=action("Previous",false,()->feature(kind,page-1)),next=action("Next",false,()->feature(kind,page+1));
            prev.setEnabled(page>0);next.setEnabled((page+1)*RoomStore.PAGE_SIZE<result.total);
            prev.setAlpha(prev.isEnabled()?1f:.45f);next.setAlpha(next.isEnabled()?1f:.45f);
            nav.addView(prev,new LinearLayout.LayoutParams(0,-2,1));TextView counter=label((page*RoomStore.PAGE_SIZE+1)+"–"+Math.min(result.total,(page+1)*RoomStore.PAGE_SIZE),12,MUTED,true);counter.setGravity(Gravity.CENTER);nav.addView(counter,new LinearLayout.LayoutParams(0,-2,1));nav.addView(next,new LinearLayout.LayoutParams(0,-2,1));add(content,nav,12);
        }
    }
    private void entry(RoomStore.Card c){
        LinearLayout p=panel();p.setContentDescription("Draft: "+c.title);p.setClickable(true);p.setFocusable(true);
        String prefix="bucket".equals(c.kind)?(c.done?"✓  ":"○  "):"";
        add(p,label(prefix+c.title,16,INK,true),0);
        if("countdown".equals(c.kind)){
            long days=RoomStore.daysUntil(c.day,RoomStore.today());
            add(p,label(days==0?"Today":days>0?days+" days to go":(-days)+" days ago",20,GOLD,true),4);
        }
        if(!c.day.isEmpty())add(p,label(c.day,12,GOLD,false),3);
        if(!c.body.isEmpty()){TextView t=label(c.body,14,MUTED,false);t.setMaxLines(2);t.setEllipsize(android.text.TextUtils.TruncateAt.END);add(p,t,3);}
        add(p,label("On this device only",11,MUTED,false),6);p.setOnClickListener(v->detail(c));add(content,p,10);
    }
    private void detail(RoomStore.Card c){
        LinearLayout body=column();body.setPadding(dp(18),dp(8),dp(18),dp(10));
        ScrollView scroll=new ScrollView(this){@Override protected void onMeasure(int w,int h){super.onMeasure(w,View.MeasureSpec.makeMeasureSpec(dp(180),View.MeasureSpec.AT_MOST));}};
        scroll.addView(label((c.day.isEmpty()?"":c.day+"\n\n")+c.body,16,INK,false));add(body,scroll,0);
        AlertDialog d=new AlertDialog.Builder(this).setTitle(c.title).setView(body).setNegativeButton("Close",null).create();
        if("bucket".equals(c.kind))add(body,action(c.done?"Mark unfinished":"Mark complete",true,()->{store.toggle(c);d.dismiss();feature(c.kind,page);}),8);
        add(body,action("Edit draft",false,()->{d.dismiss();editor(c.kind,c,c.title,c.day);}),8);
        add(body,action("Delete draft",false,()->{d.dismiss();dialog(new AlertDialog.Builder(this).setTitle("Delete this local draft?").setMessage("This cannot be recovered.").setPositiveButton("Delete",(di,w)->{store.delete(c);feature(c.kind,page);}).setNegativeButton("Cancel",null));}),8);
        d.show();tint(d);d.getWindow().setLayout(-1,-2);
    }
    private EditText field(String hint,String val,int max,boolean multi){
        EditText e=new EditText(this);e.setTextColor(INK);e.setHintTextColor(MUTED);e.setHint(hint);e.setText(val);e.setFilters(new InputFilter[]{new InputFilter.LengthFilter(max)});
        e.setImeOptions(EditorInfo.IME_FLAG_NO_PERSONALIZED_LEARNING);
        e.setInputType(InputType.TYPE_CLASS_TEXT|(multi?InputType.TYPE_TEXT_FLAG_MULTI_LINE:InputType.TYPE_TEXT_FLAG_CAP_SENTENCES));
        if(multi)e.setMinLines(3);else e.setSingleLine(true);return e;
    }
    private void editor(String kind,RoomStore.Card c,String initialTitle,String initialDay){
        boolean daily="question".equals(kind), dated="date".equals(kind)||"countdown".equals(kind);
        LinearLayout fields=column();fields.setPadding(dp(20),dp(8),dp(20),dp(8));
        EditText title=field("Title",c==null?initialTitle:c.title,100,false);
        if(daily){title.setEnabled(false);add(fields,label(initialTitle,17,INK,true),0);}else add(fields,title,0);
        EditText day=field("Date YYYY-MM-DD",c==null?initialDay:c.day,10,false);
        if(dated){
            add(fields,label("Planned date",13,GOLD,true),8);add(fields,day,0);
            add(fields,action("Choose date",false,()->{
                java.util.Calendar now=java.util.Calendar.getInstance();
                if(RoomStore.validDay(day.getText().toString())){String[] p=day.getText().toString().split("-");now.set(Integer.parseInt(p[0]),Integer.parseInt(p[1])-1,Integer.parseInt(p[2]));}
                android.app.DatePickerDialog picker=new android.app.DatePickerDialog(this,(v,y,m,dd)->day.setText(String.format(java.util.Locale.US,"%04d-%02d-%02d",y,m+1,dd)),now.get(java.util.Calendar.YEAR),now.get(java.util.Calendar.MONTH),now.get(java.util.Calendar.DAY_OF_MONTH));picker.show();tint(picker);
            }),7);
        }
        String hint=daily?"Your practice answer":kind.equals("note")||kind.equals("letter")?"Write your local draft":"Details (optional)";
        EditText body=field(hint,c==null?"":c.body,4000,true);add(fields,body,9);
        add(fields,label("Saved only on this device. No partner can receive it.",12,MUTED,false),5);
        ScrollView sc=new ScrollView(this);sc.addView(fields);
        AlertDialog d=new AlertDialog.Builder(this).setTitle(c==null?addName(kind):"Edit draft").setView(sc)
                .setPositiveButton("Save draft",null).setNegativeButton("Cancel",null).create();
        d.setOnShowListener(v->d.getButton(AlertDialog.BUTTON_POSITIVE).setOnClickListener(b->{
            String t=daily?initialTitle:title.getText().toString().trim(), text=body.getText().toString().trim(), date=daily?initialDay:dated?day.getText().toString().trim():c==null?RoomStore.today():c.day;
            if(t.isEmpty()){title.setError("Enter a title");return;}
            if((daily||"note".equals(kind)||"letter".equals(kind))&&text.isEmpty()){body.setError("Enter a draft");return;}
            if(dated&&!RoomStore.validDay(date)){day.setError("Enter a valid date");return;}
            try{store.save(c==null?-1:c.id,kind,t,text,date);d.dismiss();feature(kind,0);}
            catch(RuntimeException e){Toast.makeText(this,"Draft could not be saved. Try again.",Toast.LENGTH_LONG).show();}
        }));
        d.show();tint(d);
    }
    private void tint(AlertDialog d){if(d.getButton(-1)!=null)d.getButton(-1).setTextColor(ACCENT);if(d.getButton(-2)!=null)d.getButton(-2).setTextColor(MUTED);}
    private void dialog(AlertDialog.Builder b){AlertDialog d=b.create();d.show();tint(d);}
}
