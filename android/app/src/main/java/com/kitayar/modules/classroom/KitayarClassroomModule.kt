package com.kitayar.modules.classroom

import android.content.ActivityNotFoundException
import android.content.ComponentName
import android.content.Intent
import android.content.pm.ActivityInfo
import android.graphics.Color
import android.net.Uri
import android.os.Bundle
import androidx.browser.customtabs.CustomTabsCallback
import androidx.browser.customtabs.CustomTabsClient
import androidx.browser.customtabs.CustomTabsServiceConnection
import androidx.browser.trusted.TrustedWebActivityIntentBuilder
import com.facebook.react.bridge.*

class KitayarClassroomModule(private val reactContext: ReactApplicationContext) :
    ReactContextBaseJavaModule(reactContext) {

    companion object {
        private const val CHROME_PACKAGE = "com.android.chrome"
        private const val EXTRA_SESSION = "android.support.customtabs.extra.SESSION"
        private const val EXTRA_TOOLBAR_COLOR = "android.support.customtabs.extra.TOOLBAR_COLOR"
        private const val EXTRA_NAVBAR_COLOR = "android.support.customtabs.extra.NAVIGATION_BAR_COLOR"
        private const val EXTRA_ENABLE_URLBAR_HIDING = "android.support.customtabs.extra.ENABLE_URLBAR_HIDING"
        private const val EXTRA_TITLE_VISIBILITY = "android.support.customtabs.extra.TITLE_VISIBILITY"
        private const val EXTRA_SHARE_MENU_ITEM = "android.support.customtabs.extra.SHARE_MENU_ITEM"
        private const val EXTRA_SHARE_STATE = "android.support.customtabs.extra.SHARE_STATE"
        private const val SHARE_STATE_OFF = 2
        private const val SHOW_PAGE_TITLE = 1
        private const val CLASSROOM_SURFACE_HEX = "#0F172A"
    }

    override fun getName(): String = "KitayarClassroom"

    @ReactMethod
    fun openClassroom(options: ReadableMap, promise: Promise) {
        val activity = reactApplicationContext.currentActivity ?: reactContext.currentActivity
        if (activity == null) {
            promise.reject("ACTIVITY_NULL", "اکتیویتی اصلی در دسترس نیست")
            return
        }

        try {
            val roomUrl = if (options.hasKey("roomUrl") && !options.isNull("roomUrl")) options.getString("roomUrl") ?: "" else ""
            val isTeacher = if (options.hasKey("isTeacher") && !options.isNull("isTeacher")) options.getBoolean("isTeacher") else false
            val sessionId = if (options.hasKey("sessionId") && !options.isNull("sessionId")) options.getString("sessionId") ?: "" else ""
            val roomId = if (options.hasKey("roomId") && !options.isNull("roomId")) options.getString("roomId") ?: sessionId else sessionId
            val ticketCode = if (options.hasKey("ticketCode") && !options.isNull("ticketCode")) options.getString("ticketCode") ?: "" else ""
            val userName = if (options.hasKey("userName") && !options.isNull("userName")) options.getString("userName") ?: "" else ""

            if (roomId.isBlank() && roomUrl.isBlank()) {
                promise.reject("ROOM_EMPTY", "شناسه کلاس آنلاین ارسال نشده است")
                return
            }

            val baseUrl = if (roomUrl.isNotBlank()) {
                roomUrl
            } else {
                "https://class.kitayar.ir/classroom/native/${Uri.encode(roomId)}"
            }

            val baseUri = Uri.parse(baseUrl)
            val builder = baseUri.buildUpon()
            if (ticketCode.isNotBlank() && baseUri.getQueryParameter("ticket").isNullOrBlank()) {
                builder.appendQueryParameter("ticket", ticketCode)
            }
            if (baseUri.getQueryParameter("role").isNullOrBlank()) {
                builder.appendQueryParameter("role", if (isTeacher) "teacher" else "student")
            }
            if (userName.isNotBlank() && baseUri.getQueryParameter("name").isNullOrBlank()) {
                builder.appendQueryParameter("name", userName)
            }
            if (baseUri.getQueryParameter("platform").isNullOrBlank()) {
                builder.appendQueryParameter("platform", "app")
            }

            val targetUri = builder.build()
            val surfaceColor = Color.parseColor(CLASSROOM_SURFACE_HEX)

            // درخواست چرخش به حالت افقی هنگام باز شدن کلاس آنلاین
            activity.runOnUiThread {
                try {
                    activity.requestedOrientation = ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE
                } catch (_: Exception) {}
            }

            fun buildCustomTabIntent(targetPackage: String?): Intent {
                val sessionBundle = Bundle().apply {
                    putBinder(EXTRA_SESSION, null)
                }
                return Intent(Intent.ACTION_VIEW, targetUri).apply {
                    putExtras(sessionBundle)
                    putExtra(EXTRA_TOOLBAR_COLOR, surfaceColor)
                    putExtra(EXTRA_NAVBAR_COLOR, surfaceColor)
                    putExtra(EXTRA_ENABLE_URLBAR_HIDING, true)
                    putExtra(EXTRA_TITLE_VISIBILITY, SHOW_PAGE_TITLE)
                    putExtra(EXTRA_SHARE_MENU_ITEM, false)
                    putExtra(EXTRA_SHARE_STATE, SHARE_STATE_OFF)
                    if (!targetPackage.isNullOrBlank()) {
                        setPackage(targetPackage)
                    }
                }
            }

            fun launchFallbackCustomTab() {
                try {
                    activity.startActivity(buildCustomTabIntent(CHROME_PACKAGE))
                } catch (_: ActivityNotFoundException) {
                    try {
                        activity.startActivity(buildCustomTabIntent(null))
                    } catch (_: ActivityNotFoundException) {
                        activity.startActivity(Intent(Intent.ACTION_VIEW, targetUri))
                    }
                }
            }

            // تلاش برای باز کردن به صورت TWA (تمام‌صفحه بدون نوار آدرس)؛ در صورت نبود کروم یا خطا، برگشت به Custom Tab
            val connection = object : CustomTabsServiceConnection() {
                override fun onCustomTabsServiceConnected(name: ComponentName, client: CustomTabsClient) {
                    try {
                        client.warmup(0L)
                        val session = client.newSession(object : CustomTabsCallback() {})
                        if (session != null) {
                            val twaIntent = TrustedWebActivityIntentBuilder(targetUri)
                                .setToolbarColor(surfaceColor)
                                .setNavigationBarColor(surfaceColor)
                                .build(session)
                            twaIntent.launchTrustedWebActivity(activity)
                            return
                        }
                    } catch (_: Exception) {}
                    launchFallbackCustomTab()
                }

                override fun onServiceDisconnected(name: ComponentName) {}
            }

            val bound = try {
                CustomTabsClient.bindCustomTabsService(activity, CHROME_PACKAGE, connection)
            } catch (_: Exception) {
                false
            }
            if (!bound) {
                launchFallbackCustomTab()
            }

            promise.resolve(true)
        } catch (e: Exception) {
            promise.reject("LAUNCH_ERROR", "خطا در باز کردن کلاس آنلاین: ${e.message}")
        }
    }
}
