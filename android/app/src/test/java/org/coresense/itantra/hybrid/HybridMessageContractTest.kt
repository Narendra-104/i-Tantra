package org.coresense.itantra.hybrid

import org.coresense.itantra.core.protocol.*
import org.junit.Assert.*
import org.junit.Test

class HybridMessageContractTest {

    @Test
    fun testPacketToEnvelopeAndBackPreservesFieldsAndCoordinates() {
        val packet = Packet(
            msgId = 987654L,
            senderId = "IT-DEVICE-01",
            receiverId = "USER-UUID-2",
            departmentId = "MEDICAL",
            conversationId = "conv_1",
            seq = 7,
            lang = Language.HINDI,
            priority = PacketPriority.SOS,
            text = "तुरंत एम्बुलेंस भेजें",
            timestamp = 1718000000000L,
            latitudeMicrodegrees = 28567200,
            longitudeMicrodegrees = 77210000,
            accuracyMeters = 12.5f,
            type = PacketType.SOS
        )

        val envelope = HybridMessageEnvelope.fromPacket(packet, idempotencyKey = "11111111-1111-1111-1111-111111111111")
        val json = envelope.toJsonObject()
        assertEquals("SOS", json.getString("priority"))
        assertEquals("hi", json.getString("language"))
        assertEquals("MEDICAL", json.getString("department_id"))
        assertEquals(987654L, json.getLong("legacy_msg_id"))
        assertTrue(json.has("location"))

        val parsed = HybridMessageEnvelope.fromJson(json)
        val roundTrip = HybridMessageEnvelope.toPacket(parsed)
        assertEquals(packet.msgId, roundTrip.msgId)
        assertEquals(packet.departmentId, roundTrip.departmentId)
        assertEquals(packet.lang, roundTrip.lang)
        assertEquals(packet.priority, roundTrip.priority)
        assertEquals(packet.text, roundTrip.text)
        assertEquals(packet.latitudeMicrodegrees, roundTrip.latitudeMicrodegrees)
        assertEquals(packet.longitudeMicrodegrees, roundTrip.longitudeMicrodegrees)
    }

    @Test
    fun testZeroIslandAndInvalidCoordinatesAreRejected() {
        assertFalse(HybridMessageEnvelope.isValidCoordinate(0.0, 0.0))
        assertFalse(HybridMessageEnvelope.isValidCoordinate(95.0, 77.0))
        assertFalse(HybridMessageEnvelope.isValidCoordinate(28.5, 190.0))
        assertTrue(HybridMessageEnvelope.isValidCoordinate(28.5672, 77.2100))
    }
}
