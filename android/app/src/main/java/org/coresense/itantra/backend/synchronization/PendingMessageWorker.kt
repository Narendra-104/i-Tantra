package org.coresense.itantra.backend.synchronization

import android.content.Context
import androidx.work.CoroutineWorker
import androidx.work.WorkerParameters
import org.coresense.itantra.ITantraApp
import org.coresense.itantra.backend.authentication.SecureTokenStorage
import org.coresense.itantra.backend.communication.ApiClient
import org.coresense.itantra.core.protocol.HybridLocation
import org.coresense.itantra.core.protocol.HybridMessageEnvelope
import org.coresense.itantra.data.repository.IdentityRepository
import org.json.JSONArray
import java.time.Instant

class PendingMessageWorker(
    appContext: Context,
    params: WorkerParameters
) : CoroutineWorker(appContext, params) {

    override suspend fun doWork(): Result {
        val db = ITantraApp.instance.database
        val tokenStorage = SecureTokenStorage(applicationContext)
        val accessToken = tokenStorage.getAccessToken()
        if (accessToken.isNullOrBlank()) {
            return Result.success()
        }

        val apiClient = ApiClient(tokenStorage)
        val identityRepo = IdentityRepository(applicationContext)
        val pendingDao = db.pendingSyncDao()

        val batch = pendingDao.getPendingBatch()
        if (batch.isEmpty()) return Result.success()

        val arr = JSONArray()
        for (item in batch) {
            val loc = if (item.latitude != null && item.longitude != null &&
                HybridMessageEnvelope.isValidCoordinate(item.latitude, item.longitude)
            ) {
                HybridLocation(item.latitude, item.longitude, item.accuracyMeters)
            } else null

            arr.put(
                HybridMessageEnvelope(
                    legacyMsgId = item.legacyMsgId,
                    conversationId = item.conversationId,
                    senderId = tokenStorage.getCloudUserId() ?: identityRepo.getDeviceId(),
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
                ).toJsonObject()
            )
        }

        val res = apiClient.syncPush(arr)
        if (!res.isSuccess || res.data == null) {
            return Result.retry()
        }

        val accepted = res.data.optJSONArray("accepted") ?: JSONArray()
        for (i in 0 until accepted.length()) {
            val obj = accepted.getJSONObject(i)
            val key = obj.getString("idempotency_key")
            val serverId = obj.getString("message_id")
            val matched = batch.firstOrNull { it.idempotencyKey == key }
            if (matched != null) {
                pendingDao.updateHybridSyncState(key, matched.legacyMsgId, obj.optString("status", "ACCEPTED"), "SYNCED", serverId)
                pendingDao.deleteSynced(key)
            }
        }
        return Result.success()
    }
}
