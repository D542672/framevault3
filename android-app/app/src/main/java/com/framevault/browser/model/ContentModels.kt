package com.framevault.browser.model

data class CategoryOption(
    val id: String,
    val label: String,
    val path: String
)

data class SourceDefinition(
    val id: String,
    val name: String,
    val baseUrl: String,
    val loginUrl: String,
    val allowedHosts: Set<String>,
    val description: String,
    val categories: List<CategoryOption>
)

data class ContentItem(
    val id: String,
    val sourceWebsite: String,
    val sourceName: String,
    val contentType: String = "video",
    val title: String,
    val description: String,
    val thumbnailUrl: String,
    val durationLabel: String,
    val originalPageUrl: String,
    val authorizedPlaybackUrl: String? = null,
    val embedUrl: String? = null,
    val author: String? = null,
    val viewsLabel: String? = null,
    val tags: List<String> = emptyList()
)

sealed class ExtractionResult {
    data class Success(
        val items: List<ContentItem>,
        val page: Int,
        val hasNextPage: Boolean
    ) : ExtractionResult()

    data class Failure(
        val code: String,
        val title: String,
        val message: String,
        val targetUrl: String
    ) : ExtractionResult()
}

data class DownloadRecord(
    val id: Long,
    val title: String,
    val sourceName: String,
    val mediaUrl: String,
    val status: String
)
