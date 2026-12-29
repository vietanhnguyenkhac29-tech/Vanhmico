package io.github.vietanhnguyenkhac29tech.vanhmico;

import android.Manifest;
import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.os.Build;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Calendar;
import java.util.HashSet;
import java.util.List;
import java.util.Random;
import java.util.Set;

/**
 * Helper for scheduling and displaying VANHMICO's daily gentle encouragement notifications.
 * Reads directly from bundled assets/www/data/daily-reminders.json (single source of truth).
 */
final class DailyReminderHelper {
    static final String CHANNEL_ID = "vanhmico_daily_cheer";
    private static final String PREFS_NAME = "vanhmico_reminder";
    private static final String KEY_ENABLED = "enabled";
    private static final String KEY_HOUR = "hour";
    private static final String KEY_MINUTE = "minute";
    private static final String KEY_LANG = "lang";
    private static final String KEY_SHOWN_PREFIX = "shown_";
    private static final int ALARM_REQUEST_CODE = 2001;
    private static final int NOTIF_ID_DAILY = 3001;
    private static final int NOTIF_ID_TEST = 3002;

    private static final Random RANDOM = new Random();

    private DailyReminderHelper() {}

    static final class ReminderMessage {
        final String id;
        final String title;
        final String body;

        ReminderMessage(String id, String title, String body) {
            this.id = id;
            this.title = title;
            this.body = body;
        }
    }

    static SharedPreferences prefs(Context context) {
        return context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
    }

    static void saveConfig(Context context, boolean enabled, int hour, int minute, String lang) {
        int safeHour = Math.max(0, Math.min(23, hour));
        int safeMinute = Math.max(0, Math.min(59, minute));
        String safeLang = sanitizeLang(lang);
        prefs(context).edit()
                .putBoolean(KEY_ENABLED, enabled)
                .putInt(KEY_HOUR, safeHour)
                .putInt(KEY_MINUTE, safeMinute)
                .putString(KEY_LANG, safeLang)
                .apply();
    }

    static String sanitizeLang(String lang) {
        if ("en".equals(lang) || "ja".equals(lang)) {
            return lang;
        }
        return "vi";
    }

    static void ensureChannel(Context context, String lang) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) {
            return;
        }
        NotificationManager nm = (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null) {
            return;
        }
        String name;
        String desc;
        if ("en".equals(lang)) {
            name = "Daily Encouragement";
            desc = "One gentle daily note to cheer you on.";
        } else if ("ja".equals(lang)) {
            name = "まいにちの おうえん";
            desc = "1にち1かい やさしく おうえんします。";
        } else {
            name = "Lời khích lệ mỗi ngày";
            desc = "Mỗi ngày 1 lời nhắn dịu dàng khích lệ bạn học tự nguyện.";
        }
        NotificationChannel channel = new NotificationChannel(
                CHANNEL_ID, name, NotificationManager.IMPORTANCE_DEFAULT);
        channel.setDescription(desc);
        nm.createNotificationChannel(channel);
    }

    static void rescheduleFromPrefs(Context context) {
        SharedPreferences p = prefs(context);
        boolean enabled = p.getBoolean(KEY_ENABLED, false);
        if (!enabled) {
            cancelAlarm(context);
            return;
        }
        int hour = p.getInt(KEY_HOUR, 9);
        int minute = p.getInt(KEY_MINUTE, 0);
        scheduleNextAlarm(context, hour, minute);
    }

    static void scheduleNextAlarm(Context context, int hour, int minute) {
        AlarmManager am = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
        if (am == null) {
            return;
        }
        Intent intent = new Intent(context, DailyReminderReceiver.class);
        int flags = PendingIntent.FLAG_UPDATE_CURRENT;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            flags |= PendingIntent.FLAG_IMMUTABLE;
        }
        PendingIntent pi = PendingIntent.getBroadcast(context, ALARM_REQUEST_CODE, intent, flags);

        Calendar cal = Calendar.getInstance();
        cal.set(Calendar.HOUR_OF_DAY, hour);
        cal.set(Calendar.MINUTE, minute);
        cal.set(Calendar.SECOND, 0);
        cal.set(Calendar.MILLISECOND, 0);
        if (cal.getTimeInMillis() <= System.currentTimeMillis() + 15_000L) {
            cal.add(Calendar.DAY_OF_YEAR, 1);
        }

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, cal.getTimeInMillis(), pi);
        } else {
            am.set(AlarmManager.RTC_WAKEUP, cal.getTimeInMillis(), pi);
        }
    }

    static void cancelAlarm(Context context) {
        AlarmManager am = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
        if (am == null) {
            return;
        }
        Intent intent = new Intent(context, DailyReminderReceiver.class);
        int flags = PendingIntent.FLAG_UPDATE_CURRENT;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            flags |= PendingIntent.FLAG_IMMUTABLE;
        }
        PendingIntent pi = PendingIntent.getBroadcast(context, ALARM_REQUEST_CODE, intent, flags);
        am.cancel(pi);
    }

    static ReminderMessage pickRandomMessage(Context context, String lang) {
        String safeLang = sanitizeLang(lang);
        List<ReminderMessage> all = loadMessages(context, safeLang);
        if (all.isEmpty()) {
            if ("en".equals(safeLang)) {
                return new ReminderMessage("fallback-en", "You are doing great!",
                        "Every small try counts. Drop by for a calm minute whenever you feel ready.");
            }
            if ("ja".equals(safeLang)) {
                return new ReminderMessage("fallback-ja", "きょうも よくがんばってるね！",
                        "きぶんがいいときに、すこしだけ いっしょにれんしゅうしよう。");
            }
            return new ReminderMessage("fallback-vi", "Bạn làm tốt lắm!",
                    "Mỗi cố gắng nhỏ đều đáng tự hào. Rảnh lúc nào ghé vào luyện nhẹ cùng mình nhé.");
        }

        SharedPreferences p = prefs(context);
        String key = KEY_SHOWN_PREFIX + safeLang;
        String rawShown = p.getString(key, "");
        Set<String> shown = new HashSet<>();
        if (rawShown != null && !rawShown.isEmpty()) {
            for (String part : rawShown.split(",")) {
                if (!part.isEmpty()) {
                    shown.add(part);
                }
            }
        }

        List<ReminderMessage> candidates = new ArrayList<>();
        for (ReminderMessage msg : all) {
            if (!shown.contains(msg.id)) {
                candidates.add(msg);
            }
        }
        if (candidates.isEmpty()) {
            shown.clear();
            candidates.addAll(all);
        }

        ReminderMessage picked = candidates.get(RANDOM.nextInt(candidates.size()));
        shown.add(picked.id);
        StringBuilder sb = new StringBuilder();
        for (String id : shown) {
            if (sb.length() > 0) sb.append(',');
            sb.append(id);
        }
        p.edit().putString(key, sb.toString()).apply();
        return picked;
    }

    static void showNotification(Context context, String title, String body, String lang, boolean isTest) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            if (context.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS)
                    != PackageManager.PERMISSION_GRANTED) {
                return;
            }
        }
        ensureChannel(context, lang);
        NotificationManager nm = (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null) {
            return;
        }

        Intent launchIntent = new Intent(context, MainActivity.class);
        launchIntent.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        int piFlags = PendingIntent.FLAG_UPDATE_CURRENT;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            piFlags |= PendingIntent.FLAG_IMMUTABLE;
        }
        PendingIntent contentIntent = PendingIntent.getActivity(context, 0, launchIntent, piFlags);

        Notification.Builder builder = Build.VERSION.SDK_INT >= Build.VERSION_CODES.O
                ? new Notification.Builder(context, CHANNEL_ID)
                : new Notification.Builder(context);

        builder.setSmallIcon(R.drawable.ic_stat_vanhmico)
                .setColor(0xFF1F648A)
                .setContentTitle(title)
                .setContentText(body)
                .setStyle(new Notification.BigTextStyle().bigText(body))
                .setContentIntent(contentIntent)
                .setAutoCancel(true);

        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) {
            builder.setPriority(Notification.PRIORITY_DEFAULT);
        }

        nm.notify(isTest ? NOTIF_ID_TEST : NOTIF_ID_DAILY, builder.build());
    }

    private static List<ReminderMessage> loadMessages(Context context, String lang) {
        List<ReminderMessage> out = new ArrayList<>();
        try (InputStream is = context.getAssets().open("www/data/daily-reminders.json")) {
            ByteArrayOutputStream bos = new ByteArrayOutputStream();
            byte[] buf = new byte[4096];
            int n;
            while ((n = is.read(buf)) != -1) {
                bos.write(buf, 0, n);
            }
            JSONObject root = new JSONObject(new String(bos.toByteArray(), StandardCharsets.UTF_8));
            JSONObject messages = root.optJSONObject("messages");
            if (messages == null) {
                return out;
            }
            JSONArray arr = messages.optJSONArray(lang);
            if (arr == null) {
                arr = messages.optJSONArray("vi");
            }
            if (arr == null) {
                return out;
            }
            for (int i = 0; i < arr.length(); i++) {
                JSONObject obj = arr.optJSONObject(i);
                if (obj == null) continue;
                String id = obj.optString("id", "");
                String title = obj.optString("title", "");
                String body = obj.optString("body", "");
                if (!id.isEmpty() && !title.isEmpty() && !body.isEmpty()) {
                    out.add(new ReminderMessage(id, title, body));
                }
            }
        } catch (Exception ignored) {
            // Safely fall back to built-in encouraging message
        }
        return out;
    }
}
