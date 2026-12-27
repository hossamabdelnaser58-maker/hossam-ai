#!/usr/bin/env python3
"""Fast repository safety gates for the HOSSAM AI Ultimate feature branch."""
from pathlib import Path
import sys

ROOT = Path(__file__).resolve().parents[1]
errors = []

def require(condition, message):
    if not condition:
        errors.append(message)

patch_path = ROOT / "hossam" / "patch.py"
workflow_path = ROOT / ".github" / "workflows" / "android.yml"
require(patch_path.is_file(), "Missing hossam/patch.py")
require(workflow_path.is_file(), "Missing review-only Android workflow")
require(not (ROOT / "hossam" / "release.jks.b64").exists(),
        "A release keystore blob is still present in the working tree")

if patch_path.exists():
    patch = patch_path.read_text(encoding="utf-8")
    require("install_signing()" not in patch,
            "The patch must not install repository-managed signing material")
    require("forLanguageTags(\"ar\")" not in patch,
            "The patch must not force the device/app locale")
    require("LABEL = \"HOSSAM AI\"" in patch,
            "The Android launcher label must be HOSSAM AI")

if workflow_path.exists():
    workflow = workflow_path.read_text(encoding="utf-8")
    forbidden = ("assembleRelease", "assembleDebug", "softprops/action-gh-release",
                 "upload-artifact", "contents: write")
    for token in forbidden:
        require(token not in workflow, f"Review-only workflow contains forbidden token: {token}")
    require(":app:testDebugUnitTest" in workflow,
            "Android unit tests are not configured")
    require("branches:" in workflow,
            "Branch-scoped CI trigger is missing")

if errors:
    for error in errors:
        print(f"FAIL: {error}")
    sys.exit(1)

print("PASS: source safety checks")
print("PASS: no committed release keystore in the working tree")
print("PASS: no forced locale override")
print("PASS: review workflow does not package or publish APKs")
