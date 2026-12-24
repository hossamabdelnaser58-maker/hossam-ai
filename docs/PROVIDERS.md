# إعداد مزودي الذكاء الاصطناعي

الخادم يدعم أي خدمة متوافقة مع OpenAI Chat Completions. لا تضع مفاتيح المزود في التطبيق أو ملفات GitHub.

## مزود واحد (الإعداد القديم)
- `AI_BASE_URL=https://provider.example/v1`
- `AI_API_KEY=...`
- `AI_MODEL=model-id`

## عدة مزودين
اضبط متغير البيئة `AI_PROVIDERS_JSON` في منصة استضافة الخادم (وليس في GitHub أو التطبيق):

```json
[
  {
    "id": "provider-a",
    "name": "Provider A",
    "baseUrl": "https://api.example/v1",
    "apiKey": "SECRET",
    "models": ["model-a", "model-b"]
  },
  {
    "id": "provider-b",
    "name": "Provider B",
    "baseUrl": "https://other.example/v1",
    "apiKey": "ANOTHER_SECRET",
    "models": [{"id":"model-c","name":"Model C"}]
  }
]
```

واجهتا `GET /api/models` و`GET /api/health` لا تعرضان مفاتيح API. حد الطلبات الافتراضي 20 طلباً لكل عنوان IP في الدقيقة، ويمكن تغييره عبر `RATE_LIMIT_PER_MINUTE`.

## اختبار
شغّل `npm test` ثم `npm start`. جرّب `GET /api/health` و`GET /api/models`. يلزم نشر الخادم على HTTPS ليتمكن تطبيق الهاتف من الوصول إليه.


## البحث على الإنترنت
ميزة البحث تستخدم Tavily وتعمل من الخادم فقط:
- `TAVILY_API_KEY=...`

الواجهة ترسل عبارة البحث إلى `POST /api/search`. لا تضع المفتاح في التطبيق.

## توليد الصور
يمكن توصيل مزود يدعم واجهة OpenAI Images:
- `IMAGE_API_BASE_URL=https://image-provider.example/v1`
- `IMAGE_API_KEY=...`
- `IMAGE_MODEL=image-model-id`

الخادم يستدعي `/images/generations` ويعيد رابط HTTPS للصورة. ليست كل خدمات chat المتوافقة مع OpenAI تدعم توليد الصور؛ استخدم مزود صور يدعم هذا المسار صراحةً.

## الملفات والصوت
- الصور: تمرير صورة مرفقة إلى نموذج يدعم الرؤية.
- PDF: استخراج النص محلياً داخل الواجهة باستخدام PDF.js (حتى 80 صفحة).
- DOCX: استخراج النص باستخدام Mammoth.
- الصوت: إملاء صوتي عبر Web Speech API وقراءة الردود عبر محرك الكلام في الجهاز.
- PDF المصور الذي لا يحتوي على طبقة نصية يحتاج OCR، وهو غير مفعّل في هذه النسخة.
