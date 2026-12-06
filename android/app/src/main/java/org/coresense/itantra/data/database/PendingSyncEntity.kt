package org.coresense.itantra.data.database

import androidx.room.Dao
import androidx.room.Entity
import androidx.room.Insert
import androidx.room.OnConflictStrategy
import androidx.room.PrimaryKey
import androidx.room.Query
import kotlinx.coroutines.flow.Flow

@Entity(tableName = "pending_sync_messages")
data class PendingSyncEntity(
    @PrimaryKey val idempotencyKey: String,
    val legacyMsgId: Long,
    val conversationId: String? = null,
    val receiverId: String? = null,
    val departmentId: String? = null,
    val messageType: String = "DATA",
    val content: String,
    val priority: String = "NORMAL",
    val language: String = "en",
    val sequenceNumber: Int = 0,
    val latitude: Double? = null,
    val longitude: Double? = null,
    val accuracyMeters: Float? = null,
    val clientTimestamp: Long,
    val retryCount: Int = 0,
    val lastAttemptAt: Long = 0L,
    val status: String = "PENDING" // PENDING | SENDING | FAILED
)

@Dao
interface PendingSyncDao {
    @Query("SELECT * FROM pending_sync_messages WHERE status != 'SYNCED' ORDER BY clientTimestamp ASC")
    suspend fun getPendingBatch(): List<PendingSyncEntity>

    @Query("SELECT COUNT(*) FROM pending_sync_messages WHERE status != 'SYNCED'")
    fun observePendingCount(): Flow<Int>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun enqueue(item: PendingSyncEntity)

    @Query("UPDATE pending_sync_messages SET status = :status, retryCount = retryCount + 1, lastAttemptAt = :attemptAt WHERE idempotencyKey = :key")
    suspend fun markAttempt(key: String, status: String, attemptAt: Long)

    @Query("DELETE FROM pending_sync_messages WHERE idempotencyKey = :key")
    suspend fun deleteSynced(key: String)

    @Query("SELECT * FROM messages WHERE uuid = :uuid OR serverMessageId = :uuid LIMIT 1")
    suspend fun getMessageByUuid(uuid: String): MessageEntity?

    @Query("SELECT * FROM messages WHERE idempotencyKey = :key LIMIT 1")
    suspend fun getMessageByIdempotencyKey(key: String): MessageEntity?

    @Query("UPDATE messages SET deliveryState = :deliveryState, syncStatus = :syncStatus, serverMessageId = COALESCE(:serverMessageId, serverMessageId), uuid = COALESCE(:serverMessageId, uuid) WHERE idempotencyKey = :key OR msgId = :legacyMsgId")
    suspend fun updateHybridSyncState(
        key: String,
        legacyMsgId: Long,
        deliveryState: String,
        syncStatus: String,
        serverMessageId: String? = null
    )

    @Query("UPDATE messages SET deliveryState = :deliveryState, readAt = :readAt WHERE serverMessageId = :serverMsgId OR uuid = :serverMsgId")
    suspend fun updateReceiptByServerId(serverMsgId: String, deliveryState: String, readAt: Long?)
}
