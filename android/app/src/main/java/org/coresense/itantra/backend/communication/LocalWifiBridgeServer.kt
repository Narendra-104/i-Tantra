package org.coresense.itantra.backend.communication

import android.os.Build
import android.util.Log
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.flow.MutableSharedFlow
import kotlinx.coroutines.flow.SharedFlow
import kotlinx.coroutines.flow.asSharedFlow
import kotlinx.coroutines.isActive
import kotlinx.coroutines.launch
import org.coresense.itantra.core.protocol.Language
import org.coresense.itantra.core.protocol.Packet
import org.coresense.itantra.core.protocol.PacketPriority
import org.coresense.itantra.core.protocol.PacketType
import org.json.JSONArray
import org.json.JSONObject
import java.io.BufferedReader
import java.io.InputStreamReader
import java.io.OutputStream
import java.net.InetSocketAddress
import java.net.ServerSocket
import java.net.Socket
import java.util.concurrent.CopyOnWriteArrayList

/**
 * Lightweight Local Wi-Fi / Hotspot HTTP Bridge Server (port 8765) allowing Web browsers
 * on the same Wi-Fi or Android Hotspot subnet (e.g. http://192.168.43.1:8765/api/v1)
 * to connect, send messages/SOS, and sync with the Android app with zero Internet.
 */
class LocalWifiBridgeServer(
    private val scope: CoroutineScope,
    val port: Int = 8765
) {
    companion object {
        private const val TAG = "LocalWifiBridgeServer"
    }

    private val _incomingPackets = MutableSharedFlow<Packet>(extraBufferCapacity = 64)
    val incomingPackets: SharedFlow<Packet> = _incomingPackets.asSharedFlow()

    private val recentMessages = CopyOnWriteArrayList<JSONObject>()
    private val recentAlerts = CopyOnWriteArrayList<JSONObject>()

    private var serverSocket: ServerSocket? = null
    private var acceptJob: Job? = null

    fun start() {
        if (Build.FINGERPRINT.equals("robolectric", ignoreCase = true)) return
        if (acceptJob?.isActive == true) return
        acceptJob = scope.launch(Dispatchers.IO) {
            try {
                val ss = ServerSocket()
                ss.reuseAddress = true
                ss.bind(InetSocketAddress("0.0.0.0", port))
                serverSocket = ss
                Log.i(TAG, "Listening on port $port for local Wi-Fi/Hotspot browsers")
                while (isActive) {
                    val client = ss.accept()
                    launch(Dispatchers.IO) { handleClient(client) }
                }
            } catch (t: Throwable) {
                Log.w(TAG, "Local Wi-Fi HTTP bridge stopped: ${t.message}")
            }
        }
    }

    fun recordLocalPacket(packet: Packet) {
        val isoTime = java.time.Instant.ofEpochMilli(packet.timestamp).toString()
        val msgObj = JSONObject().apply {
            put("id", packet.msgId.toString())
            put("idempotency_key", "${packet.msgId}")
            put("sender_id", packet.senderId)
            put("sender_name", packet.senderId)
            put("receiver_id", packet.receiverId)
            put("department_id", packet.departmentId)
            put("message_type", if (packet.priority == PacketPriority.SOS) "SOS" else "DATA")
            put("content", packet.text)
            put("priority", packet.priority.name)
            put("language", packet.lang.code)
            put("sequence_number", packet.seq)
            put("protocol_version", "1.0")
            put("status", "DELIVERED")
            put("client_timestamp", isoTime)
            put("server_accepted_at", isoTime)
        }
        recentMessages.add(msgObj)
        while (recentMessages.size > 100) {
            recentMessages.removeAt(0)
        }
    }

    private fun handleClient(socket: Socket) {
        socket.use { s ->
            s.soTimeout = 5000
            val reader = BufferedReader(InputStreamReader(s.getInputStream(), Charsets.UTF_8))
            val out = s.getOutputStream()

            val requestLine = reader.readLine() ?: return
            val parts = requestLine.split(" ")
            if (parts.size < 2) return
            val method = parts[0].uppercase()
            val path = parts[1].substringBefore("?")

            var contentLength = 0
            var originHeader = ""
            while (true) {
                val line = reader.readLine() ?: break
                if (line.isBlank()) break
                val colon = line.indexOf(':')
                if (colon > 0) {
                    val key = line.substring(0, colon).trim().lowercase()
                    val value = line.substring(colon + 1).trim()
                    if (key == "content-length") contentLength = value.toIntOrNull() ?: 0
                    if (key == "origin") originHeader = value.replace("\r", "").replace("\n", "")
                }
            }
            val allowedOrigin = resolveAllowedOrigin(originHeader)

            if (method == "OPTIONS") {
                writeResponse(out, 204, "", allowedOrigin)
                return
            }

            if (contentLength > 65536) {
                writeResponse(out, 413, """{"detail":"Payload too large"}""", allowedOrigin)
                return
            }

            val body = if (contentLength > 0) {
                val chars = CharArray(contentLength)
                var read = 0
                while (read < chars.size) {
                    val n = reader.read(chars, read, chars.size - read)
                    if (n <= 0) break
                    read += n
                }
                String(chars, 0, read)
            } else {
                ""
            }

            try {
                when {
                    path == "/api/v1/health" -> {
                        val resp = JSONObject().apply {
                            put("status", "ok")
                            put("service", "i-Tantra Android Wi-Fi Hotspot Bridge")
                            put("online_ws_users", 1)
                            put("ai_provider", "offline-android")
                        }.toString()
                        writeResponse(out, 200, resp, allowedOrigin)
                    }

                    path == "/api/v1/departments" -> {
                        val arr = JSONArray().apply {
                            listOf(
                                "NDRF" to "NDRF Search & Rescue",
                                "MEDICAL" to "Medical Response",
                                "FIRE" to "Fire & Disaster",
                                "POLICE" to "Police",
                                "RAILWAY" to "Railway Commission",
                                "CIVIL" to "Civil Defence"
                            ).forEach { (id, title) ->
                                put(JSONObject().apply {
                                    put("id", id)
                                    put("display_name", title)
                                    put("description", title)
                                })
                            }
                        }
                        writeResponse(out, 200, arr.toString(), allowedOrigin)
                    }

                    path == "/api/v1/users" || path == "/api/v1/notifications" -> {
                        writeResponse(out, 200, "[]", allowedOrigin)
                    }

                    path == "/api/v1/sync/pull" -> {
                        val resp = JSONObject().apply {
                            put("messages", JSONArray(recentMessages))
                            put("alerts", JSONArray(recentAlerts))
                            put("server_time", java.time.Instant.now().toString())
                        }.toString()
                        writeResponse(out, 200, resp, allowedOrigin)
                    }

                    path == "/api/v1/messages" && method == "GET" -> {
                        writeResponse(out, 200, JSONArray(recentMessages).toString(), allowedOrigin)
                    }

                    path == "/api/v1/messages" && method == "POST" -> {
                        val json = JSONObject(body.ifBlank { "{}" })
                        val content = json.optString("content", "").trim()
                        if (content.isNotBlank()) {
                            val prio = when (json.optString("priority", "NORMAL").uppercase()) {
                                "SOS" -> PacketPriority.SOS
                                "URGENT" -> PacketPriority.URGENT
                                else -> PacketPriority.NORMAL
                            }
                            val dept = json.optString("department_id", "").ifBlank { null }
                            val pkt = Packet(
                                msgId = System.currentTimeMillis(),
                                senderId = "WiFi-Web-Peer",
                                receiverId = json.optString("receiver_id", "").ifBlank { null },
                                departmentId = dept,
                                seq = 0,
                                lang = Language.fromCode(json.optString("language", "en")),
                                priority = prio,
                                text = content.take(4096),
                                timestamp = System.currentTimeMillis(),
                                type = if (prio == PacketPriority.SOS) PacketType.SOS else PacketType.DATA
                            )
                            recordLocalPacket(pkt)
                            scope.launch { _incomingPackets.emit(pkt) }
                        }
                        val saved = recentMessages.lastOrNull()?.toString() ?: "{}"
                        writeResponse(out, 200, saved, allowedOrigin)
                    }

                    path == "/api/v1/sync/push" && method == "POST" -> {
                        val json = JSONObject(body.ifBlank { "{}" })
                        val arr = json.optJSONArray("messages") ?: JSONArray()
                        val accepted = JSONArray()
                        for (i in 0 until arr.length().coerceAtMost(100)) {
                            val item = arr.optJSONObject(i) ?: continue
                            val content = item.optString("content", "").trim()
                            val idem = item.optString("idempotency_key", "${System.currentTimeMillis()}-$i")
                            if (content.isNotBlank()) {
                                val pkt = Packet(
                                    msgId = System.currentTimeMillis() + i,
                                    senderId = "WiFi-Web-Peer",
                                    departmentId = item.optString("department_id", "").ifBlank { null },
                                    seq = 0,
                                    lang = Language.fromCode(item.optString("language", "en")),
                                    priority = PacketPriority.NORMAL,
                                    text = content.take(4096),
                                    timestamp = System.currentTimeMillis(),
                                    type = PacketType.DATA
                                )
                                recordLocalPacket(pkt)
                                scope.launch { _incomingPackets.emit(pkt) }
                            }
                            accepted.put(JSONObject().apply {
                                put("idempotency_key", idem)
                                put("message_id", idem)
                                put("status", "ACCEPTED")
                                put("duplicate", false)
                            })
                        }
                        writeResponse(out, 200, JSONObject().put("accepted", accepted).toString(), allowedOrigin)
                    }

                    else -> {
                        writeResponse(out, 404, """{"detail":"Not found"}""", allowedOrigin)
                    }
                }
            } catch (_: org.json.JSONException) {
                writeResponse(out, 400, """{"detail":"Invalid JSON payload"}""", allowedOrigin)
            }
        }
    }

    private fun resolveAllowedOrigin(origin: String): String? {
        if (origin.isBlank()) return null
        val lower = origin.lowercase()
        val allowed = lower.startsWith("http://localhost") ||
            lower.startsWith("http://127.0.0.1") ||
            lower.startsWith("http://192.168.") ||
            lower.startsWith("http://10.") ||
            lower.startsWith("https://") && lower.endsWith(".vercel.app")
        return if (allowed) origin else null
    }

    private fun writeResponse(out: OutputStream, status: Int, body: String, origin: String?) {
        val statusText = when (status) {
            200 -> "OK"
            204 -> "No Content"
            400 -> "Bad Request"
            413 -> "Payload Too Large"
            else -> "Not Found"
        }
        val bytes = body.toByteArray(Charsets.UTF_8)
        val headers = buildString {
            append("HTTP/1.1 $status $statusText\r\n")
            if (origin != null) {
                append("Access-Control-Allow-Origin: $origin\r\n")
                append("Access-Control-Allow-Credentials: true\r\n")
            }
            append("Access-Control-Allow-Methods: GET, POST, PATCH, OPTIONS\r\n")
            append("Access-Control-Allow-Headers: Authorization, Content-Type\r\n")
            append("X-Content-Type-Options: nosniff\r\n")
            append("Content-Type: application/json\r\n")
            append("Content-Length: ${bytes.size}\r\n")
            append("Connection: close\r\n\r\n")
        }.toByteArray(Charsets.UTF_8)
        out.write(headers)
        out.write(bytes)
        out.flush()
    }

    fun stop() {
        acceptJob?.cancel()
        acceptJob = null
        try {
            serverSocket?.close()
        } catch (_: Throwable) {}
        serverSocket = null
    }
}
