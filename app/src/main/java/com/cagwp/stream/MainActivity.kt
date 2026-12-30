package com.cagwp.stream

import android.annotation.SuppressLint
import android.app.Activity
import android.app.AlertDialog
import android.graphics.Color
import android.os.Build
import android.os.Bundle
import android.provider.Settings
import android.text.InputType
import android.view.Gravity
import android.view.KeyEvent
import android.view.View
import android.view.ViewGroup
import android.view.WindowManager
import android.webkit.JavascriptInterface
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.EditText
import android.widget.FrameLayout
import androidx.annotation.OptIn
import androidx.media3.common.C
import androidx.media3.common.MediaItem
import androidx.media3.common.PlaybackException
import androidx.media3.common.Player
import androidx.media3.common.Tracks
import androidx.media3.common.TrackSelectionOverride
import androidx.media3.common.util.UnstableApi
import androidx.media3.datasource.DefaultHttpDataSource
import androidx.media3.exoplayer.ExoPlayer
import androidx.media3.exoplayer.hls.HlsMediaSource
import androidx.media3.exoplayer.source.DefaultMediaSourceFactory
import androidx.media3.ui.AspectRatioFrameLayout
import androidx.media3.ui.PlayerView
import androidx.webkit.WebViewAssetLoader
import org.json.JSONArray
import org.json.JSONObject
import java.io.File
import java.io.IOException
import java.net.HttpURLConnection
import java.net.URL
import java.security.MessageDigest
import javax.crypto.Mac
import javax.crypto.spec.SecretKeySpec

/**
 * CAGWP STREAM para Fire TV / Android TV.
 *
 * Arquitectura (la interfaz es la misma de la versión Roku):
 *  - WebView transparente (arriba): dibuja la interfaz HTML 1920x1080 de assets/www.
 *  - PlayerView / ExoPlayer (debajo): reproduce el vídeo en el "hueco" que deja la interfaz.
 *  - Puente JS "Android": reproducción, pistas de audio/subtítulos, teclado del sistema, descargas.
 */
@OptIn(UnstableApi::class)
class MainActivity : Activity() {

    private lateinit var root: FrameLayout
    private lateinit var web: WebView
    private lateinit var playerView: PlayerView
    private var player: ExoPlayer? = null
    private var lastState = ""
    private var wasPlaying = false
    private lateinit var dlDir: File

    companion object {
        const val UA = "Mozilla/5.0 (Linux; Android 9; AFTMM) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/110.0.0.0 Safari/537.36"
        const val BG = 0xFF070914.toInt()
        private const val SECRET = "bd14391347c0bdb2aaa08383ad98f77f77f91985b22751a7"   // la misma clave del servidor de licencias
    }

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        dlDir = File(filesDir, "dl").apply { mkdirs() }

        root = FrameLayout(this)
        root.setBackgroundColor(BG)

        playerView = PlayerView(this).apply {
            useController = false
            setShutterBackgroundColor(BG)
            resizeMode = AspectRatioFrameLayout.RESIZE_MODE_FIT
            visibility = View.INVISIBLE
            isFocusable = false
        }
        root.addView(playerView, FrameLayout.LayoutParams(10, 10))

        web = WebView(this)
        web.setBackgroundColor(Color.TRANSPARENT)
        web.setLayerType(View.LAYER_TYPE_HARDWARE, null)
        web.isFocusable = false
        root.addView(web, FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT))
        setContentView(root)

        initPlayer()
        initWeb()
        hideSystemUi()
    }

    // ------------------------------------------------------------ WebView
    @SuppressLint("SetJavaScriptEnabled")
    private fun initWeb() {
        val s = web.settings
        s.javaScriptEnabled = true
        s.domStorageEnabled = true
        s.mediaPlaybackRequiresUserGesture = false
        s.mixedContentMode = WebSettings.MIXED_CONTENT_ALWAYS_ALLOW
        s.allowFileAccess = false
        s.cacheMode = WebSettings.LOAD_DEFAULT
        s.useWideViewPort = true
        s.loadWithOverviewMode = true

        val loader = WebViewAssetLoader.Builder()
            .addPathHandler("/assets/", WebViewAssetLoader.AssetsPathHandler(this))
            .addPathHandler("/files/", WebViewAssetLoader.InternalStoragePathHandler(this, dlDir))
            .build()
        web.webViewClient = object : WebViewClient() {
            override fun shouldInterceptRequest(view: WebView, request: WebResourceRequest): WebResourceResponse? {
                return loader.shouldInterceptRequest(request.url)
            }
        }
        web.addJavascriptInterface(Bridge(), "Android")
        web.loadUrl("https://appassets.androidplatform.net/assets/www/index.html")
    }

    private fun hideSystemUi() {
        @Suppress("DEPRECATION")
        window.decorView.systemUiVisibility = (View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                or View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION
                or View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                or View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                or View.SYSTEM_UI_FLAG_FULLSCREEN
                or View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY)
    }

    // ------------------------------------------------------------ Reproductor
    private fun initPlayer() {
        val p = ExoPlayer.Builder(this).build()
        p.playWhenReady = true
        p.addListener(object : Player.Listener {
            override fun onPlaybackStateChanged(playbackState: Int) = notifyState()
            override fun onIsPlayingChanged(isPlaying: Boolean) = notifyState()
            override fun onPlayerError(error: PlaybackException) {
                sendState("error", error.errorCode, error.errorCodeName, true)
            }
            override fun onTracksChanged(tracks: Tracks) = sendTracks(tracks)
        })
        playerView.player = p
        player = p
    }

    private fun notifyState() {
        val p = player ?: return
        val s = when (p.playbackState) {
            Player.STATE_BUFFERING -> "buffering"
            Player.STATE_READY -> if (p.playWhenReady) "playing" else "paused"
            Player.STATE_ENDED -> "stopped"
            else -> return
        }
        sendState(s, 0, "", false)
    }

    private fun sendState(s: String, code: Int, msg: String, force: Boolean) {
        if (!force && s == lastState) return
        lastState = s
        sendJson(JSONObject().put("t", "vstate").put("s", s).put("code", code).put("msg", msg))
    }

    private fun sendTracks(tracks: Tracks) {
        val audio = JSONArray()
        val subs = JSONArray()
        for (gi in 0 until tracks.groups.size) {
            val g = tracks.groups[gi]
            if (g.type != C.TRACK_TYPE_AUDIO && g.type != C.TRACK_TYPE_TEXT) continue
            for (i in 0 until g.length) {
                if (!g.isTrackSupported(i)) continue
                val f = g.getTrackFormat(i)
                val o = JSONObject()
                    .put("id", "$gi:$i")
                    .put("lang", f.language ?: "")
                    .put("name", f.label ?: "")
                    .put("sel", g.isTrackSelected(i))
                if (g.type == C.TRACK_TYPE_AUDIO) audio.put(o) else subs.put(o)
            }
        }
        sendJson(JSONObject().put("t", "tracks").put("audio", audio).put("subs", subs))
    }

    private fun doPlay(url: String, ref: String, ua: String, fmt: String) {
        val p = player ?: return
        val props = HashMap<String, String>()
        if (ref.isNotEmpty()) props["Referer"] = ref
        val dsf = DefaultHttpDataSource.Factory()
            .setUserAgent(if (ua.isNotEmpty()) ua else UA)
            .setAllowCrossProtocolRedirects(true)
            .setConnectTimeoutMs(15000)
            .setReadTimeoutMs(15000)
            .setDefaultRequestProperties(props)
        val item = MediaItem.fromUri(url)
        val src = if (fmt == "hls") {
            HlsMediaSource.Factory(dsf).setAllowChunklessPreparation(true).createMediaSource(item)
        } else {
            DefaultMediaSourceFactory(dsf).createMediaSource(item)
        }
        // cada reproducción empieza sin subtítulos y sin selecciones previas (como en Roku)
        p.trackSelectionParameters = p.trackSelectionParameters.buildUpon()
            .clearOverrides()
            .setTrackTypeDisabled(C.TRACK_TYPE_TEXT, true)
            .build()
        lastState = ""
        p.setMediaSource(src)
        p.prepare()
        p.playWhenReady = true
    }

    private fun doSelect(id: String, isAudio: Boolean) {
        val p = player ?: return
        val params = p.trackSelectionParameters.buildUpon()
        if (!isAudio && id == "off") {
            params.setTrackTypeDisabled(C.TRACK_TYPE_TEXT, true)
            p.trackSelectionParameters = params.build()
            return
        }
        val parts = id.split(":")
        if (parts.size != 2) return
        val gi = parts[0].toIntOrNull() ?: return
        val ti = parts[1].toIntOrNull() ?: return
        val groups = p.currentTracks.groups
        if (gi < 0 || gi >= groups.size) return
        val g = groups[gi]
        if (ti < 0 || ti >= g.length) return
        if (!isAudio) params.setTrackTypeDisabled(C.TRACK_TYPE_TEXT, false)
        params.setOverrideForType(TrackSelectionOverride(g.mediaTrackGroup, ti))
        p.trackSelectionParameters = params.build()
    }

    private fun doSetRect(fx: Double, fy: Double, fw: Double, fh: Double, vis: Boolean) {
        val w = root.width
        val h = root.height
        if (w <= 0 || h <= 0) return
        val lp = FrameLayout.LayoutParams(
            maxOf(1, (fw * w).toInt()), maxOf(1, (fh * h).toInt())
        )
        lp.leftMargin = (fx * w).toInt()
        lp.topMargin = (fy * h).toInt()
        playerView.layoutParams = lp
        playerView.visibility = if (vis) View.VISIBLE else View.INVISIBLE
    }

    // ------------------------------------------------------------ Red
    private fun open(url: String): HttpURLConnection {
        var u = url
        for (i in 0 until 6) {
            val c = URL(u).openConnection() as HttpURLConnection
            c.connectTimeout = 12000
            c.readTimeout = 15000
            c.instanceFollowRedirects = false
            c.setRequestProperty("User-Agent", UA)
            c.setRequestProperty("Accept", "*/*")
            val code = c.responseCode
            if (code in 300..399) {
                val loc = c.getHeaderField("Location") ?: break
                u = URL(URL(u), loc).toString()
                c.disconnect()
                continue
            }
            if (code != 200) {
                c.disconnect()
                throw IOException("HTTP $code")
            }
            return c
        }
        throw IOException("Demasiadas redirecciones")
    }

    // ------------------------------------------------------------ Mensajes a JS
    private fun sendJson(o: JSONObject) {
        val js = o.toString().replace("\u2028", "\\u2028").replace("\u2029", "\\u2029")
        runOnUiThread { web.evaluateJavascript("window.__native($js)", null) }
    }

    private fun sendCb(id: Int, data: Any?) {
        sendJson(JSONObject().put("t", "cb").put("id", id).put("data", data ?: JSONObject.NULL))
    }

    // ------------------------------------------------------------ Puente JS
    inner class Bridge {
        /** ID del equipo: CAGWP-XXXXX-XXXXX-XXXXX-XXXXX */
        @JavascriptInterface
        fun licId(salt: String): String {
            val aid = Settings.Secure.getString(contentResolver, Settings.Secure.ANDROID_ID) ?: ""
            val h = hex(MessageDigest.getInstance("SHA-256").digest((aid + salt).toByteArray())).uppercase()
            return "CAGWP-" + h.substring(0, 20).chunked(5).joinToString("-")
        }

        @JavascriptInterface
        fun deviceName(): String = "${Build.MANUFACTURER} ${Build.MODEL} (Fire TV)"

        @JavascriptInterface
        fun sign(text: String): String {
            val mac = Mac.getInstance("HmacSHA256")
            mac.init(SecretKeySpec(SECRET.toByteArray(), "HmacSHA256"))
            return hex(mac.doFinal(text.toByteArray()))
        }

        /** GET (body vacío) o POST JSON al servidor de licencias. Responde {code, text}. */
        @JavascriptInterface
        fun http(url: String, body: String, cbId: Int) {
            Thread {
                val res = JSONObject().put("code", 0).put("text", "")
                try {
                    val c = URL(url).openConnection() as HttpURLConnection
                    c.connectTimeout = 10000
                    c.readTimeout = 10000
                    if (body.isNotEmpty()) {
                        val bytes = body.toByteArray()
                        c.requestMethod = "POST"
                        c.doOutput = true
                        c.setRequestProperty("Content-Type", "application/json")
                        c.setFixedLengthStreamingMode(bytes.size)
                        c.outputStream.use { it.write(bytes) }
                    }
                    val code = c.responseCode
                    res.put("code", code)
                    if (code == 200) res.put("text", c.inputStream.bufferedReader().use { it.readText() })
                    c.disconnect()
                } catch (e: Exception) {
                    // sin conexión: code queda en 0
                }
                sendCb(cbId, res)
            }.start()
        }

        private fun hex(b: ByteArray): String = b.joinToString("") { "%02x".format(it) }

        @JavascriptInterface
        fun play(url: String, ref: String, ua: String, fmt: String) {
            runOnUiThread { doPlay(url, ref, ua, fmt) }
        }

        @JavascriptInterface
        fun stop() {
            runOnUiThread { player?.let { it.stop(); it.clearMediaItems() }; lastState = "" }
        }

        @JavascriptInterface
        fun pause() { runOnUiThread { player?.playWhenReady = false } }

        @JavascriptInterface
        fun resume() { runOnUiThread { player?.playWhenReady = true } }

        @JavascriptInterface
        fun setRect(fx: Double, fy: Double, fw: Double, fh: Double, vis: Boolean) {
            runOnUiThread { doSetRect(fx, fy, fw, fh, vis) }
        }

        @JavascriptInterface
        fun selectAudio(id: String) { runOnUiThread { doSelect(id, true) } }

        @JavascriptInterface
        fun selectSub(id: String) { runOnUiThread { doSelect(id, false) } }

        @JavascriptInterface
        fun exit() { runOnUiThread { finish() } }

        /** Teclado del sistema (mando, voz Alexa o app móvil de Fire TV). */
        @JavascriptInterface
        fun prompt(title: String, initial: String, multiline: Boolean, cbId: Int) {
            runOnUiThread {
                val et = EditText(this@MainActivity)
                et.setText(initial)
                if (multiline) {
                    et.inputType = InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_FLAG_MULTI_LINE
                    et.setSingleLine(false)
                    et.minLines = 4
                    et.gravity = Gravity.TOP
                } else {
                    et.inputType = InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_VARIATION_URI
                    et.setSingleLine(true)
                }
                et.setSelection(et.text.length)
                var answered = false
                val answer = { v: String? ->
                    if (!answered) { answered = true; sendCb(cbId, v) }
                }
                val dlg = AlertDialog.Builder(this@MainActivity, android.R.style.Theme_DeviceDefault_Dialog_Alert)
                    .setTitle(title)
                    .setView(et)
                    .setPositiveButton("Aceptar") { _, _ -> answer(et.text.toString()) }
                    .setNegativeButton("Cancelar") { _, _ -> answer(null) }
                    .setOnCancelListener { answer(null) }
                    .create()
                dlg.window?.setSoftInputMode(WindowManager.LayoutParams.SOFT_INPUT_STATE_VISIBLE)
                dlg.show()
                et.requestFocus()
            }
        }

        /** Descarga una lista M3U a archivo interno (/files/<name> dentro de la app). */
        @JavascriptInterface
        fun download(url: String, name: String, cbId: Int) {
            Thread {
                val ok = try {
                    val safe = name.replace(Regex("[^A-Za-z0-9._-]"), "_")
                    val c = open(url)
                    val out = File(dlDir, safe)
                    c.inputStream.use { i -> out.outputStream().use { o -> i.copyTo(o) } }
                    c.disconnect()
                    true
                } catch (e: Exception) {
                    false
                }
                sendCb(cbId, ok)
            }.start()
        }

        /** Descarga un texto pequeño (skin.json) sin restricciones CORS. */
        @JavascriptInterface
        fun fetchText(url: String, cbId: Int) {
            Thread {
                val t = try {
                    val c = open(url)
                    val s = c.inputStream.bufferedReader().use { it.readText() }
                    c.disconnect()
                    if (s.length > 300000) "" else s
                } catch (e: Exception) {
                    ""
                }
                sendCb(cbId, t)
            }.start()
        }
    }

    // ------------------------------------------------------------ Mando a distancia
    private fun mapKey(c: Int): String? = when (c) {
        KeyEvent.KEYCODE_DPAD_UP -> "up"
        KeyEvent.KEYCODE_DPAD_DOWN -> "down"
        KeyEvent.KEYCODE_DPAD_LEFT -> "left"
        KeyEvent.KEYCODE_DPAD_RIGHT -> "right"
        KeyEvent.KEYCODE_DPAD_CENTER, KeyEvent.KEYCODE_ENTER, KeyEvent.KEYCODE_NUMPAD_ENTER -> "OK"
        KeyEvent.KEYCODE_BACK, KeyEvent.KEYCODE_ESCAPE -> "back"
        KeyEvent.KEYCODE_MEDIA_PLAY_PAUSE, KeyEvent.KEYCODE_MEDIA_PLAY, KeyEvent.KEYCODE_MEDIA_PAUSE -> "play"
        KeyEvent.KEYCODE_MENU -> "options"
        KeyEvent.KEYCODE_MEDIA_FAST_FORWARD -> "fastforward"
        KeyEvent.KEYCODE_MEDIA_REWIND -> "rewind"
        KeyEvent.KEYCODE_MEDIA_STOP -> "replay"
        else -> null
    }

    override fun dispatchKeyEvent(event: KeyEvent): Boolean {
        val k = mapKey(event.keyCode) ?: return super.dispatchKeyEvent(event)
        if (event.action == KeyEvent.ACTION_DOWN) {
            web.evaluateJavascript("window.__key('$k')") { r ->
                if (k == "back" && (r == "false" || r == "null")) finish()
            }
        }
        return true
    }

    // ------------------------------------------------------------ Ciclo de vida
    override fun onResume() {
        super.onResume()
        hideSystemUi()
        web.onResume()
        if (wasPlaying) player?.playWhenReady = true
    }

    override fun onPause() {
        wasPlaying = (player?.playWhenReady == true) && (player?.mediaItemCount ?: 0) > 0
        player?.playWhenReady = false
        web.onPause()
        super.onPause()
    }

    override fun onWindowFocusChanged(hasFocus: Boolean) {
        super.onWindowFocusChanged(hasFocus)
        if (hasFocus) hideSystemUi()
    }

    override fun onDestroy() {
        player?.release()
        player = null
        web.destroy()
        super.onDestroy()
    }
}
