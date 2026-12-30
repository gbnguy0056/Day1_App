package app.day1page;

import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;
import java.text.SimpleDateFormat;
import java.util.Locale;
import org.json.JSONArray;
import org.json.JSONObject;

/** The page works out the next two weeks of reminders and hands them over; one alarm at a time is set, for the next one due. */
final class Reminders {
    static final String FIRE = "app.day1page.FIRE";
    private static final long LATE = 2 * 3_600_000L;

    private Reminders() { }

    private static SharedPreferences prefs(Context c) {
        return c.getSharedPreferences("reminders", Context.MODE_PRIVATE);
    }

    static void channels(Context c) {
        NotificationManager m = c.getSystemService(NotificationManager.class);
        String[][] all = {{"blocks", "What's next in your day"}, {"daily", "Habits and the nightly log"}, {"due", "Bills, deadlines and people"}, {"backup", "Backup problems"}};
        for (String[] x : all) {
            NotificationChannel ch = new NotificationChannel(x[0], x[1], NotificationManager.IMPORTANCE_DEFAULT);
            ch.setLockscreenVisibility(Notification.VISIBILITY_PRIVATE);
            m.createNotificationChannel(ch);
        }
    }

    static synchronized void set(Context c, String json) {
        try { new JSONArray(json); } catch (Exception e) { return; }
        prefs(c).edit().putString("list", json).commit();
        next(c);
    }

    private static long time(String at) throws Exception {
        return new SimpleDateFormat("yyyy-MM-dd'T'HH:mm", Locale.US).parse(at).getTime(); // local time, so it follows the phone's time zone
    }

    /** Sets the alarm for the next reminder that hasn't been shown. */
    static synchronized void next(Context c) {
        long now = System.currentTimeMillis(), best = Long.MAX_VALUE, shown = prefs(c).getLong("shown", 0);
        try {
            JSONArray a = new JSONArray(prefs(c).getString("list", "[]"));
            for (int i = 0; i < a.length(); i++) {
                long t = time(a.getJSONObject(i).getString("at"));
                if (t > Math.max(shown, now - LATE) && t < best) best = t;
            }
        } catch (Exception ignored) { }
        AlarmManager am = c.getSystemService(AlarmManager.class);
        PendingIntent p = PendingIntent.getBroadcast(c, 1, new Intent(c, Receiver.class).setAction(FIRE), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        am.cancel(p);
        if (best == Long.MAX_VALUE) return;
        best = Math.max(best, now + 500);
        try {
            if (Build.VERSION.SDK_INT < 31 || am.canScheduleExactAlarms()) am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, best, p);
            else am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, best, p);
        } catch (SecurityException e) {
            am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, best, p);
        }
    }

    static synchronized void fire(Context c) {
        long now = System.currentTimeMillis(), shown = prefs(c).getLong("shown", 0);
        try {
            JSONArray a = new JSONArray(prefs(c).getString("list", "[]"));
            for (int i = 0; i < a.length(); i++) {
                JSONObject o = a.getJSONObject(i);
                long t = time(o.getString("at"));
                if (t <= shown || t > now || t < now - LATE) continue;
                show(c, o.optString("ch", "daily"), o.optString("tag", "r"), o.optString("title"), o.optString("text"), o.optString("go"));
            }
        } catch (Exception ignored) { }
        prefs(c).edit().putLong("shown", now).commit();
        next(c);
    }

    static void show(Context c, String channel, String tag, String title, String text, String go) {
        channels(c);
        Intent open = new Intent(c, MainActivity.class).putExtra("go", go).setAction("open-" + go).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        PendingIntent p = PendingIntent.getActivity(c, tag.hashCode(), open, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        Notification n = new Notification.Builder(c, channel).setSmallIcon(R.drawable.ic_note).setColor(0xFFB3123F).setContentTitle(title).setContentText(text)
            .setStyle(new Notification.BigTextStyle().bigText(text)).setContentIntent(p).setAutoCancel(true).build();
        c.getSystemService(NotificationManager.class).notify(tag, 1, n);
    }

    public static final class Receiver extends BroadcastReceiver {
        @Override
        public void onReceive(Context c, Intent i) {
            if (FIRE.equals(i.getAction())) { fire(c); return; }
            next(c); // the phone restarted, the clock changed or the app was updated
            BackupJob.plan(c);
        }
    }
}
