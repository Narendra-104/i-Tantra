package org.coresense.itantra.backend.authentication

import android.os.Build
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.withContext
import org.coresense.itantra.backend.communication.ApiClient
import org.coresense.itantra.core.identity.Role
import org.coresense.itantra.data.repository.IdentityRepository
import org.json.JSONObject

data class CloudAuthState(
    val isAuthenticated: Boolean = false,
    val cloudUserId: String? = null,
    val username: String? = null,
    val role: String? = null,
    val departmentId: String? = null,
    val statusMessage: String = "Offline Mode"
)

class AuthenticationManager(
    private val apiClient: ApiClient,
    private val tokenStorage: SecureTokenStorage,
    private val identityRepository: IdentityRepository,
    private val deviceRegistration: DeviceRegistration
) {
    private val _authState = MutableStateFlow(
        CloudAuthState(
            isAuthenticated = !tokenStorage.getAccessToken().isNullOrBlank(),
            cloudUserId = tokenStorage.getCloudUserId(),
            username = tokenStorage.getUsername(),
            statusMessage = if (!tokenStorage.getAccessToken().isNullOrBlank()) "Cloud Session Active" else "Local Offline Mode"
        )
    )
    val authState: StateFlow<CloudAuthState> = _authState.asStateFlow()

    suspend fun registerCloudAccount(
        username: String,
        fullName: String,
        password: String,
        email: String?,
        mobileNumber: String?,
        role: Role,
        departmentId: String?,
        bloodGroup: String,
        gender: String,
        address: String
    ): Result<String> = withContext(Dispatchers.IO) {
        tokenStorage.saveOfflinePasswordHash(password)
        val body = JSONObject().apply {
            put("username", username.trim())
            put("full_name", fullName.trim())
            put("password", password)
            if (!email.isNullOrBlank()) put("email", email.trim())
            if (!mobileNumber.isNullOrBlank()) put("mobile_number", mobileNumber.trim())
            put("role", role.name)
            if (role == Role.DEPARTMENT && !departmentId.isNullOrBlank()) {
                put("department_id", departmentId)
            }
            put("blood_group", bloodGroup.ifBlank { "Unknown" })
            put("gender", gender)
            put("address", address)
            put("device_identifier", identityRepository.getDeviceId())
            put("device_name", "${Build.MANUFACTURER} ${Build.MODEL}".trim())
            put("platform", "ANDROID")
        }

        val res = apiClient.postJson("/auth/register", body, authenticated = false)
        if (!res.isSuccess || res.data == null) {
            return@withContext Result.failure(IllegalStateException(res.error ?: "Cloud registration failed"))
        }

        parseAndStoreTokenResponse(res.data)
    }

    suspend fun loginCloud(identifier: String, password: String): Result<String> = withContext(Dispatchers.IO) {
        val body = JSONObject().apply {
            put("identifier", identifier.trim())
            put("password", password)
            put("device_identifier", identityRepository.getDeviceId())
            put("device_name", "${Build.MANUFACTURER} ${Build.MODEL}".trim())
            put("platform", "ANDROID")
        }

        val res = apiClient.postJson("/auth/login", body, authenticated = false)
        if (!res.isSuccess || res.data == null) {
            return@withContext Result.failure(IllegalStateException(res.error ?: "Cloud login failed"))
        }
        tokenStorage.saveOfflinePasswordHash(password)
        val parsed = parseAndStoreTokenResponse(res.data)
        if (parsed.isSuccess) {
            deviceRegistration.registerCurrentDevice()
        }
        parsed
    }

    suspend fun refreshSession(): Result<String> = withContext(Dispatchers.IO) {
        val refresh = tokenStorage.getRefreshToken()
            ?: return@withContext Result.failure(IllegalStateException("No refresh token stored"))
        val res = apiClient.postJson(
            "/auth/refresh",
            JSONObject().put("refresh_token", refresh),
            authenticated = false
        )
        if (!res.isSuccess || res.data == null) {
            return@withContext Result.failure(IllegalStateException(res.error ?: "Session refresh failed"))
        }
        parseAndStoreTokenResponse(res.data)
    }

    suspend fun logout(): Unit = withContext(Dispatchers.IO) {
        val refresh = tokenStorage.getRefreshToken()
        if (!tokenStorage.getAccessToken().isNullOrBlank()) {
            val body = JSONObject().apply {
                if (!refresh.isNullOrBlank()) put("refresh_token", refresh)
            }
            apiClient.postJson("/auth/logout", body, authenticated = true)
        }
        tokenStorage.clearTokens()
        _authState.value = CloudAuthState(isAuthenticated = false, statusMessage = "Signed out")
    }

    private fun parseAndStoreTokenResponse(rawJson: String): Result<String> {
        return try {
            val obj = JSONObject(rawJson)
            val access = obj.getString("access_token")
            val refresh = obj.getString("refresh_token")
            val userObj = obj.getJSONObject("user")
            val userId = userObj.getString("id")
            val username = userObj.getString("username")
            val fullName = userObj.optString("full_name", username)
            val roleStr = userObj.optString("role", "USER")
            val deptId = if (userObj.isNull("department_id")) null else userObj.optString("department_id", "")

            tokenStorage.saveSession(access, refresh, userId, username, roleStr, deptId?.ifBlank { null })
            val role = try { Role.valueOf(roleStr) } catch (_: Exception) { Role.USER }
            identityRepository.saveIdentity(name = fullName, role = role, departmentId = deptId)

            _authState.value = CloudAuthState(
                isAuthenticated = true,
                cloudUserId = userId,
                username = username,
                role = roleStr,
                departmentId = deptId?.ifBlank { null },
                statusMessage = "Cloud Authenticated ($username)"
            )
            Result.success(userId)
        } catch (e: Exception) {
            Result.failure(e)
        }
    }
}
