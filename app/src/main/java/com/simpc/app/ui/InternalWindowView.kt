package com.simpc.app.ui

import android.annotation.SuppressLint
import android.content.Context
import android.graphics.Color
import android.graphics.drawable.GradientDrawable
import android.util.AttributeSet
import android.view.KeyEvent
import android.view.LayoutInflater
import android.view.MotionEvent
import android.view.PointerIcon
import android.view.View
import android.view.inputmethod.EditorInfo
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.FrameLayout
import androidx.core.content.ContextCompat
import androidx.webkit.WebViewAssetLoader
import com.simpc.app.BuildConfig
import com.simpc.app.R
import com.simpc.app.cloud.SimPcCloudBridge
import com.simpc.app.databinding.ViewInternalWindowBinding
import com.simpc.app.desktop.ResizeHandle
import com.simpc.app.desktop.WindowBoundsEngine
import com.simpc.app.desktop.WindowRect
import com.simpc.app.games.InternalWindowKind
import com.simpc.app.games.InternalWindowState

/**
 * Zero-Shizuku native floating PC window hosting either:
 * - A built-in HTML5 Canvas/WebGL Game (with native 0ms mouse, keyboard, and touch support!)
 * - A full PC Web Browser tab (YouTube, Music, Web apps) running concurrently alongside games!
 *
 * Shares the exact 8-edge/4-corner free resizing, live Windows hover cursors (↔/↕/↖↘/↗↙),
 * Z-order stacking, minimize-while-alive, and maximize mechanics of SimPC Desktop.
 */
@SuppressLint("ClickableViewAccessibility", "SetJavaScriptEnabled")
class InternalWindowView @JvmOverloads constructor(
    context: Context,
    attrs: AttributeSet? = null
) : FrameLayout(context, attrs) {

    interface Listener {
        fun getDesktopSize(): Pair<Int, Int>
        fun onInternalWindowFocused(windowId: Int)
        fun onInternalWindowBoundsChanged(windowId: Int, newBounds: WindowRect)
        fun onInternalWindowMinimize(windowId: Int)
        fun onInternalWindowMaximizeToggle(windowId: Int)
        fun onInternalWindowClose(windowId: Int)
        fun onInternalWindowCloneSlot(windowId: Int, gameId: String)
        fun onInternalWindowTitleChanged(windowId: Int, title: String)
    }

    private val binding = ViewInternalWindowBinding.inflate(LayoutInflater.from(context), this, true)
    private val density = resources.displayMetrics.density
    private val edgeHitPx = 11f * density
    private val cornerHitPx = 22f * density
    private val minWindowWidthPx = (240f * density).toInt()
    private val minWindowHeightPx = (170f * density).toInt()

    private val assetLoader = WebViewAssetLoader.Builder()
        .addPathHandler("/assets/", WebViewAssetLoader.AssetsPathHandler(context.applicationContext))
        .build()

    var windowId: Int = -1
    var listener: Listener? = null

    private var currentState: InternalWindowState? = null
    private var hasLoadedInitialUrl = false
    private var desktopUserAgentEnabled = false
    private var cloudBridge: SimPcCloudBridge? = null
    private var lastFocusedSent: Boolean? = null

    private var activeResizeHandle: ResizeHandle = ResizeHandle.NONE
    private var resizeStartRawX = 0f
    private var resizeStartRawY = 0f
    private var resizeStartRect = WindowRect(0, 0, 0, 0)

    private var isMovingTitlebar = false
    private var moveStartRawX = 0f
    private var moveStartRawY = 0f
    private var moveStartRect = WindowRect(0, 0, 0, 0)
    private var lastTitlebarTapMs = 0L

    init {
        configureWebView()
        setupTitlebarAndBrowserControls()
    }

    private fun configureWebView() {
        val wv = binding.internalWebView
        wv.setLayerType(View.LAYER_TYPE_NONE, null)
        wv.setBackgroundColor(Color.parseColor("#080C14"))

        wv.settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true
            mediaPlaybackRequiresUserGesture = false
            useWideViewPort = true
            loadWithOverviewMode = true
            builtInZoomControls = false
            displayZoomControls = false
            allowFileAccess = false
            allowContentAccess = true
            mixedContentMode = WebSettings.MIXED_CONTENT_COMPATIBILITY_MODE
            cacheMode = WebSettings.LOAD_DEFAULT
        }

        wv.webChromeClient = object : WebChromeClient() {
            override fun onReceivedTitle(view: WebView?, title: String?) {
                val st = currentState ?: return
                if (st.kind == InternalWindowKind.BROWSER && !title.isNullOrBlank()) {
                    listener?.onInternalWindowTitleChanged(windowId, title.take(28))
                }
            }
        }

        wv.webViewClient = object : WebViewClient() {
            override fun shouldInterceptRequest(
                view: WebView,
                request: WebResourceRequest
            ): WebResourceResponse? {
                val res = assetLoader.shouldInterceptRequest(request.url) ?: return null
                val path = request.url.path.orEmpty()
                when {
                    path.endsWith(".js", ignoreCase = true) || path.endsWith(".mjs", ignoreCase = true) ->
                        res.mimeType = "application/javascript"
                    path.endsWith(".css", ignoreCase = true) ->
                        res.mimeType = "text/css"
                }
                return res
            }

            override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean {
                val st = currentState
                val host = request.url.host?.lowercase().orEmpty()
                if (st?.kind == InternalWindowKind.GAME) {
                    // Security invariant: Game WebViews with Cloud Bridge NEVER navigate outside internal assets
                    return host != "appassets.androidplatform.net"
                }
                val scheme = request.url.scheme?.lowercase().orEmpty()
                if (scheme == "http" || scheme == "https") {
                    return false // Keep web navigation inside this SimPC Browser window!
                }
                return true
            }

            override fun onPageFinished(view: WebView?, url: String?) {
                if (currentState?.kind == InternalWindowKind.BROWSER && !url.isNullOrBlank()) {
                    if (!binding.etBrowserUrl.hasFocus()) {
                        binding.etBrowserUrl.setText(url)
                    }
                }
            }
        }
    }

    private fun setupTitlebarAndBrowserControls() {
        binding.btnInternalMinimize.setOnClickListener { listener?.onInternalWindowMinimize(windowId) }
        binding.btnInternalMaximize.setOnClickListener { listener?.onInternalWindowMaximizeToggle(windowId) }
        binding.btnInternalClose.setOnClickListener { listener?.onInternalWindowClose(windowId) }
        binding.btnInternalReload.setOnClickListener { binding.internalWebView.reload() }
        binding.btnInternalCloneSlot.setOnClickListener {
            val st = currentState ?: return@setOnClickListener
            if (st.kind == InternalWindowKind.GAME) {
                listener?.onInternalWindowCloneSlot(windowId, st.appKey)
            }
        }

        // Browser navigation & quick bookmarks
        binding.btnBrowserBack.setOnClickListener {
            if (binding.internalWebView.canGoBack()) binding.internalWebView.goBack()
        }
        binding.btnBrowserForward.setOnClickListener {
            if (binding.internalWebView.canGoForward()) binding.internalWebView.goForward()
        }
        binding.btnQuickYt.setOnClickListener { navigateBrowser("https://m.youtube.com") }
        binding.btnQuickMusic.setOnClickListener { navigateBrowser("https://music.youtube.com") }
        binding.btnQuickGoogle.setOnClickListener { navigateBrowser("https://www.google.com") }
        binding.btnDesktopUa.setOnClickListener {
            desktopUserAgentEnabled = !desktopUserAgentEnabled
            binding.internalWebView.settings.userAgentString = if (desktopUserAgentEnabled) {
                DESKTOP_CHROME_UA
            } else {
                null
            }
            binding.btnDesktopUa.setBackgroundResource(
                if (desktopUserAgentEnabled) R.drawable.bg_pill_ui else R.drawable.bg_pill_neutral
            )
            binding.btnDesktopUa.setTextColor(
                ContextCompat.getColor(
                    context,
                    if (desktopUserAgentEnabled) R.color.text_primary else R.color.text_secondary
                )
            )
            binding.internalWebView.reload()
        }

        binding.etBrowserUrl.setOnEditorActionListener { v, actionId, event ->
            val isGo = actionId == EditorInfo.IME_ACTION_GO ||
                actionId == EditorInfo.IME_ACTION_DONE ||
                (event?.keyCode == KeyEvent.KEYCODE_ENTER && event.action == KeyEvent.ACTION_DOWN)
            if (isGo) {
                navigateBrowser(v.text?.toString().orEmpty())
                binding.internalWebView.requestFocus()
                true
            } else {
                false
            }
        }

        // Draggable titlebar + double-click Maximize/Restore
        binding.internalTitlebar.setOnTouchListener { _, event ->
            val state = currentState ?: return@setOnTouchListener false
            val (desktopW, desktopH) = listener?.getDesktopSize() ?: return@setOnTouchListener false

            when (event.actionMasked) {
                MotionEvent.ACTION_DOWN -> {
                    listener?.onInternalWindowFocused(windowId)
                    val now = System.currentTimeMillis()
                    if (now - lastTitlebarTapMs < 320L) {
                        lastTitlebarTapMs = 0L
                        isMovingTitlebar = false
                        listener?.onInternalWindowMaximizeToggle(windowId)
                        return@setOnTouchListener true
                    }
                    lastTitlebarTapMs = now
                    isMovingTitlebar = true
                    moveStartRawX = event.rawX
                    moveStartRawY = event.rawY
                    moveStartRect = if (state.isMaximized) {
                        val r = state.restoreBounds
                        val cx = (event.rawX - r.width / 2f).toInt().coerceIn(0, (desktopW - r.width).coerceAtLeast(0))
                        r.copy(x = cx, y = 0)
                    } else {
                        state.bounds
                    }
                    true
                }

                MotionEvent.ACTION_MOVE -> {
                    if (!isMovingTitlebar) return@setOnTouchListener false
                    val dx = (event.rawX - moveStartRawX).toInt()
                    val dy = (event.rawY - moveStartRawY).toInt()
                    if (kotlin.math.abs(dx) > 4 || kotlin.math.abs(dy) > 4) {
                        val moved = WindowBoundsEngine.applyMove(
                            start = moveStartRect,
                            dx = dx,
                            dy = dy,
                            desktopWidth = desktopW,
                            desktopHeight = desktopH
                        )
                        listener?.onInternalWindowBoundsChanged(windowId, moved)
                    }
                    true
                }

                MotionEvent.ACTION_UP, MotionEvent.ACTION_CANCEL -> {
                    isMovingTitlebar = false
                    true
                }

                else -> false
            }
        }
    }

    private fun navigateBrowser(rawInput: String) {
        val trimmed = rawInput.trim()
        if (trimmed.isEmpty()) return
        val url = when {
            trimmed.startsWith("http://", ignoreCase = true) ||
                trimmed.startsWith("https://", ignoreCase = true) -> trimmed
            trimmed.contains(".") && !trimmed.contains(" ") -> "https://$trimmed"
            else -> "https://www.google.com/search?q=${android.net.Uri.encode(trimmed)}"
        }
        binding.etBrowserUrl.setText(url)
        binding.internalWebView.loadUrl(url)
    }

    override fun onResolvePointerIcon(event: MotionEvent, pointerIndex: Int): PointerIcon? {
        val state = currentState
        if (state != null && !state.isMaximized) {
            val handle = if (activeResizeHandle != ResizeHandle.NONE) {
                activeResizeHandle
            } else {
                WindowBoundsEngine.hitTestHandle(
                    localX = event.getX(pointerIndex),
                    localY = event.getY(pointerIndex),
                    width = width.toFloat(),
                    height = height.toFloat(),
                    edgePx = edgeHitPx,
                    cornerPx = cornerHitPx
                )
            }
            val iconType = when (handle) {
                ResizeHandle.LEFT, ResizeHandle.RIGHT -> PointerIcon.TYPE_HORIZONTAL_DOUBLE_ARROW
                ResizeHandle.TOP, ResizeHandle.BOTTOM -> PointerIcon.TYPE_VERTICAL_DOUBLE_ARROW
                ResizeHandle.TOP_LEFT, ResizeHandle.BOTTOM_RIGHT -> PointerIcon.TYPE_TOP_LEFT_DIAGONAL_DOUBLE_ARROW
                ResizeHandle.TOP_RIGHT, ResizeHandle.BOTTOM_LEFT -> PointerIcon.TYPE_TOP_RIGHT_DIAGONAL_DOUBLE_ARROW
                ResizeHandle.NONE -> null
            }
            if (iconType != null) return PointerIcon.getSystemIcon(context, iconType)
        }
        return super.onResolvePointerIcon(event, pointerIndex)
    }

    override fun onInterceptTouchEvent(ev: MotionEvent): Boolean {
        val state = currentState ?: return super.onInterceptTouchEvent(ev)
        if (ev.actionMasked == MotionEvent.ACTION_DOWN) {
            listener?.onInternalWindowFocused(windowId)
            if (!state.isMaximized) {
                val handle = WindowBoundsEngine.hitTestHandle(
                    localX = ev.x,
                    localY = ev.y,
                    width = width.toFloat(),
                    height = height.toFloat(),
                    edgePx = edgeHitPx,
                    cornerPx = cornerHitPx
                )
                if (handle != ResizeHandle.NONE) {
                    activeResizeHandle = handle
                    resizeStartRawX = ev.rawX
                    resizeStartRawY = ev.rawY
                    resizeStartRect = state.bounds
                    binding.tvInternalResizeBadge.visibility = View.VISIBLE
                    binding.tvInternalResizeBadge.text = "${state.bounds.width}×${state.bounds.height}"
                    return true
                }
            }
        }
        return super.onInterceptTouchEvent(ev)
    }

    override fun onTouchEvent(event: MotionEvent): Boolean {
        if (activeResizeHandle == ResizeHandle.NONE) return super.onTouchEvent(event)
        val (desktopW, desktopH) = listener?.getDesktopSize() ?: return true

        when (event.actionMasked) {
            MotionEvent.ACTION_MOVE -> {
                val dx = (event.rawX - resizeStartRawX).toInt()
                val dy = (event.rawY - resizeStartRawY).toInt()
                val next = WindowBoundsEngine.applyResize(
                    start = resizeStartRect,
                    handle = activeResizeHandle,
                    dx = dx,
                    dy = dy,
                    minWidth = minWindowWidthPx,
                    minHeight = minWindowHeightPx,
                    desktopWidth = desktopW,
                    desktopHeight = desktopH
                )
                binding.tvInternalResizeBadge.text = "${next.width}×${next.height}"
                listener?.onInternalWindowBoundsChanged(windowId, next)
            }
            MotionEvent.ACTION_UP, MotionEvent.ACTION_CANCEL -> {
                activeResizeHandle = ResizeHandle.NONE
                binding.tvInternalResizeBadge.visibility = View.GONE
            }
        }
        return true
    }

    fun attachCloudBridge(bridge: SimPcCloudBridge, kind: InternalWindowKind = InternalWindowKind.GAME) {
        if (kind != InternalWindowKind.GAME) return
        if (currentState != null && currentState?.kind != InternalWindowKind.GAME) return
        if (cloudBridge == null) {
            cloudBridge = bridge
            bridge.attachTo(binding.internalWebView)
        }
    }

    fun dispatchCloudEvent(eventType: String, payloadJson: String) {
        if (currentState?.kind != InternalWindowKind.GAME) return
        val safeType = org.json.JSONObject.quote(eventType)
        binding.internalWebView.post {
            binding.internalWebView.evaluateJavascript(
                "window.dispatchEvent(new CustomEvent('simpc-cloud-event',{detail:{type:$safeType,payload:$payloadJson}}));",
                null
            )
        }
    }

    fun requestWebFocus() {
        binding.internalWebView.requestFocus()
    }

    fun destroyWebView() {
        cloudBridge?.dispose()
        cloudBridge = null
        runCatching {
            binding.internalWebView.stopLoading()
            binding.internalWebView.loadUrl("about:blank")
            binding.internalWebView.clearHistory()
            binding.internalWebView.destroy()
        }
    }

    fun render(state: InternalWindowState, isFocused: Boolean) {
        currentState = state

        // Keep game/music running smoothly even while minimized to Taskbar!
        visibility = if (state.isMinimized) View.INVISIBLE else View.VISIBLE
        isEnabled = !state.isMinimized

        val lp = (layoutParams as? FrameLayout.LayoutParams)
            ?: FrameLayout.LayoutParams(state.bounds.width, state.bounds.height)
        if (lp.width != state.bounds.width || lp.height != state.bounds.height ||
            lp.leftMargin != state.bounds.x || lp.topMargin != state.bounds.y
        ) {
            lp.width = state.bounds.width
            lp.height = state.bounds.height
            lp.leftMargin = state.bounds.x
            lp.topMargin = state.bounds.y
            layoutParams = lp
        }

        elevation = if (isFocused) 16f * density else 5f * density
        binding.internalWindowRoot.setBackgroundResource(
            if (isFocused) R.drawable.bg_tile_frame_focused_game else R.drawable.bg_tile_frame_default
        )
        val pad = if (state.isMaximized) 0 else (4 * density).toInt()
        binding.internalWindowRoot.setPadding(pad, pad, pad, pad)

        binding.tvInternalTitle.text = state.title
        binding.btnInternalMaximize.setImageResource(
            if (state.isMaximized) R.drawable.ic_restore else R.drawable.ic_maximize
        )
        binding.ivInternalResizeGrip.visibility = if (state.isMaximized) View.GONE else View.VISIBLE
        binding.browserToolbar.visibility =
            if (state.kind == InternalWindowKind.BROWSER) View.VISIBLE else View.GONE
        binding.btnInternalCloneSlot.visibility =
            if (state.kind == InternalWindowKind.GAME) View.VISIBLE else View.GONE

        val dotBg = GradientDrawable().apply {
            shape = GradientDrawable.OVAL
            setColor(runCatching { Color.parseColor(state.accentHex) }.getOrDefault(Color.parseColor("#10B981")))
        }
        binding.viewAccentDot.background = dotBg

        if (state.kind == InternalWindowKind.GAME && lastFocusedSent != isFocused) {
            lastFocusedSent = isFocused
            binding.internalWebView.post {
                binding.internalWebView.evaluateJavascript(
                    "window.dispatchEvent(new CustomEvent('simpc-focus-changed',{detail:{focused:$isFocused}}));",
                    null
                )
            }
        }

        if (!hasLoadedInitialUrl) {
            hasLoadedInitialUrl = true
            binding.internalWebView.loadUrl(state.initialUrl)
            if (state.kind == InternalWindowKind.BROWSER) {
                binding.etBrowserUrl.setText(state.initialUrl)
            }
        }
    }

    companion object {
        private const val DESKTOP_CHROME_UA =
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"
    }
}

