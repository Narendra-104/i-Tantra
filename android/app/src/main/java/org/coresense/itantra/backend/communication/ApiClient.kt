package org.coresense.itantra.backend.communication

import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import org.coresense.itantra.backend.authentication.SecureTokenStorage
import org.json.JSONArray
import org.json.JSONObject
import java.util.concurrent.TimeUnit

data class ApiResult<T>(
    val isSuccess: Boolean,
    val statusCode: Int,
    val data: T? = null,
    val error: String? = null
)

class ApiClient(
    private val tokenStorage: SecureTokenStorage
) {
    val httpClient: OkHttpClient = OkHttpClient.Builder()
        .connectTimeout(10, TimeUnit.SECONDS)
        .readTimeout(20, TimeUnit.SECONDS)
        .writeTimeout(20, TimeUnit.SECONDS)
        .build()

    private val jsonMediaType = "application/json; charset=utf-8".toMediaType()

    private fun apiUrl(path: String): String {
        val base = tokenStorage.getBackendBaseUrl().trimEnd('/')
        val cleanPath = if (path.startsWith("/")) path else "/$path"
        return "$base/api/v1$cleanPath"
    }

    fun get(path: String, authenticated: Boolean = true): ApiResult<String> {
        val builder = Request.Builder().url(apiUrl(path)).get()
        if (authenticated) {
            val token = tokenStorage.getAccessToken()
                ?: return ApiResult(false, 401, error = "Not authenticated")
            builder.addHeader("Authorization", "Bearer $token")
        }
        return execute(builder.build())
    }

    fun postJson(path: String, body: JSONObject, authenticated: Boolean = true): ApiResult<String> {
        val builder = Request.Builder()
            .url(apiUrl(path))
            .post(body.toString().toRequestBody(jsonMediaType))
        if (authenticated) {
            val token = tokenStorage.getAccessToken()
                ?: return ApiResult(false, 401, error = "Not authenticated")
            builder.addHeader("Authorization", "Bearer $token")
        }
        return execute(builder.build())
    }

    fun patchJson(path: String, body: JSONObject, authenticated: Boolean = true): ApiResult<String> {
        val builder = Request.Builder()
            .url(apiUrl(path))
            .patch(body.toString().toRequestBody(jsonMediaType))
        if (authenticated) {
            val token = tokenStorage.getAccessToken()
                ?: return ApiResult(false, 401, error = "Not authenticated")
            builder.addHeader("Authorization", "Bearer $token")
        }
        return execute(builder.build())
    }

    fun checkHealth(): ApiResult<JSONObject> {
        val res = get("/health", authenticated = false)
        return if (res.isSuccess && res.data != null) {
            ApiResult(true, res.statusCode, JSONObject(res.data))
        } else {
            ApiResult(false, res.statusCode, error = res.error)
        }
    }

    fun syncPush(messages: JSONArray): ApiResult<JSONObject> {
        val body = JSONObject().put("messages", messages)
        val res = postJson("/sync/push", body, authenticated = true)
        return if (res.isSuccess && res.data != null) {
            ApiResult(true, res.statusCode, JSONObject(res.data))
        } else {
            ApiResult(false, res.statusCode, error = res.error)
        }
    }

    fun syncPull(sinceIso: String? = null): ApiResult<JSONObject> {
        val query = if (!sinceIso.isNullOrBlank()) "?since=${java.net.URLEncoder.encode(sinceIso, "UTF-8")}" else ""
        val res = get("/sync/pull$query", authenticated = true)
        return if (res.isSuccess && res.data != null) {
            ApiResult(true, res.statusCode, JSONObject(res.data))
        } else {
            ApiResult(false, res.statusCode, error = res.error)
        }
    }

    fun fetchUsers(): ApiResult<JSONArray> {
        val res = get("/users", authenticated = true)
        return if (res.isSuccess && res.data != null) {
            ApiResult(true, res.statusCode, JSONArray(res.data))
        } else {
            ApiResult(false, res.statusCode, error = res.error)
        }
    }

    private fun execute(request: Request): ApiResult<String> {
        return try {
            httpClient.newCall(request).execute().use { resp ->
                val raw = resp.body?.string()
                if (resp.isSuccessful) {
                    ApiResult(true, resp.code, raw)
                } else {
                    val detail = try {
                        raw?.let { JSONObject(it).optString("detail", it) }
                    } catch (_: Exception) {
                        raw
                    }
                    ApiResult(false, resp.code, raw, detail ?: "HTTP ${resp.code}")
                }
            }
        } catch (e: Exception) {
            ApiResult(false, 0, error = e.message ?: "Network error")
        }
    }
}
