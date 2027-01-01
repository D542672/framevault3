package com.framevault.browser.extraction

import java.net.URI

object UrlGuard {
    private val privateIpv4Regex = Regex(
        """^(10\.|127\.|0\.|169\.254\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)"""
    )

    fun resolveSafeHttps(raw: String?, baseUrl: String, allowedHosts: Set<String>? = null): String? {
        if (raw.isNullOrBlank()) return null
        val trimmed = raw.trim()
        val lower = trimmed.lowercase()
        if (
            lower.startsWith("javascript:") ||
            lower.startsWith("data:") ||
            lower.startsWith("vbscript:") ||
            lower.startsWith("file:") ||
            lower.startsWith("content:")
        ) {
            return null
        }

        return try {
            val base = URI(baseUrl)
            val resolved = base.resolve(trimmed)
            val scheme = resolved.scheme?.lowercase() ?: return null
            val finalStr = when (scheme) {
                "https" -> resolved.toString()
                "http" -> {
                    val port = resolved.port
                    if (port != -1 && port != 80 && port != 443) return null
                    "https://" + resolved.toString().substringAfter("://")
                        .replaceFirst(Regex("^([^/?#]+):80(?=[/?#]|$)"), "$1")
                }
                else -> return null
            }

            val finalUri = URI(finalStr)
            if (finalUri.port != -1 && finalUri.port != 443) return null
            if (!finalUri.userInfo.isNullOrEmpty()) return null

            val host = finalUri.host?.lowercase()?.trimEnd('.') ?: return null
            if (isBlockedHost(host)) return null
            if (allowedHosts != null && !allowedHosts.contains(host)) return null
            finalUri.toString()
        } catch (_: Exception) {
            null
        }
    }

    fun isAllowedHttpsPage(url: String, allowedHosts: Set<String>): Boolean {
        if (!url.trim().startsWith("https://", ignoreCase = true)) return false
        return resolveSafeHttps(url, url, allowedHosts) != null
    }

    private fun isBlockedHost(host: String): Boolean {
        val bare = host.removePrefix("[").removeSuffix("]")
        if (bare == "localhost" || bare == "::1" || bare == "0.0.0.0" || bare.endsWith(".local")) {
            return true
        }
        return privateIpv4Regex.containsMatchIn(bare)
    }
}
