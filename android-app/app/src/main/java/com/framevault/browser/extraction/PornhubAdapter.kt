package com.framevault.browser.extraction

import com.framevault.browser.model.CategoryOption
import com.framevault.browser.model.ContentItem
import com.framevault.browser.model.ExtractionResult
import com.framevault.browser.model.SourceDefinition
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.jsoup.Jsoup
import java.net.URLEncoder

class PornhubAdapter : WebsiteAdapter {
    override val definition = SourceDefinition(
        id = "pornhub",
        name = "Pornhub",
        baseUrl = "https://www.pornhub.com",
        loginUrl = "https://www.pornhub.com/login",
        allowedHosts = setOf("www.pornhub.com", "pornhub.com"),
        description = "Independent Pornhub adapter with HTML card parsing and in-app embed/WebView playback.",
        categories = listOf(
            CategoryOption("featured", "Featured", "/video"),
            CategoryOption("most-viewed", "Most Viewed", "/video?o=mv"),
            CategoryOption("top-rated", "Top Rated", "/video?o=tr"),
            CategoryOption("newest", "Newest", "/video?o=cm"),
            CategoryOption("longest", "Longest", "/video?o=lg")
        )
    )

    override suspend fun getFeed(page: Int, categoryId: String?): ExtractionResult =
        withContext(Dispatchers.IO) {
            val cat = definition.categories.firstOrNull { it.id == categoryId } ?: definition.categories.first()
            val sep = if (cat.path.contains("?")) "&" else "?"
            val url = "${definition.baseUrl}${cat.path}${if (page > 1) "${sep}page=$page" else ""}"
            extract(url, page)
        }

    override suspend fun search(query: String, page: Int): ExtractionResult =
        withContext(Dispatchers.IO) {
            val encoded = URLEncoder.encode(query.trim(), "UTF-8")
            val url = "${definition.baseUrl}/video/search?search=$encoded${if (page > 1) "&page=$page" else ""}"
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

            for (card in doc.select("li.pcVideoListItem, li[data-video-id], div.videoblock")) {
                val anchor = card.selectFirst("a[href*=view_video.php]") ?: continue
                val pageUrl = UrlGuard.resolveSafeHttps(anchor.attr("href"), definition.baseUrl, definition.allowedHosts)
                    ?: continue
                if (!seen.add(pageUrl)) continue

                val title = (
                    card.selectFirst("span.title a")?.text()?.ifBlank { null }
                        ?: anchor.attr("title").ifBlank { null }
                        ?: card.selectFirst("img")?.attr("alt")?.ifBlank { null }
                        ?: ""
                    ).trim()
                if (title.isEmpty()) continue

                val img = card.selectFirst("img")
                val thumbRaw = img?.attr("data-src")?.ifBlank { null }
                    ?: img?.attr("data-thumb_url")?.ifBlank { null }
                    ?: img?.attr("src")?.ifBlank { null }
                val thumbUrl = UrlGuard.resolveSafeHttps(thumbRaw, definition.baseUrl) ?: ""

                val duration = card.selectFirst("var.duration, .duration")?.text()?.trim() ?: ""
                val author = card.selectFirst(".usernameWrap a")?.text()?.trim()?.ifBlank { null }
                val views = card.selectFirst(".views var")?.text()?.trim()?.ifBlank { null }

                val vkeyFromUrl = Regex("viewkey=([a-zA-Z0-9_-]+)").find(pageUrl)?.groupValues?.getOrNull(1)
                val vkey = (card.attr("data-video-vkey").ifBlank { vkeyFromUrl ?: "" })
                    .replace(Regex("[^a-zA-Z0-9_-]"), "")
                val embedUrl = if (vkey.isNotEmpty()) "${definition.baseUrl}/embed/$vkey" else null

                items.add(
                    ContentItem(
                        id = "ph-${vkey.ifEmpty { pageUrl.hashCode().toString() }}",
                        sourceWebsite = definition.id,
                        sourceName = definition.name,
                        title = title,
                        description = if (!author.isNullOrBlank()) "Published by $author on Pornhub." else "Public video listing from Pornhub.",
                        thumbnailUrl = thumbUrl,
                        durationLabel = duration,
                        originalPageUrl = pageUrl,
                        embedUrl = embedUrl,
                        author = author,
                        viewsLabel = views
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
                "Could not reach Pornhub",
                e.message ?: "Network error occurred. Use the in-app WebView fallback.",
                targetUrl
            )
        }
    }
}
