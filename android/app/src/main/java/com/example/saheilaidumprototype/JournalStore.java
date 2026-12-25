package com.example.saheilaidumprototype;

import android.content.ContentValues;
import android.content.Context;
import android.database.Cursor;
import android.database.sqlite.SQLiteDatabase;
import android.database.sqlite.SQLiteOpenHelper;
import java.util.ArrayList;
import java.util.List;

/** Local-only journal store. Bounded result pages; upgrade keeps every existing memory. */
final class JournalStore extends SQLiteOpenHelper {
    static final int PAGE_SIZE = 20;
    static final class Entry {
        final long id;
        final String title, story, day;
        final boolean favorite;
        Entry(long id, String title, String story, String day, boolean favorite) {
            this.id=id; this.title=title; this.story=story; this.day=day; this.favorite=favorite;
        }
    }
    static final class Page {
        final List<Entry> entries;
        final int total, page;
        Page(List<Entry> entries, int total, int page) { this.entries=entries; this.total=total; this.page=page; }
    }
    JournalStore(Context context) { this(context,"memories.db"); }
    JournalStore(Context context,String name) { super(context, name, null, 2); }
    @Override public void onCreate(SQLiteDatabase db) {
        db.execSQL("CREATE TABLE memories (_id INTEGER PRIMARY KEY AUTOINCREMENT, title TEXT NOT NULL, story TEXT NOT NULL, day TEXT NOT NULL, favorite INTEGER NOT NULL DEFAULT 0 CHECK(favorite IN (0,1)))");
        index(db);
    }
    private void index(SQLiteDatabase db) { db.execSQL("CREATE INDEX IF NOT EXISTS memories_favorite_id ON memories(favorite, _id)"); }
    @Override public void onUpgrade(SQLiteDatabase db, int oldVersion, int newVersion) {
        if(oldVersion == 1) {
            db.execSQL("ALTER TABLE memories ADD COLUMN favorite INTEGER NOT NULL DEFAULT 0 CHECK(favorite IN (0,1))");
            index(db);
        }
    }
    Page page(String search, boolean favorites, boolean oldest, int requestedPage) {
        SQLiteDatabase db=getReadableDatabase();
        String where = favorites ? "favorite=1" : "1=1";
        String[] args=null;
        if(!search.trim().isEmpty()) {
            // instr treats wildcard and punctuation literally; bound arguments cannot alter SQL.
            where += " AND (instr(lower(title), lower(?))>0 OR instr(lower(story), lower(?))>0 OR instr(lower(day), lower(?))>0)";
            args=new String[]{search.trim(), search.trim(), search.trim()};
        }
        int total;
        try(Cursor c=db.query("memories",new String[]{"COUNT(*)"},where,args,null,null,null)) {
            c.moveToFirst(); total=c.getInt(0);
        }
        int page=Math.max(0,Math.min(requestedPage,Math.max(0,(total-1)/PAGE_SIZE)));
        ArrayList<Entry> entries=new ArrayList<>();
        try(Cursor c=db.query("memories",new String[]{"_id","title","story","day","favorite"},where,args,null,null,
                oldest?"_id ASC":"_id DESC",PAGE_SIZE+" OFFSET "+(page*PAGE_SIZE))) {
            while(c.moveToNext()) entries.add(new Entry(c.getLong(0),c.getString(1),c.getString(2),c.getString(3),c.getInt(4)!=0));
        }
        return new Page(entries,total,page);
    }
    void save(long id, String title, String story, String day) {
        ContentValues v=new ContentValues();
        v.put("title",title);v.put("story",story);v.put("day",day);
        if(id<0) getWritableDatabase().insertOrThrow("memories",null,v);
        else getWritableDatabase().update("memories",v,"_id=?",new String[]{Long.toString(id)});
    }
    void setFavorite(long id, boolean favorite) {
        ContentValues v=new ContentValues();v.put("favorite",favorite?1:0);
        getWritableDatabase().update("memories",v,"_id=?",new String[]{Long.toString(id)});
    }
    void delete(long id) { getWritableDatabase().delete("memories","_id=?",new String[]{Long.toString(id)}); }
}
