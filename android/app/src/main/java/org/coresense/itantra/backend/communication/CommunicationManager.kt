package org.coresense.itantra.backend.communication

import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import org.coresense.itantra.backend.synchronization.NetworkMonitor
import org.coresense.itantra.core.protocol.HybridMessageEnvelope
import org.coresense.itantra.core.protocol.Packet
import java.util.concurrent.ConcurrentHashMap

enum class RoutingMode(val displayName: String) {
    MANUAL("Manual Transport"),
    HYBRID_AUTO("Hybrid (Local Mesh + Internet Sync)")
}

/**
 * Central coordinator across all 4 transports:
 * 1. Bluetooth RFCOMM
 * 2. Wi-Fi Direct
 * 3. LAN UDP
 * 4. Internet (FastAPI + WebSocket)
 *
 * Never assumes Internet connectivity guarantees recipient online availability,
 * and deduplicates logical message delivery across transports.
 */
class CommunicationManager(
    val bluetoothTransport: BluetoothTransport,
    val wifiDirectTransport: WifiDirectTransport,
    val lanUdpTransport: LanUdpTransport,
    val internetTransport: InternetTransport,
    private val networkMonitor: NetworkMonitor
) {
    private val _routingMode = MutableStateFlow(RoutingMode.HYBRID_AUTO)
    val routingMode: StateFlow<RoutingMode> = _routingMode.asStateFlow()

    private val _selectedTransport = MutableStateFlow(TransportType.BLUETOOTH_RFCOMM)
    val selectedTransport: StateFlow<TransportType> = _selectedTransport.asStateFlow()

    private val dispatchedIdempotencyKeys = ConcurrentHashMap.newKeySet<String>()

    fun setRoutingMode(mode: RoutingMode) {
        _routingMode.value = mode
    }

    fun selectTransport(type: TransportType): LinkTransport {
        _selectedTransport.value = type
        return getTransport(type)
    }

    fun getTransport(type: TransportType): LinkTransport {
        return when (type) {
            TransportType.BLUETOOTH_RFCOMM -> bluetoothTransport
            TransportType.WIFI_DIRECT -> wifiDirectTransport
            TransportType.LAN_UDP -> lanUdpTransport
            TransportType.INTERNET -> internetTransport
        }
    }

    fun isLocalMeshConnected(): Boolean {
        return bluetoothTransport.connectionState.value is ConnectionState.Connected ||
            wifiDirectTransport.connectionState.value is ConnectionState.Connected ||
            lanUdpTransport.connectionState.value is ConnectionState.Connected
    }

    fun isInternetConnected(): Boolean {
        return networkMonitor.isInternetAvailable.value &&
            internetTransport.connectionState.value is ConnectionState.Connected
    }

    /**
     * Records logical idempotency key to avoid duplicate cross-transport dispatch.
     */
    fun markDispatchedIfNew(idempotencyKey: String): Boolean {
        return dispatchedIdempotencyKeys.add(idempotencyKey)
    }

    fun shouldAlsoSendOverInternet(packet: Packet, activeType: TransportType): Boolean {
        if (activeType == TransportType.INTERNET) return true
        return _routingMode.value == RoutingMode.HYBRID_AUTO && networkMonitor.isInternetAvailable.value
    }

    fun toInternetEnvelope(packet: Packet, idempotencyKey: String, senderCloudId: String?): HybridMessageEnvelope {
        val env = HybridMessageEnvelope.fromPacket(packet, idempotencyKey = idempotencyKey)
        return if (!senderCloudId.isNullOrBlank()) env.copy(senderId = senderCloudId) else env
    }
}
