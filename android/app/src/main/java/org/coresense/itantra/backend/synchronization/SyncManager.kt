package org.coresense.itantra.backend.synchronization

import android.content.Context
import androidx.work.Constraints
import androidx.work.ExistingWorkPolicy
import androidx.work.NetworkType
import androidx.work.OneTimeWorkRequestBuilder
import androidx.work.WorkManager
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.launch
import org.coresense.itantra.backend.authentication.SecureTokenStorage
import org.coresense.itantra.backend.communication.ApiClient
import org.coresense.itantra.backend.communication.WebSocketManager
import org.coresense.itantra.core.protocol.HybridLocation
import org.coresense.itantra.core.protocol.HybridMessageEnvelope
import org.coresense.itantra.data.database.AppDatabase
import org.coresense.itantra.data.database.ConversationEntity
import org.coresense.itantra.data.database.MessageEntity
import org.coresense.itantra.data.database.PendingSyncEntity
import org.coresense.itantra.data.repository.IdentityRepository
import org.json.JSONArray
import org.json.JSONObject
import java.time.Instant

data class SyncStatusState(
    val isSyncing: Boolean = false,
    val pendingCount: Int = 0,
    val lastSyncedAtMs: Long? = null,
    val lastError: String? = null
)

class SyncManager(
    private val context: Context,
    private val database: AppDatabase,
    private val apiClient: ApiClient,
    private val tokenStorage: SecureTokenStorage,
    private val identityRepository: IdentityRepository,
    private val networkMonitor: NetworkMonitor,
    private val webSocketManager: WebSocketManager,
    private val scope: CoroutineScope
) {
    private val _syncState = MutableStateFlow(SyncStatusState())
    val syncState: StateFlow<SyncStatusState> = _syncState.asStateFlow()

    private val pendingDao = database.pendingSyncDao()
    private val messageDao = database.messageDao()
    private val conversationDao = database.conversationDao()

    init {
        scope.launch {
            pendingDao.observePendingCount().collect { count ->
                _syncState.value = _syncState.value.copy(pendingCount = count)
            }
        }
        scope.launch {
            networkMonitor.isInternetAvailable.collect { available ->
                if (available && !tokenStorage.getAccessToken().isNullOrBlank()) {
                    syncAll()
                }
            }
        }
        scope.launch {
            webSocketManager.events.collect { evt ->
                handleWebSocketEvent(evt)
            }
        }
    }

    suspend fun enqueueForCloudSync(envelope: HybridMessageEnvelope, legacyMsgId: Long) {
        pendingDao.enqueue(
            PendingSyncEntity(
                idempotencyKey = envelope.idempotencyKey,
                legacyMsgId = legacyMsgId,
                conversationId = envelope.conversationId,
                receiverId = envelope.receiverId,
                departmentId = envelope.departmentId,
                messageType = envelope.messageType,
                content = envelope.content,
                priority = envelope.priority,
                language = envelope.language,
                sequenceNumber = envelope.sequenceNumber,
                latitude = envelope.location?.latitude,
                longitude = envelope.location?.longitude,
                accuracyMeters = envelope.location?.accuracyMeters,
                clientTimestamp = envelope.timestampMs,
                status = "PENDING"
            )
        )
        scheduleBackgroundWorker()
        if (networkMonitor.checkCurrentInternet() && !tokenStorage.getAccessToken().isNullOrBlank()) {
            syncAll()
        }
    }

    fun scheduleBackgroundWorker() {
        try {
            val constraints = Constraints.Builder()
                .setRequiredNetworkType(NetworkType.CONNECTED)
                .build()
            val req = OneTimeWorkRequestBuilder<PendingMessageWorker>()
                .setConstraints(constraints)
                .build()
            WorkManager.getInstance(context.applicationContext)
                .enqueueUniqueWork("itantra_pending_sync", ExistingWorkPolicy.KEEP, req)
        } catch (_: Exception) {
        }
    }

    suspend fun syncAll(): Result<Int> {
        if (tokenStorage.getAccessToken().isNullOrBlank()) {
            return Result.failure(IllegalStateException("Cloud login required for synchronization"))
        }
        if (_syncState.value.isSyncing) return Result.success(0)

        _syncState.value = _syncState.value.copy(isSyncing = true, lastError = null)
        var syncedCount = 0
        return try {
            // 1. Push pending local messages idempotently
            val pending = pendingDao.getPendingBatch()
            if (pending.isNotEmpty()) {
                val jsonArray = JSONArray()
                for (item in pending) {
                    pendingDao.markAttempt(item.idempotencyKey, "SENDING", System.currentTimeMillis())
                    val loc = if (item.latitude != null && item.longitude != null &&
                        HybridMessageEnvelope.isValidCoordinate(item.latitude, item.longitude)
                    ) {
                        HybridLocation(item.latitude, item.longitude, item.accuracyMeters)
                    } else null
                    val env = HybridMessageEnvelope(
                        legacyMsgId = item.legacyMsgId,
                        conversationId = item.conversationId,
                        senderId = tokenStorage.getCloudUserId() ?: identityRepository.getDeviceId(),
                        receiverId = item.receiverId,
                        departmentId = item.departmentId,
                        messageType = item.messageType,
                        content = item.content,
                        priority = item.priority,
                        language = item.language,
                        timestampIso = Instant.ofEpochMilli(item.clientTimestamp).toString(),
                        timestampMs = item.clientTimestamp,
                        sequenceNumber = item.sequenceNumber,
                        idempotencyKey = item.idempotencyKey,
                        location = loc
                    )
                    jsonArray.put(env.toJsonObject())
                }

                val pushRes = apiClient.syncPush(jsonArray)
                if (pushRes.isSuccess && pushRes.data != null) {
                    val accepted = pushRes.data.optJSONArray("accepted") ?: JSONArray()
                    for (i in 0 until accepted.length()) {
                        val ackObj = accepted.getJSONObject(i)
                        val key = ackObj.getString("idempotency_key")
                        val serverId = ackObj.getString("message_id")
                        val serverStatus = ackObj.optString("status", "ACCEPTED")
                        val matched = pending.firstOrNull { it.idempotencyKey == key }
                        if (matched != null) {
                            pendingDao.updateHybridSyncState(
                                key = key,
                                legacyMsgId = matched.legacyMsgId,
                                deliveryState = serverStatus,
                                syncStatus = "SYNCED",
                                serverMessageId = serverId
                            )
                            pendingDao.deleteSynced(key)
                            syncedCount++
                        }
                    }
                } else {
                    for (item in pending) {
                        pendingDao.markAttempt(item.idempotencyKey, "PENDING", System.currentTimeMillis())
                    }
                    _syncState.value = _syncState.value.copy(lastError = pushRes.error)
                }
            }

            // 2. Pull missed messages from backend
            val pullRes = apiClient.syncPull()
            if (pullRes.isSuccess && pullRes.data != null) {
                val msgs = pullRes.data.optJSONArray("messages") ?: JSONArray()
                val myCloudId = tokenStorage.getCloudUserId()
                val myDeviceId = identityRepository.getDeviceId()
                for (i in 0 until msgs.length()) {
                    val env = HybridMessageEnvelope.fromJson(msgs.getJSONObject(i))
                    upsertPulledEnvelope(env, myCloudId, myDeviceId)
                }
            }

            _syncState.value = _syncState.value.copy(
                isSyncing = false,
                lastSyncedAtMs = System.currentTimeMillis()
            )
            Result.success(syncedCount)
        } catch (e: Exception) {
            _syncState.value = _syncState.value.copy(isSyncing = false, lastError = e.message)
            Result.failure(e)
        }
    }

    private suspend fun upsertPulledEnvelope(
        env: HybridMessageEnvelope,
        myCloudId: String?,
        myDeviceId: String
    ) {
        val existing = pendingDao.getMessageByIdempotencyKey(env.idempotencyKey)
            ?: pendingDao.getMessageByUuid(env.messageId)
        if (existing != null) {
            pendingDao.updateHybridSyncState(
                key = env.idempotencyKey,
                legacyMsgId = existing.msgId,
                deliveryState = env.status,
                syncStatus = "SYNCED",
                serverMessageId = env.messageId
            )
            return
        }

        val isMine = myCloudId != null && env.senderId == myCloudId
        val convId = env.conversationId ?: "conv_cloud_${env.departmentId ?: env.receiverId ?: "global"}"
        conversationDao.insertConversation(
            ConversationEntity(
                conversationId = convId,
                localDeviceId = myDeviceId,
                participantId = if (isMine) env.receiverId else env.senderId,
                departmentId = env.departmentId,
                createdAt = env.timestampMs,
                updatedAt = env.timestampMs
            )
        )
        val packet = HybridMessageEnvelope.toPacket(env)
        messageDao.insertMessage(
            MessageEntity(
                msgId = packet.msgId,
                senderId = env.senderName ?: env.senderId,
                seq = env.sequenceNumber,
                lang = packet.lang.displayName,
                priority = env.priority,
                text = env.content,
                receiverId = env.receiverId ?: env.departmentId,
                departmentId = env.departmentId,
                conversationId = convId,
                timestamp = env.timestampMs,
                latitudeMicrodegrees = packet.latitudeMicrodegrees,
                longitudeMicrodegrees = packet.longitudeMicrodegrees,
                deliveryState = env.status,
                isIncoming = !isMine,
                uuid = env.messageId,
                idempotencyKey = env.idempotencyKey,
                syncStatus = "SYNCED",
                transportType = "INTERNET",
                serverMessageId = env.messageId
            )
        )
        if (!isMine) {
            webSocketManager.sendDeliveryAck(env.messageId, read = false)
        }
    }

    private suspend fun handleWebSocketEvent(evt: JSONObject) {
        when (evt.optString("event")) {
            "message.ack" -> {
                val key = evt.optString("idempotency_key")
                val serverId = evt.optString("message_id")
                if (key.isNotBlank() && serverId.isNotBlank()) {
                    val existing = pendingDao.getMessageByIdempotencyKey(key)
                    if (existing != null) {
                        pendingDao.updateHybridSyncState(key, existing.msgId, "ACCEPTED", "SYNCED", serverId)
                    }
                    pendingDao.deleteSynced(key)
                }
            }
            "message.delivered" -> {
                val msgId = evt.optString("message_id")
                if (msgId.isNotBlank()) {
                    pendingDao.updateReceiptByServerId(msgId, "DELIVERED", null)
                }
            }
            "message.read" -> {
                val msgId = evt.optString("message_id")
                if (msgId.isNotBlank()) {
                    pendingDao.updateReceiptByServerId(msgId, "READ", System.currentTimeMillis())
                }
            }
        }
    }
}
