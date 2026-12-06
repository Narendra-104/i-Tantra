package org.coresense.itantra.backend.communication

import android.util.Log
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableSharedFlow
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharedFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asSharedFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.isActive
import kotlinx.coroutines.launch
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.Response
import okhttp3.WebSocket
import okhttp3.WebSocketListener
import org.coresense.itantra.backend.authentication.SecureTokenStorage
import org.json.JSONObject

sealed class WsConnectionStatus {
    object Disconnected : WsConnectionStatus()
    object Connecting : WsConnectionStatus()
    data class Connected(val userId: String) : WsConnectionStatus()
    data class Error(val message: String) : WsConnectionStatus()
}

class WebSocketManager(
    private val httpClient: OkHttpClient,
    private val tokenStorage: SecureTokenStorage,
    private val scope: CoroutineScope
) {
    private val _status = MutableStateFlow<WsConnectionStatus>(WsConnectionStatus.Disconnected)
    val status: StateFlow<WsConnectionStatus> = _status.asStateFlow()

    private val _events = MutableSharedFlow<JSONObject>(extraBufferCapacity = 128)
    val events: SharedFlow<JSONObject> = _events.asSharedFlow()

    private val _onlineUserIds = MutableStateFlow<Set<String>>(emptySet())
    val onlineUserIds: StateFlow<Set<String>> = _onlineUserIds.asStateFlow()

    private var webSocket: WebSocket? = null
    private var heartbeatJob: Job? = null
    private var reconnectJob: Job? = null
    private var shouldMaintainConnection = false
    private var reconnectAttempt = 0

    fun connect(deviceId: String? = null) {
        val token = tokenStorage.getAccessToken()
        if (token.isNullOrBlank()) {
            _status.value = WsConnectionStatus.Error("Cloud login required for Internet WebSocket")
            return
        }
        shouldMaintainConnection = true
        openSocket(token, deviceId)
    }

    private fun openSocket(token: String, deviceId: String?) {
        webSocket?.close(1000, "Reconnecting")
        _status.value = WsConnectionStatus.Connecting

        val base = tokenStorage.getBackendBaseUrl()
            .replaceFirst("https://", "wss://")
            .replaceFirst("http://", "ws://")
            .trimEnd('/')
        val wsUrl = buildString {
            append("$base/api/v1/ws?token=$token")
            if (!deviceId.isNullOrBlank()) append("&device_id=$deviceId")
        }

        val request = Request.Builder().url(wsUrl).build()
        webSocket = httpClient.newWebSocket(request, object : WebSocketListener() {
            override fun onOpen(webSocket: WebSocket, response: Response) {
                reconnectAttempt = 0
                startHeartbeat()
            }

            override fun onMessage(webSocket: WebSocket, text: String) {
                try {
                    val obj = JSONObject(text)
                    when (obj.optString("event")) {
                        "connection.established" -> {
                            _status.value = WsConnectionStatus.Connected(obj.optString("user_id"))
                        }
                        "user.online" -> {
                            val uid = obj.optString("user_id")
                            if (uid.isNotBlank()) {
                                _onlineUserIds.value = _onlineUserIds.value + uid
                            }
                        }
                        "user.offline" -> {
                            val uid = obj.optString("user_id")
                            if (uid.isNotBlank()) {
                                _onlineUserIds.value = _onlineUserIds.value - uid
                            }
                        }
                    }
                    _events.tryEmit(obj)
                } catch (e: Exception) {
                    Log.w(TAG, "Malformed WS event: ${e.message}")
                }
            }

            override fun onFailure(webSocket: WebSocket, t: Throwable, response: Response?) {
                heartbeatJob?.cancel()
                _status.value = WsConnectionStatus.Error(t.message ?: "WebSocket connection failed")
                scheduleReconnect(deviceId)
            }

            override fun onClosed(webSocket: WebSocket, code: Int, reason: String) {
                heartbeatJob?.cancel()
                _status.value = WsConnectionStatus.Disconnected
                if (shouldMaintainConnection && code != 1000 && code != 1008) {
                    scheduleReconnect(deviceId)
                }
            }
        })
    }

    private fun startHeartbeat() {
        heartbeatJob?.cancel()
        heartbeatJob = scope.launch(Dispatchers.IO) {
            while (isActive) {
                delay(25_000L)
                sendJson(JSONObject().put("event", "ping").put("ts", System.currentTimeMillis()))
            }
        }
    }

    private fun scheduleReconnect(deviceId: String?) {
        if (!shouldMaintainConnection) return
        reconnectJob?.cancel()
        reconnectJob = scope.launch(Dispatchers.IO) {
            val backoffMs = (1000L shl reconnectAttempt.coerceAtMost(5)).coerceAtMost(30_000L)
            reconnectAttempt++
            delay(backoffMs)
            val token = tokenStorage.getAccessToken()
            if (shouldMaintainConnection && !token.isNullOrBlank()) {
                openSocket(token, deviceId)
            }
        }
    }

    fun sendJson(payload: JSONObject): Boolean {
        val ws = webSocket ?: return false
        return ws.send(payload.toString())
    }

    fun sendDeliveryAck(messageId: String, read: Boolean = false): Boolean {
        val eventName = if (read) "message.read" else "message.delivered"
        return sendJson(JSONObject().put("event", eventName).put("message_id", messageId))
    }

    fun disconnect() {
        shouldMaintainConnection = false
        heartbeatJob?.cancel()
        reconnectJob?.cancel()
        webSocket?.close(1000, "User disconnect")
        webSocket = null
        _status.value = WsConnectionStatus.Disconnected
    }

    companion object {
        private const val TAG = "WebSocketManager"
    }
}
