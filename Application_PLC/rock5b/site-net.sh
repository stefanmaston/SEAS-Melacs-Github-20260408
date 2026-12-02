# Platsens namn och kontroll mot Melacs7-nätet 192.168.1.0/24.
# Anropas från install-site.sh och install.sh. Sätter inget set -e själv.

melacs_site_label() {
  raw=${MELACS_SITE:-}
  label=$(printf '%s' "$raw" | tr '[:upper:]' '[:lower:]' | tr -d '[:space:]')
  if [ -z "$label" ] || [ "$label" = "melacs" ]; then
    printf '%s\n' melacs
    return 0
  fi
  case $label in
    melacs-*) name=$label ;;
    *) name=melacs-$label ;;
  esac
  case $name in
    [a-z]*) ;;
    *)
      echo "Platsnamnet ska börja med en bokstav: $raw" >&2
      return 1
      ;;
  esac
  case $name in
    *[!a-z0-9-]*)
      echo "Platsnamnet får bara innehålla bokstäver a–z, siffror och bindestreck: $raw" >&2
      return 1
      ;;
  esac
  case $name in
    *-)
      echo "Platsnamnet får inte sluta med bindestreck: $raw" >&2
      return 1
      ;;
  esac
  if [ "${#name}" -gt 63 ]; then
    echo "Platsnamnet är för långt." >&2
    return 1
  fi
  printf '%s\n' "$name"
}

melacs_ip_int() {
  old=$IFS
  IFS=.
  # shellcheck disable=SC2086
  set -- $1
  IFS=$old
  if [ "$#" -ne 4 ]; then
    return 1
  fi
  case $1$2$3$4 in
    *[!0-9]*) return 1 ;;
  esac
  printf '%s\n' $(( ($1 << 24) + ($2 << 16) + ($3 << 8) + $4 ))
}

melacs_mask() {
  bits=$1
  case $bits in
    *[!0-9]*) return 1 ;;
  esac
  if [ "$bits" -le 0 ]; then
    printf '%s\n' 0
    return 0
  fi
  if [ "$bits" -ge 32 ]; then
    printf '%s\n' 4294967295
    return 0
  fi
  printf '%s\n' $(( (4294967295 << (32 - bits)) & 4294967295 ))
}

# Avslutar med 0 när adressen och prefixet överlappar 192.168.1.0/24.
melacs_cidr_overlaps_card() {
  ip=$(melacs_ip_int "$1") || return 1
  mask=$(melacs_mask "$2") || return 1
  start=$(( ip & mask ))
  end=$(( start | (4294967295 ^ mask) ))
  card_start=$(( (192 << 24) + (168 << 16) + (1 << 8) ))
  card_end=$(( card_start + 255 ))
  if [ "$start" -le "$card_end" ] && [ "$card_start" -le "$end" ]; then
    return 0
  fi
  return 1
}

# Skriver ut den första platsadressen på eth0 som krockar. 192.168.1.10 är kortlänken.
melacs_site_clash() {
  if ! command -v ip >/dev/null 2>&1; then
    return 0
  fi
  ip -4 -o addr show dev eth0 2>/dev/null | while read -r _ _ _ cidr _; do
    addr=${cidr%%/*}
    prefix=${cidr#*/}
    if [ "$addr" = "192.168.1.10" ]; then
      continue
    fi
    if melacs_cidr_overlaps_card "$addr" "$prefix"; then
      printf '%s\n' "$cidr"
      break
    fi
  done
}

melacs_refuse_site_clash() {
  clash=$(melacs_site_clash | head -n 1)
  if [ -n "$clash" ]; then
    echo "Platsens nät på eth0 ($clash) krockar med Melacs7 på 192.168.1.160." >&2
    echo "Byt platsens LAN i routern, till exempel till 192.168.50.0/24, och kör installationen igen." >&2
    return 1
  fi
}
