package com.example.saheilaidumprototype;

import android.Manifest;
import android.app.*;
import android.content.*;
import android.content.pm.PackageManager;
import android.database.Cursor;
import android.database.sqlite.*;
import android.net.Uri;
import android.os.*;
import android.view.View;
import android.widget.*;
import androidx.appcompat.app.AppCompatActivity;
import java.util.ArrayList;
import java.util.Calendar;
import java.util.Locale;

public class MainActivity extends AppCompatActivity {
    private JournalStore db;
    private String search = "";
    private boolean favoritesOnly = false, oldestFirst = false;
    private int pageIndex = 0;
    private static final String PREFS = "reminders";
    private static final int NOTIFY_REQUEST = 10;

    @Override public void onCreate(Bundle state) {
        androidx.appcompat.app.AppCompatDelegate.setDefaultNightMode(androidx.appcompat.app.AppCompatDelegate.MODE_NIGHT_YES);
        super.onCreate(state);
        db = new JournalStore(this);
        if (Build.VERSION.SDK_INT >= 33 && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
            getSharedPreferences(PREFS, MODE_PRIVATE).edit().putBoolean("enabled", false).apply();
            scheduleReminder(this);
        }
        if (state != null) {
            favoritesOnly=state.getBoolean("favorites");
            oldestFirst=state.getBoolean("oldest");
        }
        showHome();
        if (state == null && !getSharedPreferences("welcome", MODE_PRIVATE).getBoolean("seen", false)) {
            startActivity(new Intent(this,OnboardingActivity.class));
        }
    }

    @Override protected void onSaveInstanceState(Bundle state) {
        super.onSaveInstanceState(state);
        // Do not save the search text into Android's persisted activity state.
        state.putBoolean("favorites", favoritesOnly);
        state.putBoolean("oldest", oldestFirst);
    }

    private int dp(int n) {
        return (int) (n * getResources().getDisplayMetrics().density + 0.5f);
    }

    private TextView label(String value, int size) {
        TextView t = new TextView(this);
        t.setText(value);
        t.setTextSize(size);
        t.setPadding(0, dp(8), 0, dp(8));
        return t;
    }

    private Button button(String value, View.OnClickListener action) {
        Button b = new Button(this);
        b.setText(value);
        b.setAllCaps(false);
        b.setTextSize(15);
        b.setTextColor(MoonlitHome.INK);
        b.setMinHeight(dp(48));
        b.setPadding(dp(12),dp(9),dp(12),dp(9));
        b.setOnClickListener(action);
        return b;
    }

    private void showHome() {
        SharedPreferences prefs = getSharedPreferences(PREFS, MODE_PRIVATE);
        boolean enabled = prefs.getBoolean("enabled", false);
        String status = enabled
                ? MoonlitHome.formatTime(prefs.getInt("hour", 20), prefs.getInt("minute", 0))
                : "Off";
        JournalStore.Page result = db.page(search, favoritesOnly, oldestFirst, pageIndex);
        pageIndex = result.page;
        ArrayList<MoonlitHome.Memory> memories = new ArrayList<>();
        for (JournalStore.Entry entry : result.entries) {
            memories.add(new MoonlitHome.Memory(entry.title, entry.story, entry.day, entry.favorite,
                    v -> openMemory(entry)));
        }
        setContentView(new MoonlitHome(this).create(memories, enabled, status,
                search, favoritesOnly, oldestFirst, result.total, pageIndex,
                v -> editMemory(-1, "", "", ""),
                v -> reminderMenu(),
                v -> searchMenu(),
                v -> { favoritesOnly = !favoritesOnly; pageIndex = 0; showHome(); },
                v -> { oldestFirst = !oldestFirst; pageIndex = 0; showHome(); },
                v -> { search = ""; favoritesOnly = false; pageIndex = 0; showHome(); },
                v -> { pageIndex--; showHome(); },
                v -> { pageIndex++; showHome(); },
                v -> startActivity(new Intent(this,RoomActivity.class))));
    }

    private void searchMenu() {
        EditText query = new EditText(this);
        query.setSingleLine(true);
        query.setHint("Search title, story or date");
        query.setText(search);
        query.setSelectAllOnFocus(true);
        LinearLayout form = new LinearLayout(this);
        form.setPadding(dp(20),dp(8),dp(20),0);
        form.addView(query,new LinearLayout.LayoutParams(-1,-2));
        AlertDialog.Builder builder = new AlertDialog.Builder(this).setTitle("Search memories").setView(form)
                .setPositiveButton("Search", (d,w) -> { search = query.getText().toString().trim(); pageIndex = 0; showHome(); })
                .setNegativeButton("Cancel",null);
        if (!search.isEmpty()) builder.setNeutralButton("Clear",(d,w)->{search="";pageIndex=0;showHome();});
        showMoonlitDialog(builder);
    }

    private void tintDialogButtons(AlertDialog dialog) {
        Button positive = dialog.getButton(AlertDialog.BUTTON_POSITIVE);
        Button negative = dialog.getButton(AlertDialog.BUTTON_NEGATIVE);
        Button neutral = dialog.getButton(AlertDialog.BUTTON_NEUTRAL);
        if (positive != null) positive.setTextColor(MoonlitHome.ACCENT);
        if (negative != null) negative.setTextColor(MoonlitHome.MUTED);
        if (neutral != null) neutral.setTextColor(MoonlitHome.GOLD);
    }

    private void showMoonlitDialog(AlertDialog.Builder builder) {
        AlertDialog dialog = builder.create();
        dialog.show();
        tintDialogButtons(dialog);
    }

    private void openMemory(JournalStore.Entry entry) {
        String body = (entry.day.isEmpty() ? "" : entry.day + "\n\n") + entry.story;
        LinearLayout detail = new LinearLayout(this);
        detail.setOrientation(LinearLayout.VERTICAL);
        detail.setPadding(dp(20),dp(8),dp(20),dp(8));
        ScrollView scroll=new ScrollView(this) {
            @Override protected void onMeasure(int w,int h) {
                super.onMeasure(w,View.MeasureSpec.makeMeasureSpec(dp(200),View.MeasureSpec.AT_MOST));
            }
        };
        TextView story=label(body,16);
        story.setTextColor(MoonlitHome.INK);
        scroll.addView(story);
        detail.addView(scroll,new LinearLayout.LayoutParams(-1,-2));
        Button favorite=button(entry.favorite?"Remove from favorites":"Add to favorites",null);
        Button edit=button("Edit",null);
        Button delete=button("Delete",null);
        styleAction(favorite,true,false);styleAction(edit,false,false);styleAction(delete,false,true);
        for(Button action : new Button[]{favorite,edit,delete}) {
            LinearLayout.LayoutParams params=new LinearLayout.LayoutParams(-1,-2); params.topMargin=dp(8);detail.addView(action,params);
        }
        AlertDialog dialog=new AlertDialog.Builder(this).setTitle(entry.title).setView(detail)
                .setNegativeButton("Close",null).create();
        favorite.setOnClickListener(v->{db.setFavorite(entry.id,!entry.favorite);dialog.dismiss();showHome();});
        edit.setOnClickListener(v->{dialog.dismiss();editMemory(entry.id,entry.title,entry.story,entry.day);});
        delete.setOnClickListener(v->{dialog.dismiss();confirmDelete(entry.id);});
        dialog.show();tintDialogButtons(dialog);
        dialog.getWindow().setLayout(-1,-2);
    }

    private void styleAction(Button button, boolean primary, boolean destructive) {
        android.graphics.drawable.GradientDrawable bg=new android.graphics.drawable.GradientDrawable();
        bg.setColor(primary?MoonlitHome.ACCENT:MoonlitHome.SURFACE);
        bg.setCornerRadius(dp(13));bg.setStroke(dp(1),primary?MoonlitHome.ACCENT:MoonlitHome.LINE);
        button.setTextColor(primary?MoonlitHome.ACCENT_INK:destructive?0xffffc5bb:MoonlitHome.INK);
        button.setBackgroundTintList(null);
        button.setBackground(new android.graphics.drawable.RippleDrawable(
                android.content.res.ColorStateList.valueOf(0x33ffffff),bg,null));
        button.setStateListAnimator(null);
    }

    private void confirmDelete(long id) {
        showMoonlitDialog(new AlertDialog.Builder(this).setTitle("Delete this memory?")
                .setMessage("This removes it from this device.")
                .setPositiveButton("Delete", (d, w) -> {
                    db.delete(id);
                    showHome();
                }).setNegativeButton("Cancel", null));
    }

    private void editMemory(long id, String title, String story, String day) {
        LinearLayout form = new LinearLayout(this);
        form.setOrientation(LinearLayout.VERTICAL);
        form.setPadding(dp(20), dp(8), dp(20), 0);
        EditText titleInput = new EditText(this);
        titleInput.setHint("Title");
        titleInput.setSingleLine(true);
        titleInput.setText(title);
        titleInput.setTextColor(MoonlitHome.INK);
        titleInput.setHintTextColor(MoonlitHome.MUTED);
        form.addView(titleInput);
        EditText dayInput = new EditText(this);
        dayInput.setHint("Date (optional)");
        dayInput.setSingleLine(true);
        dayInput.setText(day);
        dayInput.setTextColor(MoonlitHome.INK);
        dayInput.setHintTextColor(MoonlitHome.MUTED);
        form.addView(dayInput);
        EditText storyInput = new EditText(this);
        storyInput.setHint("Your memory");
        storyInput.setInputType(android.text.InputType.TYPE_CLASS_TEXT | android.text.InputType.TYPE_TEXT_FLAG_MULTI_LINE | android.text.InputType.TYPE_TEXT_FLAG_CAP_SENTENCES);
        storyInput.setMinLines(4);
        storyInput.setText(story);
        storyInput.setTextColor(MoonlitHome.INK);
        storyInput.setHintTextColor(MoonlitHome.MUTED);
        form.addView(storyInput);
        AlertDialog dialog = new AlertDialog.Builder(this).setTitle(id < 0 ? "Add a memory" : "Edit memory")
                .setView(form).setPositiveButton("Save", null).setNegativeButton("Cancel", null).create();
        dialog.setOnShowListener(ignored -> dialog.getButton(AlertDialog.BUTTON_POSITIVE).setOnClickListener(v -> {
            String newTitle = titleInput.getText().toString().trim();
            String newStory = storyInput.getText().toString().trim();
            String newDay = dayInput.getText().toString().trim();
            if (newTitle.isEmpty()) { titleInput.requestFocus(); titleInput.setError("Enter a title"); return; }
            if (newStory.isEmpty()) { storyInput.requestFocus(); storyInput.setError("Enter a memory"); return; }
            db.save(id, newTitle, newStory, newDay);
            if (id < 0) { search = ""; favoritesOnly = false; oldestFirst = false; pageIndex = 0; }
            dialog.dismiss();
            showHome();
        }));
        dialog.show();
        tintDialogButtons(dialog);
    }

    private void reminderMenu() {
        SharedPreferences p = getSharedPreferences(PREFS, MODE_PRIVATE);
        if (!p.getBoolean("enabled", false)) {
            showMoonlitDialog(new AlertDialog.Builder(this).setTitle("Daily reminder")
                    .setMessage("Turn on an optional daily reminder? Android may deliver it later than the selected time.")
                    .setPositiveButton("Choose time", (d, w) -> chooseReminderTime())
                    .setNegativeButton("Cancel", null));
        } else {
            showMoonlitDialog(new AlertDialog.Builder(this).setTitle("Daily reminder")
                    .setMessage("Change the time or turn reminders off.")
                    .setPositiveButton("Change time", (d, w) -> chooseReminderTime())
                    .setNeutralButton("Turn off", (d, w) -> {
                        p.edit().putBoolean("enabled", false).apply();
                        scheduleReminder(this);
                        showHome();
                    }).setNegativeButton("Close", null));
        }
    }

    private void chooseReminderTime() {
        SharedPreferences p = getSharedPreferences(PREFS, MODE_PRIVATE);
        TimePickerDialog picker = new TimePickerDialog(this, (view, hour, minute) -> {
            p.edit().putInt("hour", hour).putInt("minute", minute).apply();
            if (Build.VERSION.SDK_INT >= 33 && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
                requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS}, NOTIFY_REQUEST);
            } else {
                setReminderEnabled();
            }
        }, p.getInt("hour", 20), p.getInt("minute", 0), true);
        picker.show();
        tintDialogButtons(picker);
    }

    private void setReminderEnabled() {
        getSharedPreferences(PREFS, MODE_PRIVATE).edit().putBoolean("enabled", true).apply();
        scheduleReminder(this);
        showHome();
    }

    @Override public void onRequestPermissionsResult(int requestCode, String[] permissions, int[] results) {
        super.onRequestPermissionsResult(requestCode, permissions, results);
        if (requestCode == NOTIFY_REQUEST) {
            if (results.length > 0 && results[0] == PackageManager.PERMISSION_GRANTED) setReminderEnabled();
            else {
                getSharedPreferences(PREFS, MODE_PRIVATE).edit().putBoolean("enabled", false).apply();
                scheduleReminder(this);
                Toast.makeText(this, "Notifications were not enabled", Toast.LENGTH_LONG).show();
                showHome();
            }
        }
    }

    private static void scheduleReminder(Context context) {
        SharedPreferences p = context.getSharedPreferences(PREFS, MODE_PRIVATE);
        Intent intent = new Intent(context, ReminderReceiver.class);
        PendingIntent pending = PendingIntent.getBroadcast(context, 1, intent, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        AlarmManager alarm = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
        alarm.cancel(pending);
        if (!p.getBoolean("enabled", false)) return;
        Calendar next = Calendar.getInstance();
        next.set(Calendar.HOUR_OF_DAY, p.getInt("hour", 20));
        next.set(Calendar.MINUTE, p.getInt("minute", 0));
        next.set(Calendar.SECOND, 0);
        next.set(Calendar.MILLISECOND, 0);
        if (next.getTimeInMillis() <= System.currentTimeMillis()) next.add(Calendar.DAY_OF_YEAR, 1);
        alarm.setWindow(AlarmManager.RTC_WAKEUP, next.getTimeInMillis(), 15 * 60 * 1000L, pending);
    }

    public static class ReminderReceiver extends BroadcastReceiver {
        @Override public void onReceive(Context context, Intent intent) {
            if (!context.getSharedPreferences(PREFS, MODE_PRIVATE).getBoolean("enabled", false)) return;
            scheduleReminder(context);
            if (Build.VERSION.SDK_INT >= 33 && context.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) return;
            NotificationManager manager = (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
            if (Build.VERSION.SDK_INT >= 26) {
                manager.createNotificationChannel(new NotificationChannel("daily", "Daily reminders", NotificationManager.IMPORTANCE_DEFAULT));
            }
            Intent open = new Intent(context, MainActivity.class);
            open.addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP);
            PendingIntent content = PendingIntent.getActivity(context, 2, open, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
            Notification.Builder builder = Build.VERSION.SDK_INT >= 26 ? new Notification.Builder(context, "daily") : new Notification.Builder(context);
            builder.setSmallIcon(android.R.drawable.ic_dialog_info).setContentTitle("Saheilaidum")
                    .setContentText("A moment for your memories").setContentIntent(content).setAutoCancel(true);
            manager.notify(1, builder.build());
        }
    }

    public static class BootReceiver extends BroadcastReceiver {
        @Override public void onReceive(Context context, Intent intent) {
            String action = intent.getAction();
            if (Intent.ACTION_BOOT_COMPLETED.equals(action) || Intent.ACTION_TIME_CHANGED.equals(action) || Intent.ACTION_TIMEZONE_CHANGED.equals(action)) scheduleReminder(context);
        }
    }

    @Override protected void onDestroy() {
        db.close();
        super.onDestroy();
    }
}
