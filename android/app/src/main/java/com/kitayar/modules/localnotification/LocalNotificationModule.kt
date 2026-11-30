package com.kitayar.modules.localnotification

import android.Manifest
import android.app.AlarmManager
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import androidx.core.app.ActivityCompat
import androidx.core.content.ContextCompat
import com.facebook.react.bridge.*

class LocalNotificationModule(private val reactContext: ReactApplicationContext) :
    ReactContextBaseJavaModule(reactContext) {

    override fun getName(): String = "LocalNotification"

    @ReactMethod
    fun requestPermission(promise: Promise) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU) {
            promise.resolve(true)
            return
        }
        val granted = ContextCompat.checkSelfPermission(
            reactContext,
            Manifest.permission.POST_NOTIFICATIONS
        ) == PackageManager.PERMISSION_GRANTED
        if (granted) {
            promise.resolve(true)
            return
        }
        val activity = reactContext.currentActivity
        if (activity != null) {
            ActivityCompat.requestPermissions(
                activity,
                arrayOf(Manifest.permission.POST_NOTIFICATIONS),
                1042
            )
        }
        promise.resolve(false)
    }

    @ReactMethod
    fun scheduleNotification(options: ReadableMap, promise: Promise) {
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                val granted = ContextCompat.checkSelfPermission(
                    reactContext,
                    Manifest.permission.POST_NOTIFICATIONS
                ) == PackageManager.PERMISSION_GRANTED
                if (!granted) {
                    reactContext.currentActivity?.let { activity ->
                        ActivityCompat.requestPermissions(
                            activity,
                            arrayOf(Manifest.permission.POST_NOTIFICATIONS),
                            1042
                        )
                    }
                }
            }

            val rawId = if (options.hasKey("id")) options.getString("id") ?: "task" else "task"
            val notifId = rawId.hashCode()
            val title = if (options.hasKey("title")) options.getString("title") ?: "یادآوری کار" else "یادآوری کار"
            val body = if (options.hasKey("body")) options.getString("body") ?: "" else ""
            val isDaily = options.hasKey("isDaily") && options.getBoolean("isDaily")
            val hour = if (options.hasKey("hour")) options.getInt("hour") else 9
            val minute = if (options.hasKey("minute")) options.getInt("minute") else 0

            var triggerAt = if (options.hasKey("triggerAtMillis")) {
                options.getDouble("triggerAtMillis").toLong()
            } else {
                System.currentTimeMillis() + 60_000L
            }

            val now = System.currentTimeMillis()
            if (triggerAt <= now) {
                triggerAt = if (isDaily) triggerAt + 86_400_000L else now + 5_000L
            }

            val intent = Intent(reactContext, LocalNotificationReceiver::class.java).apply {
                putExtra(LocalNotificationReceiver.EXTRA_ID, notifId)
                putExtra(LocalNotificationReceiver.EXTRA_TITLE, title)
                putExtra(LocalNotificationReceiver.EXTRA_BODY, body)
                putExtra(LocalNotificationReceiver.EXTRA_IS_DAILY, isDaily)
                putExtra(LocalNotificationReceiver.EXTRA_HOUR, hour)
                putExtra(LocalNotificationReceiver.EXTRA_MINUTE, minute)
            }

            val pendingIntent = PendingIntent.getBroadcast(
                reactContext,
                notifId,
                intent,
                PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
            )

            val alarmManager = reactContext.getSystemService(Context.ALARM_SERVICE) as AlarmManager
            try {
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S && !alarmManager.canScheduleExactAlarms()) {
                    alarmManager.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, triggerAt, pendingIntent)
                } else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                    alarmManager.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, triggerAt, pendingIntent)
                } else {
                    alarmManager.setExact(AlarmManager.RTC_WAKEUP, triggerAt, pendingIntent)
                }
            } catch (_: SecurityException) {
                alarmManager.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, triggerAt, pendingIntent)
            }

            val result = Arguments.createMap().apply {
                putBoolean("scheduled", true)
                putInt("notificationId", notifId)
            }
            promise.resolve(result)
        } catch (e: Exception) {
            promise.reject("SCHEDULE_ERROR", e.message, e)
        }
    }

    @ReactMethod
    fun cancelNotification(id: String, promise: Promise) {
        try {
            val notifId = id.hashCode()
            val intent = Intent(reactContext, LocalNotificationReceiver::class.java)
            val pendingIntent = PendingIntent.getBroadcast(
                reactContext,
                notifId,
                intent,
                PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
            )
            val alarmManager = reactContext.getSystemService(Context.ALARM_SERVICE) as AlarmManager
            alarmManager.cancel(pendingIntent)
            pendingIntent.cancel()

            val manager = reactContext.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
            manager.cancel(notifId)
            promise.resolve(true)
        } catch (e: Exception) {
            promise.reject("CANCEL_ERROR", e.message, e)
        }
    }
}
