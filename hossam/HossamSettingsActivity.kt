package ai.antigem

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.ArrowBack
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
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp

private val SetBg = Color(0xFF10141D)
private val SetCard = Color(0xFF18232D)
private val SetJade = Color(0xFF71E4C0)
private val SetCloud = Color(0xFFE8EDF4)
private val SetMuted = Color(0xFF93A1AE)
private val SetEdge = Color(0xFF22303C)
private val SetDeep = Color(0xFF0B0F15)

/** The model the worker is running, shown so he can see what is answering him. */
private const val MODEL_LABEL = "gpt-oss-120b على Cloudflare Workers AI"

class HossamSettingsActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContent {
            CompositionLocalProvider(LocalLayoutDirection provides LayoutDirection.Rtl) {
                SettingsScreen(onBack = { finish() })
            }
        }
    }
}

@Composable
private fun SettingsScreen(onBack: () -> Unit) {
    val context = LocalContext.current
    var asking by remember { mutableStateOf(false) }
    var cleared by remember { mutableStateOf(false) }

    Column(modifier = Modifier.fillMaxSize().background(SetBg)) {
        Row(
            modifier = Modifier.fillMaxWidth().background(SetDeep).padding(horizontal = 12.dp, vertical = 9.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            Box(
                modifier = Modifier.size(34.dp).clip(RoundedCornerShape(11.dp)).background(SetCard).clickable { onBack() },
                contentAlignment = Alignment.Center
            ) { Icon(Icons.Rounded.ArrowBack, contentDescription = "رجوع", tint = SetCloud, modifier = Modifier.size(17.dp)) }
            Spacer(Modifier.width(10.dp))
            Text("الإعدادات", color = SetCloud, fontSize = 16.sp, fontWeight = FontWeight.SemiBold)
        }
        Column(modifier = Modifier.fillMaxWidth().padding(14.dp)) {
            SetCardRow(title = "الموديل اللي شغال", subtitle = MODEL_LABEL)
            Spacer(Modifier.height(10.dp))
            if (!asking) {
                SetCardRow(
                    title = "امسح كل المحادثات",
                    subtitle = if (cleared) "اتمسحت" else "هيمسح كل اللي اتكلمتوا فيه من الموبايل",
                    accent = true,
                    onClick = { asking = true }
                )
            } else {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(18.dp))
                        .background(SetCard)
                        .border(1.dp, Color(0xFF5A2630), RoundedCornerShape(18.dp))
                        .padding(14.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text("متأكد؟", color = SetCloud, fontSize = 14.sp, fontWeight = FontWeight.SemiBold)
                    Spacer(Modifier.weight(1f))
                    Text(
                        "امسح",
                        color = Color(0xFFFF9AA6),
                        fontSize = 14.sp,
                        fontWeight = FontWeight.SemiBold,
                        modifier = Modifier.clip(RoundedCornerShape(10.dp)).clickable {
                            context.getSharedPreferences("hossam_chats", 0).edit().clear().apply()
                            context.getSharedPreferences("hossam_chat", 0).edit().clear().apply()
                            asking = false
                            cleared = true
                        }.padding(horizontal = 10.dp, vertical = 6.dp)
                    )
                    Spacer(Modifier.width(8.dp))
                    Text(
                        "لأ",
                        color = SetMuted,
                        fontSize = 14.sp,
                        modifier = Modifier.clip(RoundedCornerShape(10.dp)).clickable { asking = false }
                            .padding(horizontal = 10.dp, vertical = 6.dp)
                    )
                }
            }
            Spacer(Modifier.height(18.dp))
            Text("عن التطبيق", color = SetMuted, fontSize = 12.sp)
            Spacer(Modifier.height(8.dp))
            SetCardRow(title = "حسام AI", subtitle = "مساعدك الشخصي — اتعمل لحسام عبد الناصر")
            Spacer(Modifier.height(10.dp))
            SetCardRow(title = "الخصوصية", subtitle = "رسائلك تُرسل إلى خدمة سحابية للمعالجة. لا ترسل كلمات مرور أو بيانات حساسة؛ مدة الاحتفاظ تعتمد على سياسة الخادم.")
        }
    }
}

@Composable
private fun SetCardRow(title: String, subtitle: String, accent: Boolean = false, onClick: (() -> Unit)? = null) {
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(18.dp))
            .background(SetCard)
            .border(1.dp, SetEdge, RoundedCornerShape(18.dp))
            .let { m -> if (onClick != null) m.clickable { onClick() } else m }
            .padding(14.dp)
    ) {
        Text(title, color = if (accent) SetJade else SetCloud, fontSize = 14.sp, fontWeight = FontWeight.SemiBold)
        Spacer(Modifier.height(4.dp))
        Text(subtitle, color = SetMuted, fontSize = 11.sp)
    }
}
