#!/bin/sh
# Bygg dashboarden och lägg ett installationspaket i Documents.
# Hemmalådan rörs inte.
set -eu

HERE=$(CDPATH= cd -- "$(dirname "$0")" && pwd)
APP=$(CDPATH= cd -- "$HERE/.." && pwd)
DEST="/Users/stefanlarsson-mastonstrale/Documents/melacs/SEAS melacs OpenPLC"

if ! command -v npm >/dev/null 2>&1; then
  echo "npm saknas. Dashboarden måste byggas innan paketet kan läggas." >&2
  exit 1
fi
build_dashboard() {
  if [ ! -d "$HERE/dashboard/node_modules" ]; then
    (cd "$HERE/dashboard" && CI=1 npm ci)
  fi
  # process.exit så esbuild-tjänsten inte lämnar Vite igång efter bygget.
  (cd "$HERE/dashboard" && CI=1 node --input-type=module -e 'import { build } from "vite"; await build(); process.exit(0);')
}

build_dashboard
if [ ! -f "$HERE/dashboard/dist/index.html" ]; then
  echo "dashboard/dist saknas efter bygget." >&2
  exit 1
fi

tag=$(date +%Y-%m-%d)
sha=$(git -C "$HERE" rev-parse --short HEAD 2>/dev/null || printf '%s\n' local)

STAGE=$(mktemp -d "${TMPDIR:-/tmp}/melacs-site-package.XXXX")
mkdir -p "$STAGE/dashboard" "$STAGE/openplc" "$STAGE/datalogger-backup" "$STAGE/sd_pack"

cp "$HERE/install-site.sh" \
  "$HERE/install-box.sh" \
  "$HERE/install.sh" \
  "$HERE/site-net.sh" \
  "$HERE/versions.env" \
  "$HERE/pin-kernel.sh" \
  "$HERE/INSTALLATION.txt" \
  "$HERE/INSTRUCTION.md" \
  "$STAGE/"
tar -C "$HERE/dashboard" \
  --exclude node_modules \
  --exclude .DS_Store \
  --exclude data \
  --exclude .license \
  -cf - . | tar -C "$STAGE/dashboard" -xf -
tar -C "$HERE/openplc" --exclude .DS_Store -cf - . | tar -C "$STAGE/openplc" -xf -
tar -C "$HERE/datalogger-backup" --exclude .DS_Store -cf - . | tar -C "$STAGE/datalogger-backup" -xf -
tar -C "$APP/sd_pack" --exclude .DS_Store -cf - . | tar -C "$STAGE/sd_pack" -xf -
printf '%s\n%s\n' "$tag" "$sha" > "$STAGE/VERSION"

# Documents är skyddat för den här processen. Kopian görs som användaren.
osascript << EOF
do shell script "rm -rf " & quoted form of "$DEST" & " && /usr/bin/ditto " & quoted form of "$STAGE" & " " & quoted form of "$DEST"
EOF

echo "Paketet ligger i $DEST"
echo "Version $tag $sha"
