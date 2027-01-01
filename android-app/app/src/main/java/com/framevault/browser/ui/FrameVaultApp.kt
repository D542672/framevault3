package com.framevault.browser.ui

import android.app.DownloadManager
import android.content.Context
import android.net.Uri
import android.os.Build
import android.os.Environment
import android.widget.Toast
import androidx.activity.compose.BackHandler
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.filled.Download
import androidx.compose.material.icons.filled.Home
import androidx.compose.material.icons.filled.Settings
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import coil.compose.AsyncImage
import com.framevault.browser.extraction.AdapterRegistry
import com.framevault.browser.extraction.WebsiteAdapter
import com.framevault.browser.model.ContentItem
import com.framevault.browser.model.DownloadRecord
import com.framevault.browser.model.ExtractionResult
import com.framevault.browser.player.InAppPlayerScreen
import com.framevault.browser.player.InAppWebView
import kotlinx.coroutines.launch

private val BgCanvas = Color(0xFF0B0C0F)
private val BgSurface = Color(0xFF14161B)
private val BgElevated = Color(0xFF1C1F26)
private val AccentAmber = Color(0xFFE5A00D)
private val AccentCrimson = Color(0xFFDC2626)

@Composable
fun FrameVaultApp() {
    val context = LocalContext.current
    val prefs = remember { context.getSharedPreferences("framevault_prefs", Context.MODE_PRIVATE) }
    var ageVerified by remember { mutableStateOf(prefs.getBoolean("age_verified", false)) }

    var activeTab by remember { mutableStateOf("home") }
    var activeAdapter by remember { mutableStateOf<WebsiteAdapter?>(null) }
    var activeItem by remember { mutableStateOf<ContentItem?>(null) }
    var inAppBrowserPage by remember { mutableStateOf<Pair<String, String>?>(null) }
    var downloads by remember { mutableStateOf<List<DownloadRecord>>(emptyList()) }

    val adapters = remember { AdapterRegistry.listAll() }

    val startDownload: (ContentItem) -> Unit = { item ->
        val mediaUrl = item.authorizedPlaybackUrl
        if (!mediaUrl.isNullOrBlank() && mediaUrl.startsWith("https://", ignoreCase = true)) {
            try {
                val dm = context.getSystemService(Context.DOWNLOAD_SERVICE) as DownloadManager
                val safeName = item.id.replace(Regex("[^a-zA-Z0-9_-]"), "_")
                val req = DownloadManager.Request(Uri.parse(mediaUrl))
                    .setTitle(item.title)
                    .setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED)
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                    req.setDestinationInExternalPublicDir(Environment.DIRECTORY_DOWNLOADS, "$safeName.mp4")
                } else {
                    req.setDestinationInExternalFilesDir(context, Environment.DIRECTORY_DOWNLOADS, "$safeName.mp4")
                }
                val id = dm.enqueue(req)
                downloads = listOf(DownloadRecord(id, item.title, item.sourceName, mediaUrl, "Queued")) + downloads
                Toast.makeText(context, "Download queued", Toast.LENGTH_SHORT).show()
            } catch (e: Exception) {
                Toast.makeText(context, e.message ?: "Unable to start download", Toast.LENGTH_SHORT).show()
            }
        }
    }

    MaterialTheme(
        colorScheme = darkColorScheme(
            primary = AccentAmber,
            background = BgCanvas,
            surface = BgSurface,
            onPrimary = BgCanvas,
            onBackground = Color(0xFFF3F4F6),
            onSurface = Color(0xFFF3F4F6)
        )
    ) {
        if (!ageVerified) {
            AgeGateScreen(
                onConfirm = {
                    prefs.edit().putBoolean("age_verified", true).apply()
                    ageVerified = true
                }
            )
            return@MaterialTheme
        }

        // System back navigation across overlays and sections
        BackHandler(enabled = inAppBrowserPage != null || activeItem != null || activeAdapter != null) {
            when {
                inAppBrowserPage != null -> inAppBrowserPage = null
                activeItem != null -> activeItem = null
                activeAdapter != null -> activeAdapter = null
            }
        }

        // Full-screen in-app WebView browser fallback (for login / age gate / full page)
        inAppBrowserPage?.let { (title, url) ->
            Column(
                modifier = Modifier
                    .fillMaxSize()
                    .background(BgCanvas)
                    .statusBarsPadding()
                    .navigationBarsPadding()
            ) {
                Row(
                    modifier = Modifier.fillMaxWidth().background(BgSurface).padding(8.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    IconButton(onClick = { inAppBrowserPage = null }) {
                        Icon(Icons.AutoMirrored.Filled.ArrowBack, contentDescription = "Back", tint = Color.White)
                    }
                    Text(
                        text = title,
                        color = Color.White,
                        style = MaterialTheme.typography.titleMedium,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                }
                InAppWebView(url = url)
            }
            return@MaterialTheme
        }

        // Dedicated in-app video player screen
        activeItem?.let { item ->
            InAppPlayerScreen(
                item = item,
                onBack = { activeItem = null },
                onDownloadDirect = startDownload,
                onOpenBrowserUrl = { name, url -> inAppBrowserPage = name to url }
            )
            return@MaterialTheme
        }

        Scaffold(
            containerColor = BgCanvas,
            bottomBar = {
                NavigationBar(containerColor = BgSurface) {
                    NavigationBarItem(
                        selected = activeTab == "home" && activeAdapter == null,
                        onClick = { activeTab = "home"; activeAdapter = null },
                        icon = { Icon(Icons.Default.Home, contentDescription = "Home") },
                        label = { Text("Home") }
                    )
                    NavigationBarItem(
                        selected = activeTab == "downloads",
                        onClick = { activeTab = "downloads"; activeAdapter = null },
                        icon = { Icon(Icons.Default.Download, contentDescription = "Downloads") },
                        label = { Text("Downloads") }
                    )
                    NavigationBarItem(
                        selected = activeTab == "settings",
                        onClick = { activeTab = "settings"; activeAdapter = null },
                        icon = { Icon(Icons.Default.Settings, contentDescription = "Settings") },
                        label = { Text("Settings") }
                    )
                }
            }
        ) { padding ->
            Box(modifier = Modifier.fillMaxSize().padding(padding)) {
                val currentAdapter = activeAdapter
                when {
                    currentAdapter != null -> SourceBrowserScreen(
                        adapter = currentAdapter,
                        onBack = { activeAdapter = null },
                        onPlay = { activeItem = it },
                        onOpenInAppBrowser = { title, url -> inAppBrowserPage = title to url }
                    )
                    activeTab == "downloads" -> DownloadsScreen(downloads)
                    activeTab == "settings" -> SettingsScreen(
                        onResetAgeGate = {
                            prefs.edit().putBoolean("age_verified", false).apply()
                            ageVerified = false
                        }
                    )
                    else -> HomeScreen(
                        adapters = adapters,
                        onBrowseSource = { activeAdapter = it },
                        onOpenWebsiteInApp = { adapter ->
                            inAppBrowserPage = adapter.definition.name to adapter.definition.baseUrl
                        }
                    )
                }
            }
        }
    }
}

@Composable
private fun AgeGateScreen(onConfirm: () -> Unit) {
    Box(
        modifier = Modifier.fillMaxSize().background(BgCanvas).padding(24.dp),
        contentAlignment = Alignment.Center
    ) {
        Surface(
            color = BgSurface,
            shape = RoundedCornerShape(20.dp),
            modifier = Modifier.fillMaxWidth()
        ) {
            Column(
                modifier = Modifier.padding(24.dp),
                verticalArrangement = Arrangement.spacedBy(14.dp)
            ) {
                Text("FrameVault", color = AccentAmber, fontWeight = FontWeight.Bold, style = MaterialTheme.typography.titleLarge)
                Text("Adults Only (18+) Confirmation", color = Color.White, style = MaterialTheme.typography.headlineSmall, fontWeight = FontWeight.SemiBold)
                Text(
                    "Confirm that you are at least 18 years old to access independent adult video sources. No database, no password collection, and no DRM bypass.",
                    color = Color(0xFF9CA3AF),
                    style = MaterialTheme.typography.bodyMedium
                )
                Button(
                    onClick = onConfirm,
                    modifier = Modifier.fillMaxWidth(),
                    colors = ButtonDefaults.buttonColors(containerColor = AccentAmber, contentColor = BgCanvas)
                ) {
                    Text("I am 18 or older — Enter", fontWeight = FontWeight.SemiBold)
                }
            }
        }
    }
}

@Composable
private fun HomeScreen(
    adapters: List<WebsiteAdapter>,
    onBrowseSource: (WebsiteAdapter) -> Unit,
    onOpenWebsiteInApp: (WebsiteAdapter) -> Unit
) {
    LazyColumn(
        modifier = Modifier.fillMaxSize().padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(16.dp)
    ) {
        item {
            Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                Text("FrameVault", color = Color.White, style = MaterialTheme.typography.headlineMedium, fontWeight = FontWeight.Bold)
                Text("Choose an independent website to browse and play videos inside the app.", color = Color(0xFF9CA3AF), style = MaterialTheme.typography.bodyMedium)
            }
        }

        items(adapters) { adapter ->
            val isXVideos = adapter.definition.id == "xvideos"
            val accent = if (isXVideos) AccentCrimson else AccentAmber

            Surface(
                color = BgSurface,
                shape = RoundedCornerShape(16.dp),
                modifier = Modifier.fillMaxWidth()
            ) {
                Column(modifier = Modifier.padding(18.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
                    Text(adapter.definition.name, color = Color.White, style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.SemiBold)
                    Text(adapter.definition.baseUrl.removePrefix("https://"), color = Color(0xFF6B7280), style = MaterialTheme.typography.labelMedium)
                    Text(adapter.definition.description, color = Color(0xFF9CA3AF), style = MaterialTheme.typography.bodySmall)
                    Row(horizontalArrangement = Arrangement.spacedBy(10.dp), modifier = Modifier.fillMaxWidth()) {
                        Button(
                            onClick = { onBrowseSource(adapter) },
                            modifier = Modifier.weight(1f),
                            colors = ButtonDefaults.buttonColors(
                                containerColor = accent,
                                contentColor = if (isXVideos) Color.White else BgCanvas
                            )
                        ) {
                            Text("Browse", fontWeight = FontWeight.SemiBold, maxLines = 1)
                        }
                        OutlinedButton(onClick = { onOpenWebsiteInApp(adapter) }) {
                            Text("Open Site", color = Color.White, maxLines = 1)
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun SourceBrowserScreen(
    adapter: WebsiteAdapter,
    onBack: () -> Unit,
    onPlay: (ContentItem) -> Unit,
    onOpenInAppBrowser: (String, String) -> Unit
) {
    val scope = rememberCoroutineScope()
    var query by remember(adapter.definition.id) { mutableStateOf("") }
    var activeCategory by remember(adapter.definition.id) { mutableStateOf(adapter.definition.categories.first().id) }
    var loading by remember(adapter.definition.id) { mutableStateOf(false) }
    var result by remember(adapter.definition.id) { mutableStateOf<ExtractionResult?>(null) }

    fun loadFeed(catId: String) {
        loading = true
        scope.launch {
            result = adapter.getFeed(page = 1, categoryId = catId)
            loading = false
        }
    }

    fun runSearch() {
        val cleaned = query.trim()
        if (cleaned.isEmpty()) {
            loadFeed(activeCategory)
            return
        }
        loading = true
        scope.launch {
            result = adapter.search(cleaned, page = 1)
            loading = false
        }
    }

    LaunchedEffect(adapter.definition.id) {
        loadFeed(activeCategory)
    }

    Column(modifier = Modifier.fillMaxSize()) {
        Row(
            modifier = Modifier.fillMaxWidth().background(BgSurface).padding(8.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            IconButton(onClick = onBack) {
                Icon(Icons.AutoMirrored.Filled.ArrowBack, contentDescription = "Back", tint = Color.White)
            }
            Text(adapter.definition.name, color = Color.White, style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.SemiBold, modifier = Modifier.weight(1f))
            TextButton(onClick = { onOpenInAppBrowser(adapter.definition.name, adapter.definition.loginUrl) }) {
                Text("Login", color = AccentAmber)
            }
        }

        Row(
            modifier = Modifier.fillMaxWidth().padding(horizontal = 12.dp, vertical = 10.dp),
            horizontalArrangement = Arrangement.spacedBy(8.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            OutlinedTextField(
                value = query,
                onValueChange = { query = it },
                placeholder = { Text("Search ${adapter.definition.name}...") },
                singleLine = true,
                modifier = Modifier.weight(1f)
            )
            Button(
                onClick = { runSearch() },
                colors = ButtonDefaults.buttonColors(containerColor = AccentAmber, contentColor = BgCanvas)
            ) {
                Text("Go")
            }
        }

        // Category selector chips
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .horizontalScroll(rememberScrollState())
                .padding(horizontal = 12.dp, vertical = 2.dp),
            horizontalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            adapter.definition.categories.forEach { cat ->
                FilterChip(
                    selected = activeCategory == cat.id,
                    onClick = {
                        activeCategory = cat.id
                        query = ""
                        loadFeed(cat.id)
                    },
                    label = { Text(cat.label, maxLines = 1) }
                )
            }
        }

        Spacer(modifier = Modifier.height(6.dp))

        when (val current = result) {
            null -> if (loading) {
                Box(modifier = Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
                    CircularProgressIndicator(color = AccentAmber)
                }
            }
            is ExtractionResult.Failure -> if (loading) {
                Box(modifier = Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
                    CircularProgressIndicator(color = AccentAmber)
                }
            } else {
                Column(
                    modifier = Modifier.fillMaxWidth().padding(20.dp),
                    verticalArrangement = Arrangement.spacedBy(12.dp)
                ) {
                    Text(current.title, color = Color.White, style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.SemiBold)
                    Text(current.message, color = Color(0xFF9CA3AF), style = MaterialTheme.typography.bodyMedium)
                    Button(
                        onClick = { onOpenInAppBrowser(adapter.definition.name, current.targetUrl) },
                        colors = ButtonDefaults.buttonColors(containerColor = AccentAmber, contentColor = BgCanvas)
                    ) {
                        Text("Open inside App WebView")
                    }
                }
            }
            is ExtractionResult.Success -> if (loading) {
                Box(modifier = Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
                    CircularProgressIndicator(color = AccentAmber)
                }
            } else {
                LazyColumn(
                    modifier = Modifier.fillMaxSize().padding(horizontal = 12.dp),
                    verticalArrangement = Arrangement.spacedBy(12.dp),
                    contentPadding = PaddingValues(bottom = 24.dp)
                ) {
                    items(current.items) { item ->
                        Surface(
                            color = BgSurface,
                            shape = RoundedCornerShape(14.dp),
                            modifier = Modifier.fillMaxWidth().clickable { onPlay(item) }
                        ) {
                            Column(modifier = Modifier.padding(10.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                                Box(
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .aspectRatio(16f / 9f)
                                        .clip(RoundedCornerShape(10.dp))
                                        .background(BgElevated)
                                ) {
                                    if (item.thumbnailUrl.isNotBlank()) {
                                        AsyncImage(
                                            model = item.thumbnailUrl,
                                            contentDescription = item.title,
                                            contentScale = ContentScale.Crop,
                                            modifier = Modifier.fillMaxSize()
                                        )
                                    }
                                }
                                Text(item.title, color = Color.White, style = MaterialTheme.typography.titleSmall, maxLines = 2, overflow = TextOverflow.Ellipsis)
                                Text(
                                    listOfNotNull(item.sourceName, item.durationLabel.ifBlank { null }, item.viewsLabel).joinToString(" · "),
                                    color = Color(0xFF9CA3AF),
                                    style = MaterialTheme.typography.bodySmall
                                )
                            }
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun DownloadsScreen(downloads: List<DownloadRecord>) {
    LazyColumn(
        modifier = Modifier.fillMaxSize().padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        item {
            Text("Downloads", color = Color.White, style = MaterialTheme.typography.headlineSmall, fontWeight = FontWeight.SemiBold)
        }
        if (downloads.isEmpty()) {
            item {
                Text("No downloads queued yet. Only authorized direct HTTPS streams are queued.", color = Color(0xFF9CA3AF))
            }
        } else {
            items(downloads) { dl ->
                Surface(color = BgSurface, shape = RoundedCornerShape(12.dp), modifier = Modifier.fillMaxWidth()) {
                    Column(modifier = Modifier.padding(14.dp)) {
                        Text(dl.title, color = Color.White, fontWeight = FontWeight.Medium)
                        Text("${dl.sourceName} · ${dl.status}", color = Color(0xFF9CA3AF), style = MaterialTheme.typography.bodySmall)
                    }
                }
            }
        }
    }
}

@Composable
private fun SettingsScreen(onResetAgeGate: () -> Unit) {
    Column(
        modifier = Modifier.fillMaxSize().padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp)
    ) {
        Text("Settings", color = Color.White, style = MaterialTheme.typography.headlineSmall, fontWeight = FontWeight.SemiBold)
        Text("Zero external database. Videos play inside the app using AndroidX Media3 ExoPlayer or the isolated in-app WebView player.", color = Color(0xFF9CA3AF))
        OutlinedButton(onClick = onResetAgeGate) {
            Text("Re-lock 18+ Gate", color = Color.White)
        }
    }
}
