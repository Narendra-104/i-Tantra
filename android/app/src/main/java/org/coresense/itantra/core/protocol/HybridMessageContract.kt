package org.coresense.itantra.core.protocol

import org.json.JSONObject
import java.time.Instant
import java.util.UUID

data class HybridLocation(
    val latitude: Double,
    val longitude: Double,
    val accuracyMeters: Float? = null
)

data class HybridMessageEnvelope(
    val messageId: String = UUID.randomUUID().toString(),
    val legacyMsgId: Long? = null,
    val conversationId: String? = null,
    val senderId: String,
    val senderName: String? = null,
    val receiverId: String? = null,
    val departmentId: String? = null,
    val messageType: String = "DATA",
    val content: String,
    val priority: String = "NORMAL",
    val language: String = "en",
    val timestampIso: String = Instant.now().toString(),
    val timestampMs: Long = System.currentTimeMillis(),
    val sequenceNumber: Int = 0,
    val protocolVersion: String = PROTOCOL_VERSION,
    val idempotencyKey: String = UUID.randomUUID().toString(),
    val location: HybridLocation? = null,
    val status: String = "PENDING"
) {
    fun toJsonObject(): JSONObject {
        val obj = JSONObject().apply {
            put("message_id", messageId)
            if (legacyMsgId != null) put("legacy_msg_id", legacyMsgId)
            if (!conversationId.isNullOrBlank()) put("conversation_id", conversationId)
            put("sender_id", senderId)
            if (!receiverId.isNullOrBlank()) put("receiver_id", receiverId)
            if (!departmentId.isNullOrBlank()) put("department_id", departmentId)
            put("message_type", messageType)
            put("content", content)
            put("priority", priority)
            put("language", language)
            put("client_timestamp", timestampIso)
            put("sequence_number", sequenceNumber)
            put("protocol_version", protocolVersion)
            put("idempotency_key", idempotencyKey)
        }
        if (location != null && isValidCoordinate(location.latitude, location.longitude)) {
            obj.put(
                "location",
                JSONObject().apply {
                    put("latitude", location.latitude)
                    put("longitude", location.longitude)
                    if (location.accuracyMeters != null) {
                        put("accuracy_meters", location.accuracyMeters.toDouble())
                    }
                }
            )
        }
        return obj
    }

    companion object {
        const val PROTOCOL_VERSION = "1.0"

        fun isValidCoordinate(lat: Double, lon: Double): Boolean {
            if (lat.isNaN() || lon.isNaN() || lat.isInfinite() || lon.isInfinite()) return false
            if (lat < -90.0 || lat > 90.0 || lon < -180.0 || lon > 180.0) return false
            if (lat == 0.0 && lon == 0.0) return false
            return true
        }

        fun fromPacket(
            packet: Packet,
            idempotencyKey: String = UUID.randomUUID().toString(),
            messageId: String = UUID.randomUUID().toString(),
            cloudConversationId: String? = null
        ): HybridMessageEnvelope {
            val loc = if (packet.hasValidCoordinates()) {
                HybridLocation(
                    latitude = packet.latitudeDegrees!!,
                    longitude = packet.longitudeDegrees!!,
                    accuracyMeters = packet.accuracyMeters
                )
            } else null

            return HybridMessageEnvelope(
                messageId = messageId,
                legacyMsgId = packet.msgId,
                conversationId = cloudConversationId,
                senderId = packet.senderId,
                receiverId = packet.receiverId,
                departmentId = packet.departmentId,
                messageType = when (packet.type) {
                    PacketType.SOS -> "SOS"
                    PacketType.LOCATION -> "LOCATION"
                    PacketType.CALL_SIGNAL -> "CALL_SIGNAL"
                    PacketType.CALL_TRANSCRIPT -> "CALL_TRANSCRIPT"
                    else -> "DATA"
                },
                content = packet.text,
                priority = packet.priority.name,
                language = packet.lang.code,
                timestampIso = Instant.ofEpochMilli(packet.timestamp).toString(),
                timestampMs = packet.timestamp,
                sequenceNumber = packet.seq,
                idempotencyKey = idempotencyKey,
                location = loc
            )
        }

        fun toPacket(envelope: HybridMessageEnvelope): Packet {
            val latMicro = envelope.location?.takeIf {
                isValidCoordinate(it.latitude, it.longitude)
            }?.let { (it.latitude * 1_000_000).toInt() }
            val lonMicro = envelope.location?.takeIf {
                isValidCoordinate(it.latitude, it.longitude)
            }?.let { (it.longitude * 1_000_000).toInt() }

            val legacyId = envelope.legacyMsgId
                ?: (envelope.messageId.hashCode().toLong() and 0x7FFFFFFFL).let {
                    if (it == 0L) System.currentTimeMillis() and 0x7FFFFFFFL else it
                }

            val pktType = when (envelope.messageType.uppercase()) {
                "SOS" -> PacketType.SOS
                "LOCATION" -> PacketType.LOCATION
                "CALL_SIGNAL" -> PacketType.CALL_SIGNAL
                "CALL_TRANSCRIPT" -> PacketType.CALL_TRANSCRIPT
                else -> PacketType.DATA
            }

            val pktPriority = when (envelope.priority.uppercase()) {
                "SOS" -> PacketPriority.SOS
                "URGENT" -> PacketPriority.URGENT
                else -> PacketPriority.NORMAL
            }

            return Packet(
                msgId = legacyId,
                senderId = envelope.senderName ?: envelope.senderId,
                receiverId = envelope.receiverId,
                departmentId = envelope.departmentId,
                conversationId = envelope.conversationId,
                seq = envelope.sequenceNumber,
                lang = Language.fromCode(envelope.language),
                priority = pktPriority,
                text = envelope.content,
                timestamp = envelope.timestampMs,
                latitudeMicrodegrees = latMicro,
                longitudeMicrodegrees = lonMicro,
                accuracyMeters = envelope.location?.accuracyMeters,
                type = pktType
            )
        }

        fun fromJson(obj: JSONObject): HybridMessageEnvelope {
            val id = obj.optString("id", obj.optString("message_id", UUID.randomUUID().toString()))
            val clientTsStr = obj.optString("client_timestamp", obj.optString("timestamp", ""))
            val tsMs = if (clientTsStr.isNotBlank()) {
                try {
                    Instant.parse(clientTsStr).toEpochMilli()
                } catch (_: Exception) {
                    System.currentTimeMillis()
                }
            } else {
                obj.optLong("timestamp_ms", System.currentTimeMillis())
            }

            val lat = if (!obj.isNull("latitude")) obj.optDouble("latitude") else null
            val lon = if (!obj.isNull("longitude")) obj.optDouble("longitude") else null
            val acc = if (!obj.isNull("accuracy_meters")) obj.optDouble("accuracy_meters").toFloat() else null
            val loc = if (lat != null && lon != null && isValidCoordinate(lat, lon)) {
                HybridLocation(lat, lon, acc)
            } else if (obj.has("location") && !obj.isNull("location")) {
                val locObj = obj.getJSONObject("location")
                val la = locObj.optDouble("latitude")
                val lo = locObj.optDouble("longitude")
                val ac = if (!locObj.isNull("accuracy_meters")) locObj.optDouble("accuracy_meters").toFloat() else null
                if (isValidCoordinate(la, lo)) HybridLocation(la, lo, ac) else null
            } else null

            return HybridMessageEnvelope(
                messageId = id,
                legacyMsgId = if (!obj.isNull("legacy_msg_id")) obj.optLong("legacy_msg_id") else null,
                conversationId = obj.optString("conversation_id", "").ifBlank { null },
                senderId = obj.optString("sender_id", ""),
                senderName = obj.optString("sender_name", "").ifBlank { null },
                receiverId = obj.optString("receiver_id", "").ifBlank { null },
                departmentId = obj.optString("department_id", "").ifBlank { null },
                messageType = obj.optString("message_type", "DATA"),
                content = obj.optString("content", ""),
                priority = obj.optString("priority", "NORMAL"),
                language = obj.optString("language", "en"),
                timestampIso = clientTsStr.ifBlank { Instant.ofEpochMilli(tsMs).toString() },
                timestampMs = tsMs,
                sequenceNumber = obj.optInt("sequence_number", 0),
                protocolVersion = obj.optString("protocol_version", PROTOCOL_VERSION),
                idempotencyKey = obj.optString("idempotency_key", id),
                location = loc,
                status = obj.optString("status", "ACCEPTED")
            )
        }
    }
}
