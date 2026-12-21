package ai.antigem

import android.content.Intent
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Code
import androidx.compose.material.icons.rounded.Folder
import androidx.compose.material.icons.rounded.Home
import androidx.compose.material.icons.rounded.Menu
import androidx.compose.material.icons.rounded.Settings
import androidx.compose.material.icons.rounded.Terminal
import androidx.compose.material.icons.rounded.ChatBubble
import androidx.compose.material.icons.rounded.Widgets
import androidx.compose.material.icons.rounded.Send
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.runtime.CompositionLocalProvider

private val Midnight = Color(0xFF10141D)
private val Graphite = Color(0xFF18232D)
private val Jade = Color(0xFF71E4C0)
private val Violet = Color(0xFFB9A0FF)
private val Cloud = Color(0xFFE8EDF4)
private val Muted = Color(0xFF93A1AE)

class HossamHomeActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContent {
            CompositionLocalProvider(LocalLayoutDirection provides LayoutDirection.Rtl) {
                HomeScreen(
                    onOpen = { openAntiGem() },
                    onSend = { openAntiGem() }
                )
            }
        }
    }

    private fun openAntiGem() {
        val intent = Intent()
        intent.setClassName(packageName, "ai.antigem.MainActivity")
        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        try {
            startActivity(intent)
        } catch (t: Throwable) {
            // keep the home screen alive even if the other activity cannot start
        }
    }
}

@Composable
private fun HomeScreen(onOpen: () -> Unit, onSend: () -> Unit) {
    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(Midnight)
            .padding(horizontal = 20.dp)
    ) {
        Spacer(Modifier.height(36.dp))
        TopBar()
        Spacer(Modifier.height(28.dp))
        Text("مساء الخير يا حسام", color = Muted, fontSize = 15.sp)
        Spacer(Modifier.height(6.dp))
        Text(
            "إيه اللي محتاجه\nالنهاردة؟",
            color = Cloud,
            fontSize = 34.sp,
            fontWeight = FontWeight.Bold,
            lineHeight = 44.sp
        )
        Spacer(Modifier.height(8.dp))
        Text("اكتب أو اتكلم، وأنا أظبط الباقي.", color = Muted, fontSize = 14.sp)
        Spacer(Modifier.height(22.dp))
        HeroCard(onSend)
        Spacer(Modifier.height(22.dp))
        Text("أدواتك", color = Muted, fontSize = 14.sp, modifier = Modifier.fillMaxWidth(), textAlign = TextAlign.Start)
        Spacer(Modifier.height(12.dp))
        Row(horizontalArrangement = Arrangement.spacedBy(12.dp)) {
            ToolCard(
                title = "محرر الأكواد",
                subtitle = "اكتب وحلّل مشاريعك",
                icon = Icons.Rounded.Code,
                accent = Jade,
                modifier = Modifier.weight(1f),
                onClick = onOpen
            )
            ToolCard(
                title = "الطرفية",
                subtitle = "لينكس كامل",
                icon = Icons.Rounded.Terminal,
                accent = Violet,
                modifier = Modifier.weight(1f),
                onClick = onOpen
            )
        }
        Spacer(Modifier.height(12.dp))
        ProjectsCard(onOpen)
        Spacer(Modifier.weight(1f))
        Text(
            "Think. Create. Build.",
            color = Color(0xFF4C5866),
            fontSize = 11.sp,
            modifier = Modifier.fillMaxWidth(),
            textAlign = TextAlign.Center
        )
        Spacer(Modifier.height(14.dp))
        BottomBar(onOpen)
        Spacer(Modifier.height(10.dp))
    }
}

@Composable
private fun TopBar() {
    Row(verticalAlignment = Alignment.CenterVertically, modifier = Modifier.fillMaxWidth()) {
        Box(
            modifier = Modifier
                .size(42.dp)
                .clip(RoundedCornerShape(14.dp))
                .background(Graphite),
            contentAlignment = Alignment.Center
        ) { Icon(Icons.Rounded.Menu, contentDescription = null, tint = Cloud, modifier = Modifier.size(20.dp)) }
        Spacer(Modifier.weight(1f))
        Text("HOSSAM AI", color = Cloud, fontSize = 16.sp, fontWeight = FontWeight.SemiBold)
        Spacer(Modifier.width(8.dp))
        Box(
            modifier = Modifier
                .size(30.dp)
                .clip(RoundedCornerShape(10.dp))
                .background(Jade.copy(alpha = 0.16f))
                .border(1.dp, Jade.copy(alpha = 0.5f), RoundedCornerShape(10.dp)),
            contentAlignment = Alignment.Center
        ) { Text("ح", color = Jade, fontSize = 15.sp, fontWeight = FontWeight.Bold) }
    }
}

@Composable
private fun HeroCard(onSend: () -> Unit) {
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(28.dp))
            .background(Brush.verticalGradient(listOf(Graphite, Color(0xFF0D1117))))
            .border(1.dp, Color(0xFF22303C), RoundedCornerShape(28.dp))
            .padding(18.dp)
    ) {
        Row(modifier = Modifier.fillMaxWidth()) {
            StatusChip()
        }
        Spacer(Modifier.height(10.dp))
        Box(modifier = Modifier.fillMaxWidth(), contentAlignment = Alignment.Center) {
            Box(
                modifier = Modifier
                    .size(150.dp)
                    .clip(RoundedCornerShape(38.dp))
                    .background(Brush.radialGradient(listOf(Jade.copy(alpha = 0.22f), Color.Transparent)))
            )
            Box(
                modifier = Modifier
                    .size(112.dp)
                    .clip(RoundedCornerShape(30.dp))
                    .background(Color(0xFF0B0F15))
                    .border(1.dp, Color(0xFF1E2A35), RoundedCornerShape(30.dp)),
                contentAlignment = Alignment.Center
            ) { Text("ح", color = Jade, fontSize = 54.sp, fontWeight = FontWeight.Bold) }
        }
        Spacer(Modifier.height(14.dp))
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(26.dp))
                .background(Color(0xFF0B0F15))
                .border(1.dp, Color(0xFF1E2A35), RoundedCornerShape(26.dp))
                .padding(start = 8.dp, end = 8.dp, top = 8.dp, bottom = 8.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            Box(
                modifier = Modifier
                    .size(40.dp)
                    .clip(CircleShape)
                    .background(Jade),
                contentAlignment = Alignment.Center
            ) { Icon(Icons.Rounded.Send, contentDescription = "إرسال", tint = Color(0xFF0B0F15), modifier = Modifier.size(19.dp)) }
            Spacer(Modifier.width(10.dp))
            Text("اكتب رسالتك...", color = Color(0xFF6E7B88), fontSize = 14.sp, modifier = Modifier.weight(1f))
        }
    }
}

@Composable
private fun StatusChip() {
    Row(
        modifier = Modifier
            .clip(RoundedCornerShape(20.dp))
            .background(Jade.copy(alpha = 0.10f))
            .padding(horizontal = 12.dp, vertical = 6.dp),
        verticalAlignment = Alignment.CenterVertically
    ) {
        Box(Modifier.size(7.dp).clip(CircleShape).background(Jade))
        Spacer(Modifier.width(7.dp))
        Text("متصل", color = Jade, fontSize = 12.sp)
    }
}

@Composable
private fun ToolCard(
    title: String,
    subtitle: String,
    icon: ImageVector,
    accent: Color,
    modifier: Modifier = Modifier,
    onClick: () -> Unit
) {
    Column(
        modifier = modifier
            .clip(RoundedCornerShape(24.dp))
            .clickable { onClick() }
            .background(Graphite)
            .border(1.dp, Color(0xFF22303C), RoundedCornerShape(24.dp))
            .padding(16.dp)
    ) {
        Row(verticalAlignment = Alignment.CenterVertically, modifier = Modifier.fillMaxWidth()) {
            Spacer(Modifier.weight(1f))
            Box(
                modifier = Modifier
                    .size(34.dp)
                    .clip(RoundedCornerShape(12.dp))
                    .background(accent.copy(alpha = 0.14f)),
                contentAlignment = Alignment.Center
            ) { Icon(icon, contentDescription = null, tint = accent, modifier = Modifier.size(18.dp)) }
        }
        Spacer(Modifier.height(10.dp))
        Text(title, color = Cloud, fontSize = 16.sp, fontWeight = FontWeight.SemiBold)
        Spacer(Modifier.height(4.dp))
        Text(subtitle, color = Muted, fontSize = 12.sp)
        Spacer(Modifier.height(10.dp))
        Box(
            modifier = Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(12.dp))
                .background(Color(0xFF0B0F15))
                .padding(10.dp)
        ) {
            Text(
                if (title == "الطرفية") "> ./run\nBUILD SUCCESSFUL\n> _" else "fun greet(name: String) {\n  Text(\"Hello \" + name)\n}",
                color = Color(0xFF8FA3B0),
                fontSize = 9.sp,
                lineHeight = 13.sp
            )
        }
    }
}

@Composable
private fun ProjectsCard(onClick: () -> Unit) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(24.dp))
            .clickable { onClick() }
            .background(Graphite)
            .border(1.dp, Color(0xFF22303C), RoundedCornerShape(24.dp))
            .padding(16.dp),
        verticalAlignment = Alignment.CenterVertically
    ) {
        Text("5 مشاريع", color = Muted, fontSize = 12.sp)
        Spacer(Modifier.weight(1f))
        Column(horizontalAlignment = Alignment.End) {
            Text("المشاريع", color = Cloud, fontSize = 16.sp, fontWeight = FontWeight.SemiBold)
            Text("ملفاتك ومشاريعك", color = Muted, fontSize = 12.sp)
        }
        Spacer(Modifier.width(10.dp))
        Box(
            modifier = Modifier
                .size(34.dp)
                .clip(RoundedCornerShape(12.dp))
                .background(Jade.copy(alpha = 0.14f)),
            contentAlignment = Alignment.Center
        ) { Icon(Icons.Rounded.Folder, contentDescription = null, tint = Jade, modifier = Modifier.size(18.dp)) }
    }
}

@Composable
private fun BottomBar(onClick: () -> Unit) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(24.dp))
            .background(Graphite)
            .padding(vertical = 10.dp),
        horizontalArrangement = Arrangement.SpaceEvenly,
        verticalAlignment = Alignment.CenterVertically
    ) {
        BottomItem("الرئيسية", Icons.Rounded.Home, true, onClick)
        BottomItem("المحادثة", Icons.Rounded.ChatBubble, false, onClick)
        BottomItem("الأدوات", Icons.Rounded.Widgets, false, onClick)
        BottomItem("الإعدادات", Icons.Rounded.Settings, false, onClick)
    }
}

@Composable
private fun BottomItem(label: String, icon: ImageVector, active: Boolean, onClick: () -> Unit) {
    Column(horizontalAlignment = Alignment.CenterHorizontally, modifier = Modifier.clickable { onClick() }.padding(horizontal = 6.dp)) {
        Icon(icon, contentDescription = label, tint = if (active) Jade else Color(0xFF6E7B88), modifier = Modifier.size(21.dp))
        Spacer(Modifier.height(4.dp))
        Text(label, color = if (active) Jade else Color(0xFF6E7B88), fontSize = 10.sp)
    }
}
