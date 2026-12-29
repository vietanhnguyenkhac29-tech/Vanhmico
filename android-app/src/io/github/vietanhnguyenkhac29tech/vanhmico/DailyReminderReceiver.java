package io.github.vietanhnguyenkhac29tech.vanhmico;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;

public class DailyReminderReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context context, Intent intent) {
        SharedPreferences p = DailyReminderHelper.prefs(context);
        if (!p.getBoolean("enabled", false)) {
            return;
        }
        String lang = DailyReminderHelper.sanitizeLang(p.getString("lang", "vi"));
        DailyReminderHelper.ReminderMessage msg = DailyReminderHelper.pickRandomMessage(context, lang);
        DailyReminderHelper.showNotification(context, msg.title, msg.body, lang, false);

        // Schedule tomorrow's gentle reminder at the same chosen time
        DailyReminderHelper.scheduleNextAlarm(context, p.getInt("hour", 9), p.getInt("minute", 0));
    }
}
