#!/bin/sh
# Kontrollerar platsnamn och nätkoll utan att röra en låda.
set -eu
HERE=$(CDPATH= cd -- "$(dirname "$0")" && pwd)
# shellcheck disable=SC1091
. "$HERE/site-net.sh"

fail=0
ok() {
  if "$@"; then
    return 0
  fi
  echo "FAIL $*" >&2
  fail=1
}
no() {
  if "$@"; then
    echo "FAIL not $*" >&2
    fail=1
  fi
}
eq() {
  got=$1
  want=$2
  if [ "$got" = "$want" ]; then
    return 0
  fi
  echo "FAIL got '$got' want '$want'" >&2
  fail=1
}

ok melacs_cidr_overlaps_card 192.168.1.50 24
ok melacs_cidr_overlaps_card 192.168.1.1 24
ok melacs_cidr_overlaps_card 192.168.0.1 16
no melacs_cidr_overlaps_card 192.168.50.60 24
no melacs_cidr_overlaps_card 192.168.68.61 24
no melacs_cidr_overlaps_card 10.0.0.5 24
no melacs_cidr_overlaps_card 172.16.0.1 12
no melacs_cidr_overlaps_card 192.168.2.1 24

MELACS_SITE=
eq "$(melacs_site_label)" melacs
MELACS_SITE=lillang
eq "$(melacs_site_label)" melacs-lillang
MELACS_SITE=melacs-kontor
eq "$(melacs_site_label)" melacs-kontor
MELACS_SITE=Melacs
eq "$(melacs_site_label)" melacs
if MELACS_SITE=lilläng melacs_site_label >/dev/null 2>&1; then
  echo "FAIL lilläng should be rejected" >&2
  fail=1
fi

if [ "$fail" -ne 0 ]; then
  exit 1
fi
echo "site-net ok"
