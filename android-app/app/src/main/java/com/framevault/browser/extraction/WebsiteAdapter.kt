package com.framevault.browser.extraction

import com.framevault.browser.model.ExtractionResult
import com.framevault.browser.model.SourceDefinition
import okhttp3.OkHttpClient
import okhttp3.Request
import java.io.ByteArrayOutputStream
import java.nio.charset.StandardCharsets
import java.util.concurrent.TimeUnit

interface WebsiteAdapter {
    val definition: SourceDefinition
    suspend fun getFeed(page: Int = 1, categoryId: String? = null): ExtractionResult
    suspend fun search(query: String, page: Int = 1): ExtractionResult
}

object SafeHttp {
    private const val MAX_BODY_BYTES = 2_000_000

    val client: OkHttpClient = OkHttpClient.Builder()
        .connectTimeout(10, TimeUnit.SECONDS)
        .readTimeout(12, TimeUnit.SECONDS)
        .followRedirects(false)
        .build()

    fun fetchHtml(url: String, allowedHosts: Set<String>): Pair<Int, String> {
        var current = url
        repeat(4) {
            if (!UrlGuard.isAllowedHttpsPage(current, allowedHosts)) {
                throw SecurityException("Blocked non-allowlisted URL: $current")
            }
            val request = Request.Builder()
                .url(current)
                .header("User-Agent", "FrameVault-Android/1.0 (Read-only metadata browser)")
                .header("Accept", "text/html,application/xhtml+xml;q=0.9")
                .build()

            client.newCall(request).execute().use { response ->
                val code = response.code
                if (code in 300..399) {
                    val location = response.header("Location") ?: throw IllegalStateException("Empty redirect")
                    current = UrlGuard.resolveSafeHttps(location, current, allowedHosts)
                        ?: throw SecurityException("Redirect left allowlist")
                } else {
                    val body = response.body?.let { readBoundedUtf8(it.byteStream()) } ?: ""
                    return code to body
                }
            }
        }
        throw IllegalStateException("Too many redirects")
    }

    private fun readBoundedUtf8(stream: java.io.InputStream): String {
        val out = ByteArrayOutputStream()
        val buffer = ByteArray(8192)
        var total = 0
        while (total < MAX_BODY_BYTES) {
            val remaining = MAX_BODY_BYTES - total
            val read = stream.read(buffer, 0, minOf(buffer.size, remaining))
            if (read <= 0) break
            out.write(buffer, 0, read)
            total += read
        }
        return out.toString(StandardCharsets.UTF_8.name())
    }

    fun detectGate(html: String, statusCode: Int): Pair<String, String>? {
        val sample = html.take(24_000).lowercase()
        return when {
            statusCode == 429 -> "RATE_LIMITED" to "The site temporarily limited requests. Open it inside the in-app WebView."
            sample.contains("cf-challenge") || sample.contains("g-recaptcha") || sample.contains("hcaptcha") ->
                "CAPTCHA_REQUIRED" to "Human verification detected. Complete it in the in-app WebView."
            sample.contains("age verification") || sample.contains("verify your age") || sample.contains("are you 18") ->
                "AGE_GATE_REQUIRED" to "Age verification wall returned. Confirm your age inside the in-app WebView."
            statusCode == 403 || statusCode == 401 ->
                "ACCESS_DENIED" to "Direct HTTP extraction was blocked (HTTP $statusCode). Use the in-app WebView."
            else -> null
        }
    }
}

object AdapterRegistry {
    private val adapters = linkedMapOf<String, WebsiteAdapter>()

    init {
        register(PornhubAdapter())
        register(XVideosAdapter())
    }

    fun register(adapter: WebsiteAdapter) {
        adapters[adapter.definition.id] = adapter
    }

    fun get(id: String): WebsiteAdapter? = adapters[id]

    fun listAll(): List<WebsiteAdapter> = adapters.values.toList()
}
