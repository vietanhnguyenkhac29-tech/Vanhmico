package io.github.vietanhnguyenkhac29tech.vanhmico;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;

public class DailyReminderReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context context, Intent intent) {
        SharedPreferences p = DailyReminderHelper.prefs(context);
        String lang = DailyReminderHelper.sanitizeLang(p.getString("lang", "vi"));

        if (intent != null && intent.getBooleanExtra(DailyReminderHelper.EXTRA_IS_TEST, false)) {
            String title = intent.getStringExtra(DailyReminderHelper.EXTRA_TEST_TITLE);
            String body = intent.getStringExtra(DailyReminderHelper.EXTRA_TEST_BODY);
            if (title == null || title.trim().isEmpty()) {
                DailyReminderHelper.ReminderMessage msg = DailyReminderHelper.pickRandomMessage(context, lang);
                title = msg.title;
                body = msg.body;
            }
            DailyReminderHelper.showNotification(context, title, body, lang, true);
            return;
        }

        if (!p.getBoolean("enabled", false)) {
            return;
        }

        if (DailyReminderHelper.markSentIfNotToday(context)) {
            DailyReminderHelper.ReminderMessage msg = DailyReminderHelper.pickRandomMessage(context, lang);
            DailyReminderHelper.showNotification(context, msg.title, msg.body, lang, false);
        }

        // Always reschedule tomorrow's gentle Duolingo-style reminder at the chosen time
        DailyReminderHelper.scheduleNextAlarm(context, p.getInt("hour", 9), p.getInt("minute", 0));
    }
}
