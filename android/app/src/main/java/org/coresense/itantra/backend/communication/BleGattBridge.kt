package org.coresense.itantra.backend.communication

import android.Manifest
import android.annotation.SuppressLint
import android.bluetooth.BluetoothAdapter
import android.bluetooth.BluetoothDevice
import android.bluetooth.BluetoothGatt
import android.bluetooth.BluetoothGattCharacteristic
import android.bluetooth.BluetoothGattDescriptor
import android.bluetooth.BluetoothGattServer
import android.bluetooth.BluetoothGattServerCallback
import android.bluetooth.BluetoothGattService
import android.bluetooth.BluetoothManager
import android.bluetooth.BluetoothProfile
import android.bluetooth.le.AdvertiseCallback
import android.bluetooth.le.AdvertiseData
import android.bluetooth.le.AdvertiseSettings
import android.bluetooth.le.BluetoothLeAdvertiser
import android.content.Context
import android.content.pm.PackageManager
import android.os.Build
import android.os.ParcelUuid
import android.util.Log
import androidx.core.content.ContextCompat
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.flow.MutableSharedFlow
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharedFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asSharedFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.launch
import org.coresense.itantra.core.protocol.Language
import org.coresense.itantra.core.protocol.Packet
import org.coresense.itantra.core.protocol.PacketPriority
import org.coresense.itantra.core.protocol.PacketType
import org.json.JSONObject
import java.util.UUID
import java.util.concurrent.ConcurrentHashMap

/**
 * BLE GATT Peripheral Bridge exposing the Nordic UART Service (NUS) so web browsers
 * using Chrome/Edge Web Bluetooth API (navigator.bluetooth.requestDevice) can discover,
 * pair, and exchange messages directly with this Android device over Bluetooth LE.
 */
class BleGattBridge(
    private val context: Context,
    private val scope: CoroutineScope
) {
    companion object {
        private const val TAG = "BleGattBridge"
        val NUS_SERVICE_UUID: UUID = UUID.fromString("6e400001-b5a3-f393-e0a9-e50e24dcca9e")
        val NUS_RX_CHAR_UUID: UUID = UUID.fromString("6e400002-b5a3-f393-e0a9-e50e24dcca9e")
        val NUS_TX_CHAR_UUID: UUID = UUID.fromString("6e400003-b5a3-f393-e0a9-e50e24dcca9e")
        val CCCD_UUID: UUID = UUID.fromString("00002902-0000-1000-8000-00805f9b34fb")
    }

    private val bluetoothManager = context.getSystemService(Context.BLUETOOTH_SERVICE) as? BluetoothManager
    private val adapter: BluetoothAdapter? = bluetoothManager?.adapter

    private val _incomingPackets = MutableSharedFlow<Packet>(extraBufferCapacity = 32)
    val incomingPackets: SharedFlow<Packet> = _incomingPackets.asSharedFlow()

    private val _isAdvertising = MutableStateFlow(false)
    val isAdvertising: StateFlow<Boolean> = _isAdvertising.asStateFlow()

    private var gattServer: BluetoothGattServer? = null
    private var advertiser: BluetoothLeAdvertiser? = null
    private var txChar: BluetoothGattCharacteristic? = null
    private val connectedDevices = ConcurrentHashMap<String, BluetoothDevice>()

    private fun hasPermissions(): Boolean {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            val adv = ContextCompat.checkSelfPermission(context, Manifest.permission.BLUETOOTH_ADVERTISE)
            val conn = ContextCompat.checkSelfPermission(context, Manifest.permission.BLUETOOTH_CONNECT)
            return adv == PackageManager.PERMISSION_GRANTED && conn == PackageManager.PERMISSION_GRANTED
        }
        return true
    }

    @SuppressLint("MissingPermission")
    fun start() {
        try {
            if (Build.FINGERPRINT.equals("robolectric", ignoreCase = true)) return
            val bt = adapter ?: return
            if (!bt.isEnabled || !hasPermissions()) return

            startGattServer()
            startBleAdvertising()
        } catch (t: Throwable) {
            Log.w(TAG, "BLE peripheral bridge not started: ${t.message}")
        }
    }

    @SuppressLint("MissingPermission")
    private fun startGattServer() {
        if (gattServer != null) return
        val mgr = bluetoothManager ?: return

        val callback = object : BluetoothGattServerCallback() {
            override fun onConnectionStateChange(device: BluetoothDevice, status: Int, newState: Int) {
                if (newState == BluetoothProfile.STATE_CONNECTED) {
                    connectedDevices[device.address] = device
                } else if (newState == BluetoothProfile.STATE_DISCONNECTED) {
                    connectedDevices.remove(device.address)
                }
            }

            override fun onCharacteristicWriteRequest(
                device: BluetoothDevice,
                requestId: Int,
                characteristic: BluetoothGattCharacteristic,
                preparedWrite: Boolean,
                responseNeeded: Boolean,
                offset: Int,
                value: ByteArray?
            ) {
                if (characteristic.uuid == NUS_RX_CHAR_UUID && value != null) {
                    parseAndEmitPacket(String(value, Charsets.UTF_8), device.address)
                }
                if (responseNeeded) {
                    try {
                        gattServer?.sendResponse(device, requestId, BluetoothGatt.GATT_SUCCESS, offset, value)
                    } catch (_: Throwable) {}
                }
            }

            override fun onDescriptorWriteRequest(
                device: BluetoothDevice,
                requestId: Int,
                descriptor: BluetoothGattDescriptor,
                preparedWrite: Boolean,
                responseNeeded: Boolean,
                offset: Int,
                value: ByteArray?
            ) {
                if (responseNeeded) {
                    try {
                        gattServer?.sendResponse(device, requestId, BluetoothGatt.GATT_SUCCESS, offset, value)
                    } catch (_: Throwable) {}
                }
            }
        }

        val server = mgr.openGattServer(context, callback) ?: return
        val service = BluetoothGattService(NUS_SERVICE_UUID, BluetoothGattService.SERVICE_TYPE_PRIMARY)

        val rx = BluetoothGattCharacteristic(
            NUS_RX_CHAR_UUID,
            BluetoothGattCharacteristic.PROPERTY_WRITE or BluetoothGattCharacteristic.PROPERTY_WRITE_NO_RESPONSE,
            BluetoothGattCharacteristic.PERMISSION_WRITE
        )
        val tx = BluetoothGattCharacteristic(
            NUS_TX_CHAR_UUID,
            BluetoothGattCharacteristic.PROPERTY_NOTIFY or BluetoothGattCharacteristic.PROPERTY_READ,
            BluetoothGattCharacteristic.PERMISSION_READ
        )
        tx.addDescriptor(
            BluetoothGattDescriptor(
                CCCD_UUID,
                BluetoothGattDescriptor.PERMISSION_READ or BluetoothGattDescriptor.PERMISSION_WRITE
            )
        )
        txChar = tx

        service.addCharacteristic(rx)
        service.addCharacteristic(tx)
        server.addService(service)
        gattServer = server
    }

    @SuppressLint("MissingPermission")
    private fun startBleAdvertising() {
        val btAdv = adapter?.bluetoothLeAdvertiser ?: return
        advertiser = btAdv
        val settings = AdvertiseSettings.Builder()
            .setAdvertiseMode(AdvertiseSettings.ADVERTISE_MODE_LOW_LATENCY)
            .setConnectable(true)
            .setTimeout(0)
            .setTxPowerLevel(AdvertiseSettings.ADVERTISE_TX_POWER_HIGH)
            .build()

        val data = AdvertiseData.Builder()
            .setIncludeDeviceName(true)
            .addServiceUuid(ParcelUuid(NUS_SERVICE_UUID))
            .build()

        btAdv.startAdvertising(settings, data, advertiseCallback)
    }

    private val advertiseCallback = object : AdvertiseCallback() {
        override fun onStartSuccess(settingsInEffect: AdvertiseSettings?) {
            _isAdvertising.value = true
        }

        override fun onStartFailure(errorCode: Int) {
            _isAdvertising.value = false
            Log.w(TAG, "BLE advertising failed with code $errorCode")
        }
    }

    private fun parseAndEmitPacket(raw: String, sourceAddress: String) {
        try {
            val json = JSONObject(raw)
            val text = json.optString("content", "").trim()
            if (text.isBlank()) return
            val sender = json.optString("sender_name", json.optString("sender_id", sourceAddress))
            val dept = json.optString("department_id", "").ifBlank { null }
            val prio = when (json.optString("priority", "NORMAL").uppercase()) {
                "SOS" -> PacketPriority.SOS
                "URGENT" -> PacketPriority.URGENT
                else -> PacketPriority.NORMAL
            }
            val lang = Language.fromCode(json.optString("language", "en"))
            val pkt = Packet(
                msgId = System.currentTimeMillis(),
                senderId = sender,
                departmentId = dept,
                seq = 0,
                lang = lang,
                priority = prio,
                text = text,
                timestamp = System.currentTimeMillis(),
                type = if (prio == PacketPriority.SOS) PacketType.SOS else PacketType.DATA
            )
            scope.launch { _incomingPackets.emit(pkt) }
        } catch (t: Throwable) {
            Log.w(TAG, "Failed to parse BLE RX payload: ${t.message}")
        }
    }

    @SuppressLint("MissingPermission")
    fun sendPacket(packet: Packet) {
        val server = gattServer ?: return
        val char = txChar ?: return
        if (connectedDevices.isEmpty() || !hasPermissions()) return
        val payload = JSONObject().apply {
            put("type", if (packet.priority == PacketPriority.SOS) "SOS" else "MESSAGE")
            put("idempotency_key", "${packet.msgId}")
            put("sender_id", packet.senderId)
            put("sender_name", packet.senderId)
            put("department_id", packet.departmentId)
            put("content", packet.text)
            put("priority", packet.priority.name)
            put("language", packet.lang.code)
            put("timestamp", java.time.Instant.ofEpochMilli(packet.timestamp).toString())
        }.toString().toByteArray(Charsets.UTF_8)

        for (device in connectedDevices.values) {
            try {
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                    server.notifyCharacteristicChanged(device, char, false, payload)
                } else {
                    @Suppress("DEPRECATION")
                    char.value = payload
                    @Suppress("DEPRECATION")
                    server.notifyCharacteristicChanged(device, char, false)
                }
            } catch (_: Throwable) {}
        }
    }

    @SuppressLint("MissingPermission")
    fun stop() {
        try {
            advertiser?.stopAdvertising(advertiseCallback)
            gattServer?.close()
        } catch (_: Throwable) {}
        _isAdvertising.value = false
        gattServer = null
        advertiser = null
        connectedDevices.clear()
    }
}
