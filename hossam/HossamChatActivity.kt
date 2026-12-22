package ai.antigem

import android.content.Context
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Add
import androidx.compose.material.icons.rounded.ArrowBack
import androidx.compose.material.icons.rounded.Delete
import androidx.compose.material.icons.rounded.Send
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateListOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import org.json.JSONArray
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL

/** Where the assistant lives: a Worker on Hossam's own Cloudflare account. */
private const val WORKER_URL = "https://hossam-ai.hossamabdelnaser58.workers.dev/"

private val ChatBg = Color(0xFF10141D)
private val ChatCard = Color(0xFF18232D)
private val ChatJade = Color(0xFF71E4C0)
private val ChatCloud = Color(0xFFE8EDF4)
private val ChatMuted = Color(0xFF93A1AE)
private val ChatDim = Color(0xFF6E7B88)
private val ChatEdge = Color(0xFF22303C)
private val ChatDeep = Color(0xFF0B0F15)

data class ChatMsg(val role: String, val text: String)

data class ChatConv(val id: String, val title: String, val messages: List<ChatMsg>)

class HossamChatActivity : ComponentActivity() {

    private val convs = mutableStateListOf<ChatConv>()
    private var openId by mutableStateOf<String?>(null)
    private var sending by mutableStateOf(false)

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        loadConversations()
        val first = intent?.getStringExtra("prompt")?.trim().orEmpty()
        setContent {
            CompositionLocalProvider(LocalLayoutDirection provides LayoutDirection.Rtl) {
                val current = convs.firstOrNull { it.id == openId }
                if (current == null) {
                    ConversationList(
                        conversations = convs,
                        onOpen = { id -> openId = id },
                        onNew = { startNewConversation(null) },
                        onDelete = { id -> deleteConversation(id) },
                        onBack = { finish() }
                    )
                } else {
                    ChatScreen(
                        conversation = current,
                        sending = sending,
                        onSend = { text -> send(current.id, text) },
                        onBack = { openId = null },
                        onNewChat = { startNewConversation(null) }
                    )
                }
            }
        }
        if (first.isNotEmpty()) startNewConversation(first)
    }

    private fun prefs() = getSharedPreferences("hossam_chats", Context.MODE_PRIVATE)

    private fun loadConversations() {
        convs.clear()
        val raw = prefs().getString("conversations", null) ?: return
        runCatching {
            val arr = JSONArray(raw)
            for (i in 0 until arr.length()) {
                val o = arr.getJSONObject(i)
                val msgs = mutableListOf<ChatMsg>()
                val marr = o.optJSONArray("messages") ?: JSONArray()
                for (j in 0 until marr.length()) {
                    val m = marr.getJSONObject(j)
                    msgs.add(ChatMsg(m.optString("role"), m.optString("text")))
                }
                convs.add(ChatConv(o.optString("id"), o.optString("title"), msgs))
            }
        }
    }

    private fun saveConversations() {
        val arr = JSONArray()
        for (c in convs) {
            val o = JSONObject()
            o.put("id", c.id)
            o.put("title", c.title)
            val marr = JSONArray()
            for (m in c.messages) {
                if (m.role == "error") continue
                val mo = JSONObject()
                mo.put("role", m.role)
                mo.put("text", m.text)
                marr.put(mo)
            }
            o.put("messages", marr)
            arr.put(o)
        }
        prefs().edit().putString("conversations", arr.toString()).apply()
    }

    private fun startNewConversation(first: String?) {
        val id = "c" + System.currentTimeMillis()
        convs.add(0, ChatConv(id, "", emptyList()))
        openId = id
        saveConversations()
        if (!first.isNullOrBlank()) send(id, first)
    }

    private fun deleteConversation(id: String) {
        val idx = convs.indexOfFirst { it.id == id }
        if (idx >= 0) convs.removeAt(idx)
        if (openId == id) openId = null
        saveConversations()
    }

    private fun replace(id: String, messages: List<ChatMsg>) {
        val idx = convs.indexOfFirst { it.id == id }
        if (idx < 0) return
        val old = convs[idx]
        val title = old.title.ifBlank {
            (messages.firstOrNull { it.role == "user" }?.text ?: "").take(40)
        }
        convs[idx] = ChatConv(old.id, title, messages)
        saveConversations()
    }

    private fun send(id: String, text: String) {
        val clean = text.trim()
        if (clean.isEmpty() || sending) return
        val conv = convs.firstOrNull { it.id == id } ?: return
        val messages = conv.messages.toMutableList()
        messages.add(ChatMsg("user", clean))
        replace(id, messages)
        sending = true

        val payload = JSONArray()
        for (m in messages.filter { it.role == "user" || it.role == "assistant" }.takeLast(12)) {
            val o = JSONObject()
            o.put("role", m.role)
            o.put("content", m.text)
            payload.put(o)
        }

        Thread {
            var reply: String? = null
            var problem: String? = null
            try {
                val conn = URL(WORKER_URL).openConnection() as HttpURLConnection
                conn.requestMethod = "POST"
                conn.connectTimeout = 20000
                conn.readTimeout = 60000
                conn.doOutput = true
                conn.setRequestProperty("Content-Type", "application/json; charset=utf-8")
                val body = JSONObject().put("messages", payload).toString()
                conn.outputStream.use { it.write(body.toByteArray(Charsets.UTF_8)) }
                val code = conn.responseCode
                val stream = if (code in 200..299) conn.inputStream else conn.errorStream
                val raw = stream?.bufferedReader(Charsets.UTF_8)?.use { it.readText() }.orEmpty()
                if (code in 200..299) {
                    val obj = runCatching { JSONObject(raw) }.getOrNull()
                    val r = obj?.optString("reply").orEmpty().trim()
                    if (r.isNotEmpty()) reply = r else problem = "السيرفر رد برد فاضي. جرب تاني."
                } else if (code == 429) {
                    problem = "الحد المجاني خلص دلوقتي. استنى شوية وجرب تاني."
                } else {
                    problem = "السيرفر مش راضي يرد (كود " + code + "). جرب تاني."
                }
            } catch (t: Throwable) {
                problem = "مش قادر أوصل للسيرفر. اتأكد من النت وجرب تاني."
            }
            Handler(Looper.getMainLooper()).post {
                sending = false
                val now = convs.firstOrNull { it.id == id }?.messages?.toMutableList() ?: return@post
                val ok = reply
                if (ok != null) now.add(ChatMsg("assistant", ok))
                else now.add(ChatMsg("error", problem ?: "حصلت مشكلة. جرب تاني."))
                replace(id, now)
            }
        }.start()
    }
}

// ------------------------------------------------------------------ the list

@Composable
private fun ConversationList(
    conversations: List<ChatConv>,
    onOpen: (String) -> Unit,
    onNew: () -> Unit,
    onDelete: (String) -> Unit,
    onBack: () -> Unit
) {
    Column(modifier = Modifier.fillMaxSize().background(ChatBg)) {
        Row(
            modifier = Modifier.fillMaxWidth().background(ChatDeep).padding(horizontal = 12.dp, vertical = 9.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            Box(
                modifier = Modifier.size(34.dp).clip(RoundedCornerShape(11.dp)).background(ChatCard).clickable { onBack() },
                contentAlignment = Alignment.Center
            ) { Icon(Icons.Rounded.ArrowBack, contentDescription = "رجوع", tint = ChatCloud, modifier = Modifier.size(17.dp)) }
            Spacer(Modifier.width(10.dp))
            Column {
                Text("محادثاتك", color = ChatCloud, fontSize = 16.sp, fontWeight = FontWeight.SemiBold)
                Text("كل اللي اتكلمتوا فيه", color = ChatMuted, fontSize = 10.sp)
            }
            Spacer(Modifier.weight(1f))
            Box(
                modifier = Modifier.size(34.dp).clip(RoundedCornerShape(11.dp)).background(ChatJade).clickable { onNew() },
                contentAlignment = Alignment.Center
            ) { Icon(Icons.Rounded.Add, contentDescription = "محادثة جديدة", tint = ChatDeep, modifier = Modifier.size(18.dp)) }
        }
        if (conversations.isEmpty()) {
            Box(modifier = Modifier.weight(1f).fillMaxWidth(), contentAlignment = Alignment.Center) {
                Column(horizontalAlignment = Alignment.CenterHorizontally) {
                    BrandMarkSmall(72)
                    Spacer(Modifier.height(14.dp))
                    Text("لسه مفيش محادثات", color = ChatCloud, fontSize = 17.sp, fontWeight = FontWeight.SemiBold)
                    Spacer(Modifier.height(6.dp))
                    Text("ابدأ محادثة جديدة من الزرار اللي فوق", color = ChatMuted, fontSize = 12.sp)
                }
            }
        } else {
            LazyColumn(
                modifier = Modifier.weight(1f).fillMaxWidth(),
                contentPadding = PaddingValues(12.dp),
                verticalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                items(conversations) { c ->
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(18.dp))
                            .background(ChatCard)
                            .border(1.dp, ChatEdge, RoundedCornerShape(18.dp))
                            .clickable { onOpen(c.id) }
                            .padding(horizontal = 13.dp, vertical = 12.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Column(modifier = Modifier.weight(1f)) {
                            Text(
                                c.title.ifBlank { "محادثة جديدة" },
                                color = ChatCloud,
                                fontSize = 14.sp,
                                fontWeight = FontWeight.SemiBold
                            )
                            val last = c.messages.lastOrNull { it.role != "error" }?.text.orEmpty()
                            if (last.isNotEmpty()) {
                                Spacer(Modifier.height(3.dp))
                                Text(last.take(60), color = ChatMuted, fontSize = 11.sp)
                            }
                        }
                        Box(
                            modifier = Modifier.size(30.dp).clip(CircleShape).clickable { onDelete(c.id) },
                            contentAlignment = Alignment.Center
                        ) { Icon(Icons.Rounded.Delete, contentDescription = "امسح", tint = ChatDim, modifier = Modifier.size(16.dp)) }
                    }
                }
            }
        }
    }
}

// ------------------------------------------------------------ one conversation

@Composable
private fun ChatScreen(
    conversation: ChatConv,
    sending: Boolean,
    onSend: (String) -> Unit,
    onBack: () -> Unit,
    onNewChat: () -> Unit
) {
    var draft by remember { mutableStateOf("") }
    val listState = rememberLazyListState()
    val messages = conversation.messages

    LaunchedEffect(messages.size, sending) {
        val last = messages.size + if (sending) 1 else 0
        if (last > 0) runCatching { listState.animateScrollToItem(last - 1) }
    }

    Column(modifier = Modifier.fillMaxSize().background(ChatBg)) {
        ChatTopBar(onNewChat = onNewChat, onBack = onBack)
        if (messages.isEmpty() && !sending) {
            Box(modifier = Modifier.weight(1f).fillMaxWidth(), contentAlignment = Alignment.Center) {
                Column(horizontalAlignment = Alignment.CenterHorizontally) {
                    BrandMarkSmall(72)
                    Spacer(Modifier.height(14.dp))
                    Text("اسألني أي حاجة", color = ChatCloud, fontSize = 18.sp, fontWeight = FontWeight.SemiBold)
                    Spacer(Modifier.height(6.dp))
                    Text("بالعربي أو بالإنجليزي — وأنا أجاوب.", color = ChatMuted, fontSize = 12.sp)
                }
            }
        } else {
            LazyColumn(
                state = listState,
                modifier = Modifier.weight(1f).fillMaxWidth(),
                contentPadding = PaddingValues(horizontal = 14.dp, vertical = 12.dp),
                verticalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                itemsIndexed(messages) { _, m -> Bubble(m) }
                if (sending) item { ThinkingBubble() }
            }
        }
        Composer(draft = draft, onDraft = { draft = it }, onSend = {
            val t = draft
            draft = ""
            onSend(t)
        })
    }
}

@Composable
private fun ChatTopBar(onNewChat: () -> Unit, onBack: () -> Unit) {
    Row(
        modifier = Modifier.fillMaxWidth().background(ChatDeep).padding(horizontal = 12.dp, vertical = 9.dp),
        verticalAlignment = Alignment.CenterVertically
    ) {
        Box(
            modifier = Modifier.size(34.dp).clip(RoundedCornerShape(11.dp)).background(ChatCard).clickable { onBack() },
            contentAlignment = Alignment.Center
        ) { Icon(Icons.Rounded.ArrowBack, contentDescription = "رجوع", tint = ChatCloud, modifier = Modifier.size(17.dp)) }
        Spacer(Modifier.width(10.dp))
        BrandMarkSmall(30)
        Spacer(Modifier.width(9.dp))
        Column {
            Text("حسام AI", color = ChatCloud, fontSize = 15.sp, fontWeight = FontWeight.SemiBold)
            Text("مساعدك الشخصي", color = ChatMuted, fontSize = 10.sp)
        }
        Spacer(Modifier.weight(1f))
        Box(
            modifier = Modifier.size(34.dp).clip(RoundedCornerShape(11.dp)).background(ChatCard).clickable { onNewChat() },
            contentAlignment = Alignment.Center
        ) { Icon(Icons.Rounded.Add, contentDescription = "محادثة جديدة", tint = ChatJade, modifier = Modifier.size(18.dp)) }
    }
}

@Composable
private fun BrandMarkSmall(size: Int) {
    Image(
        painter = painterResource(R.drawable.ic_hossam_mark),
        contentDescription = null,
        contentScale = ContentScale.Fit,
        modifier = Modifier.size(size.dp).clip(RoundedCornerShape((size / 4).dp))
    )
}

@Composable
private fun Bubble(m: ChatMsg) {
    val mine = m.role == "user"
    val bad = m.role == "error"
    val bg = when {
        bad -> Color(0xFF3A1B22)
        mine -> ChatJade.copy(alpha = 0.16f)
        else -> ChatCard
    }
    Row(
        modifier = Modifier.fillMaxWidth(),
        horizontalArrangement = if (mine) Arrangement.Start else Arrangement.End
    ) {
        Box(
            modifier = Modifier
                .widthIn(max = 300.dp)
                .clip(RoundedCornerShape(18.dp))
                .background(bg)
                .border(1.dp, if (bad) Color(0xFF5A2630) else ChatEdge, RoundedCornerShape(18.dp))
                .padding(horizontal = 13.dp, vertical = 9.dp)
        ) {
            Text(m.text, color = if (bad) Color(0xFFFF9AA6) else ChatCloud, fontSize = 13.sp, lineHeight = 20.sp)
        }
    }
}

@Composable
private fun ThinkingBubble() {
    Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.End) {
        Box(
            modifier = Modifier.clip(RoundedCornerShape(18.dp)).background(ChatCard).padding(horizontal = 14.dp, vertical = 10.dp)
        ) { Text("بيفكر...", color = ChatMuted, fontSize = 12.sp) }
    }
}

@Composable
private fun Composer(draft: String, onDraft: (String) -> Unit, onSend: () -> Unit) {
    Row(
        modifier = Modifier.fillMaxWidth().background(ChatDeep).padding(horizontal = 12.dp, vertical = 9.dp),
        verticalAlignment = Alignment.CenterVertically
    ) {
        Box(
            modifier = Modifier.size(40.dp).clip(CircleShape).background(ChatJade).clickable { onSend() },
            contentAlignment = Alignment.Center
        ) { Icon(Icons.Rounded.Send, contentDescription = "إرسال", tint = ChatDeep, modifier = Modifier.size(18.dp)) }
        Spacer(Modifier.width(9.dp))
        Row(
            modifier = Modifier
                .weight(1f)
                .clip(RoundedCornerShape(22.dp))
                .background(ChatCard)
                .border(1.dp, ChatEdge, RoundedCornerShape(22.dp))
                .padding(horizontal = 13.dp, vertical = 11.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            Box(modifier = Modifier.weight(1f), contentAlignment = Alignment.CenterStart) {
                if (draft.isEmpty()) Text("اكتب رسالتك...", color = ChatDim, fontSize = 13.sp)
                BasicTextField(
                    value = draft,
                    onValueChange = onDraft,
                    maxLines = 4,
                    textStyle = TextStyle(color = ChatCloud, fontSize = 13.sp),
                    modifier = Modifier.fillMaxWidth()
                )
            }
        }
    }
}
