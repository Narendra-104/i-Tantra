package org.coresense.itantra.backend.authentication

import android.os.Build
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.coresense.itantra.BuildConfig
import org.coresense.itantra.backend.communication.ApiClient
import org.coresense.itantra.data.repository.IdentityRepository
import org.json.JSONObject

class DeviceRegistration(
    private val apiClient: ApiClient,
    private val tokenStorage: SecureTokenStorage,
    private val identityRepository: IdentityRepository
) {
    suspend fun registerCurrentDevice(fcmToken: String? = tokenStorage.getFcmToken()): Result<Unit> =
        withContext(Dispatchers.IO) {
            if (tokenStorage.getAccessToken().isNullOrBlank()) {
                return@withContext Result.failure(IllegalStateException("Not authenticated"))
            }
            val body = JSONObject().apply {
                put("device_identifier", identityRepository.getDeviceId())
                put("device_name", "${Build.MANUFACTURER} ${Build.MODEL}".trim())
                put("platform", "ANDROID")
                if (!fcmToken.isNullOrBlank()) put("fcm_token", fcmToken)
                put("app_version", BuildConfig.VERSION_NAME)
            }
            val res = apiClient.postJson("/devices/register", body, authenticated = true)
            if (res.isSuccess) Result.success(Unit)
            else Result.failure(IllegalStateException(res.error ?: "Device registration failed"))
        }
}
