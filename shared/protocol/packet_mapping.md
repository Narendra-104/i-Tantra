# Binary Packet <-> Hybrid JSON Envelope Mapping

| Binary `Packet.kt` Field | Protobuf Tag | Hybrid JSON Envelope Field | Mapping Notes |
|---|---|---|---|
| `msgId: Long` | 1 | `legacy_msg_id` | Deterministic or linked `message_id` (UUID v4) generated on Android/Backend; `legacy_msg_id` preserves Room/mesh correlation. |
| `senderId: String` | 2 | `sender_id` | Local `device_id` on mesh; authenticated backend `user_id` (UUID) on Internet (server overwrites/enforces authenticated sender). |
| `seq: Int` | 3 | `sequence_number` | Monotonic sequence number. |
| `lang: Language` | 4 | `language` | 2-letter BCP-47/ISO code (`hi`, `en`, `bn`, `ta`, `te`, `mr`, `gu`, `kn`, `ml`, `pa`, `or`). |
| `priority: PacketPriority` | 5 | `priority` | `NORMAL`, `URGENT`, `SOS`. |
| `text: String` | 6 | `content` | UTF-8 text (max 4096 chars). |
| `timestamp: Long` | 7 | `timestamp` / `timestamp_ms` | UTC ISO-8601 + epoch ms. |
| `latitudeMicrodegrees` | 8 | `location.latitude` | `latMicro / 1_000_000.0` (validated `[-90, 90]`, non-(0,0)). |
| `longitudeMicrodegrees` | 9 | `location.longitude` | `lonMicro / 1_000_000.0` (validated `[-180, 180]`, non-(0,0)). |
| `type: PacketType` | 10 | `message_type` | `DATA`, `SOS`, `LOCATION`, `CALL_SIGNAL`, `CALL_TRANSCRIPT`. Mesh-only `ACK`/`NACK`/`PING`/`PONG` map to WS control events. |
| `crc32: Long` | 11 | N/A | Transport-level integrity for binary mesh; TLS/HTTPS/WSS provides Internet integrity. |
| `receiverId: String?` | 12 | `receiver_id` | Direct target UUID/device ID or `null` for department/broadcast. |
| `departmentId: String?` | 13 | `department_id` | One of `NDRF`, `MEDICAL`, `FIRE`, `POLICE`, `RAILWAY`, `CIVIL`. |
| `conversationId: String?` | 14 | `conversation_id` | Conversation UUID or deterministic local `conv_*` key. |
| `accuracyMeters: Float?` | 15 | `location.accuracy_meters` | Horizontal GPS accuracy in meters. |
