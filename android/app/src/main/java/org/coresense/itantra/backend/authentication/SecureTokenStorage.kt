package org.coresense.itantra.backend.authentication

import android.content.Context
import android.content.SharedPreferences
import androidx.security.crypto.EncryptedSharedPreferences
import androidx.security.crypto.MasterKey
import java.security.SecureRandom
import java.util.Base64
import javax.crypto.SecretKeyFactory
import javax.crypto.spec.PBEKeySpec

/**
 * Android Keystore-backed secure storage for JWT tokens, server URL, and salted PBKDF2 offline verifier.
 * Never stores plaintext passwords.
 */
class SecureTokenStorage(context: Context) {

    private val prefs: SharedPreferences = createEncryptedPrefs(context.applicationContext)

    private fun createEncryptedPrefs(appContext: Context): SharedPreferences {
        return try {
            val masterKey = MasterKey.Builder(appContext)
                .setKeyScheme(MasterKey.KeyScheme.AES256_GCM)
                .build()
            EncryptedSharedPreferences.create(
                appContext,
                "itantra_secure_auth",
                masterKey,
                EncryptedSharedPreferences.PrefKeyEncryptionScheme.AES256_SIV,
                EncryptedSharedPreferences.PrefValueEncryptionScheme.AES256_GCM
            )
        } catch (_: Throwable) {
            // Fallback for Robolectric/unit-test environments without AndroidKeyStore
            appContext.getSharedPreferences("itantra_secure_auth_fallback", Context.MODE_PRIVATE)
        }
    }

    fun saveSession(
        accessToken: String,
        refreshToken: String,
        cloudUserId: String,
        username: String,
        role: String,
        departmentId: String?
    ) {
        prefs.edit().apply {
            putString(KEY_ACCESS_TOKEN, accessToken)
            putString(KEY_REFRESH_TOKEN, refreshToken)
            putString(KEY_CLOUD_USER_ID, cloudUserId)
            putString(KEY_USERNAME, username)
            putString(KEY_ROLE, role)
            if (departmentId != null) putString(KEY_DEPARTMENT_ID, departmentId) else remove(KEY_DEPARTMENT_ID)
        }.apply()
    }

    fun getAccessToken(): String? = prefs.getString(KEY_ACCESS_TOKEN, null)
    fun getRefreshToken(): String? = prefs.getString(KEY_REFRESH_TOKEN, null)
    fun getCloudUserId(): String? = prefs.getString(KEY_CLOUD_USER_ID, null)
    fun getUsername(): String? = prefs.getString(KEY_USERNAME, null)

    fun saveBackendBaseUrl(url: String) {
        val clean = url.trim().trimEnd('/')
        if (clean.isNotBlank()) {
            prefs.edit().putString(KEY_BACKEND_URL, clean).apply()
        }
    }

    fun getBackendBaseUrl(): String {
        return prefs.getString(KEY_BACKEND_URL, DEFAULT_BACKEND_URL) ?: DEFAULT_BACKEND_URL
    }

    fun saveFcmToken(token: String) {
        prefs.edit().putString(KEY_FCM_TOKEN, token).apply()
    }

    fun getFcmToken(): String? = prefs.getString(KEY_FCM_TOKEN, null)

    fun saveOfflinePasswordHash(password: String) {
        val salt = ByteArray(16).also { SecureRandom().nextBytes(it) }
        val hash = pbkdf2(password, salt)
        prefs.edit().apply {
            putString(KEY_OFFLINE_PW_SALT, Base64.getEncoder().encodeToString(salt))
            putString(KEY_OFFLINE_PW_HASH, Base64.getEncoder().encodeToString(hash))
        }.apply()
    }

    fun verifyOfflinePassword(password: String): Boolean {
        val saltStr = prefs.getString(KEY_OFFLINE_PW_SALT, null) ?: return false
        val hashStr = prefs.getString(KEY_OFFLINE_PW_HASH, null) ?: return false
        return try {
            val salt = Base64.getDecoder().decode(saltStr)
            val expected = Base64.getDecoder().decode(hashStr)
            val actual = pbkdf2(password, salt)
            expected.contentEquals(actual)
        } catch (_: Exception) {
            false
        }
    }

    fun hasOfflinePasswordHash(): Boolean {
        return !prefs.getString(KEY_OFFLINE_PW_HASH, null).isNullOrBlank()
    }

    fun clearTokens() {
        prefs.edit().apply {
            remove(KEY_ACCESS_TOKEN)
            remove(KEY_REFRESH_TOKEN)
            remove(KEY_CLOUD_USER_ID)
        }.apply()
    }

    fun clearAll() {
        prefs.edit().clear().apply()
    }

    private fun pbkdf2(password: String, salt: ByteArray): ByteArray {
        val spec = PBEKeySpec(password.toCharArray(), salt, 65536, 256)
        val factory = SecretKeyFactory.getInstance("PBKDF2WithHmacSHA256")
        return factory.generateSecret(spec).encoded
    }

    companion object {
        const val DEFAULT_BACKEND_URL = "http://10.0.2.2:8000"
        private const val KEY_ACCESS_TOKEN = "access_token"
        private const val KEY_REFRESH_TOKEN = "refresh_token"
        private const val KEY_CLOUD_USER_ID = "cloud_user_id"
        private const val KEY_USERNAME = "username"
        private const val KEY_ROLE = "role"
        private const val KEY_DEPARTMENT_ID = "department_id"
        private const val KEY_BACKEND_URL = "backend_base_url"
        private const val KEY_FCM_TOKEN = "fcm_token"
        private const val KEY_OFFLINE_PW_SALT = "offline_pw_salt"
        private const val KEY_OFFLINE_PW_HASH = "offline_pw_hash"
    }
}
