package com.example.saheilaidumprototype;
import android.content.Context;
import androidx.test.ext.junit.runners.AndroidJUnit4;
import androidx.test.platform.app.InstrumentationRegistry;
import org.junit.*;
import org.junit.runner.RunWith;
import static org.junit.Assert.*;
@RunWith(AndroidJUnit4.class)
public class RoomStoreTest {
    private Context c;private RoomStore s;private final String db="room-practice-test.db";
    @Before public void setup(){c=InstrumentationRegistry.getInstrumentation().getTargetContext();c.deleteDatabase(db);s=new RoomStore(c,db);}
    @After public void teardown(){s.close();c.deleteDatabase(db);}
    @Test public void distinctFeatureStorageAndPersistence(){
        for(String k:RoomStore.KINDS)s.save(-1,k,"Sample "+k,"Sample details","2026-12-25");
        s.close();s=new RoomStore(c,db);
        for(String k:RoomStore.KINDS){RoomStore.Page p=s.page(k,0);assertEquals(1,p.total);assertEquals("Sample "+k,p.cards.get(0).title);assertEquals(k,p.cards.get(0).kind);}
    }
    @Test public void dailyOneAnswerPerDay(){
        long i=s.save(-1,"question","Prompt","First","2026-12-25");
        assertEquals(i,s.save(-1,"question","Prompt","Updated","2026-12-25"));
        s.save(-1,"question","Another prompt","New day","2026-12-26");
        assertEquals(2,s.page("question",0).total);assertEquals("Updated",s.daily("2026-12-25").body);
        assertEquals(1,RoomStore.daysUntil("2026-12-26","2026-12-25"));assertEquals(-1,RoomStore.daysUntil("2026-12-24","2026-12-25"));
        assertFalse(RoomStore.validDay("2026-02-29"));assertTrue(RoomStore.validDay("2028-02-29"));assertFalse(RoomStore.validDay("2026-1-2"));
    }
    @Test public void bucketToggleEditDeleteAndPages(){
        for(int i=1;i<=45;i++)s.save(-1,"bucket","Wish "+i,"","2026-12-25");
        assertEquals(20,s.page("bucket",0).cards.size());
        assertEquals(5,s.page("bucket",9).cards.size());
        RoomStore.Card item=s.page("bucket",0).cards.get(0);s.toggle(item);assertTrue(s.page("bucket",0).cards.get(0).done);
        s.save(item.id,"bucket","Edited wish","Details",item.day);RoomStore.Card edited=s.page("bucket",0).cards.get(0);assertTrue(edited.done);assertEquals("Edited wish",edited.title);
        s.delete(edited);assertEquals(44,s.page("bucket",0).total);
    }
    @Test public void rejectsInvalidInputs(){
        try{s.save(-1,"fake","x","y","2026-12-25");fail();}catch(IllegalArgumentException expected){}
        try{s.save(-1,"date","Plan","","2026-99-25");fail();}catch(IllegalArgumentException expected){}
        try{s.save(-1,"question","Prompt","","2026-12-25");fail();}catch(IllegalArgumentException expected){}
        assertEquals(0,s.page("date",0).total);
    }
}
