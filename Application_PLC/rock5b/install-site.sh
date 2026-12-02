#!/bin/sh
# Installera Melacs-paketet på en DietPi som redan har gjort sin första start.
#   sh install-site.sh
#   sh install-site.sh lillang
# Platsnamnet blir melacs.local, eller melacs-lillang.local om ett namn anges.
set -eu

HERE=$(CDPATH= cd -- "$(dirname "$0")" && pwd)
cd "$HERE"

if [ "$(id -u)" -ne 0 ]; then
  echo "Kör kommandot som root." >&2
  exit 1
fi
if [ "$#" -gt 1 ]; then
  echo "Använd: sh install-site.sh [platsnamn]" >&2
  exit 1
fi
if [ "$#" -eq 1 ]; then
  export MELACS_SITE=$1
fi

# shellcheck disable=SC1091
. "$HERE/site-net.sh"
melacs_site_label >/dev/null
melacs_refuse_site_clash

export MELACS_PACKAGE=1
if [ -z "${MELACS_RELEASE_TAG:-}" ] && [ -f "$HERE/VERSION" ]; then
  MELACS_RELEASE_TAG=$(awk 'NR==1 { gsub(/[[:space:]]/, ""); print; exit }' "$HERE/VERSION")
  export MELACS_RELEASE_TAG
fi
if [ -z "${MELACS_RELEASE_SHA:-}" ] && [ -f "$HERE/VERSION" ]; then
  MELACS_RELEASE_SHA=$(awk 'NR==2 { gsub(/[[:space:]]/, ""); print; exit }' "$HERE/VERSION")
  export MELACS_RELEASE_SHA
fi

exec sh "$HERE/install-box.sh"
