package com.example.saheilaidumprototype;

import android.app.UiAutomation;
import android.os.Bundle;
import android.view.accessibility.AccessibilityNodeInfo;
import androidx.test.core.app.ActivityScenario;
import androidx.test.ext.junit.runners.AndroidJUnit4;
import androidx.test.platform.app.InstrumentationRegistry;
import org.junit.Test;
import org.junit.runner.RunWith;
import static org.junit.Assert.*;

/** Accessibility-driven instrumentation; avoids Espresso input reflection on API 37. */
@RunWith(AndroidJUnit4.class)
public class V8UiTest {
    private final UiAutomation ui=InstrumentationRegistry.getInstrumentation().getUiAutomation();
    private AccessibilityNodeInfo find(AccessibilityNodeInfo n,String value,boolean desc){
        if(n==null)return null;
        CharSequence v=desc?n.getContentDescription():n.getText();
        if(v!=null && v.toString().equalsIgnoreCase(value) && n.isVisibleToUser())return n;
        for(int i=0;i<n.getChildCount();i++){AccessibilityNodeInfo found=find(n.getChild(i),value,desc);if(found!=null)return found;}
        return null;
    }
    private AccessibilityNodeInfo scrollable(AccessibilityNodeInfo n){
        if(n==null)return null;
        if(n.isScrollable())return n;
        for(int i=0;i<n.getChildCount();i++){AccessibilityNodeInfo x=scrollable(n.getChild(i));if(x!=null)return x;}
        return null;
    }
    private AccessibilityNodeInfo waitNode(String value,boolean desc){
        for(int i=0;i<60;i++){
            AccessibilityNodeInfo n=find(ui.getRootInActiveWindow(),value,desc);
            if(n!=null)return n;
            if(i==12||i==24||i==36){AccessibilityNodeInfo sc=scrollable(ui.getRootInActiveWindow());if(sc!=null)sc.performAction(AccessibilityNodeInfo.ACTION_SCROLL_FORWARD);}
            android.os.SystemClock.sleep(100);
        }
        throw new AssertionError("Visible element not found: "+value);
    }
    private void visible(String t){assertNotNull(waitNode(t,false));}
    private void click(String t,boolean desc){
        AccessibilityNodeInfo n=waitNode(t,desc);
        for(int i=0;i<5&&n!=null;i++,n=n.getParent()){
            if(n.isClickable()&&n.performAction(AccessibilityNodeInfo.ACTION_CLICK)){android.os.SystemClock.sleep(250);return;}
        }
        throw new AssertionError("Cannot click "+t);
    }
    private void click(String t){click(t,false);}
    private void tile(String t){click(t,true);}
    private void write(String hint,String value){
        AccessibilityNodeInfo n=waitNode(hint,false);
        assertTrue("Editable field: "+hint,n.isEditable());
        Bundle b=new Bundle();b.putCharSequence(AccessibilityNodeInfo.ACTION_ARGUMENT_SET_TEXT_CHARSEQUENCE,value);
        assertTrue("Set text: "+hint,n.performAction(AccessibilityNodeInfo.ACTION_SET_TEXT,b));
        android.os.SystemClock.sleep(150);
    }
    private void snap(String name)throws Exception{
        android.graphics.Bitmap b=ui.takeScreenshot();assertNotNull(b);
        java.io.File dir=InstrumentationRegistry.getInstrumentation().getTargetContext().getExternalFilesDir(null);
        try(java.io.FileOutputStream out=new java.io.FileOutputStream(new java.io.File(dir,name+".png"))){assertTrue(b.compress(android.graphics.Bitmap.CompressFormat.PNG,100,out));}
        b.recycle();
    }
    @Test public void originalStylePreview() throws Exception{
        // This app ID is an isolated synthetic preview. Reset only its sample preferences.
        InstrumentationRegistry.getInstrumentation().getTargetContext().getSharedPreferences("v8_preview",android.content.Context.MODE_PRIVATE).edit().clear().commit();
        try(ActivityScenario<CloudPilotActivity> sc=ActivityScenario.launch(CloudPilotActivity.class)){
            visible("A little closer.");snap("v8-01-nickname");write("Your nickname","Sample");click("Continue");visible("Meet them here.");visible("Create room");snap("v8-02-create-join");
            assertFalse(CloudPilotClient.enabled());assertNull(find(ui.getRootInActiveWindow(),"Activate test device",false));
            write("Demo room code","WRONG");click("Join room");visible("Use MUNA-2468 for the offline demo.");
            click("Create room");visible("Hello, Sample.");visible("OFFLINE DEMO · LOCAL SAMPLES");snap("v8-03-home");
            click("Answer");click("A kind word");visible("A kind word · sample saved locally");
            tile("Together");visible("Daily challenge");snap("v8-04-together");click("Memories");visible("A little memory");click("Try sample");visible("Sample saved");click("Letters");visible("Open when…");click("Plans");visible("A date idea");
            tile("Chat");click("Send sample message");visible("Simulated reply · not delivered");snap("v8-05-chat");
            tile("Notes");click("Add sample note");click("Pin note");visible("PINNED SAMPLE NOTE");snap("v8-06-notes");
        }
        try(ActivityScenario<CloudPilotActivity> sc=ActivityScenario.launch(CloudPilotActivity.class)){
            visible("Hello, Sample.");visible("A kind word · sample saved locally");tile("Together");click("Memories");visible("Sample saved");tile("Chat");visible("Simulated reply · not delivered");tile("Notes");visible("PINNED SAMPLE NOTE");
            tile("Room settings");click("Leave demo room");click("Leave");visible("Meet them here.");write("Demo room code","MUNA-2468");click("Join room");visible("OFFLINE DEMO · LOCAL SAMPLES");tile("Notes");visible("No notes yet.");
        }
    }
}
