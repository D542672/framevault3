package com.framevault.browser.extraction

import com.framevault.browser.model.CategoryOption
import com.framevault.browser.model.ContentItem
import com.framevault.browser.model.ExtractionResult
import com.framevault.browser.model.SourceDefinition
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.jsoup.Jsoup
import java.net.URLEncoder

class XVideosAdapter : WebsiteAdapter {
    override val definition = SourceDefinition(
        id = "xvideos",
        name = "XVideos",
        baseUrl = "https://www.xvideos.com",
        loginUrl = "https://www.xvideos.com/account",
        allowedHosts = setOf("www.xvideos.com", "xvideos.com"),
        description = "Independent XVideos adapter with dedicated card parsing and in-app embed/WebView playback.",
        categories = listOf(
            CategoryOption("best", "Best", "/best"),
            CategoryOption("home", "New Releases", "/"),
            CategoryOption("verified", "Verified", "/verified/videos"),
            CategoryOption("lang-en", "English", "/lang/english")
        )
    )

    override suspend fun getFeed(page: Int, categoryId: String?): ExtractionResult =
        withContext(Dispatchers.IO) {
            val cat = definition.categories.firstOrNull { it.id == categoryId } ?: definition.categories.first()
            val url = when {
                page <= 1 -> "${definition.baseUrl}${cat.path}"
                cat.path == "/" -> "${definition.baseUrl}/new/$page"
                else -> "${definition.baseUrl}${cat.path}?p=${page - 1}"
            }
            extract(url, page)
        }

    override suspend fun search(query: String, page: Int): ExtractionResult =
        withContext(Dispatchers.IO) {
            val encoded = URLEncoder.encode(query.trim(), "UTF-8")
            val url = "${definition.baseUrl}/?k=$encoded${if (page > 1) "&p=${page - 1}" else ""}"
            extract(url, page)
        }

    private fun extract(targetUrl: String, page: Int): ExtractionResult {
        return try {
            val (status, html) = SafeHttp.fetchHtml(targetUrl, definition.allowedHosts)
            val gate = SafeHttp.detectGate(html, status)
            if (gate != null) {
                return ExtractionResult.Failure(gate.first, "${definition.name}: ${gate.first}", gate.second, targetUrl)
            }
            if (status !in 200..299) {
                return ExtractionResult.Failure("HTTP_$status", "Unable to load feed", "Server returned HTTP $status.", targetUrl)
            }

            val doc = Jsoup.parse(html, definition.baseUrl)
            val seen = mutableSetOf<String>()
            val items = mutableListOf<ContentItem>()

            for (card in doc.select("div.thumb-block, div[id^=video_]")) {
                val titleAnchor = card.selectFirst("p.title a, .thumb-under a") ?: continue
                val pageUrl = UrlGuard.resolveSafeHttps(titleAnchor.attr("href"), definition.baseUrl, definition.allowedHosts)
                    ?: continue
                if (!seen.add(pageUrl)) continue

                val title = titleAnchor.attr("title").ifBlank { titleAnchor.text() }.trim()
                if (title.isEmpty()) continue

                val img = card.selectFirst("img")
                val thumbRaw = img?.attr("data-src")?.ifBlank { null }
                    ?: img?.attr("data-thumb")?.ifBlank { null }
                    ?: img?.attr("src")
                val thumbUrl = UrlGuard.resolveSafeHttps(thumbRaw, definition.baseUrl) ?: ""

                val duration = card.selectFirst("span.duration, .duration")?.text()?.trim() ?: ""
                val author = card.selectFirst("span.name")?.text()?.trim()
                val rawId = card.attr("data-id").ifBlank { card.id().removePrefix("video_") }
                val numericId = rawId.replace(Regex("[^0-9]"), "")
                val embedUrl = if (numericId.isNotEmpty()) "${definition.baseUrl}/embedframe/$numericId" else null

                items.add(
                    ContentItem(
                        id = "xv-${numericId.ifEmpty { pageUrl.hashCode().toString() }}",
                        sourceWebsite = definition.id,
                        sourceName = definition.name,
                        title = title,
                        description = if (!author.isNullOrBlank()) "Published by $author on XVideos." else "Public video listing from XVideos.",
                        thumbnailUrl = thumbUrl,
                        durationLabel = duration,
                        originalPageUrl = pageUrl,
                        embedUrl = embedUrl,
                        author = author
                    )
                )
            }

            if (items.isEmpty()) {
                ExtractionResult.Failure(
                    "EMPTY_RESULTS",
                    "No compatible listings found",
                    "Open the page in the in-app WebView to browse directly.",
                    targetUrl
                )
            } else {
                ExtractionResult.Success(items, page, items.size >= 20)
            }
        } catch (e: Exception) {
            ExtractionResult.Failure(
                "NETWORK_ERROR",
                "Could not reach XVideos",
                e.message ?: "Network error occurred. Use the in-app WebView fallback.",
                targetUrl
            )
        }
    }
}
