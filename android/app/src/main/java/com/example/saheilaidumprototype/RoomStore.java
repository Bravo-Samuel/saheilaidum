package com.example.saheilaidumprototype;

import android.content.ContentValues;
import android.content.Context;
import android.database.Cursor;
import android.database.sqlite.SQLiteDatabase;
import android.database.sqlite.SQLiteOpenHelper;
import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.Date;
import java.util.Locale;
import java.util.TimeZone;

/** Deliberately local practice store: no network, partner data, send queue, or credentials. */
final class RoomStore extends SQLiteOpenHelper {
    static final String[] KINDS={"question","note","letter","date","countdown","bucket"};
    static final int PAGE_SIZE=20;
    static final class Card {
        final long id; final String kind,title,body,day; final boolean done;
        Card(long i,String k,String t,String b,String d,boolean x){id=i;kind=k;title=t;body=b;day=d;done=x;}
    }
    static final class Page {
        final ArrayList<Card> cards; final int page,total;
        Page(ArrayList<Card> c,int p,int t){cards=c;page=p;total=t;}
    }
    RoomStore(Context c){this(c,"room_practice.db");}
    RoomStore(Context c,String name){super(c,name,null,1);}
    @Override public void onCreate(SQLiteDatabase db){
        db.execSQL("CREATE TABLE cards (_id INTEGER PRIMARY KEY AUTOINCREMENT, kind TEXT NOT NULL, title TEXT NOT NULL, body TEXT NOT NULL, day TEXT NOT NULL, done INTEGER NOT NULL DEFAULT 0 CHECK(done IN (0,1)))");
        db.execSQL("CREATE INDEX kind_id ON cards(kind,_id)");
        db.execSQL("CREATE UNIQUE INDEX question_day ON cards(day) WHERE kind='question'");
    }
    @Override public void onUpgrade(SQLiteDatabase db,int a,int b){throw new IllegalStateException("Unsupported room schema change");}
    static boolean validKind(String k){for(String s:KINDS)if(s.equals(k))return true;return false;}
    static String today(){return new SimpleDateFormat("yyyy-MM-dd",Locale.US).format(new Date());}
    private static Date parseDay(String s){
        if(s==null || !s.matches("\\d{4}-\\d{2}-\\d{2}"))return null;
        try{SimpleDateFormat f=new SimpleDateFormat("yyyy-MM-dd",Locale.US);f.setLenient(false);f.setTimeZone(TimeZone.getTimeZone("UTC"));return f.parse(s);}catch(Exception e){return null;}
    }
    static boolean validDay(String s){return parseDay(s)!=null;}
    static long daysUntil(String d,String today){
        Date target=parseDay(d), now=parseDay(today);
        if(target==null||now==null)throw new IllegalArgumentException("Invalid date");
        return (target.getTime()-now.getTime())/86400000L;
    }
    static int questionIndex(String day,int count){
        Date d=parseDay(day); if(d==null||count<1)throw new IllegalArgumentException("Invalid day");
        return (int)Math.floorMod(d.getTime()/86400000L,count);
    }
    private static Card read(Cursor c){return new Card(c.getLong(0),c.getString(1),c.getString(2),c.getString(3),c.getString(4),c.getInt(5)!=0);}
    private final String[] cols={"_id","kind","title","body","day","done"};
    Card daily(String day){
        try(Cursor c=getReadableDatabase().query("cards",cols,"kind=? AND day=?",new String[]{"question",day},null,null,null)){
            return c.moveToFirst()?read(c):null;
        }
    }
    Page page(String kind,int requested){
        if(!validKind(kind))throw new IllegalArgumentException("Invalid kind");
        SQLiteDatabase db=getReadableDatabase();int total;
        try(Cursor c=db.rawQuery("SELECT COUNT(*) FROM cards WHERE kind=?",new String[]{kind})){c.moveToFirst();total=c.getInt(0);}
        int p=Math.max(0,Math.min(requested,Math.max(0,(total-1)/PAGE_SIZE)));ArrayList<Card> cards=new ArrayList<>();
        try(Cursor c=db.query("cards",cols,"kind=?",new String[]{kind},null,null,"_id DESC",PAGE_SIZE+" OFFSET "+(p*PAGE_SIZE))){
            while(c.moveToNext())cards.add(read(c));
        }
        return new Page(cards,p,total);
    }
    long save(long id,String kind,String title,String body,String day){
        if(!validKind(kind)||title==null||title.trim().isEmpty()||title.length()>100||body==null||body.length()>4000||day==null)
            throw new IllegalArgumentException("Invalid entry");
        if(("question".equals(kind)||"countdown".equals(kind)||"date".equals(kind))&&!validDay(day))throw new IllegalArgumentException("Invalid date");
        if("question".equals(kind)&&body.trim().isEmpty())throw new IllegalArgumentException("Answer required");
        ContentValues v=new ContentValues();v.put("kind",kind);v.put("title",title.trim());v.put("body",body.trim());v.put("day",day);
        SQLiteDatabase db=getWritableDatabase();
        if("question".equals(kind)){
            Card old=daily(day); if(old!=null)id=old.id;
        }
        if(id<0)return db.insertOrThrow("cards",null,v);
        if(db.update("cards",v,"_id=? AND kind=?",new String[]{Long.toString(id),kind})!=1)
            throw new IllegalStateException("Card not found");
        return id;
    }
    void toggle(Card c){
        if(!"bucket".equals(c.kind))throw new IllegalArgumentException("Not a bucket item");
        ContentValues v=new ContentValues();v.put("done",c.done?0:1);
        getWritableDatabase().update("cards",v,"_id=? AND kind=?",new String[]{Long.toString(c.id),"bucket"});
    }
    void delete(Card c){getWritableDatabase().delete("cards","_id=? AND kind=?",new String[]{Long.toString(c.id),c.kind});}
}
