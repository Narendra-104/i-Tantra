package org.coresense.itantra.backend.notifications

import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.os.Build
import androidx.core.app.NotificationCompat
import androidx.work.Constraints
import androidx.work.ExistingWorkPolicy
import androidx.work.NetworkType
import androidx.work.OneTimeWorkRequestBuilder
import androidx.work.WorkManager
import com.google.firebase.messaging.FirebaseMessagingService
import com.google.firebase.messaging.RemoteMessage
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import org.coresense.itantra.ITantraApp
import org.coresense.itantra.MainActivity
import org.coresense.itantra.R
import org.coresense.itantra.backend.authentication.AuthenticationManager
import org.coresense.itantra.backend.authentication.DeviceRegistration
import org.coresense.itantra.backend.authentication.SecureTokenStorage
import org.coresense.itantra.backend.communication.ApiClient
import org.coresense.itantra.backend.synchronization.PendingMessageWorker
import org.coresense.itantra.data.repository.IdentityRepository

/**
 * Handles Firebase Cloud Messaging token refresh and background wakeup pushes.
 * Never replaces PostgreSQL/Room persistence; schedules SyncManager/WorkManager to pull full payloads.
 */
class ITantraFirebaseMessagingService : FirebaseMessagingService() {

    override fun onNewToken(token: String) {
        super.onNewToken(token)
        val storage = SecureTokenStorage(applicationContext)
        storage.saveFcmToken(token)
        if (!storage.getAccessToken().isNullOrBlank()) {
            val api = ApiClient(storage)
            val identityRepo = IdentityRepository(applicationContext)
            val deviceReg = DeviceRegistration(api, storage, identityRepo)
            CoroutineScope(Dispatchers.IO).launch {
                deviceReg.registerCurrentDevice(token)
            }
        }
    }

    override fun onMessageReceived(message: RemoteMessage) {
        super.onMessageReceived(message)
        val eventType = message.data["event_type"] ?: "MESSAGE"
        val isSos = eventType.equals("SOS", ignoreCase = true)

        // Schedule immediate background sync to pull authoritative PostgreSQL state
        try {
            val req = OneTimeWorkRequestBuilder<PendingMessageWorker>()
                .setConstraints(Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).build())
                .build()
            WorkManager.getInstance(applicationContext)
                .enqueueUniqueWork("itantra_fcm_sync", ExistingWorkPolicy.REPLACE, req)
        } catch (_: Exception) {
        }

        val title = message.notification?.title ?: if (isSos) "i-Tantra Emergency Alert" else "New i-Tantra Message"
        val body = message.notification?.body ?: "Open i-Tantra to synchronize updates."
        showWakeupNotification(title, body, isSos)
    }

    private fun showWakeupNotification(title: String, body: String, isSos: Boolean) {
        val manager = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
        val channelId = if (isSos) "channel_fcm_sos" else "channel_fcm_messages"

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val channel = NotificationChannel(
                channelId,
                if (isSos) "i-Tantra Cloud SOS" else "i-Tantra Cloud Messages",
                if (isSos) NotificationManager.IMPORTANCE_HIGH else NotificationManager.IMPORTANCE_DEFAULT
            )
            manager.createNotificationChannel(channel)
        }

        val intent = Intent(this, MainActivity::class.java).apply {
            flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP
            putExtra("EXTRA_NAV_TAB", if (isSos) "SOS" else "CHATS")
        }
        val pi = PendingIntent.getActivity(
            this,
            if (isSos) 3001 else 3002,
            intent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )

        val notif = NotificationCompat.Builder(this, channelId)
            .setSmallIcon(R.drawable.ic_launcher_foreground)
            .setContentTitle(title)
            .setContentText(body)
            .setPriority(if (isSos) NotificationCompat.PRIORITY_HIGH else NotificationCompat.PRIORITY_DEFAULT)
            .setContentIntent(pi)
            .setAutoCancel(true)
            .build()

        manager.notify(if (isSos) 8001 else 8002, notif)
    }
}
