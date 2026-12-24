package com.dheena007.weatherapp.widget

import android.appwidget.AppWidgetManager
import android.content.ComponentName
import android.content.Context
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.util.Log
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod

class WeatherWidgetModule(reactContext: ReactApplicationContext) :
    ReactContextBaseJavaModule(reactContext) {

    private val mainHandler = Handler(Looper.getMainLooper())

    override fun getName(): String = "WeatherWidgetModule"

    @ReactMethod
    fun saveWidgetData(json: String) {
        val context = reactApplicationContext
        val prefs = context.getSharedPreferences(
            WeatherWidgetRenderer.PREFS_NAME,
            Context.MODE_PRIVATE
        )
        prefs.edit().putString(WeatherWidgetRenderer.KEY_PAYLOAD, json).apply()

        // RemoteViews updates are more reliable on the main thread, especially
        // on MIUI launchers that keep showing the initial placeholder layout.
        mainHandler.post {
            try {
                WeatherWidgetRenderer.updateAll(context, json)
            } catch (e: Exception) {
                Log.e("WeatherWidget", "updateAll failed", e)
            }
        }
    }

    @ReactMethod
    fun getWidgetData(promise: Promise) {
        try {
            val value = WeatherWidgetRenderer.readStoredJson(reactApplicationContext)
            promise.resolve(value)
        } catch (e: Exception) {
            promise.reject("WIDGET_READ_ERROR", e.message, e)
        }
    }

    @ReactMethod
    fun requestPinWidget(kind: String, promise: Promise) {
        val providerClass = when (kind) {
            "current_2x2" -> WeatherWidget2x2Provider::class.java
            "compact_4x1" -> WeatherWidget4x1Provider::class.java
            "compact_5x1" -> WeatherWidget5x1Provider::class.java
            "hourly_4x2" -> WeatherWidget4x2Provider::class.java
            "hourly_5x2" -> WeatherWidget5x2Provider::class.java
            "extended_4x4" -> WeatherWidget4x4Provider::class.java
            "extended_5x4" -> WeatherWidget5x4Provider::class.java
            else -> {
                promise.reject("UNKNOWN_WIDGET", "Unknown widget kind: $kind")
                return
            }
        }

        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) {
            promise.resolve(false)
            return
        }

        try {
            val context = reactApplicationContext
            val manager = AppWidgetManager.getInstance(context)
            if (!manager.isRequestPinAppWidgetSupported) {
                promise.resolve(false)
                return
            }
            val provider = ComponentName(context, providerClass)
            val requested = manager.requestPinAppWidget(provider, null, null)
            promise.resolve(requested)
        } catch (e: Exception) {
            promise.reject("PIN_WIDGET_ERROR", e.message, e)
        }
    }
}
