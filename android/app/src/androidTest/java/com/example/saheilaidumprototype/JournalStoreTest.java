package com.example.saheilaidumprototype;

import android.content.Context;
import android.database.sqlite.SQLiteDatabase;
import androidx.test.ext.junit.runners.AndroidJUnit4;
import androidx.test.platform.app.InstrumentationRegistry;
import org.junit.*;
import org.junit.runner.RunWith;
import static org.junit.Assert.*;

@RunWith(AndroidJUnit4.class)
public class JournalStoreTest {
    private Context context;
    private JournalStore store;
    private static final String DB="test-journal-v3.db";
    @Before public void setUp() {
        context=InstrumentationRegistry.getInstrumentation().getTargetContext();
        context.deleteDatabase(DB);
        store=new JournalStore(context,DB);
    }
    @After public void tearDown() { store.close(); context.deleteDatabase(DB); }
    @Test public void paginationAndSort() {
        for (int i=1;i<=53;i++) store.save(-1,"Memory "+i,"Story","2026");
        JournalStore.Page first=store.page("",false,false,0);
        assertEquals(53,first.total);assertEquals(20,first.entries.size());
        assertEquals("Memory 53",first.entries.get(0).title);
        JournalStore.Page last=store.page("",false,false,999);
        assertEquals(2,last.page);assertEquals(13,last.entries.size());
        assertEquals("Memory 1",last.entries.get(12).title);
        assertEquals("Memory 1",store.page("",false,true,0).entries.get(0).title);
    }
    @Test public void searchAndFavorites() {
        store.save(-1,"A 100% memory","A rainy evening","2026-12-25");
        store.save(-1,"Another","Morning tea","2026-12-24");
        assertEquals(1,store.page("%",false,false,0).total);
        assertEquals(1,store.page("RAINY",false,false,0).total);
        assertEquals(1,store.page("12-25",false,false,0).total);
        assertEquals(0,store.page("x' OR 1=1 --",false,false,0).total);
        JournalStore.Entry e=store.page("rainy",false,false,0).entries.get(0);
        store.setFavorite(e.id,true);assertEquals(1,store.page("",true,false,0).total);
        store.save(e.id,"Renamed",e.story,e.day);assertTrue(store.page("Renamed",false,false,0).entries.get(0).favorite);
        store.close();store=new JournalStore(context,DB);
        assertEquals(1,store.page("",true,false,0).total);
        store.setFavorite(e.id,false);assertEquals(0,store.page("",true,false,0).total);
        store.delete(e.id);assertEquals(1,store.page("",false,false,0).total);
    }
    @Test public void preservesV1SchemaOnUpgrade() {
        store.close();
        SQLiteDatabase old=context.openOrCreateDatabase(DB,Context.MODE_PRIVATE,null);
        old.execSQL("CREATE TABLE memories (_id INTEGER PRIMARY KEY AUTOINCREMENT, title TEXT NOT NULL, story TEXT NOT NULL, day TEXT NOT NULL)");
        old.execSQL("INSERT INTO memories(title,story,day) VALUES('Original','Original story','Original date')");
        old.setVersion(1);old.close();
        store=new JournalStore(context,DB);
        JournalStore.Entry e=store.page("",false,false,0).entries.get(0);
        assertEquals("Original",e.title);assertEquals("Original story",e.story);assertEquals("Original date",e.day);assertFalse(e.favorite);
        store.setFavorite(e.id,true);assertEquals(1,store.page("",true,false,0).total);
    }
}
