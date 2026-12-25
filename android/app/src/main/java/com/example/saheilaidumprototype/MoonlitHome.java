package com.example.saheilaidumprototype;

import android.app.Activity;
import android.content.Context;
import android.content.res.ColorStateList;
import android.graphics.*;
import android.graphics.drawable.*;
import android.os.Build;
import android.text.TextUtils;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.view.accessibility.AccessibilityNodeInfo;
import android.widget.FrameLayout;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import java.util.List;
import java.util.Locale;

/** Native presentation only. Existing database, reminder and web-room operations remain in MainActivity. */
final class MoonlitHome {
    static final int BG = Color.rgb(8, 41, 37);
    static final int SURFACE = Color.rgb(16, 61, 54);
    static final int LINE = Color.rgb(52, 95, 84);
    static final int INK = Color.rgb(251, 242, 219);
    static final int GOLD = Color.rgb(226, 196, 139);
    static final int MUTED = Color.rgb(182, 205, 193);
    static final int ACCENT = Color.rgb(179, 155, 216);
    static final int ACCENT_INK = Color.rgb(36, 25, 50);
    private final Activity context;
    private final Typeface serif = Typeface.create("serif", Typeface.NORMAL);
    private final Typeface bold = Typeface.create("sans-serif-medium", Typeface.NORMAL);
    private static final int MATCH = ViewGroup.LayoutParams.MATCH_PARENT;
    private static final int WRAP = ViewGroup.LayoutParams.WRAP_CONTENT;

    static final class Memory {
        final String title, story, day;
        final boolean favorite;
        final View.OnClickListener open;
        Memory(String title, String story, String day, boolean favorite, View.OnClickListener open) {
            this.title = title; this.story = story; this.day = day; this.favorite=favorite; this.open = open;
        }
    }

    MoonlitHome(Activity context) { this.context = context; }

    static String formatTime(int hour, int minute) {
        int h = hour % 12; if (h == 0) h = 12;
        return String.format(Locale.getDefault(), "%d:%02d %s", h, minute, hour < 12 ? "AM" : "PM");
    }

    private int dp(float n) { return Math.round(n * context.getResources().getDisplayMetrics().density); }
    private LinearLayout col() { LinearLayout l = new LinearLayout(context); l.setOrientation(LinearLayout.VERTICAL); return l; }
    private LinearLayout row() { LinearLayout l = new LinearLayout(context); l.setOrientation(LinearLayout.HORIZONTAL); l.setGravity(Gravity.CENTER_VERTICAL); return l; }
    private TextView text(String value, float sp, int color, Typeface font) {
        TextView t = new TextView(context);
        t.setText(value); t.setTextSize(sp); t.setTextColor(color);
        if (font != null) t.setTypeface(font);
        t.setIncludeFontPadding(false);
        t.setLineSpacing(dp(1), 1.08f);
        return t;
    }
    private LinearLayout.LayoutParams lp(int w, int h) { return new LinearLayout.LayoutParams(w, h); }
    private void add(LinearLayout parent, View v, int top) {
        LinearLayout.LayoutParams p = lp(MATCH, WRAP); p.topMargin = dp(top); parent.addView(v, p);
    }
    private void space(LinearLayout parent, int h) { parent.addView(new View(context), lp(MATCH, dp(h))); }
    private void div(LinearLayout parent) {
        View v = new View(context); v.setBackgroundColor(LINE); parent.addView(v, lp(MATCH, dp(1)));
    }
    private GradientDrawable shape(int fill, int border, int radius) {
        GradientDrawable g = new GradientDrawable(); g.setColor(fill); g.setCornerRadius(dp(radius));
        if (border != 0) g.setStroke(dp(1), border); return g;
    }
    private Drawable ripple(int fill, int border, int radius) {
        return new RippleDrawable(ColorStateList.valueOf(0x44ffffff), shape(fill, border, radius), shape(Color.WHITE, 0, radius));
    }
    private ImageView icon(int id, int tint, int size) {
        ImageView v = new ImageView(context); v.setImageResource(id); v.setColorFilter(tint);
        v.setScaleType(ImageView.ScaleType.FIT_CENTER); v.setImportantForAccessibility(View.IMPORTANT_FOR_ACCESSIBILITY_NO);
        v.setLayoutParams(lp(dp(size), dp(size))); return v;
    }
    private void iconWithGap(LinearLayout parent, int id, int tint, int size, int after) {
        ImageView v = icon(id, tint, size); LinearLayout.LayoutParams p = lp(dp(size), dp(size)); p.rightMargin = dp(after); parent.addView(v,p);
    }
    private ButtonRow buttonRow(int fill, int edge, int radius, String description, View.OnClickListener onClick) {
        ButtonRow b = new ButtonRow(context); b.setGravity(Gravity.CENTER_VERTICAL); b.setMinimumHeight(dp(52));
        b.setBackground(ripple(fill, edge, radius)); b.setClickable(true); b.setFocusable(true);
        b.setContentDescription(description); b.setOnClickListener(onClick); return b;
    }
    private void weightText(LinearLayout parent, View v) { parent.addView(v,new LinearLayout.LayoutParams(0,WRAP,1)); }

    private ButtonRow chip(String label, boolean selected, View.OnClickListener action) {
        ButtonRow b=buttonRow(selected?ACCENT:SURFACE,selected?0:LINE,13,label,action);
        b.setGravity(Gravity.CENTER); b.setMinimumHeight(dp(48)); b.setPadding(dp(10),dp(8),dp(10),dp(8));
        TextView t=text(label,13,selected?ACCENT_INK:INK,bold);
        t.setGravity(Gravity.CENTER); b.addView(t,lp(WRAP,WRAP)); return b;
    }
    private void weightedChip(LinearLayout parent, ButtonRow btn, int margin) {
        LinearLayout.LayoutParams p=new LinearLayout.LayoutParams(0,WRAP,1);p.leftMargin=dp(margin);parent.addView(btn,p);
    }
    View create(List<Memory> items, boolean reminderOn, String reminderStatus,
                String search, boolean favoritesOnly, boolean oldest, int total, int pageIndex,
                View.OnClickListener addMemory, View.OnClickListener reminder,
                View.OnClickListener find, View.OnClickListener favoriteFilter,
                View.OnClickListener sort, View.OnClickListener reset,
                View.OnClickListener previous, View.OnClickListener next, View.OnClickListener web) {
        WindowCompat.setDecorFitsSystemWindows(context.getWindow(), false);
        WindowInsetsControllerCompat controller = WindowCompat.getInsetsController(context.getWindow(), context.getWindow().getDecorView());
        controller.setAppearanceLightStatusBars(false); controller.setAppearanceLightNavigationBars(false);
        context.getWindow().setStatusBarColor(Color.TRANSPARENT);
        context.getWindow().setNavigationBarColor(Color.TRANSPARENT);

        FrameLayout root = new FrameLayout(context); root.setBackgroundColor(BG);
        ScrollView scroll = new ScrollView(context); scroll.setFillViewport(true); scroll.setVerticalScrollBarEnabled(false);
        scroll.setClipToPadding(false); scroll.setBackgroundColor(BG);
        root.addView(scroll,new FrameLayout.LayoutParams(MATCH,MATCH));
        ViewCompat.setOnApplyWindowInsetsListener(root,(v,insets)->{
            Insets bars = insets.getInsets(WindowInsetsCompat.Type.systemBars() | WindowInsetsCompat.Type.displayCutout());
            scroll.setPadding(bars.left,bars.top,bars.right,bars.bottom);
            return insets;
        });
        LinearLayout page = col();
        GradientDrawable backdrop = new GradientDrawable(GradientDrawable.Orientation.TL_BR,new int[]{0xff18453b,0xff092d28,0xff082622});
        page.setBackground(backdrop);
        scroll.addView(page,new ScrollView.LayoutParams(MATCH,WRAP));

        // Hero: exact selected Moonlit Journal treatment, native vector landscape background.
        LinearLayout hero = col(); hero.setMinimumHeight(dp(229)); hero.setPadding(dp(22),dp(26),dp(22),dp(26));
        hero.setBackground(new MoonlitLandscape());
        LinearLayout brand = row(); iconWithGap(brand,R.drawable.moonlit_heart,GOLD,22,9);
        TextView wordmark = text("SAHEILAIDUM  ✦",12,GOLD,bold); wordmark.setLetterSpacing(.20f); brand.addView(wordmark,lp(WRAP,WRAP)); add(hero,brand,0);
        TextView heading = text("Offline\nmemories",40,INK,serif); heading.setLetterSpacing(-.026f); heading.setAccessibilityHeading(true);
        heading.setPadding(0,0,dp(80),0); add(hero,heading,35);
        TextView subtitle = text("Keep the little moments that feel like yours.",14,MUTED,null); subtitle.setPadding(0,0,dp(45),0); add(hero,subtitle,11);
        add(page,hero,0);

        LinearLayout content=col(); content.setPadding(dp(22),0,dp(22),dp(22)); add(page,content,0);
        LinearLayout privacy=row(); privacy.setGravity(Gravity.TOP);
        iconWithGap(privacy,R.drawable.moonlit_lock,GOLD,18,10);
        TextView disclosure=text("Only on this device. Memories are not synced or backed up. Uninstalling or losing this device can permanently lose them.",12,MUTED,null);
        android.text.SpannableString sp=new android.text.SpannableString(disclosure.getText());
        sp.setSpan(new android.text.style.StyleSpan(Typeface.BOLD),0,"Only on this device.".length(),0);
        sp.setSpan(new android.text.style.ForegroundColorSpan(INK),0,"Only on this device.".length(),0);
        disclosure.setText(sp); weightText(privacy,disclosure); add(content,privacy,16);

        ButtonRow addButton=buttonRow(ACCENT,0,18,"Add a memory",addMemory);
        addButton.setGravity(Gravity.CENTER); addButton.setMinimumHeight(dp(54)); addButton.setPadding(dp(14),dp(14),dp(14),dp(14));
        iconWithGap(addButton,R.drawable.moonlit_plus,ACCENT_INK,23,10);
        addButton.addView(text("Add a memory",16,ACCENT_INK,bold),lp(WRAP,WRAP)); add(content,addButton,17);

        ButtonRow roomButton=buttonRow(SURFACE,LINE,18,"Open native room preview",web);
        roomButton.setPadding(dp(14),dp(13),dp(14),dp(13)); iconWithGap(roomButton,R.drawable.moonlit_heart,GOLD,23,13);
        LinearLayout roomWords=col();
        add(roomWords,text("Our room",16,INK,bold),0);
        add(roomWords,text("Native drafts · Create or join",12,MUTED,null),4);
        weightText(roomButton,roomWords); roomButton.addView(icon(R.drawable.moonlit_chevron,MUTED,18)); add(content,roomButton,12);

        ButtonRow reminderButton=buttonRow(SURFACE,LINE,18,"Daily reminder: "+reminderStatus,reminder);
        reminderButton.setPadding(dp(14),dp(13),dp(14),dp(13)); iconWithGap(reminderButton,R.drawable.moonlit_bell,GOLD,22,13);
        LinearLayout reminderWords=col();
        add(reminderWords,text("Daily reminder",15,INK,bold),0);
        add(reminderWords,text(reminderOn?"Optional · may be delayed":"Optional · tap to set",12,MUTED,null),4);
        weightText(reminderButton,reminderWords);
        TextView t=text(reminderStatus,15,INK,bold); LinearLayout.LayoutParams tb=lp(WRAP,WRAP); tb.leftMargin=dp(7); tb.rightMargin=dp(8); reminderButton.addView(t,tb); reminderButton.addView(icon(R.drawable.moonlit_chevron,MUTED,15)); add(content,reminderButton,14);

        LinearLayout section=row(); TextView sectionTitle=text("Your library",25,INK,serif); sectionTitle.setAccessibilityHeading(true); weightText(section,sectionTitle);
        TextView count=text(total==1?"1 entry":total+" entries",12,MUTED,null);
        section.addView(count,lp(WRAP,WRAP)); add(content,section,24);
        ButtonRow searchButton=buttonRow(SURFACE,LINE,14,"Search memories",find);
        searchButton.setPadding(dp(13),dp(12),dp(13),dp(12));
        iconWithGap(searchButton,R.drawable.moonlit_search,GOLD,20,10);
        TextView searchLabel=text(search.isEmpty()?"Search your memories":search,14,search.isEmpty()?MUTED:INK,null);
        searchLabel.setSingleLine(true);searchLabel.setEllipsize(TextUtils.TruncateAt.END);weightText(searchButton,searchLabel);
        searchButton.addView(icon(R.drawable.moonlit_chevron,MUTED,16));add(content,searchButton,12);
        LinearLayout controls=row();
        weightedChip(controls,chip(favoritesOnly?"♥ Favorites":"Show favorites",favoritesOnly,favoriteFilter),0);
        weightedChip(controls,chip(oldest?"Oldest first":"Newest first",oldest,sort),8);
        add(content,controls,8);
        if(!search.isEmpty() || favoritesOnly) {
            ButtonRow clear=chip("Clear filters",false,reset);add(content,clear,8);
        }
        if(total>JournalStore.PAGE_SIZE) {
            LinearLayout pagination=row();
            ButtonRow prev=chip("Previous",false,previous), nxt=chip("Next",false,next);
            prev.setEnabled(pageIndex>0);prev.setAlpha(pageIndex>0?1f:.45f);
            nxt.setEnabled((pageIndex+1)*JournalStore.PAGE_SIZE<total);nxt.setAlpha(nxt.isEnabled()?1f:.45f);
            weightedChip(pagination,prev,0);
            TextView range=text((pageIndex*JournalStore.PAGE_SIZE+1)+"–"+Math.min(total,(pageIndex+1)*JournalStore.PAGE_SIZE),12,GOLD,bold);
            range.setGravity(Gravity.CENTER);weightText(pagination,range);
            weightedChip(pagination,nxt,0);add(content,pagination,9);
        }
        space(content,12);div(content);
        if (items.isEmpty()) {
            LinearLayout empty=col(); empty.setGravity(Gravity.CENTER); empty.setPadding(dp(16),dp(22),dp(16),dp(22));
            empty.setBackground(shape(0xff0e342e,LINE,18));
            ImageView book=icon(R.drawable.moonlit_book,GOLD,32); empty.addView(book,lp(dp(32),dp(32)));
            TextView no=text(!search.isEmpty()?"No matching memories":favoritesOnly?"No favorites yet":"No memories yet",18,INK,serif); no.setGravity(Gravity.CENTER); add(empty,no,9);
            TextView prompt=text(!search.isEmpty()?"Try another word or clear filters.":favoritesOnly?"Open any memory to add it to favorites.":"Start with a little moment worth keeping.",13,MUTED,null); prompt.setGravity(Gravity.CENTER); add(empty,prompt,5); add(content,empty,12);
        } else {
            for(int i=0;i<items.size();i++){
                Memory m=items.get(i); ButtonRow item=buttonRow(Color.TRANSPARENT,0,10,"Memory: "+m.title,m.open); item.setPadding(0,dp(13),0,dp(13));
                FrameLayout badge=new FrameLayout(context); badge.setBackground(shape(SURFACE,LINE,13)); LinearLayout.LayoutParams bp=lp(dp(43),dp(43)); bp.rightMargin=dp(12); item.addView(badge,bp);
                ImageView pict=icon(m.favorite?R.drawable.moonlit_heart:R.drawable.moonlit_book,GOLD,23); FrameLayout.LayoutParams ip=new FrameLayout.LayoutParams(dp(23),dp(23),Gravity.CENTER); badge.addView(pict,ip);
                LinearLayout words=col(); TextView name=text(m.title,15,INK,bold); name.setMaxLines(2); name.setEllipsize(TextUtils.TruncateAt.END); add(words,name,0);
                String preview=(m.favorite?"Favorite · ":"")+(m.day.isEmpty()?"":m.day+" · ")+m.story.replaceAll("\\s+"," ").trim();
                TextView summary=text(preview,12,MUTED,null); summary.setMaxLines(1); summary.setEllipsize(TextUtils.TruncateAt.END); add(words,summary,4); weightText(item,words);
                item.addView(icon(R.drawable.moonlit_chevron,MUTED,20)); add(content,item,0); if(i<items.size()-1)div(content);
            }
        }

        TextView foot=text("Your journal and practice room are stored separately on this device.",12,MUTED,null); foot.setGravity(Gravity.CENTER); add(content,foot,13);
        return root;
    }

    private static final class ButtonRow extends LinearLayout {
        ButtonRow(Context c){super(c);setOrientation(HORIZONTAL);}
        @Override public void onInitializeAccessibilityNodeInfo(AccessibilityNodeInfo info){super.onInitializeAccessibilityNodeInfo(info);info.setClassName("android.widget.Button");}
    }

    /** Decorative native landscape, intentionally contains no personal data or external images. */
    private static final class MoonlitLandscape extends Drawable {
        private final Paint paint=new Paint(Paint.ANTI_ALIAS_FLAG);
        @Override public void draw(Canvas canvas){
            Rect b=getBounds(); float w=b.width(),h=b.height(); if(w<=0||h<=0)return;
            canvas.save(); canvas.translate(b.left,b.top); canvas.scale(w/390f,h/229f);
            paint.setShader(new LinearGradient(0,0,390,229,new int[]{0xff133c37,0xff24544b,0xff10352e},null,Shader.TileMode.CLAMP));canvas.drawRect(0,0,390,229,paint);
            paint.setShader(new RadialGradient(314,94,119,new int[]{0x775c9185,0x004c766b},null,Shader.TileMode.CLAMP));canvas.drawRect(0,0,390,229,paint);
            paint.setShader(null); polygon(canvas,paint,0xff184840,new float[]{0,150,57,114,96,140,140,103,193,146,243,109,313,142,390,91,390,229,0,229});
            polygon(canvas,paint,0xff103a32,new float[]{0,168,45,176,103,145,152,170,220,140,284,178,348,129,390,153,390,229,0,229});
            polygon(canvas,paint,0xff092e27,new float[]{0,193,55,180,122,194,185,188,264,203,318,175,390,180,390,229,0,229});
            paint.setShader(new RadialGradient(306,111,61,new int[]{0x55d5f4df,0x00b1e4c9},null,Shader.TileMode.CLAMP));canvas.drawCircle(312,114,61,paint);
            paint.setShader(new RadialGradient(295,97,60,new int[]{0xffeeffff,0xffa9d6d0,0xff5a817a,0xff264e47},new float[]{0,.43f,.76f,1},Shader.TileMode.CLAMP));canvas.drawCircle(312,114,38,paint);
            paint.setShader(null); canvas.restore();
        }
        private static void polygon(Canvas c,Paint p,int color,float[] xy){p.setColor(color);Path path=new Path();path.moveTo(xy[0],xy[1]);for(int i=2;i<xy.length;i+=2)path.lineTo(xy[i],xy[i+1]);path.close();c.drawPath(path,p);}
        @Override public void setAlpha(int alpha){paint.setAlpha(alpha);}
        @Override public void setColorFilter(ColorFilter f){paint.setColorFilter(f);}
        @Override public int getOpacity(){return PixelFormat.OPAQUE;}
    }
}
