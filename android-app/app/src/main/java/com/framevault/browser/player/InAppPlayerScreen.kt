package com.framevault.browser.player

import android.annotation.SuppressLint
import android.net.Uri
import android.view.ViewGroup
import android.webkit.CookieManager
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.filled.Download
import androidx.compose.material.icons.filled.OpenInBrowser
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.viewinterop.AndroidView
import androidx.media3.common.MediaItem
import androidx.media3.exoplayer.ExoPlayer
import androidx.media3.ui.PlayerView
import com.framevault.browser.model.ContentItem

@Composable
fun InAppPlayerScreen(
    item: ContentItem,
    onBack: () -> Unit,
    onDownloadDirect: (ContentItem) -> Unit,
    onOpenBrowserUrl: (String, String) -> Unit
) {
    val hasDirectStream = !item.authorizedPlaybackUrl.isNullOrBlank() &&
        item.authorizedPlaybackUrl.startsWith("https://", ignoreCase = true)
    val hasEmbed = !item.embedUrl.isNullOrBlank() &&
        item.embedUrl.startsWith("https://", ignoreCase = true)
    var mode by remember(item.id) {
        mutableStateOf(
            when {
                hasDirectStream -> "exo"
                hasEmbed -> "embed"
                else -> "webview"
            }
        )
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(Color(0xFF0B0C0F))
            .statusBarsPadding()
            .navigationBarsPadding()
    ) {
        // Top Header Bar
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .background(Color(0xFF14161B))
                .padding(horizontal = 8.dp, vertical = 10.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            IconButton(onClick = onBack) {
                Icon(
                    imageVector = Icons.AutoMirrored.Filled.ArrowBack,
                    contentDescription = "Back",
                    tint = Color.White
                )
            }
            Column(modifier = Modifier.weight(1f)) {
                Text(
                    text = item.sourceName,
                    style = MaterialTheme.typography.labelSmall,
                    color = if (item.sourceWebsite == "xvideos") Color(0xFFF87171) else Color(0xFFF59E0B)
                )
                Text(
                    text = item.title,
                    style = MaterialTheme.typography.titleSmall,
                    color = Color.White,
                    fontWeight = FontWeight.SemiBold,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )
            }
            if (hasDirectStream) {
                IconButton(onClick = { onDownloadDirect(item) }) {
                    Icon(Icons.Default.Download, contentDescription = "Download", tint = Color(0xFFE5A00D))
                }
            }
            IconButton(onClick = { onOpenBrowserUrl(item.sourceName, item.originalPageUrl) }) {
                Icon(Icons.Default.OpenInBrowser, contentDescription = "Open full page in app", tint = Color(0xFFD1D5DB))
            }
        }

        // Mode Switcher
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .background(Color(0xFF101216))
                .padding(horizontal = 12.dp, vertical = 6.dp),
            horizontalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            if (hasDirectStream) {
                FilterChip(
                    selected = mode == "exo",
                    onClick = { mode = "exo" },
                    label = { Text("ExoPlayer") }
                )
            }
            if (hasEmbed) {
                FilterChip(
                    selected = mode == "embed",
                    onClick = { mode = "embed" },
                    label = { Text("Embedded Player") }
                )
            }
            FilterChip(
                selected = mode == "webview",
                onClick = { mode = "webview" },
                label = { Text("Original Page") }
            )
        }

        // Video Playback Surface
        Box(
            modifier = Modifier
                .fillMaxWidth()
                .aspectRatio(16f / 9f)
                .background(Color.Black)
        ) {
            val directUrl = item.authorizedPlaybackUrl
            val embedUrl = item.embedUrl
            when {
                mode == "exo" && hasDirectStream && directUrl != null -> {
                    ExoVideoPlayer(mediaUrl = directUrl)
                }
                mode == "embed" && hasEmbed && embedUrl != null -> {
                    InAppWebView(url = embedUrl)
                }
                else -> InAppWebView(url = item.originalPageUrl)
            }
        }

        // Metadata Section
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            Text(
                text = item.title,
                style = MaterialTheme.typography.titleMedium,
                color = Color.White,
                fontWeight = FontWeight.SemiBold
            )
            Text(
                text = item.description,
                style = MaterialTheme.typography.bodyMedium,
                color = Color(0xFF9CA3AF)
            )
            if (item.durationLabel.isNotBlank() || !item.author.isNullOrBlank()) {
                Text(
                    text = listOfNotNull(
                        item.sourceName,
                        item.durationLabel.ifBlank { null },
                        item.author
                    ).joinToString(" · "),
                    style = MaterialTheme.typography.bodySmall,
                    color = Color(0xFF6B7280)
                )
            }
        }
    }
}

@Composable
private fun ExoVideoPlayer(mediaUrl: String) {
    val context = LocalContext.current
    val safeUri = remember(mediaUrl) {
        try {
            val parsed = Uri.parse(mediaUrl)
            if (parsed.scheme?.lowercase() == "https") parsed else null
        } catch (_: Exception) {
            null
        }
    }

    if (safeUri == null) {
        Box(modifier = Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
            Text("Unsupported stream URL.", color = Color(0xFF9CA3AF))
        }
        return
    }

    val player = remember(safeUri) {
        ExoPlayer.Builder(context).build().apply {
            setMediaItem(MediaItem.fromUri(safeUri))
            prepare()
            playWhenReady = true
        }
    }

    DisposableEffect(player) {
        onDispose { player.release() }
    }

    AndroidView(
        factory = { ctx ->
            PlayerView(ctx).apply {
                this.player = player
                useController = true
            }
        },
        update = { view ->
            if (view.player !== player) {
                view.player = player
            }
        },
        modifier = Modifier.fillMaxSize()
    )
}

@SuppressLint("SetJavaScriptEnabled")
@Composable
fun InAppWebView(url: String) {
    val context = LocalContext.current
    val allowedUri = remember(url) {
        try {
            Uri.parse(url)
        } catch (_: Exception) {
            null
        }
    }
    val webView = remember(context) {
        WebView(context).apply {
            layoutParams = ViewGroup.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT
            )
            CookieManager.getInstance().setAcceptCookie(true)
            settings.apply {
                javaScriptEnabled = true
                domStorageEnabled = true
                mediaPlaybackRequiresUserGesture = false
                mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW
                allowFileAccess = false
                allowContentAccess = false
            }
            webChromeClient = WebChromeClient()
            webViewClient = object : WebViewClient() {
                override fun shouldOverrideUrlLoading(
                    view: WebView?,
                    request: WebResourceRequest?
                ): Boolean {
                    val reqUri = request?.url ?: return true
                    return reqUri.scheme?.lowercase() != "https"
                }
            }
        }
    }

    DisposableEffect(webView) {
        onDispose {
            webView.stopLoading()
            webView.loadUrl("about:blank")
            webView.removeAllViews()
            webView.destroy()
        }
    }

    LaunchedEffect(url, allowedUri) {
        if (allowedUri?.scheme?.lowercase() == "https" && webView.url != url) {
            webView.loadUrl(url)
        }
    }

    AndroidView(
        factory = { webView },
        modifier = Modifier.fillMaxSize()
    )
}
