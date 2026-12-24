# HOSSAM AI + Hermes Agent

هذه الإضافة تجهّز مشروع HOSSAM AI لاستخدام **Hermes Agent الرسمي من Nous Research** كخادم وكيل سحابي ذاتي الاستضافة.

## توضيح بنية المشروع
- تطبيق Android الموجود في هذا المستودع ما زال مبنياً عبر مسار FlutterClaw الحالي في GitHub Actions.
- Hermes Agent يعمل كخادم منفصل على Linux/VPS، ويقدم Webapp واتصالاً من تطبيق Hermes Mobile الرسمي.
- لا يوجد حالياً محول موثّق يربط واجهة Android الحالية مباشرة ببروتوكول Hermes؛ لذلك لا نزعم أن واجهة HOSSAM Android الحالية أصبحت متصلة تلقائياً بـ Hermes بمجرد نشر الخادم.
- ملفات هذا المجلد تجهّز تشغيل Hermes بأمان وتشرح ربط العميل الرسمي. تخصيص عميل Android باسم HOSSAM AI يتطلب تعديل مصدر تطبيق موبايل متوافق واختباره منفصلاً.

## ما تحتاجه
1. خادم Linux/VPS يظل يعمل (الاستضافة المجانية قد تنام أو تضع حدوداً).
2. Docker Engine + Docker Compose.
3. نطاق HTTPS أو نفق آمن مثل Cloudflare Tunnel أو Tailscale Serve.
4. مزود نموذج: Nous Portal أو مزود آخر أو endpoint تملكه. بعض الخيارات مدفوعة؛ Hermes نفسه مفتوح المصدر لكن استدعاء النماذج والأدوات قد يكلّف.

## التشغيل
راجع `compose.yaml` و`config.yaml.example`. انسخ إعدادات Hermes إلى مجلد بياناته على الخادم، ثم شغّل الصورة الرسمية وفق أحدث تعليمات Nous:
`docker compose up -d`

بعد بدء الحاوية، سجّل الدخول واضبط المصادقة من داخل الحاوية:
```bash
docker compose exec hermes hermes setup --portal
docker compose exec hermes hermes webapp register --public-url https://YOUR-HERMES-DOMAIN
docker compose exec hermes hermes gateway restart --detach
docker compose exec hermes hermes webapp --status
```

**لا تستبدل** `YOUR-HERMES-DOMAIN` إلا باسم نطاق HTTPS الذي تملكه. أكمل تسجيل OAuth من Nous Portal حسب التوثيق الرسمي. إذا استخدمت مزوداً آخر فاضبط المصادقة وفق دليل Webapp Authentication.

## الأمان
- لا تفتح المنفذ 9120 مباشرة على الإنترنت.
- لا تستخدم HTTP مكشوفاً ولا تشارك رموز الجلسات أو ملفات `~/.hermes`.
- استخدم Cloudflare Tunnel أو Tailscale Serve أو Reverse Proxy مع TLS ومصادقة.
- لا ترفع `.env` أو مفاتيح API أو ملفات OAuth إلى GitHub.
- لا تستخدم مصادقة كلمة مرور مشتركة على خادم عام.

## العميل على Android
التطبيق الرسمي Hermes Agent من Nous Research يمكنه الاتصال بخادم Hermes ذاتي الاستضافة دون اشتراك Nous Cloud بحسب دليلهم. تأكد من الناشر الرسمي داخل المتجر. هذا ليس APK باسم HOSSAM AI؛ بناء نسخة تحمل علامتك يحتاج مصدر تطبيق موبايل قابل لإعادة التوزيع ومراجعة ترخيصه.

## الروابط الرسمية
- المصدر: https://github.com/NousResearch/hermes-agent
- التوثيق: https://hermesagent.com/docs/
- دليل Android/Mobile: https://hermesagent.com/docs/user-guide/mobile
- المصادقة والوصول البعيد: https://github.com/NousResearch/hermes-agent/blob/main/apps/docs/content/en/user-guide/features/webapp-auth.md
- Docker: https://github.com/NousResearch/hermes-agent/blob/main/apps/docs/content/en/user-guide/docker.md

راجع أحدث الوثائق قبل النشر لأن إعدادات الإصدارات تتغير.
