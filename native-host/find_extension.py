"""Print the IDs Aside gave an unpacked extension, found by the folder it was loaded from.

Usage: python3 find_extension.py <Aside's profile folder> <the extension's folder>
Aside records each unpacked extension's folder in every profile's preference files.
"""
import json
import os
import sys
from pathlib import Path


def same(a, b):
    return os.path.normcase(os.path.realpath(a)) == os.path.normcase(os.path.realpath(b))


profiles, folder = Path(sys.argv[1]), sys.argv[2]
ids = set()
for prefs in list(profiles.glob("*/Preferences")) + list(profiles.glob("*/Secure Preferences")):
    try:
        settings = json.loads(prefs.read_text(encoding="utf-8"))["extensions"]["settings"]
    except (OSError, ValueError, KeyError):
        continue
    for ext_id, ext in settings.items():
        if isinstance(ext, dict) and ext.get("path") and same(ext["path"], folder):
            ids.add(ext_id)
print(" ".join(sorted(ids)))
