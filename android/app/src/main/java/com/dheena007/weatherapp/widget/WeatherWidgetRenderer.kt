package com.dheena007.weatherapp.widget

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.BitmapShader
import android.graphics.Canvas
import android.graphics.LinearGradient
import android.graphics.Paint
import android.graphics.RectF
import android.graphics.Shader
import android.view.View
import android.widget.RemoteViews
import com.dheena007.weatherapp.MainActivity
import com.dheena007.weatherapp.R
import org.json.JSONObject
import kotlin.math.max

object WeatherWidgetRenderer {
    const val PREFS_NAME = "weather_widget_prefs"
    const val KEY_PAYLOAD = "widget_payload"

    private const val COLOR_WHITE = 0xFFFFFFFF.toInt()
    private const val COLOR_SECONDARY = 0xDBFFFFFF.toInt()
    private const val COLOR_BORDER = 0x30FFFFFF
    private const val COLOR_BAR_TRACK = 0x2EFFFFFF
    private const val COLOR_BAR_START = 0xFF69D6FF.toInt()
    private const val COLOR_BAR_END = 0xFFFFD985.toInt()

    private data class HourEntry(
        val label: String,
        val temp: String,
        val icon: String,
        val precip: String,
        val isNow: Boolean
    )

    private data class DayEntry(
        val day: String,
        val icon: String,
        val precip: String,
        val low: String,
        val high: String,
        val barStart: Float,
        val barEnd: Float
    )

    private data class WidgetPayload(
        val isEmpty: Boolean,
        val city: String,
        val isHere: Boolean,
        val temp: String,
        val conditions: String,
        val high: String,
        val low: String,
        val icon: String,
        val skyKey: String,
        val updated: String,
        val hours: List<HourEntry>,
        val days: List<DayEntry>
    )

    private val EMPTY_PAYLOAD = WidgetPayload(
        isEmpty = true,
        city = "True Weather",
        isHere = false,
        temp = "--°",
        conditions = "Tap to load",
        high = "",
        low = "",
        icon = "moon",
        skyKey = "neutralNight",
        updated = "",
        hours = emptyList(),
        days = emptyList()
    )

    private val HOUR_COL_IDS = intArrayOf(
        R.id.hour_col_0, R.id.hour_col_1, R.id.hour_col_2,
        R.id.hour_col_3, R.id.hour_col_4, R.id.hour_col_5
    )
    private val HOUR_LABEL_IDS = intArrayOf(
        R.id.hour_label_0, R.id.hour_label_1, R.id.hour_label_2,
        R.id.hour_label_3, R.id.hour_label_4, R.id.hour_label_5
    )
    private val HOUR_ICON_IDS = intArrayOf(
        R.id.hour_icon_0, R.id.hour_icon_1, R.id.hour_icon_2,
        R.id.hour_icon_3, R.id.hour_icon_4, R.id.hour_icon_5
    )
    private val HOUR_TEMP_IDS = intArrayOf(
        R.id.hour_temp_0, R.id.hour_temp_1, R.id.hour_temp_2,
        R.id.hour_temp_3, R.id.hour_temp_4, R.id.hour_temp_5
    )
    private val HOUR_PRECIP_IDS = intArrayOf(
        R.id.hour_precip_0, R.id.hour_precip_1, R.id.hour_precip_2,
        R.id.hour_precip_3, R.id.hour_precip_4, R.id.hour_precip_5
    )

    private val DAY_ROW_IDS = intArrayOf(
        R.id.day_row_0, R.id.day_row_1, R.id.day_row_2, R.id.day_row_3
    )
    private val DAY_LABEL_IDS = intArrayOf(
        R.id.day_label_0, R.id.day_label_1, R.id.day_label_2, R.id.day_label_3
    )
    private val DAY_ICON_IDS = intArrayOf(
        R.id.day_icon_0, R.id.day_icon_1, R.id.day_icon_2, R.id.day_icon_3
    )
    private val DAY_PRECIP_IDS = intArrayOf(
        R.id.day_precip_0, R.id.day_precip_1, R.id.day_precip_2, R.id.day_precip_3
    )
    private val DAY_LOW_IDS = intArrayOf(
        R.id.day_low_0, R.id.day_low_1, R.id.day_low_2, R.id.day_low_3
    )
    private val DAY_BAR_IDS = intArrayOf(
        R.id.day_bar_0, R.id.day_bar_1, R.id.day_bar_2, R.id.day_bar_3
    )
    private val DAY_HIGH_IDS = intArrayOf(
        R.id.day_high_0, R.id.day_high_1, R.id.day_high_2, R.id.day_high_3
    )

    fun readStoredJson(context: Context): String? {
        val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        return prefs.getString(KEY_PAYLOAD, null)
    }

    fun updateAll(context: Context, jsonOverride: String? = null) {
        val manager = AppWidgetManager.getInstance(context)
        val payload = parsePayload(jsonOverride ?: readStoredJson(context))

        val ids2x2 = manager.getAppWidgetIds(ComponentName(context, WeatherWidget2x2Provider::class.java))
        for (id in ids2x2) {
            render2x2(context, manager, id, payload)
        }

        val ids4x1 = manager.getAppWidgetIds(ComponentName(context, WeatherWidget4x1Provider::class.java))
        for (id in ids4x1) {
            render4x1(context, manager, id, payload, width = 560, height = 120)
        }

        val ids5x1 = manager.getAppWidgetIds(ComponentName(context, WeatherWidget5x1Provider::class.java))
        for (id in ids5x1) {
            render4x1(context, manager, id, payload, width = 620, height = 110)
        }

        val ids4x2 = manager.getAppWidgetIds(ComponentName(context, WeatherWidget4x2Provider::class.java))
        for (id in ids4x2) {
            render4x2(context, manager, id, payload, width = 520, height = 248)
        }

        val ids5x2 = manager.getAppWidgetIds(ComponentName(context, WeatherWidget5x2Provider::class.java))
        for (id in ids5x2) {
            render4x2(context, manager, id, payload, width = 600, height = 236)
        }

        val ids4x4 = manager.getAppWidgetIds(ComponentName(context, WeatherWidget4x4Provider::class.java))
        for (id in ids4x4) {
            render4x4(context, manager, id, payload, width = 420, height = 420)
        }

        val ids5x4 = manager.getAppWidgetIds(ComponentName(context, WeatherWidget5x4Provider::class.java))
        for (id in ids5x4) {
            render4x4(context, manager, id, payload, width = 480, height = 396)
        }
    }

    fun updateWidget2x2(context: Context, manager: AppWidgetManager, appWidgetId: Int) {
        render2x2(context, manager, appWidgetId, parsePayload(readStoredJson(context)))
    }

    fun updateWidget4x1(context: Context, manager: AppWidgetManager, appWidgetId: Int) {
        render4x1(context, manager, appWidgetId, parsePayload(readStoredJson(context)), width = 560, height = 120)
    }

    fun updateWidget5x1(context: Context, manager: AppWidgetManager, appWidgetId: Int) {
        render4x1(context, manager, appWidgetId, parsePayload(readStoredJson(context)), width = 620, height = 110)
    }

    fun updateWidget4x2(context: Context, manager: AppWidgetManager, appWidgetId: Int) {
        render4x2(context, manager, appWidgetId, parsePayload(readStoredJson(context)), width = 520, height = 248)
    }

    fun updateWidget5x2(context: Context, manager: AppWidgetManager, appWidgetId: Int) {
        render4x2(context, manager, appWidgetId, parsePayload(readStoredJson(context)), width = 600, height = 236)
    }

    fun updateWidget4x4(context: Context, manager: AppWidgetManager, appWidgetId: Int) {
        render4x4(context, manager, appWidgetId, parsePayload(readStoredJson(context)), width = 420, height = 420)
    }

    fun updateWidget5x4(context: Context, manager: AppWidgetManager, appWidgetId: Int) {
        render4x4(context, manager, appWidgetId, parsePayload(readStoredJson(context)), width = 480, height = 396)
    }

    private fun render2x2(
        context: Context,
        manager: AppWidgetManager,
        appWidgetId: Int,
        payload: WidgetPayload
    ) {
        val views = RemoteViews(context.packageName, R.layout.widget_2x2)
        val bg = createBackgroundBitmap(
            context = context,
            skyKey = payload.skyKey,
            width = 280,
            height = 280,
            cornerRadius = 280f * (30f / 166f),
            borderWidth = max(1.5f, 280f * (1f / 166f)),
            isCompact4x1 = false
        )
        views.setImageViewBitmap(R.id.widget_bg, bg)
        bindCommonHeader(views, payload)
        bindHiLow(views, payload, R.id.widget_hilow_row)
        views.setOnClickPendingIntent(R.id.widget_root, createLaunchIntent(context, 1022))
        manager.updateAppWidget(appWidgetId, views)
    }

    private fun render4x1(
        context: Context,
        manager: AppWidgetManager,
        appWidgetId: Int,
        payload: WidgetPayload,
        width: Int = 560,
        height: Int = 120
    ) {
        val views = RemoteViews(context.packageName, R.layout.widget_4x1)
        val bg = createBackgroundBitmap(
            context = context,
            skyKey = payload.skyKey,
            width = width,
            height = height,
            cornerRadius = height.toFloat() * (28f / 74f),
            borderWidth = max(1.5f, height.toFloat() * (1f / 74f)),
            isCompact4x1 = true
        )
        views.setImageViewBitmap(R.id.widget_bg, bg)
        bindCommonHeader(views, payload)
        bindHiLow(views, payload, R.id.widget_hilow_col)
        views.setOnClickPendingIntent(R.id.widget_root, createLaunchIntent(context, 1041 + width))
        manager.updateAppWidget(appWidgetId, views)
    }

    private fun render4x2(
        context: Context,
        manager: AppWidgetManager,
        appWidgetId: Int,
        payload: WidgetPayload,
        width: Int = 520,
        height: Int = 248
    ) {
        val views = RemoteViews(context.packageName, R.layout.widget_4x2)
        val bg = createBackgroundBitmap(
            context = context,
            skyKey = payload.skyKey,
            width = width,
            height = height,
            cornerRadius = height.toFloat() * (30f / 166f),
            borderWidth = max(1.5f, height.toFloat() * (1f / 166f)),
            isCompact4x1 = false
        )
        views.setImageViewBitmap(R.id.widget_bg, bg)
        bindCommonHeader(views, payload)
        bindHourlyStrip(views, payload.hours, includePrecip = false)
        views.setOnClickPendingIntent(R.id.widget_root, createLaunchIntent(context, 1042 + width))
        manager.updateAppWidget(appWidgetId, views)
    }

    private fun render4x4(
        context: Context,
        manager: AppWidgetManager,
        appWidgetId: Int,
        payload: WidgetPayload,
        width: Int = 420,
        height: Int = 420
    ) {
        val views = RemoteViews(context.packageName, R.layout.widget_4x4)
        val bg = createBackgroundBitmap(
            context = context,
            skyKey = payload.skyKey,
            width = width,
            height = height,
            cornerRadius = height.toFloat() * (30f / 348f),
            borderWidth = max(1.5f, height.toFloat() * (1f / 348f)),
            isCompact4x1 = false
        )
        views.setImageViewBitmap(R.id.widget_bg, bg)
        bindCommonHeader(views, payload)
        bindHiLow(views, payload, R.id.widget_hilow_row)

        val updatedText = if (payload.updated.isNotEmpty()) {
            if (payload.updated.startsWith("Updated", ignoreCase = true)) {
                payload.updated
            } else {
                "Updated ${payload.updated}"
            }
        } else {
            ""
        }
        views.setTextViewText(R.id.widget_updated, updatedText)
        views.setViewVisibility(
            R.id.widget_updated,
            if (updatedText.isNotEmpty()) View.VISIBLE else View.GONE
        )

        bindHourlyStrip(views, payload.hours, includePrecip = true)
        bindDailyPanel(views, payload.days)
        views.setOnClickPendingIntent(R.id.widget_root, createLaunchIntent(context, 1044))
        manager.updateAppWidget(appWidgetId, views)
    }

    private fun bindCommonHeader(views: RemoteViews, payload: WidgetPayload) {
        views.setTextViewText(R.id.widget_city, payload.city)
        views.setTextViewText(R.id.widget_temp, payload.temp)
        views.setTextViewText(R.id.widget_conditions, payload.conditions)
        views.setImageViewResource(R.id.widget_icon, resolveIconRes(payload.icon))
        views.setViewVisibility(
            R.id.widget_locate,
            if (payload.isHere && !payload.isEmpty) View.VISIBLE else View.GONE
        )
    }

    private fun bindHiLow(views: RemoteViews, payload: WidgetPayload, containerId: Int) {
        val hasHiLow = payload.high.isNotEmpty() || payload.low.isNotEmpty()
        views.setViewVisibility(containerId, if (hasHiLow) View.VISIBLE else View.GONE)
        if (hasHiLow) {
            views.setTextViewText(R.id.widget_high, payload.high.ifEmpty { "--°" })
            views.setTextViewText(R.id.widget_low, payload.low.ifEmpty { "--°" })
        }
    }

    private fun bindHourlyStrip(
        views: RemoteViews,
        hours: List<HourEntry>,
        includePrecip: Boolean
    ) {
        if (hours.isEmpty()) {
            views.setViewVisibility(R.id.hourly_panel, View.GONE)
            return
        }
        views.setViewVisibility(R.id.hourly_panel, View.VISIBLE)

        val count = hours.size.coerceAtMost(6)
        for (i in 0 until 6) {
            if (i < count) {
                val entry = hours[i]
                views.setViewVisibility(HOUR_COL_IDS[i], View.VISIBLE)
                views.setTextViewText(HOUR_LABEL_IDS[i], entry.label)
                views.setImageViewResource(HOUR_ICON_IDS[i], resolveIconRes(entry.icon))
                views.setTextViewText(HOUR_TEMP_IDS[i], entry.temp)

                if (entry.isNow) {
                    views.setInt(HOUR_COL_IDS[i], "setBackgroundResource", R.drawable.widget_now_pill)
                    views.setTextColor(HOUR_LABEL_IDS[i], COLOR_WHITE)
                } else {
                    views.setInt(HOUR_COL_IDS[i], "setBackgroundResource", 0)
                    views.setTextColor(HOUR_LABEL_IDS[i], COLOR_SECONDARY)
                }

                if (includePrecip) {
                    val showPrecip = isMeaningfulPrecip(entry.precip)
                    views.setTextViewText(HOUR_PRECIP_IDS[i], if (showPrecip) entry.precip else "")
                    views.setViewVisibility(
                        HOUR_PRECIP_IDS[i],
                        if (showPrecip) View.VISIBLE else View.INVISIBLE
                    )
                }
            } else {
                views.setInt(HOUR_COL_IDS[i], "setBackgroundResource", 0)
                views.setViewVisibility(HOUR_COL_IDS[i], View.INVISIBLE)
            }
        }
    }

    private fun bindDailyPanel(views: RemoteViews, days: List<DayEntry>) {
        if (days.isEmpty()) {
            views.setViewVisibility(R.id.daily_panel, View.GONE)
            return
        }
        views.setViewVisibility(R.id.daily_panel, View.VISIBLE)

        val count = days.size.coerceAtMost(4)
        for (i in 0 until 4) {
            if (i < count) {
                val entry = days[i]
                views.setViewVisibility(DAY_ROW_IDS[i], View.VISIBLE)
                views.setTextViewText(DAY_LABEL_IDS[i], entry.day)
                views.setImageViewResource(DAY_ICON_IDS[i], resolveIconRes(entry.icon))

                val showPrecip = isMeaningfulPrecip(entry.precip)
                views.setTextViewText(DAY_PRECIP_IDS[i], if (showPrecip) entry.precip else "")
                views.setViewVisibility(
                    DAY_PRECIP_IDS[i],
                    if (showPrecip) View.VISIBLE else View.INVISIBLE
                )

                views.setTextViewText(DAY_LOW_IDS[i], entry.low)
                views.setTextViewText(DAY_HIGH_IDS[i], entry.high)
                views.setImageViewBitmap(
                    DAY_BAR_IDS[i],
                    createRangeBarBitmap(entry.barStart, entry.barEnd)
                )
            } else {
                views.setViewVisibility(DAY_ROW_IDS[i], View.GONE)
            }
        }
    }

    private fun createLaunchIntent(context: Context, requestCode: Int): PendingIntent {
        val intent = Intent(context, MainActivity::class.java).apply {
            flags = Intent.FLAG_ACTIVITY_NEW_TASK or
                Intent.FLAG_ACTIVITY_CLEAR_TOP or
                Intent.FLAG_ACTIVITY_SINGLE_TOP
        }
        return PendingIntent.getActivity(
            context,
            requestCode,
            intent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )
    }

    private fun createBackgroundBitmap(
        context: Context,
        skyKey: String,
        width: Int,
        height: Int,
        cornerRadius: Float,
        borderWidth: Float,
        isCompact4x1: Boolean
    ): Bitmap {
        val composed = Bitmap.createBitmap(width, height, Bitmap.Config.ARGB_8888)
        val composedCanvas = Canvas(composed)

        val options = BitmapFactory.Options().apply { inScaled = false }
        val raw = BitmapFactory.decodeResource(context.resources, resolveSkyRes(skyKey), options)
        if (raw != null) {
            val scale = max(width.toFloat() / raw.width, height.toFloat() / raw.height)
            val scaledW = raw.width * scale
            val scaledH = raw.height * scale
            val left = (width - scaledW) / 2f
            val top = (height - scaledH) / 2f
            val dst = RectF(left, top, left + scaledW, top + scaledH)
            val imgPaint = Paint(Paint.ANTI_ALIAS_FLAG or Paint.FILTER_BITMAP_FLAG)
            composedCanvas.drawBitmap(raw, null, dst, imgPaint)
            raw.recycle()
        } else {
            composedCanvas.drawColor(0xFF101F34.toInt())
        }

        drawSkyScrims(composedCanvas, width.toFloat(), height.toFloat(), skyKey, isCompact4x1)

        val output = Bitmap.createBitmap(width, height, Bitmap.Config.ARGB_8888)
        val outCanvas = Canvas(output)
        val rect = RectF(0f, 0f, width.toFloat(), height.toFloat())
        val shaderPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            shader = BitmapShader(composed, Shader.TileMode.CLAMP, Shader.TileMode.CLAMP)
        }
        outCanvas.drawRoundRect(rect, cornerRadius, cornerRadius, shaderPaint)
        composed.recycle()

        val inset = borderWidth / 2f
        val borderRect = RectF(inset, inset, width - inset, height - inset)
        val borderPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            style = Paint.Style.STROKE
            strokeWidth = borderWidth
            color = COLOR_BORDER
        }
        val borderRadius = max(0f, cornerRadius - inset)
        outCanvas.drawRoundRect(borderRect, borderRadius, borderRadius, borderPaint)

        return output
    }

    private fun drawSkyScrims(
        canvas: Canvas,
        width: Float,
        height: Float,
        skyKey: String,
        isCompact4x1: Boolean
    ) {
        val paint = Paint(Paint.ANTI_ALIAS_FLAG)
        val stops = floatArrayOf(0f, 0.5f, 1f)

        val key = skyKey.lowercase()
        val isDay = key == "clearday" || key == "clear_day" ||
            key == "partly" || key == "partlycloudy" || key == "partly_cloudy" ||
            key == "neutralday" || key == "neutral_day"
        val isNight = key == "clearnight" || key == "clear_night" ||
            key == "cloudynight" || key == "cloudy_night" ||
            key == "neutralnight" || key == "neutral_night"

        if (isDay) {
            paint.shader = LinearGradient(
                0f, 0f, 0f, height,
                intArrayOf(0x8C06295B.toInt(), 0x2B06295B, 0x0A06295B),
                stops, Shader.TileMode.CLAMP
            )
            canvas.drawRect(0f, 0f, width, height, paint)

            paint.shader = LinearGradient(
                0f, 0f, 0f, height,
                intArrayOf(0x3D06295B, 0x0A06295B, 0xB806295B.toInt()),
                stops, Shader.TileMode.CLAMP
            )
            canvas.drawRect(0f, 0f, width, height, paint)

            val washBottom = if (isCompact4x1) 0x3D052959 else 0x85052959.toInt()
            paint.shader = LinearGradient(
                0f, 0f, 0f, height,
                intArrayOf(0x0A052959, 0x1A052959, washBottom),
                stops, Shader.TileMode.CLAMP
            )
            canvas.drawRect(0f, 0f, width, height, paint)
        } else if (isNight) {
            paint.shader = LinearGradient(
                0f, 0f, 0f, height,
                intArrayOf(0x8C050D2C.toInt(), 0x2B050D2C, 0x0A050D2C),
                stops, Shader.TileMode.CLAMP
            )
            canvas.drawRect(0f, 0f, width, height, paint)

            paint.shader = LinearGradient(
                0f, 0f, 0f, height,
                intArrayOf(0x3D050D2C, 0x0A050D2C, 0xB8050D2C.toInt()),
                stops, Shader.TileMode.CLAMP
            )
            canvas.drawRect(0f, 0f, width, height, paint)

            val washBottom = if (isCompact4x1) 0x3D050D2C else 0x85050D2C.toInt()
            paint.shader = LinearGradient(
                0f, 0f, 0f, height,
                intArrayOf(0x0A050D2C, 0x1A050D2C, washBottom),
                stops, Shader.TileMode.CLAMP
            )
            canvas.drawRect(0f, 0f, width, height, paint)
        } else {
            paint.shader = LinearGradient(
                0f, 0f, 0f, height,
                intArrayOf(0x8C0B203A.toInt(), 0x2B0B203A, 0x0A0B203A),
                stops, Shader.TileMode.CLAMP
            )
            canvas.drawRect(0f, 0f, width, height, paint)

            val darkBottom = if (isCompact4x1) 0x6B0B203A else 0xB80B203A.toInt()
            paint.shader = LinearGradient(
                0f, 0f, 0f, height,
                intArrayOf(0x3D0B203A, 0x0A0B203A, darkBottom),
                stops, Shader.TileMode.CLAMP
            )
            canvas.drawRect(0f, 0f, width, height, paint)

            paint.shader = LinearGradient(
                0f, 0f, 0f, height,
                intArrayOf(0x12071B35, 0x2E071B35, 0x61071B35),
                stops, Shader.TileMode.CLAMP
            )
            canvas.drawRect(0f, 0f, width, height, paint)
        }
    }

    private fun createRangeBarBitmap(barStart: Float, barEnd: Float): Bitmap {
        val width = 140
        val height = 10
        val w = width.toFloat()
        val h = height.toFloat()
        val radius = h / 2f

        val bitmap = Bitmap.createBitmap(width, height, Bitmap.Config.ARGB_8888)
        val canvas = Canvas(bitmap)

        val trackPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = COLOR_BAR_TRACK }
        canvas.drawRoundRect(RectF(0f, 0f, w, h), radius, radius, trackPaint)

        var startPx = barStart.coerceIn(0f, 1f) * w
        var endPx = barEnd.coerceIn(0f, 1f) * w
        if (endPx < startPx) {
            val tmp = startPx
            startPx = endPx
            endPx = tmp
        }
        if (endPx - startPx < h) {
            val mid = (startPx + endPx) / 2f
            startPx = (mid - radius).coerceAtLeast(0f)
            endPx = (startPx + h).coerceAtMost(w)
            startPx = (endPx - h).coerceAtLeast(0f)
        }

        val activePaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            shader = LinearGradient(
                0f, 0f, w, 0f,
                COLOR_BAR_START, COLOR_BAR_END,
                Shader.TileMode.CLAMP
            )
        }
        canvas.drawRoundRect(RectF(startPx, 0f, endPx, h), radius, radius, activePaint)
        return bitmap
    }

    private fun resolveSkyRes(skyKey: String): Int {
        return when (skyKey.lowercase()) {
            "clearday", "clear_day" -> R.drawable.widget_sky_clear_day
            "clearnight", "clear_night" -> R.drawable.widget_sky_clear_night
            "cloudynight", "cloudy_night" -> R.drawable.widget_sky_cloudy_night
            "fog", "mist", "haze" -> R.drawable.widget_sky_fog
            "heavyrain", "heavy_rain" -> R.drawable.widget_sky_heavy_rain
            "lightrain", "light_rain", "rain" -> R.drawable.widget_sky_light_rain
            "neutralday", "neutral_day" -> R.drawable.widget_sky_neutral_day
            "neutralnight", "neutral_night" -> R.drawable.widget_sky_neutral_night
            "overcast", "cloudy" -> R.drawable.widget_sky_overcast
            "partly", "partlycloudy", "partly_cloudy" -> R.drawable.widget_sky_partly
            "snow", "sleet" -> R.drawable.widget_sky_snow
            "storm", "thunder", "thunderstorm" -> R.drawable.widget_sky_storm
            else -> R.drawable.widget_sky_neutral_night
        }
    }

    private fun resolveIconRes(iconKey: String): Int {
        return when (iconKey.lowercase()) {
            "sun", "clear", "clearday", "clear_day" -> R.drawable.widget_icon_sun
            "moon", "clearnight", "clear_night" -> R.drawable.widget_icon_moon
            "partly", "partlycloudy", "partly_cloudy" -> R.drawable.widget_icon_partly
            "cloud", "cloudy", "overcast", "cloudynight", "cloudy_night" -> R.drawable.widget_icon_cloud
            "rain", "lightrain", "heavyrain", "light_rain", "heavy_rain", "drizzle", "showers" ->
                R.drawable.widget_icon_rain
            "storm", "thunder", "thunderstorm" -> R.drawable.widget_icon_storm
            "snow", "sleet" -> R.drawable.widget_icon_snow
            "fog", "mist", "haze" -> R.drawable.widget_icon_fog
            else -> R.drawable.widget_icon_partly
        }
    }

    private fun isMeaningfulPrecip(precip: String): Boolean {
        val cleaned = precip.trim()
        if (cleaned.isEmpty()) return false
        if (cleaned == "0%" || cleaned == "0" || cleaned == "--" || cleaned == "—") return false
        return true
    }

    private fun optCleanString(obj: JSONObject, key: String, fallback: String): String {
        if (!obj.has(key) || obj.isNull(key)) return fallback
        val value = obj.optString(key, fallback).trim()
        return if (value.isEmpty() || value == "null") fallback else value
    }

    private fun parsePayload(rawJson: String?): WidgetPayload {
        if (rawJson.isNullOrBlank()) return EMPTY_PAYLOAD
        return try {
            val json = JSONObject(rawJson)
            val city = optCleanString(json, "city", "True Weather")
            val temp = optCleanString(json, "temp", "--°")
            val conditions = optCleanString(json, "conditions", "Tap to load")
            val high = optCleanString(json, "high", "")
            val low = optCleanString(json, "low", "")
            val icon = optCleanString(json, "icon", "partly")
            val skyKey = optCleanString(json, "skyKey", "neutralNight")
            val updated = optCleanString(json, "updated", "")
            val isHere = json.optBoolean("isHere", false)

            val hoursList = mutableListOf<HourEntry>()
            val hoursArray = json.optJSONArray("hours")
            if (hoursArray != null) {
                val limit = hoursArray.length().coerceAtMost(6)
                for (i in 0 until limit) {
                    val item = hoursArray.optJSONObject(i) ?: continue
                    hoursList.add(
                        HourEntry(
                            label = optCleanString(item, "label", ""),
                            temp = optCleanString(item, "temp", "--°"),
                            icon = optCleanString(item, "icon", icon),
                            precip = optCleanString(item, "precip", ""),
                            isNow = item.optBoolean("isNow", i == 0)
                        )
                    )
                }
            }

            val daysList = mutableListOf<DayEntry>()
            val daysArray = json.optJSONArray("days")
            if (daysArray != null) {
                val limit = daysArray.length().coerceAtMost(4)
                for (i in 0 until limit) {
                    val item = daysArray.optJSONObject(i) ?: continue
                    val start = item.optDouble("barStart", 0.0).toFloat()
                    val end = item.optDouble("barEnd", 1.0).toFloat()
                    daysList.add(
                        DayEntry(
                            day = optCleanString(item, "day", ""),
                            icon = optCleanString(item, "icon", icon),
                            precip = optCleanString(item, "precip", ""),
                            low = optCleanString(item, "low", ""),
                            high = optCleanString(item, "high", ""),
                            barStart = if (start.isNaN()) 0f else start.coerceIn(0f, 1f),
                            barEnd = if (end.isNaN()) 1f else end.coerceIn(0f, 1f)
                        )
                    )
                }
            }

            WidgetPayload(
                isEmpty = false,
                city = city,
                isHere = isHere,
                temp = temp,
                conditions = conditions,
                high = high,
                low = low,
                icon = icon,
                skyKey = skyKey,
                updated = updated,
                hours = hoursList,
                days = daysList
            )
        } catch (_: Exception) {
            EMPTY_PAYLOAD
        }
    }
}
