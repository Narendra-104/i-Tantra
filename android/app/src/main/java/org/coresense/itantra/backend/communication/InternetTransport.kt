package org.coresense.itantra.backend.communication

import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.flow.MutableSharedFlow
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharedFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asSharedFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.launch
import org.coresense.itantra.backend.authentication.SecureTokenStorage
import org.coresense.itantra.core.protocol.HybridMessageEnvelope
import org.coresense.itantra.core.protocol.Packet
import org.coresense.itantra.core.protocol.PacketCodec
import org.json.JSONObject

/**
 * InternetTransport bridges FastAPI REST + WebSocket with the existing LinkTransport abstraction
 * while preserving true server-accepted vs recipient-delivered semantics.
 */
class InternetTransport(
    private val apiClient: ApiClient,
    private val webSocketManager: WebSocketManager,
    private val tokenStorage: SecureTokenStorage,
    private val scope: CoroutineScope
) : LinkTransport {

    override val transportType = TransportType.INTERNET

    private val _connectionState = MutableStateFlow<ConnectionState>(ConnectionState.Disconnected)
    override val connectionState: StateFlow<ConnectionState> = _connectionState.asStateFlow()

    private val _discoveredPeers = MutableStateFlow<List<PeerDevice>>(emptyList())
    override val discoveredPeers: StateFlow<List<PeerDevice>> = _discoveredPeers.asStateFlow()

    private val _incomingPackets = MutableSharedFlow<ByteArray>(extraBufferCapacity = 64)
    override val incomingPackets: SharedFlow<ByteArray> = _incomingPackets.asSharedFlow()

    private val _incomingEnvelopes = MutableSharedFlow<HybridMessageEnvelope>(extraBufferCapacity = 128)
    val incomingEnvelopes: SharedFlow<HybridMessageEnvelope> = _incomingEnvelopes.asSharedFlow()

    init {
        scope.launch {
            webSocketManager.status.collect { status ->
                val cloudPeer = PeerDevice(
                    id = "itantra_cloud_backend",
                    name = "i-Tantra Cloud (${tokenStorage.getBackendBaseUrl()})",
                    address = tokenStorage.getBackendBaseUrl(),
                    transportType = TransportType.INTERNET
                )
                _connectionState.value = when (status) {
                    is WsConnectionStatus.Connected -> ConnectionState.Connected(cloudPeer)
                    is WsConnectionStatus.Connecting -> ConnectionState.Connecting(cloudPeer)
                    is WsConnectionStatus.Error -> ConnectionState.Failed(status.message)
                    is WsConnectionStatus.Disconnected -> ConnectionState.Disconnected
                }
            }
        }
        scope.launch {
            webSocketManager.events.collect { evt ->
                if (evt.optString("event") == "message.received") {
                    val msgObj = evt.optJSONObject("message") ?: return@collect
                    val envelope = HybridMessageEnvelope.fromJson(msgObj)
                    _incomingEnvelopes.emit(envelope)
                    // Confirm device receipt to server if incoming from someone else
                    val myCloudId = tokenStorage.getCloudUserId()
                    if (myCloudId != null && envelope.senderId != myCloudId) {
                        webSocketManager.sendDeliveryAck(envelope.messageId, read = false)
                    }
                    // Also bridge to legacy binary Packet flow for compatibility
                    val legacyPacket = HybridMessageEnvelope.toPacket(envelope)
                    _incomingPackets.emit(PacketCodec.encode(legacyPacket))
                }
            }
        }
    }

    override fun startDiscovery(): Result<Unit> {
        scope.launch(Dispatchers.IO) {
            val res = apiClient.fetchUsers()
            if (res.isSuccess && res.data != null) {
                val arr = res.data
                val peers = mutableListOf<PeerDevice>()
                val myId = tokenStorage.getCloudUserId()
                for (i in 0 until arr.length()) {
                    val u = arr.getJSONObject(i)
                    val uid = u.getString("id")
                    if (uid == myId) continue
                    val name = u.optString("full_name", u.optString("username", uid))
                    val role = u.optString("role", "USER")
                    val dept = if (u.isNull("department_id")) null else u.optString("department_id")
                    val label = if (role == "DEPARTMENT" && !dept.isNullOrBlank()) "$name [$dept]" else name
                    peers.add(
                        PeerDevice(
                            id = uid,
                            name = label,
                            address = if (u.optBoolean("is_online", false)) "Online" else "Offline",
                            transportType = TransportType.INTERNET
                        )
                    )
                }
                _discoveredPeers.value = peers
            }
        }
        return Result.success(Unit)
    }

    override fun stopDiscovery() {}

    override fun connect(peer: PeerDevice): Result<Unit> {
        webSocketManager.connect()
        return Result.success(Unit)
    }

    fun connectBackend() {
        webSocketManager.connect()
        startDiscovery()
    }

    override fun disconnect() {
        webSocketManager.disconnect()
    }

    override suspend fun send(data: ByteArray): Boolean {
        val decoded = PacketCodec.decode(data).getOrNull() ?: return false
        val envelope = HybridMessageEnvelope.fromPacket(decoded)
        val wsPayload = JSONObject()
            .put("event", "message.send")
            .put("payload", envelope.toJsonObject())
        if (webSocketManager.sendJson(wsPayload)) {
            return true
        }
        val httpRes = apiClient.postJson("/messages", envelope.toJsonObject(), authenticated = true)
        return httpRes.isSuccess
    }

    fun sendEnvelopeRealtime(envelope: HybridMessageEnvelope): Boolean {
        val wsPayload = JSONObject()
            .put("event", "message.send")
            .put("payload", envelope.toJsonObject())
        return webSocketManager.sendJson(wsPayload)
    }

    override fun close() {
        webSocketManager.disconnect()
    }
}
