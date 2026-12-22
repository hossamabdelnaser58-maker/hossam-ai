package ai.antigem

import android.content.Intent
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.ChatBubble
import androidx.compose.material.icons.rounded.Code
import androidx.compose.material.icons.rounded.Folder
import androidx.compose.material.icons.rounded.Home
import androidx.compose.material.icons.rounded.Menu
import androidx.compose.material.icons.rounded.Send
import androidx.compose.material.icons.rounded.Settings
import androidx.compose.material.icons.rounded.Terminal
import androidx.compose.material.icons.rounded.Widgets
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp

private val Midnight = Color(0xFF10141D)
private val Graphite = Color(0xFF18232D)
private val Jade = Color(0xFF71E4C0)
private val Violet = Color(0xFFB9A0FF)
private val Cloud = Color(0xFFE8EDF4)
private val Muted = Color(0xFF93A1AE)
private val Dim = Color(0xFF6E7B88)
private val CardEdge = Color(0xFF22303C)

class HossamHomeActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContent {
            CompositionLocalProvider(LocalLayoutDirection provides LayoutDirection.Rtl) {
                HomeScreen(
                    onChat = { text -> openChat(text) },
                    onPage = { link -> openPage(link) },
                    onMiniApps = { openMiniApps() },
                    onSettings = { openSettings() }
                )
            }
        }
    }

    private fun openChat(text: String?) {
        // the composer hands what he typed straight to the chat screen: no clipboard, no paste
        val intent = Intent(this, HossamChatActivity::class.java)
        if (!text.isNullOrBlank()) intent.putExtra("prompt", text)
        try {
            startActivity(intent)
        } catch (t: Throwable) {
            // the home screen stays usable even if the chat screen cannot start
        }
    }

    /**
     * AntiGem has no separate activity per screen: its terminal, code editor, file explorer and settings are pages of
     * MainActivity, and it opens them through its own link scheme (ai.antigem.action.HOME_SHOW + antigem://page/...).
     * That is the route its own widgets and shortcuts use, so we use the same one.
     */
    private fun openPage(link: String) {
        val intent = Intent().setClassName(this, "ai.antigem.MainActivity")
        intent.action = "ai.antigem.action.HOME_SHOW"
        intent.data = android.net.Uri.parse(link)
        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        try {
            startActivity(intent)
        } catch (t: Throwable) {
            // never crash the home screen because a page would not open
        }
    }

    private fun openSettings() {
        try {
            startActivity(Intent(this, HossamSettingsActivity::class.java))
        } catch (t: Throwable) {
            // never crash the home screen
        }
    }

    /** Mini apps is the only separate tools activity AntiGem ships. */
    private fun openMiniApps() {
        val intent = Intent().setClassName(this, "ai.antigem.ui.miniapps.MiniAppsActivity")
        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        try {
            startActivity(intent)
        } catch (t: Throwable) {
            // never crash the home screen because a page would not open
        }
    }
}

@Composable
private fun HomeScreen(
    onChat: (String?) -> Unit,
    onPage: (String) -> Unit,
    onMiniApps: () -> Unit,
    onSettings: () -> Unit
) {
    var draft by remember { mutableStateOf("") }
    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(Midnight)
    ) {
        // everything above the bottom bar scrolls, so no card can ever fall off a small screen
        Column(
            modifier = Modifier
                .weight(1f)
                .verticalScroll(rememberScrollState())
                .padding(horizontal = 18.dp)
        ) {
            Spacer(Modifier.height(18.dp))
            TopBar(onMenu = { onPage("antigem://page/chat") })
            Spacer(Modifier.height(18.dp))
            Text("مساء الخير يا حسام", color = Muted, fontSize = 14.sp)
            Spacer(Modifier.height(4.dp))
            Text(
                "إيه اللي محتاجه\nالنهاردة؟",
                color = Cloud,
                fontSize = 30.sp,
                fontWeight = FontWeight.Bold,
                lineHeight = 40.sp
            )
            Spacer(Modifier.height(6.dp))
            Text("اكتب أو اتكلم، وأنا أظبط الباقي.", color = Muted, fontSize = 13.sp)
            Spacer(Modifier.height(16.dp))
            HeroCard(draft, onDraft = { draft = it }, onSend = { onChat(draft); draft = "" })
            Spacer(Modifier.height(18.dp))
            Text("أدواتك", color = Muted, fontSize = 13.sp, modifier = Modifier.fillMaxWidth(), textAlign = TextAlign.Start)
            Spacer(Modifier.height(10.dp))
            Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                ToolCard(
                    title = "محرر الأكواد",
                    subtitle = "اكتب وحلّل مشاريعك",
                    icon = Icons.Rounded.Code,
                    accent = Jade,
                    sample = "fun greet(name: String) {\n  Text(\"Hello \" + name)\n}",
                    modifier = Modifier.weight(1f),
                    onClick = { onPage("antigem://page/ide") }
                )
                ToolCard(
                    title = "الطرفية",
                    subtitle = "لينكس كامل",
                    icon = Icons.Rounded.Terminal,
                    accent = Violet,
                    sample = "> ./run\nBUILD SUCCESSFUL\n> _",
                    modifier = Modifier.weight(1f),
                    onClick = { onPage("antigem://page/terminal") }
                )
            }
            Spacer(Modifier.height(10.dp))
            ProjectsCard { onPage("antigem://page/files") }
            Spacer(Modifier.height(14.dp))
            Text(
                "Think. Create. Build.",
                color = Color(0xFF4C5866),
                fontSize = 10.sp,
                modifier = Modifier.fillMaxWidth(),
                textAlign = TextAlign.Center
            )
            Spacer(Modifier.height(10.dp))
        }
        BottomBar(
            onHome = { },
            onChat = { onChat(null) },
            onTools = onMiniApps,
            onSettings = onSettings
        )
        Spacer(Modifier.height(6.dp))
    }
}

@Composable
private fun BrandMark(size: Int) {
    // the real launcher artwork, never a placeholder letter
    Image(
        painter = painterResource(R.drawable.ic_hossam_mark),
        contentDescription = null,
        contentScale = ContentScale.Fit,
        modifier = Modifier
            .size(size.dp)
            .clip(RoundedCornerShape((size / 4).dp))
    )
}

@Composable
private fun TopBar(onMenu: () -> Unit) {
    Row(verticalAlignment = Alignment.CenterVertically, modifier = Modifier.fillMaxWidth()) {
        Box(
            modifier = Modifier
                .size(40.dp)
                .clip(RoundedCornerShape(13.dp))
                .background(Graphite)
                .clickable { onMenu() },
            contentAlignment = Alignment.Center
        ) { Icon(Icons.Rounded.Menu, contentDescription = "القائمة", tint = Cloud, modifier = Modifier.size(19.dp)) }
        Spacer(Modifier.weight(1f))
        Text("HOSSAM AI", color = Cloud, fontSize = 15.sp, fontWeight = FontWeight.SemiBold)
        Spacer(Modifier.width(8.dp))
        BrandMark(30)
    }
}

@Composable
private fun HeroCard(draft: String, onDraft: (String) -> Unit, onSend: () -> Unit) {
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(26.dp))
            .background(Brush.verticalGradient(listOf(Graphite, Color(0xFF0D1117))))
            .border(1.dp, CardEdge, RoundedCornerShape(26.dp))
            .padding(14.dp)
    ) {
        Row(modifier = Modifier.fillMaxWidth()) {
            StatusChip()
        }
        Spacer(Modifier.height(6.dp))
        Box(modifier = Modifier.fillMaxWidth(), contentAlignment = Alignment.Center) {
            Box(
                modifier = Modifier
                    .size(136.dp)
                    .clip(CircleShape)
                    .background(Brush.radialGradient(listOf(Jade.copy(alpha = 0.20f), Color.Transparent)))
            )
            Box(
                modifier = Modifier
                    .size(104.dp)
                    .clip(RoundedCornerShape(28.dp))
                    .background(Color(0xFF0B0F15))
                    .border(1.dp, Color(0xFF1E2A35), RoundedCornerShape(28.dp))
                    .clickable { onSend() },
                contentAlignment = Alignment.Center
            ) { BrandMark(78) }
        }
        Spacer(Modifier.height(10.dp))
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(24.dp))
                .background(Color(0xFF0B0F15))
                .border(1.dp, Color(0xFF1E2A35), RoundedCornerShape(24.dp))
                .padding(start = 7.dp, end = 7.dp, top = 7.dp, bottom = 7.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            Box(
                modifier = Modifier
                    .size(38.dp)
                    .clip(CircleShape)
                    .background(Jade)
                    .clickable { onSend() },
                contentAlignment = Alignment.Center
            ) { Icon(Icons.Rounded.Send, contentDescription = "إرسال", tint = Color(0xFF0B0F15), modifier = Modifier.size(18.dp)) }
            Spacer(Modifier.width(10.dp))
            Box(modifier = Modifier.weight(1f), contentAlignment = Alignment.CenterStart) {
                if (draft.isEmpty()) {
                    Text("اكتب رسالتك...", color = Dim, fontSize = 13.sp)
                }
                BasicTextField(
                    value = draft,
                    onValueChange = onDraft,
                    maxLines = 4,
                    textStyle = TextStyle(color = Cloud, fontSize = 13.sp),
                    modifier = Modifier.fillMaxWidth()
                )
            }
        }
    }
}

@Composable
private fun StatusChip() {
    Row(
        modifier = Modifier
            .clip(RoundedCornerShape(20.dp))
            .background(Jade.copy(alpha = 0.10f))
            .padding(horizontal = 11.dp, vertical = 5.dp),
        verticalAlignment = Alignment.CenterVertically
    ) {
        Box(Modifier.size(7.dp).clip(CircleShape).background(Jade))
        Spacer(Modifier.width(7.dp))
        Text("متصل", color = Jade, fontSize = 11.sp)
    }
}

@Composable
private fun ToolCard(
    title: String,
    subtitle: String,
    icon: ImageVector,
    accent: Color,
    sample: String,
    modifier: Modifier = Modifier,
    onClick: () -> Unit
) {
    Column(
        modifier = modifier
            .clip(RoundedCornerShape(22.dp))
            .clickable { onClick() }
            .background(Graphite)
            .border(1.dp, CardEdge, RoundedCornerShape(22.dp))
            .padding(13.dp)
    ) {
        Row(verticalAlignment = Alignment.CenterVertically, modifier = Modifier.fillMaxWidth()) {
            Spacer(Modifier.weight(1f))
            Box(
                modifier = Modifier
                    .size(32.dp)
                    .clip(RoundedCornerShape(11.dp))
                    .background(accent.copy(alpha = 0.14f)),
                contentAlignment = Alignment.Center
            ) { Icon(icon, contentDescription = null, tint = accent, modifier = Modifier.size(17.dp)) }
        }
        Spacer(Modifier.height(8.dp))
        Text(title, color = Cloud, fontSize = 15.sp, fontWeight = FontWeight.SemiBold)
        Spacer(Modifier.height(3.dp))
        Text(subtitle, color = Muted, fontSize = 11.sp)
        Spacer(Modifier.height(8.dp))
        Box(
            modifier = Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(11.dp))
                .background(Color(0xFF0B0F15))
                .padding(9.dp)
        ) {
            Text(sample, color = Color(0xFF8FA3B0), fontSize = 8.sp, lineHeight = 12.sp)
        }
    }
}

@Composable
private fun ProjectsCard(onClick: () -> Unit) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(22.dp))
            .clickable { onClick() }
            .background(Graphite)
            .border(1.dp, CardEdge, RoundedCornerShape(22.dp))
            .padding(14.dp),
        verticalAlignment = Alignment.CenterVertically
    ) {
        Text("5 مشاريع", color = Muted, fontSize = 11.sp)
        Spacer(Modifier.weight(1f))
        Column(horizontalAlignment = Alignment.End) {
            Text("المشاريع", color = Cloud, fontSize = 15.sp, fontWeight = FontWeight.SemiBold)
            Text("ملفاتك ومشاريعك", color = Muted, fontSize = 11.sp)
        }
        Spacer(Modifier.width(10.dp))
        Box(
            modifier = Modifier
                .size(32.dp)
                .clip(RoundedCornerShape(11.dp))
                .background(Jade.copy(alpha = 0.14f)),
            contentAlignment = Alignment.Center
        ) { Icon(Icons.Rounded.Folder, contentDescription = null, tint = Jade, modifier = Modifier.size(17.dp)) }
    }
}

@Composable
private fun BottomBar(
    onHome: () -> Unit,
    onChat: () -> Unit,
    onTools: () -> Unit,
    onSettings: () -> Unit
) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .background(Color(0xFF0B0F15))
            .padding(vertical = 9.dp),
        horizontalArrangement = Arrangement.SpaceEvenly,
        verticalAlignment = Alignment.CenterVertically
    ) {
        BottomItem("الرئيسية", Icons.Rounded.Home, true, onHome)
        BottomItem("المحادثة", Icons.Rounded.ChatBubble, false, onChat)
        BottomItem("الأدوات", Icons.Rounded.Widgets, false, onTools)
        BottomItem("الإعدادات", Icons.Rounded.Settings, false, onSettings)
    }
}

@Composable
private fun BottomItem(label: String, icon: ImageVector, active: Boolean, onClick: () -> Unit) {
    Column(
        horizontalAlignment = Alignment.CenterHorizontally,
        modifier = Modifier
            .clickable { onClick() }
            .padding(horizontal = 10.dp, vertical = 2.dp)
    ) {
        Icon(icon, contentDescription = label, tint = if (active) Jade else Dim, modifier = Modifier.size(20.dp))
        Spacer(Modifier.height(3.dp))
        Text(label, color = if (active) Jade else Dim, fontSize = 10.sp)
    }
}
