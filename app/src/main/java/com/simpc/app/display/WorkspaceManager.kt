package com.simpc.app.display

import android.content.Context
import android.view.Surface
import com.simpc.app.apps.InstalledAppInfo
import com.simpc.app.shizuku.ISimPcShellService
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow

data class WorkspaceUiState(
    val layoutMode: TileLayoutMode = TileLayoutMode.SPLIT_HORIZONTAL,
    val focusedTileIndex: Int = 0,
    val tiles: List<TileSnapshot> = List(MAX_TILES) { TileSnapshot(tileIndex = it) }
) {
    val focusedTile: TileSnapshot
        get() = tiles.getOrElse(focusedTileIndex) { tiles.first() }

    companion object {
        const val MAX_TILES = 4
    }
}

/**
 * Coordinates 1-4 live [TileSession]s, active layout mode, and active focus selection.
 */
class WorkspaceManager(context: Context) {

    private val sessions: List<TileSession> = List(WorkspaceUiState.MAX_TILES) { index ->
        TileSession(tileIndex = index, context = context.applicationContext)
    }

    private val _uiState = MutableStateFlow(WorkspaceUiState())
    val uiState: StateFlow<WorkspaceUiState> = _uiState.asStateFlow()

    fun setLayoutMode(mode: TileLayoutMode) {
        val currentFocus = _uiState.value.focusedTileIndex
        val clampedFocus = currentFocus.coerceIn(0, mode.visibleTileCount - 1)
        _uiState.value = _uiState.value.copy(
            layoutMode = mode,
            focusedTileIndex = clampedFocus
        )
    }

    fun focusTile(tileIndex: Int) {
        val maxVisible = _uiState.value.layoutMode.visibleTileCount
        if (tileIndex in 0 until maxVisible) {
            _uiState.value = _uiState.value.copy(focusedTileIndex = tileIndex)
        }
    }

    fun cycleFocusTile(): Int {
        val visible = _uiState.value.layoutMode.visibleTileCount
        val next = (_uiState.value.focusedTileIndex + 1) % visible
        focusTile(next)
        return next
    }

    fun getSession(tileIndex: Int): TileSession = sessions[tileIndex.coerceIn(0, sessions.lastIndex)]

    fun onTileSurfaceReady(
        tileIndex: Int,
        surface: Surface,
        width: Int,
        height: Int,
        shellService: ISimPcShellService?
    ) {
        val session = getSession(tileIndex)
        val updated = session.onSurfaceAvailableOrChanged(surface, width, height, shellService)
        publishTile(updated)

        // If an app was queued while surface was initializing, launch it now
        if (updated.hasApp && updated.displayId > 0 && shellService != null &&
            updated.statusMessage?.contains("chờ khung hình") == true
        ) {
            val app = InstalledAppInfo(
                packageName = updated.packageName!!,
                activityName = updated.activityName ?: "",
                label = updated.appLabel ?: updated.packageName,
                isGame = false
            )
            val launched = session.launchApp(app, shellService)
            publishTile(launched)
        }
    }

    fun onTileSurfaceDestroyed(tileIndex: Int, shellService: ISimPcShellService?) {
        getSession(tileIndex).onSurfaceDestroyed(shellService)
    }

    fun launchAppInTile(tileIndex: Int, app: InstalledAppInfo, shellService: ISimPcShellService?) {
        val updated = getSession(tileIndex).launchApp(app, shellService)
        publishTile(updated)
        focusTile(tileIndex)
    }

    fun launchTileInFreeform(tileIndex: Int, shellService: ISimPcShellService?) {
        val updated = getSession(tileIndex).launchInFreeformFallback(shellService)
        publishTile(updated)
    }

    fun sendBackToTile(tileIndex: Int, shellService: ISimPcShellService?): Boolean {
        return getSession(tileIndex).sendBackKey(shellService)
    }

    fun toggleAllowMode1Keyboard(tileIndex: Int) {
        val updated = getSession(tileIndex).toggleAllowMode1Keyboard()
        publishTile(updated)
    }

    fun closeTile(tileIndex: Int, shellService: ISimPcShellService?) {
        val updated = getSession(tileIndex).closeTile(shellService)
        publishTile(updated)
    }

    fun releaseAll(shellService: ISimPcShellService?) {
        sessions.forEach { it.releaseDisplayOnly(shellService) }
        _uiState.value = _uiState.value.copy(tiles = sessions.map { it.snapshot })
    }

    private fun publishTile(snapshot: TileSnapshot) {
        val updatedList = _uiState.value.tiles.toMutableList()
        updatedList[snapshot.tileIndex] = snapshot
        _uiState.value = _uiState.value.copy(tiles = updatedList)
    }
}

