#!/bin/sh
# The résumé on the brick wall is a picture of the printed résumé page. Run this again whenever resume.html changes:
#   sh tools/poster.sh
# Needs the preview server (python3 -m http.server 8123 in the project folder), pdftoppm (poppler), Python with Pillow and a test browser
# (npx playwright install chromium). Your own Chrome is left alone, and with a separate profile folder the print never ends.
set -e
cd "$(dirname "$0")/.."
CHROME="${CHROME:-$(ls -d "$HOME"/Library/Caches/ms-playwright/chromium-*/chrome-mac*/*.app/Contents/MacOS/* | tail -1)}"
OUT="${1:-assets/city/live}"
TMP=$(mktemp -d)
trap 'rm -rf "$TMP"' EXIT
"$CHROME" --headless=new --no-pdf-header-footer --print-to-pdf="$TMP/resume.pdf" "http://localhost:${PORT:-8123}/resume.html" 2>/dev/null
pdftoppm -r 165 -f 1 -l 1 -png "$TMP/resume.pdf" "$TMP/page"
python3 - "$TMP"/page*.png "$OUT" <<'END'
import sys
from PIL import Image
page, out = Image.open(sys.argv[1]).convert("RGB"), sys.argv[2]
page.save(out + "/poster.webp", quality=84, method=6)
page.resize((801, round(801 * page.height / page.width)), Image.LANCZOS).save(out + "/poster-small.webp", quality=84, method=6)
END
