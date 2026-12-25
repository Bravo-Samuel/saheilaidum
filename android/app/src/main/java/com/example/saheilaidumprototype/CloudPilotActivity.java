package com.example.saheilaidumprototype;

import android.app.AlertDialog;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Intent;
import android.content.res.ColorStateList;
import android.graphics.Bitmap;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.text.InputFilter;
import android.text.InputType;
import android.view.Gravity;
import android.view.View;
import android.view.WindowManager;
import android.view.inputmethod.EditorInfo;
import android.widget.*;
import androidx.activity.OnBackPressedCallback;
import androidx.activity.result.ActivityResultLauncher;
import androidx.appcompat.app.AppCompatActivity;
import androidx.core.graphics.Insets;
import androidx.core.view.*;
import com.google.zxing.BarcodeFormat;
import com.google.zxing.qrcode.QRCodeWriter;
import com.google.zxing.common.BitMatrix;
import com.journeyapps.barcodescanner.ScanContract;
import com.journeyapps.barcodescanner.ScanOptions;
import org.json.*;
import java.util.UUID;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/** V8 original-style synthetic-only pilot. No journal content enters this activity. */
public final class CloudPilotActivity extends AppCompatActivity {
    private static final int BG=MoonlitHome.BG,SURFACE=MoonlitHome.SURFACE,LINE=MoonlitHome.LINE,INK=MoonlitHome.INK,GOLD=MoonlitHome.GOLD,MUTED=MoonlitHome.MUTED,ACCENT=MoonlitHome.ACCENT;
    private final CloudPilotClient client=new CloudPilotClient();
    private final ExecutorService worker=Executors.newSingleThreadExecutor();
    private final Handler timer=new Handler(Looper.getMainLooper());
    private PilotSessionVault vault;
    private LinearLayout content,root;
    private android.content.SharedPreferences prefs;
    private String nickname="",tab="Home",mood="",answer="";
    private boolean demo,demoSent,note,pinned,scanActivation;
    private int section;
    private final java.util.HashSet<String> samples=new java.util.HashSet<>();
    private ScrollView sc;
    private String actor="a",pair,code,invite,partner,expires,pendingPacket,verifiedView="";
    private boolean logged,active,busy,destroyed,ownerConfirmed,partnerConfirmed;
    private volatile boolean resumed;
    private String joinDraft="";
    private AlertDialog loginDialog;
    private JSONArray received=new JSONArray();
    private JSONObject receipt;
    private String notice="A little closer, wherever you are.";
    private long pollAfter=0;
    private ActivityResultLauncher<ScanOptions> scanner;
    private final Runnable tick=new Runnable(){public void run(){
        if(resumed&&!destroyed){if(logged&&!busy&&System.currentTimeMillis()>=pollAfter)refresh(true);timer.postDelayed(this,7000);}
    }};
    private int dp(int n){return Math.round(n*getResources().getDisplayMetrics().density);}
    @Override public void onCreate(Bundle b){
        androidx.appcompat.app.AppCompatDelegate.setDefaultNightMode(androidx.appcompat.app.AppCompatDelegate.MODE_NIGHT_YES);
        super.onCreate(b);vault=new PilotSessionVault(this);
        prefs=getSharedPreferences("v8_preview",MODE_PRIVATE);
        nickname=prefs.getString("nickname","");demo=prefs.getBoolean("demo",false);
        demoSent=prefs.getBoolean("demoSent",false);note=prefs.getBoolean("note",false);pinned=prefs.getBoolean("pinned",false);
        mood=prefs.getString("mood","");answer=prefs.getString("answer","");samples.addAll(prefs.getStringSet("samples",java.util.Collections.emptySet()));
        scanner=registerForActivityResult(new ScanContract(),result->{
            if(result.getContents()!=null){
            if(scanActivation){scanActivation=false;String v=result.getContents();if(v.startsWith("SAHEILAIDUM-V8-ACT:"))activate(v.substring("SAHEILAIDUM-V8-ACT:".length()));else{notice="Not a V8 activation QR.";render();}}
            else requestJoin(result.getContents());}
            else{scanActivation=false;notice="Scan canceled.";render();}
        });
        getOnBackPressedDispatcher().addCallback(this,new OnBackPressedCallback(true){public void handleOnBackPressed(){if(!busy)finish();}});
        JSONObject saved=CloudPilotClient.enabled()?vault.load():null;
        if(!CloudPilotClient.enabled())vault.clear();
        if(saved!=null){
            String id=saved.optString("uid"),t=saved.optString("token"),a=saved.optString("actor");
            if((a.equals("a")||a.equals("b"))&&a.equals(CloudPilotClient.actor(id))&&!t.isEmpty()&&id.matches("[0-9a-f-]{36}")){actor=a;client.restore(id,t);logged=true;demo=false;notice="Checking saved test session…";}
            else vault.clear();
        }
        render();if(logged)refresh(false);
    }
    @Override protected void onResume(){super.onResume();resumed=true;timer.removeCallbacks(tick);timer.postDelayed(tick,7000);}
    @Override protected void onPause(){resumed=false;timer.removeCallbacks(tick);super.onPause();}
    @Override protected void onDestroy(){destroyed=true;timer.removeCallbacks(tick);worker.shutdown();super.onDestroy();}
    private LinearLayout col(){LinearLayout l=new LinearLayout(this);l.setOrientation(LinearLayout.VERTICAL);return l;}
    private LinearLayout row(){LinearLayout l=new LinearLayout(this);l.setOrientation(LinearLayout.HORIZONTAL);l.setGravity(Gravity.CENTER_VERTICAL);return l;}
    private GradientDrawable shape(int fill,int stroke,int radius){GradientDrawable d=new GradientDrawable();d.setColor(fill);d.setCornerRadius(dp(radius));if(stroke!=0)d.setStroke(dp(1),stroke);return d;}
    private TextView label(String s,int sz,int color,boolean strong){
        TextView t=new TextView(this);t.setText(s);t.setTextSize(sz);t.setTextColor(color);
        if(strong)t.setTypeface(Typeface.create("sans-serif-medium",0));t.setLineSpacing(dp(2),1.04f);return t;
    }
    private TextView heading(String s,int size){TextView t=label(s,size,INK,false);t.setTypeface(Typeface.create("serif",0));t.setAccessibilityHeading(true);return t;}
    private void add(LinearLayout l,View v,int top){LinearLayout.LayoutParams p=new LinearLayout.LayoutParams(-1,-2);p.topMargin=dp(top);l.addView(v,p);}
    private LinearLayout panel(){LinearLayout p=col();p.setPadding(dp(16),dp(15),dp(16),dp(15));p.setBackground(shape(SURFACE,LINE,19));return p;}
    private Button button(String title,boolean primary,Runnable action){
        Button b=new Button(this);b.setText(title);b.setAllCaps(false);b.setTextSize(15);b.setTextColor(primary?MoonlitHome.ACCENT_INK:INK);b.setMinHeight(dp(48));b.setPadding(dp(12),dp(8),dp(12),dp(8));b.setStateListAnimator(null);b.setBackgroundTintList(null);
        b.setBackground(new android.graphics.drawable.RippleDrawable(ColorStateList.valueOf(0x33ffffff),shape(primary?ACCENT:SURFACE,primary?0:LINE,15),null));b.setEnabled(!busy);b.setOnClickListener(v->action.run());return b;
    }
    private EditText field(String hint,boolean password,int max){
        EditText e=new EditText(this);e.setHint(hint);e.setHintTextColor(MUTED);e.setTextColor(INK);e.setTextSize(14);e.setSingleLine(true);e.setSaveEnabled(false);
        e.setInputType(InputType.TYPE_CLASS_TEXT|(password?InputType.TYPE_TEXT_VARIATION_PASSWORD:InputType.TYPE_TEXT_FLAG_NO_SUGGESTIONS));
        e.setImeOptions(EditorInfo.IME_FLAG_NO_PERSONALIZED_LEARNING);e.setFilters(new InputFilter[]{new InputFilter.LengthFilter(max)});e.setPadding(dp(12),dp(9),dp(12),dp(9));e.setMinHeight(dp(49));e.setBackground(shape(BG,LINE,13));
        if(android.os.Build.VERSION.SDK_INT>=26)e.setImportantForAutofill(View.IMPORTANT_FOR_AUTOFILL_NO_EXCLUDE_DESCENDANTS);
        return e;
    }
    private void updateSecure(){
        if(invite!=null||loginDialog!=null)getWindow().addFlags(WindowManager.LayoutParams.FLAG_SECURE);
        else getWindow().clearFlags(WindowManager.LayoutParams.FLAG_SECURE);
    }
    private void saveLocal(){prefs.edit().putString("nickname",nickname).putBoolean("demo",demo).putBoolean("demoSent",demoSent).putBoolean("note",note).putBoolean("pinned",pinned).putString("mood",mood).putString("answer",answer).putStringSet("samples",new java.util.HashSet<>(samples)).apply();}
    private void hideKeyboard(){View v=getCurrentFocus();if(v!=null){((android.view.inputmethod.InputMethodManager)getSystemService(INPUT_METHOD_SERVICE)).hideSoftInputFromWindow(v.getWindowToken(),0);v.clearFocus();}}
    private void render(){
        if(destroyed||loginDialog!=null)return;updateSecure();
        WindowCompat.setDecorFitsSystemWindows(getWindow(),false);WindowCompat.getInsetsController(getWindow(),getWindow().getDecorView()).setAppearanceLightStatusBars(false);
        root=col();root.setBackgroundColor(BG);
        ViewCompat.setOnApplyWindowInsetsListener(root,(v,i)->{Insets n=i.getInsets(WindowInsetsCompat.Type.systemBars()|WindowInsetsCompat.Type.displayCutout()|WindowInsetsCompat.Type.ime());root.setPadding(n.left,n.top,n.right,n.bottom);return i;});
        sc=new ScrollView(this);sc.setFillViewport(true);content=col();content.setPadding(dp(20),dp(12),dp(20),dp(18));sc.addView(content,new ScrollView.LayoutParams(-1,-2));root.addView(sc,new LinearLayout.LayoutParams(-1,0,1));setContentView(root);root.post(()->ViewCompat.requestApplyInsets(root));
        LinearLayout header=row();TextView brand=label("✦  SAHEILAIDUM",15,GOLD,true);brand.setLetterSpacing(.08f);header.addView(brand,new LinearLayout.LayoutParams(0,-2,1));
        if(!nickname.isEmpty()){Button menu=button("⋯",false,this::settings);menu.setContentDescription("Room settings");header.addView(menu,new LinearLayout.LayoutParams(dp(48),dp(48)));}
        add(content,header,0);
        if(nickname.isEmpty())welcome();
        else if(demo||active){tabsContent();navigation();}
        else if(pair==null)landing();else room();
        if(!demo&&!active){TextView footer=label("SYNTHETIC PREVIEW · NOT END-TO-END ENCRYPTED",10,GOLD,true);footer.setGravity(Gravity.CENTER);add(content,footer,16);}
    }
    private void welcome(){
        hero();add(content,heading("A little closer.",35),18);add(content,label("A small space for two.",15,MUTED,false),5);
        EditText name=field("Your nickname",false,24);add(content,name,20);
        add(content,button("Continue",true,()->{String n=name.getText().toString().trim();if(n.isEmpty()){name.setError("Enter a nickname");return;}nickname=n;saveLocal();hideKeyboard();render();}),12);
        add(content,label("Use a sample nickname. It stays on this device.",12,MUTED,false),10);
    }
    private void settings(){
        String[] options=demo?new String[]{"Leave demo room","About this preview"}:logged?(pair!=null?new String[]{"Leave test room","Sign out of test device","About this preview"}:new String[]{"Sign out of test device","About this preview"}):(CloudPilotClient.enabled()?new String[]{"Change nickname","Activate test device","About this preview"}:new String[]{"Change nickname","About this preview"});
        new AlertDialog.Builder(this).setTitle("Room settings").setItems(options,(d,w)->{
            switch(options[w]){
              case "Leave demo room":new AlertDialog.Builder(this).setTitle("Leave demo room?").setMessage("Sample activity will reset.").setNegativeButton("Cancel",null).setPositiveButton("Leave",(k,j)->{demo=false;joinDraft="";notice="A little closer, wherever you are.";demoSent=false;note=false;pinned=false;mood="";answer="";samples.clear();tab="Home";saveLocal();render();}).show();break;
              case "Leave test room":if(pair!=null)leaveCloud();break;
              case "Sign out of test device":signOutRequested();break;
              case "Change nickname":nickname="";saveLocal();render();break;
              case "Activate test device":activationPrompt();break;
              default:new AlertDialog.Builder(this).setTitle("Private V8 preview").setMessage("Offline demo is simulated. Connected mode is restricted to fixed synthetic messages. No personal chat or end-to-end encryption.").setPositiveButton("OK",null).show();
            }
        }).show();
    }
    private void openDemo(){if(logged||pair!=null)return;joinDraft="";notice="A little closer, wherever you are.";demo=true;demoSent=false;note=false;pinned=false;mood="";answer="";samples.clear();tab="Home";saveLocal();hideKeyboard();render();}
    private void navigation(){
        LinearLayout nav=row();nav.setPadding(dp(6),dp(5),dp(6),dp(5));nav.setBackgroundColor(SURFACE);
        String[] names={"Home","Together","Chat","Notes"};int[] icons={R.drawable.room_heart,R.drawable.room_spark,R.drawable.room_letter,R.drawable.room_book};
        for(int i=0;i<names.length;i++){
            String name=names[i];boolean selected=tab.equals(name);LinearLayout item=col();item.setGravity(Gravity.CENTER);if(selected)item.setBackground(shape(0xff254b42,0,12));
            ImageView icon=new ImageView(this);icon.setImageResource(icons[i]);icon.setColorFilter(selected?GOLD:MUTED);icon.setImportantForAccessibility(View.IMPORTANT_FOR_ACCESSIBILITY_NO);item.addView(icon,new LinearLayout.LayoutParams(dp(21),dp(21)));
            TextView t=label(name,12,selected?GOLD:MUTED,selected);t.setGravity(Gravity.CENTER);t.setImportantForAccessibility(View.IMPORTANT_FOR_ACCESSIBILITY_NO);item.addView(t,new LinearLayout.LayoutParams(-1,-2));
            item.setContentDescription(name);item.setSelected(selected);item.setClickable(true);item.setFocusable(true);item.setOnClickListener(v->{tab=name;render();});nav.addView(item,new LinearLayout.LayoutParams(0,dp(61),1));
        }root.addView(nav,new LinearLayout.LayoutParams(-1,-2));
    }
    private void tabsContent(){
        add(content,label(demo?"OFFLINE DEMO · LOCAL SAMPLES":"CONNECTED · SYNTHETIC ONLY · NOT E2EE",11,GOLD,true),9);
        if(!demo&&!notice.isEmpty())add(content,label(notice,12,MUTED,false),5);
        if(tab.equals("Home")){
            add(content,heading("Hello, "+nickname+".",31),13);add(content,label(demo?"Your sample room for two.":"Connected with "+actorLabel(partner)+".",14,MUTED,false),5);
            FrameLayout art=new FrameLayout(this);art.setBackground(new RoomArt(false));art.setImportantForAccessibility(View.IMPORTANT_FOR_ACCESSIBILITY_NO);LinearLayout.LayoutParams ar=new LinearLayout.LayoutParams(-1,dp(132));ar.topMargin=dp(14);content.addView(art,ar);
            LinearLayout q=panel();add(q,label("DAILY QUESTION",11,GOLD,true),0);add(q,heading("What made you smile today?",23),6);
            if(!answer.isEmpty())add(q,label(answer+" · sample saved locally",13,GOLD,true),7);
            add(q,button("Answer",true,()->new AlertDialog.Builder(this).setTitle("Choose a practice answer").setItems(new String[]{"A kind word","A quiet moment","A shared laugh"},(d,w)->{answer=new String[]{"A kind word","A quiet moment","A shared laugh"}[w];saveLocal();render();}).setNegativeButton("Cancel",null).show()),12);add(content,q,14);
            LinearLayout c=panel();add(c,label("CHECK-IN",11,GOLD,true),0);add(c,heading("How are you feeling?",22),5);if(!mood.isEmpty())add(c,label("Today: "+mood+" · on this device",13,GOLD,true),6);
            LinearLayout r=row();for(String m:new String[]{"Happy","Okay","Tired"}){r.addView(button(m,false,()->{mood=m;saveLocal();render();}),new LinearLayout.LayoutParams(0,-2,1));}add(c,r,9);add(content,c,12);
        }else if(tab.equals("Together")){
            add(content,heading("Together",32),13);add(content,label("Little things to enjoy together.",14,MUTED,false),4);
            String[] sections={"Daily","Memories","Letters","Plans"};LinearLayout r=row();for(int i=0;i<4;i++){final int pos=i;Button btn=button(sections[i],section==i,()->{section=pos;render();});btn.setTextSize(12);btn.setMinWidth(0);btn.setPadding(dp(3),dp(8),dp(3),dp(8));r.addView(btn,new LinearLayout.LayoutParams(0,-2,1));}add(content,r,15);
            String[][] titles={{"Daily challenge","Today's question","Love note"},{"A little memory","Add a sample memory"},{"Open when…","Write a sample letter"},{"A date idea","Add a sample plan"}};
            String[][] desc={{"Do something kind today.","What made you smile?","A small message of care."},{"A moment worth keeping.","Save a practice memory."},{"A letter for a special moment.","Keep a practice letter here."},{"Plan a moment together.","Save a practice plan."}};
            for(int i=0;i<titles[section].length;i++){String title=titles[section][i];LinearLayout card=panel();add(card,heading(title,23),0);add(card,label(desc[section][i],13,MUTED,false),4);boolean saved=samples.contains(title);add(card,button(saved?"Sample saved":"Try sample",!saved,()->{samples.add(title);saveLocal();render();}),10);add(content,card,12);}
            add(content,label("Practice tools · nothing here is shared.",12,MUTED,false),15);
        }else if(tab.equals("Chat")){
            add(content,heading("Chat",32),13);add(content,label(demo?"Try a simulated conversation.":"Only fixed test samples can be sent.",14,MUTED,false),5);
            LinearLayout card=panel();
            if(demo){if(!demoSent)add(card,label("No messages yet. Try a sample.",14,MUTED,false),0);
                else{bubble(card,"You · Hello! Thinking of you.",true);bubble(card,"Demo partner · Hello! Good to see you.",false);add(card,label("Simulated reply · not delivered",12,GOLD,true),10);}
                add(card,button(demoSent?"Sample sent":"Send sample message",true,()->{demoSent=true;saveLocal();render();}),16);
            }else{
                if(receipt!=null)bubble(card,receipt.optBoolean("delivered")?"You · Hello! · Delivery confirmed":"You · Hello! · Waiting for receipt",true);
                for(int i=0;i<received.length();i++){JSONObject m=received.optJSONObject(i);if(m==null)continue;String f=m.optString("fixture");if(f.equals("synthetic-packet-A")||f.equals("synthetic-packet-B"))bubble(card,actorLabel(partner)+" · Hello! (test sample)",false);}
                if(receipt==null&&received.length()==0)add(card,label("No samples yet.",14,MUTED,false),0);
                add(card,button(pendingPacket!=null?"Retry same sample":"Send sample message",true,this::send),16);}
            add(content,card,15);
        }else{
            add(content,heading("Notes",32),13);add(content,label("Keep little reminders here. Local samples only.",14,MUTED,false),5);
            LinearLayout card=panel();if(note){add(card,label(pinned?"PINNED SAMPLE NOTE":"SAMPLE NOTE",11,GOLD,true),0);add(card,heading("Make time for a little walk.",22),7);
                LinearLayout r=row();r.addView(button(pinned?"Unpin":"Pin note",false,()->{pinned=!pinned;saveLocal();render();}),new LinearLayout.LayoutParams(0,-2,1));r.addView(button("Remove",false,()->{note=false;pinned=false;saveLocal();render();}),new LinearLayout.LayoutParams(0,-2,1));add(card,r,12);
            }else{add(card,label("No notes yet.",14,MUTED,false),0);add(card,button("Add sample note",true,()->{note=true;saveLocal();render();}),13);}add(content,card,15);
        }
    }
    private void bubble(LinearLayout card,String text,boolean self){TextView v=label(text,14,INK,false);v.setBackground(shape(self?0xff3d4558:BG,LINE,13));v.setPadding(dp(13),dp(12),dp(13),dp(12));add(card,v,10);}
    private void hero(){
        FrameLayout art=new FrameLayout(this);art.setBackground(new RoomArt(false));art.setClipToOutline(true);
        art.setOutlineProvider(new android.view.ViewOutlineProvider(){public void getOutline(View v,android.graphics.Outline o){o.setRoundRect(0,0,v.getWidth(),v.getHeight(),dp(22));}});
        art.setImportantForAccessibility(View.IMPORTANT_FOR_ACCESSIBILITY_NO);
        LinearLayout.LayoutParams ap=new LinearLayout.LayoutParams(-1,dp(178));ap.topMargin=dp(20);content.addView(art,ap);
    }
    private void landing(){
        hero();add(content,heading("Meet them here.",35),18);add(content,label("One creates a room. The other joins.",14,MUTED,false),5);
        add(content,label(logged?"TEST DEVICE ACTIVATED":"OFFLINE DEMO · NO OTHER DEVICE CONNECTED",11,GOLD,true),11);
        add(content,button("Create room",true,()->{if(logged)perform("new",null);else openDemo();}),16);
        LinearLayout group=panel();add(group,label("Join a room",18,INK,true),0);
        EditText input=field(logged?"Room code":"Demo room code",false,100);input.setText(joinDraft);input.addTextChangedListener(new android.text.TextWatcher(){public void beforeTextChanged(CharSequence s,int st,int c,int a){}public void onTextChanged(CharSequence s,int st,int before,int c){joinDraft=s.toString();}public void afterTextChanged(android.text.Editable e){}});add(group,input,9);
        if(!logged)add(group,label("Try MUNA-2468 to explore a sample room.",12,MUTED,false),6);
        add(group,button("Join room",true,()->{hideKeyboard();requestJoin(input.getText().toString());}),10);
        if(logged)add(group,button("Scan room QR",false,()->{scanActivation=false;scanner.launch(new ScanOptions().setDesiredBarcodeFormats(ScanOptions.QR_CODE).setPrompt("Scan room invitation").setBeepEnabled(false).setBarcodeImageEnabled(false).setOrientationLocked(false));}),8);
        add(content,group,12);if(!logged&&CloudPilotClient.enabled())add(content,button("Activate test device",false,this::activationPrompt),12);
        if(busy||!notice.equals("A little closer, wherever you are."))add(content,label(notice,13,INK,false),9);
    }
    private String actorLabel(String id){return id==null?"your partner":CloudPilotClient.label(id);}
    private void room(){
        add(content,heading(active?"You're connected.":partner==null?"Share your room.":"Confirm your partner.",33),17);
        add(content,label(active?"Fixed sample messages only. Your private drafts are still local.":partner==null?"Send the invite to your partner. We'll check automatically.":"Check that this is the intended test partner before confirming.",14,MUTED,false),6);
        LinearLayout status=panel();add(status,label(active?"CONNECTED  •  TEST ONLY":partner==null?"WAITING FOR PARTNER":"PARTNER FOUND",12,GOLD,true),0);
        add(status,label(notice,14,INK,false),5);add(content,status,14);
        if(!active&&partner==null){
            LinearLayout card=panel();add(card,label("YOUR ROOM INVITE",11,GOLD,true),0);
            if(code!=null&&invite!=null){
                TextView display=label(code,30,INK,true);display.setLetterSpacing(.12f);display.setGravity(Gravity.CENTER);display.setContentDescription("Short room code");add(card,display,9);
                add(card,label("Valid up to 10 minutes or until your test window ends. Single use.",12,MUTED,false),5);
                try{
                    ImageView qr=new ImageView(this);qr.setContentDescription("One-time invitation QR code");qr.setImageBitmap(qr("SAHEILAIDUM-V71:"+invite));qr.setScaleType(ImageView.ScaleType.FIT_CENTER);
                    LinearLayout.LayoutParams q=new LinearLayout.LayoutParams(dp(164),dp(164));q.gravity=Gravity.CENTER;q.topMargin=dp(12);card.addView(qr,q);
                }catch(Exception e){add(card,label("QR unavailable. Use the room code.",12,MUTED,false),5);}
                LinearLayout r=row();r.addView(button("Copy code",false,()->copy("Temporary room code",code)),new LinearLayout.LayoutParams(0,-2,1));
                Button share=button("Share invite",true,()->{
                    Intent send=new Intent(Intent.ACTION_SEND);send.setType("text/plain");send.putExtra(Intent.EXTRA_TEXT,"Saheilaidum temporary test room: "+code+"\nOpen Saheilaidum V8 → Join room. Expires shortly.");startActivity(Intent.createChooser(send,"Share test invite"));
                });LinearLayout.LayoutParams lp=new LinearLayout.LayoutParams(0,-2,1);lp.leftMargin=dp(8);r.addView(share,lp);add(card,r,12);
            }else add(card,label("The invite is no longer displayed. Replace it to create a fresh code.",14,MUTED,false),9);
            add(card,button("Replace invitation",false,()->new AlertDialog.Builder(this).setTitle("Replace this test invitation?").setMessage("The previous code will stop working.").setNegativeButton("Cancel",null).setPositiveButton("Replace",(d,w)->replace()).show()),10);add(content,card,13);
        }
        if(!active&&partner!=null){
            LinearLayout card=panel();add(card,heading(actorLabel(partner),23),0);
            add(card,label("Both test partners must confirm. This is not cryptographic identity verification.",13,MUTED,false),6);
            boolean mine=client.uid()!=null&&(client.uid().equals(lastOwner)?ownerConfirmed:partnerConfirmed);
            if(!mine)add(card,button("Confirm partner",true,()->run("Confirming partner",()->{client.rpc("confirm",CloudPilotClient.args("pair_id",pair));return viewWithAck();},this::applyView,false)),13);
            else add(card,label("You confirmed. Waiting for your partner.",14,GOLD,true),12);
            add(content,card,13);
        }
        add(content,button("Leave room",false,this::leaveCloud),12);
    }
    private void leaveCloud(){if(pair==null)return;new AlertDialog.Builder(this).setTitle("Leave this test room?").setMessage("Both devices will disconnect.").setNegativeButton("Cancel",null).setPositiveButton("Leave",(d,w)->run("Leaving room",()->{client.rpc("revoke",CloudPilotClient.args("pair_id",pair));return viewWithAck();},r->{applyView(r);notice="Room disconnected.";},false)).show();}
    private String lastOwner="";
    private Bitmap qr(String value)throws Exception{
        if(!value.matches("SAHEILAIDUM-V71:[0-9a-f]{64}"))throw new IllegalArgumentException();
        BitMatrix bits=new QRCodeWriter().encode(value,BarcodeFormat.QR_CODE,280,280);
        int[] px=new int[280*280];for(int y=0;y<280;y++)for(int x=0;x<280;x++)px[y*280+x]=bits.get(x,y)?Color.BLACK:Color.WHITE;
        return Bitmap.createBitmap(px,280,280,Bitmap.Config.ARGB_8888);
    }
    private void copy(String title,String value){
        if(value==null)return;
        ClipData c=ClipData.newPlainText(title,value);if(android.os.Build.VERSION.SDK_INT>=33){android.os.PersistableBundle ex=new android.os.PersistableBundle();ex.putBoolean(android.content.ClipDescription.EXTRA_IS_SENSITIVE,true);c.getDescription().setExtras(ex);}
        ((ClipboardManager)getSystemService(CLIPBOARD_SERVICE)).setPrimaryClip(c);Toast.makeText(this,"Room code copied",Toast.LENGTH_SHORT).show();
    }
    private void requestJoin(String raw){
        String t=raw==null?"":raw.trim();
        if(!logged){if(V8PreviewState.demoCode(t))openDemo();else{notice="Use MUNA-2468 for the offline demo.";render();}return;}
        String normalized=t.replace("-","").replace(" ","").toUpperCase(java.util.Locale.ROOT);
        if(!(t.matches("[0-9a-f]{64}")||t.matches("SAHEILAIDUM-V71:[0-9a-f]{64}")||normalized.matches("[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{8}"))){notice="Enter an 8-character room code or valid test invite.";render();return;}
        if(normalized.matches("[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{8}"))t=normalized;
        ensureLogin("claim",t);
    }
    private void ensureLogin(String action,String token){if(!busy&&logged)perform(action,token);}
    private void activationPrompt(){
        if(!CloudPilotClient.enabled()||logged||busy||demo)return;
        LinearLayout body=col();body.setPadding(dp(20),dp(12),dp(20),dp(10));
        add(body,label("Use the one-time test activation supplied by the developer. No email or password.",14,INK,false),0);
        EditText token=field("One-time activation token",true,160);add(body,token,12);
        loginDialog=new AlertDialog.Builder(this).setTitle("Activate test device").setView(body).setNegativeButton("Cancel",null).setNeutralButton("Scan QR",(d,w)->{scanActivation=true;scanner.launch(new ScanOptions().setDesiredBarcodeFormats(ScanOptions.QR_CODE).setPrompt("Scan V8 test activation").setBeepEnabled(false).setBarcodeImageEnabled(false).setOrientationLocked(false));}).setPositiveButton("Activate",null).create();
        loginDialog.setOnDismissListener(d->{token.setText("");loginDialog=null;updateSecure();});loginDialog.getWindow().addFlags(WindowManager.LayoutParams.FLAG_SECURE);getWindow().addFlags(WindowManager.LayoutParams.FLAG_SECURE);
        loginDialog.setOnShowListener(d->loginDialog.getButton(AlertDialog.BUTTON_POSITIVE).setOnClickListener(v->{String raw=token.getText().toString().trim();if(raw.startsWith("SAHEILAIDUM-V8-ACT:"))raw=raw.substring("SAHEILAIDUM-V8-ACT:".length());if(!V8PreviewState.validActivation(raw)){token.setError("Use the developer's one-time activation");return;}token.setText("");loginDialog.dismiss();activate(raw);}));
        loginDialog.show();
    }
    private void activate(String token){
        if(!CloudPilotClient.enabled()||logged||busy||demo||!V8PreviewState.validActivation(token)){notice="Activation unavailable. Ask for a fresh activation.";render();return;}
        run("Activating test device",()->{String candidate=client.activate(token);try{JSONObject v=viewWithAck();v.put("actor",candidate);v.put("saved",vault.save(candidate,client.uid(),client.token()));return v;}catch(Exception e){client.logout();vault.clear();throw e;}},r->{actor=r.optString("actor");logged=true;demo=false;applyView(r);notice=r.optBoolean("saved")?"Test device activated. Create or join.":"Test device activated in memory only.";},false);
    }
    private void perform(String op,String token){
        if(pair!=null||!logged)return;
        run(op.equals("new")?"Creating room":"Joining room",()->{
            JSONObject result=client.rpc(op,token==null?new JSONObject():CloudPilotClient.args("invite_token",token));
            JSONObject view=viewWithAck();
            if(op.equals("new"))view.put("created",result);
            return view;
        },r->{applyView(r);JSONObject created=r.optJSONObject("created");if(created!=null){invite=created.optString("invite_token");code=created.optString("room_code");notice="Share the short code or QR with your partner.";updateSecure();}},false);
    }
    private void replace(){
        final String old=pair;
        run("Replacing invite",()->{client.rpc("revoke",CloudPilotClient.args("pair_id",old));JSONObject made=client.rpc("new",new JSONObject());JSONObject v=viewWithAck();v.put("created",made);return v;},
            r->{clearRoom();applyView(r);JSONObject made=r.optJSONObject("created");invite=made.optString("invite_token");code=made.optString("room_code");notice="New invitation ready.";},false);
    }
    private JSONObject viewWithAck()throws Exception{
        JSONObject v=client.rpc("view",new JSONObject()),r=v.optJSONObject("room");
        if(r!=null&&r.optBoolean("owner_confirmed")&&r.optBoolean("partner_confirmed")&&resumed){
            JSONArray msgs=r.optJSONArray("inbox");int acked=0;
            if(msgs!=null)for(int i=0;i<msgs.length()&&acked<2;i++){
                JSONObject m=msgs.optJSONObject(i);if(m==null||!m.isNull("delivered_at"))continue;
                String f=m.optString("fixture");if(!f.equals("synthetic-packet-A")&&!f.equals("synthetic-packet-B"))continue;
                try{client.rpc("ack",CloudPilotClient.args("pair_id",r.optString("pair_id"),"packet_id",m.optString("packet_id")));m.put("delivered_at","acknowledged");acked++;}
                catch(Exception e){break;}
            }
        }return v;
    }
    private void refresh(boolean auto){
        if(!logged||busy)return;
        run("Checking connection",this::viewWithAck,this::applyView,auto);
    }
    private void applyView(JSONObject v){
        JSONObject r=v.optJSONObject("room");String before=pair;String beforePartner=partner;boolean wasActive=active;
        if(r==null){clearRoom();if(before!=null)notice="Room disconnected. Create or join another.";else notice="Ready to create or join a test room.";return;}
        String next=r.optString("pair_id");if(!next.equals(pair))clearRoom();
        pair=next;joinDraft="";lastOwner=r.optString("owner_id");String other=r.isNull("partner_id")?null:r.optString("partner_id");
        partner=client.uid().equals(lastOwner)?other:lastOwner;ownerConfirmed=r.optBoolean("owner_confirmed");partnerConfirmed=r.optBoolean("partner_confirmed");active=ownerConfirmed&&partnerConfirmed&&partner!=null;expires=r.optString("expires_at");
        if(partner!=null){invite=null;code=null;}received=r.optJSONArray("inbox");if(received==null)received=new JSONArray();receipt=r.optJSONObject("receipt");
        if(active&&!wasActive)notice="Both partners confirmed. Connected for synthetic samples.";
        else if(partner!=null&&beforePartner==null)notice="Your partner joined. Confirm once to connect.";
        else if(partner==null&&!next.equals(before))notice="Waiting for your partner to join.";
    }
    private void send(){
        if(!active||partner==null||busy)return;if(pendingPacket==null)pendingPacket=UUID.randomUUID().toString();
        String packet=pendingPacket,partnerId=partner,pid=pair;
        run("Sending sample",()->{
            client.rpc("send",CloudPilotClient.args("pair_id",pid,"recipient_id",partnerId,"packet_id",packet,"fixture",actor.equals("a")?"synthetic-packet-A":"synthetic-packet-B"));
            return viewWithAck();
        },r->{pendingPacket=null;applyView(r);notice="Fixed sample accepted. Waiting for delivery receipt.";},false);
    }
    private void clearRoom(){tab="Home";pair=null;code=null;invite=null;partner=null;expires=null;lastOwner="";pendingPacket=null;receipt=null;received=new JSONArray();active=false;ownerConfirmed=false;partnerConfirmed=false;}
    private void signOutRequested(){
        new AlertDialog.Builder(this).setTitle("Sign out of test account?").setMessage(pair!=null?"Leave the current synthetic room and sign out.":"Clear this saved test session.")
          .setNegativeButton("Cancel",null).setPositiveButton("Sign out",(d,w)->run("Signing out",()->{
              boolean revoked=true;if(pair!=null)try{client.rpc("revoke",CloudPilotClient.args("pair_id",pair));}catch(Exception e){revoked=false;}
              boolean loggedOut=client.logout();vault.clear();return CloudPilotClient.args("done",revoked&&loggedOut);
          },r->{logged=false;clearRoom();notice=r.optBoolean("done")?"Signed out.":"Signed out locally. Server cleanup not confirmed.";},false)).show();
    }
    interface Work{JSONObject get()throws Exception;}
    interface Done{void apply(JSONObject r);}
    private void run(String title,Work w,Done done,boolean auto){
        if(busy||destroyed)return;busy=true;
        if(!auto){notice=title+"…";render();}
        worker.execute(()->{
            JSONObject r=null;String error=null;
            try{r=w.get();}catch(CloudPilotClient.ApiFailure e){error=e.kind;}catch(Exception e){error="network";}
            JSONObject result=r;String failure=error;
            runOnUiThread(()->{
                if(destroyed)return;busy=false;
                if(failure==null){
                    String before=verifiedView;verifiedView=result.toString();done.apply(result);
                    if(!busy&&(!auto||!verifiedView.equals(before)))render();
                }else{
                    if(failure.equals("rate_limited")){pollAfter=System.currentTimeMillis()+65000;notice="Too many attempts. Try again after one minute.";}
                    else if(failure.equals("denied")){notice=title.equals("Activating test device")?"Activation invalid, expired, or access closed. Ask for a fresh activation.":title.equals("Joining room")?"Invite expired, already used, or test window closed. Ask for a fresh code.": "Test session or action denied. Check tester access and sign-in.";
                        if(title.equals("Checking connection")){logged=false;vault.clear();clearRoom();worker.execute(client::logout);}
                    }else notice="Connection not confirmed. Check internet. Retry when ready.";
                    if(pendingPacket!=null)notice+=" Retry keeps the same sample ID.";
                    render();
                }
            });
        });
    }
}
