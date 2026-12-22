#!/usr/bin/env python3
"""Rebrand the AntiGem source tree for Hossam AI. Runs after the clone, before Gradle.

Everything here is idempotent: run it twice and nothing doubles up.
"""
import base64
import io
import os
import re
import sys

ROOT = sys.argv[1] if len(sys.argv) > 1 else "app-src"
HERE = os.path.dirname(os.path.abspath(__file__))
APP = os.path.join(ROOT, "app", "src", "main")
RES = os.path.join(APP, "res")

LABEL = "\u062d\u0633\u0627\u0645 AI"          # Hossam AI in Arabic
BG = "#FF10141D"                                # Midnight
ICON_BG = "#FF18232D"                           # Graphite behind the mark

DENSITIES = {"mdpi": 48, "hdpi": 72, "xhdpi": 96, "xxhdpi": 144, "xxxhdpi": 192}
FG_DENSITIES = {"mdpi": 108, "hdpi": 162, "xhdpi": 216, "xxhdpi": 324, "xxxhdpi": 432}


def log(msg):
    print("[hossam] " + msg)


def write(path, text):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "w", encoding="utf-8") as f:
        f.write(text)


def read(path):
    with open(path, encoding="utf-8") as f:
        return f.read()


# ---------------------------------------------------------------- icon assets
def build_icons():
    from PIL import Image, ImageDraw

    b64_path = os.path.join(HERE, "icon512.b64")
    if not os.path.exists(b64_path):
        log("no icon512.b64 next to patch.py - keeping AntiGem's icon")
        return
    raw = base64.b64decode("".join(read(b64_path).split()))
    src = Image.open(io.BytesIO(raw)).convert("RGBA")
    log("icon source %dx%d" % src.size)

    for dpi, size in DENSITIES.items():
        d = os.path.join(RES, "mipmap-" + dpi)
        os.makedirs(d, exist_ok=True)
        square = src.resize((size, size), Image.LANCZOS)
        square.save(os.path.join(d, "ic_launcher.png"))
        mask = Image.new("L", (size * 4, size * 4), 0)
        ImageDraw.Draw(mask).ellipse((0, 0, size * 4 - 1, size * 4 - 1), fill=255)
        mask = mask.resize((size, size), Image.LANCZOS)
        round_icon = square.copy()
        round_icon.putalpha(mask)
        round_icon.save(os.path.join(d, "ic_launcher_round.png"))

    for dpi, size in FG_DENSITIES.items():
        d = os.path.join(RES, "mipmap-" + dpi)
        os.makedirs(d, exist_ok=True)
        canvas = Image.new("RGBA", (size, size), (0, 0, 0, 0))
        inner = int(size * 0.62)
        art = src.resize((inner, inner), Image.LANCZOS)
        canvas.paste(art, ((size - inner) // 2, (size - inner) // 2), art)
        canvas.save(os.path.join(d, "ic_launcher_foreground.png"))
    log("launcher + adaptive foreground written for %d densities" % len(DENSITIES))

    for name in ("ic_launcher.xml", "ic_launcher_round.xml"):
        write(os.path.join(RES, "mipmap-anydpi-v26", name), """<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@color/hossam_icon_bg" />
    <foreground android:drawable="@mipmap/ic_launcher_foreground" />
</adaptive-icon>
""")
    write(os.path.join(RES, "values", "hossam.xml"), """<?xml version="1.0" encoding="utf-8"?>
<resources>
    <color name="hossam_icon_bg">%s</color>
</resources>
""" % ICON_BG)


# ------------------------------------------------------------- bitmap mark
def build_mark():
    """Compose can only paint bitmaps and VectorDrawables.

    R.mipmap.ic_launcher resolves to the adaptive-icon XML on API 26+, which throws
    "Only VectorDrawables and rasterized asset types are supported". So the artwork also
    ships as one plain PNG that the Compose screens can load.
    """
    from PIL import Image
    b64_path = os.path.join(HERE, "icon512.b64")
    if not os.path.exists(b64_path):
        log("WARNING: no icon512.b64 - the bitmap mark is missing")
        return
    raw = base64.b64decode("".join(read(b64_path).split()))
    src = Image.open(io.BytesIO(raw)).convert("RGBA").resize((512, 512), Image.LANCZOS)
    d = os.path.join(RES, "drawable-nodpi")
    os.makedirs(d, exist_ok=True)
    src.save(os.path.join(d, "ic_hossam_mark.png"))
    log("bitmap mark -> res/drawable-nodpi/ic_hossam_mark.png")


# -------------------------------------------------------------------- splash
def build_splash():
    write(os.path.join(RES, "values", "splash_colors.xml"), """<?xml version="1.0" encoding="utf-8"?>
<resources>
    <color name="splash_bg">%s</color>
    <bool name="splash_light_bars">false</bool>
</resources>
""" % BG)
    splash = """<?xml version="1.0" encoding="utf-8"?>
<layer-list xmlns:android="http://schemas.android.com/apk/res/android">
    <item android:drawable="@color/splash_bg" />
    <item android:gravity="center">
        <bitmap android:src="@mipmap/ic_launcher_foreground" android:gravity="center" />
    </item>
</layer-list>
"""
    write(os.path.join(RES, "drawable", "splash_background.xml"), splash)
    write(os.path.join(RES, "drawable", "splash_prism_animated.xml"), splash)
    themes = os.path.join(RES, "values", "themes.xml")
    if os.path.exists(themes):
        t = read(themes)
        t = re.sub(r"\s*<item name=\"android:windowSplashScreenBrandingImage\">[^<]*</item>", "", t)
        write(themes, t)
    log("splash recoloured, AntiGem wordmark removed")


# --------------------------------------------------------------------- label
def patch_label():
    """The app name lives in plain string resources in v2.0.9 (main, debug, beta)."""
    changed = 0
    for rel in (
        os.path.join("app", "src", "main", "res", "values", "strings.xml"),
        os.path.join("app", "src", "debug", "res", "values", "strings.xml"),
        os.path.join("app", "src", "beta", "res", "values", "strings.xml"),
    ):
        path = os.path.join(ROOT, rel)
        if not os.path.exists(path):
            continue
        text = read(path)
        new_text, n = re.subn(r'<string name="app_name">[^<]*</string>',
                              '<string name="app_name">%s</string>' % LABEL, text)
        if n:
            write(path, new_text)
            changed += n
    # newer upstream trees derive the label in Gradle instead
    gradle = os.path.join(ROOT, "app", "build.gradle.kts")
    g = read(gradle)
    g2, n = re.subn(r'val label = releaseConfig\.appName\(buildType\)[^\n]*',
                    'val label = "%s"' % LABEL, g)
    if n:
        write(gradle, g2)
        changed += n
    if changed:
        log("launcher label -> %s (%d places)" % (LABEL, changed))
    else:
        log("WARNING: no app_name resource found - the label is unchanged")


# ------------------------------------------------------------- Arabic locale
LOCALE_BLOCK = """
        // Hossam AI: the app speaks Arabic first, right to left, without the user changing a setting.
        if (android.os.Build.VERSION.SDK_INT >= 33) {
            try {
                getSystemService(android.app.LocaleManager::class.java)
                    ?.applicationLocales = android.os.LocaleList.forLanguageTags("ar")
            } catch (t: Throwable) {
                // never let this stop the app from starting
            }
        }
"""


def patch_locale():
    path = os.path.join(APP, "java", "ai", "antigem", "AntiGemApplication.kt")
    src = read(path)
    if "forLanguageTags(\"ar\")" in src:
        log("locale patch already applied")
        return
    marker = "    override fun onCreate() {"
    idx = src.find(marker)
    if idx < 0:
        log("WARNING: onCreate not found in AntiGemApplication.kt")
        return
    sup = src.find("super.onCreate()", idx)
    if sup < 0:
        log("WARNING: super.onCreate() not found")
        return
    end = sup + len("super.onCreate()")
    src = src[:end] + "\n" + LOCALE_BLOCK + src[end:]
    write(path, src)
    log("Arabic locale applied on every launch")



def safe_mark(text):
    """Never let a Compose screen point at the adaptive-icon XML.

    painterResource(R.mipmap.ic_launcher) throws on API 26+ because that id resolves to
    mipmap-anydpi-v26/ic_launcher.xml. The bitmap copy is the only thing Compose may load.
    """
    return text.replace("R.mipmap.ic_launcher", "R.drawable.ic_hossam_mark")


# --------------------------------------------------------- settings robustness
def drop_foojay():
    """Remove the toolchain auto-provisioning plugin.

    It is fetched from the Gradle Plugin Portal on every build and that fetch fails on the runner
    often enough to kill builds ("Plugin [id: 'org.gradle.toolchains.foojay-resolver-convention'] was
    not found"). The CI image already ships JDK 21, so nothing needs to download a JDK.
    """
    path = os.path.join(ROOT, "settings.gradle.kts")
    if not os.path.exists(path):
        log("WARNING: no settings.gradle.kts")
        return
    src = read(path)
    if "foojay-resolver-convention" not in src:
        log("foojay plugin already gone")
        return
    src2, n = re.subn(r'plugins\s*\{\s*\n\s*id\("org\.gradle\.toolchains\.foojay-resolver-convention"\)[^}]*\}\s*\n', "", src, count=1)
    if n:
        write(path, src2)
        log("removed the foojay toolchain plugin from settings.gradle.kts")
    else:
        log("WARNING: foojay plugin present but not matched")


# ---------------------------------------------------------------- signing key
def install_signing():
    """Give the release build a stable key so every future build installs over the last one.

    AntiGem's release signingConfig already expects app/release.jks with alias "antigem" and the
    password "123456", so the keystore only has to be put where it looks.
    """
    b64 = os.path.join(HERE, "release.jks.b64")
    if not os.path.exists(b64):
        log("WARNING: no release.jks.b64 - the release build will not be signed")
        return
    raw = base64.b64decode("".join(read(b64).split()))
    path = os.path.join(ROOT, "app", "release.jks")
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "wb") as f:
        f.write(raw)
    log("release keystore -> app/release.jks (%d bytes)" % len(raw))


# ---------------------------------------------------------------- home screen
def install_home():
    src_kt = os.path.join(HERE, "HossamHomeActivity.kt")
    dst = os.path.join(APP, "java", "ai", "antigem", "HossamHomeActivity.kt")
    write(dst, safe_mark(read(src_kt)))
    styles = os.path.join(RES, "values", "styles.xml")
    s = read(styles)
    if "Theme.HossamHome" not in s:
        s = s.replace("</resources>", """
    <style name="Theme.HossamHome" parent="android:Theme.Material.NoActionBar">
        <item name="android:windowBackground">@color/splash_bg</item>
        <item name="android:statusBarColor">@color/splash_bg</item>
        <item name="android:navigationBarColor">@color/splash_bg</item>
        <item name="android:windowLightStatusBar">false</item>
    </style>
</resources>""")
        write(styles, s)

    manifest = os.path.join(APP, "AndroidManifest.xml")
    m = read(manifest)
    if "HossamHomeActivity" not in m:
        m = re.sub(r"\n\s*<intent-filter android:priority=\"1000\">\s*\n\s*<action android:name=\"android.intent.action.MAIN\" />\s*\n\s*<category android:name=\"android.intent.category.LAUNCHER\" />\s*\n\s*<category android:name=\"android.intent.category.DEFAULT\" />\s*\n\s*</intent-filter>", "", m, count=1)
        home = """
        <activity
            android:name=".HossamHomeActivity"
            android:exported="true"
            android:label="%s"
            android:icon="@mipmap/ic_launcher"
            android:roundIcon="@mipmap/ic_launcher_round"
            android:theme="@style/Theme.HossamHome"
            android:launchMode="singleTop">
            <intent-filter android:priority="1000">
                <action android:name="android.intent.action.MAIN" />
                <category android:name="android.intent.category.LAUNCHER" />
                <category android:name="android.intent.category.DEFAULT" />
            </intent-filter>
        </activity>
""" % LABEL
        m = m.replace("</application>", home + "    </application>", 1)
        write(manifest, m)
        log("HossamHomeActivity installed as the launcher")
    else:
        log("home activity already in the manifest")

# ---------------------------------------------------------------- chat screen
def install_chat():
    src_kt = os.path.join(HERE, "HossamChatActivity.kt")
    write(os.path.join(APP, "java", "ai", "antigem", "HossamChatActivity.kt"), safe_mark(read(src_kt)))
    write(os.path.join(APP, "java", "ai", "antigem", "HossamSettingsActivity.kt"),
          safe_mark(read(os.path.join(HERE, "HossamSettingsActivity.kt"))))
    manifest = os.path.join(APP, "AndroidManifest.xml")
    m = read(manifest)
    if "android.permission.INTERNET" not in m:
        m = m.replace("<application", '<uses-permission android:name="android.permission.INTERNET" />\n    <application', 1)
        log("INTERNET permission added")
    if "HossamChatActivity" not in m:
        chat = """
        <activity
            android:name=".HossamChatActivity"
            android:exported="false"
            android:label="%s"
            android:theme="@style/Theme.HossamHome"
            android:windowSoftInputMode="adjustResize" />
""" % LABEL
        m = m.replace("</application>", chat + "    </application>", 1)
        log("chat activity installed in the manifest")
    if "HossamSettingsActivity" not in m:
        settings = """
        <activity
            android:name=".HossamSettingsActivity"
            android:exported="false"
            android:label="%s"
            android:theme="@style/Theme.HossamHome" />
""" % LABEL
        m = m.replace("</application>", settings + "    </application>", 1)
        log("settings activity installed in the manifest")
    write(manifest, m)


# ----------------------------------------------------------------- slim build
def slim_build():
    """Shrink the APK: R8 + resource shrinking for the debug build, and no optional payloads.

    The chroot bridge (~4.4 MB) and the network-interceptor engine (~8.1 MB) are optional features
    that download on demand, so this build leaves them out and the dex gets shrunk like a release one.
    """
    path = os.path.join(ROOT, "app", "build.gradle.kts")
    src = read(path)
    original = src
    src = src.replace('else -> buildType == "debug"', 'else -> false')
    marker = 'buildConfigField("boolean", "HAS_CHROOT", "${hasChroot("debug")}")'
    if marker in src and 'isMinifyEnabled = true' not in src.split('release {')[0]:
        src = src.replace(marker, marker + """
""", 1)
    if src != original:
        write(path, src)
        log("debug build now shrinks and leaves out the chroot and netcap payloads")
    else:
        log("WARNING: nothing matched in build.gradle.kts for the slim build")

if __name__ == "__main__":
    if not os.path.isdir(APP):
        sys.exit("not an AntiGem checkout: " + APP)
    build_icons()
    build_mark()
    install_signing()
    drop_foojay()
    build_splash()
    patch_label()
    patch_locale()
    if "--identity-only" in sys.argv:
        log("identity only: leaving AntiGem's own screens alone")
    else:
        install_home()
        install_chat()
    log("done")
