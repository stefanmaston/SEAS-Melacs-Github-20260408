#!/bin/sh
# Rock 5B ska köra Radxas stabila kärnlinje 6.1 (Armbian vendor).
# current och edge, som 6.18, installeras inte. De har låst minnet på den här korttypen.
set -eu

IMAGE=${KERNEL_IMAGE:-linux-image-vendor-rk35xx}

if [ "$(id -u)" -ne 0 ]; then
  echo "Kör pin-kernel.sh som root." >&2
  exit 1
fi
if [ "$(uname -m)" != "aarch64" ] || [ ! -f /boot/dietpiEnv.txt ]; then
  echo "Ingen DietPi på Rock 5B. Kärnan lämnas."
  exit 0
fi

# Processorn får anpassa frekvensen efter last, men bara mellan 408 och 1008 MHz. Alla
# frekvenser i det spannet har samma spänning (675 mV) i Rock 5B:s tabeller, så ingen
# regulator behöver byta spänning. Ett hängande spänningsbyte över I2C gav för låg spänning
# för frekvensen: minnet lästes fel, program kraschade och systemd frös. Temperaturskyddet
# i kärnan gäller som vanligt. Via DietPis egen inställning, gäller från nästa start.
dietpi_set() {
  key=$1
  value=$2
  if grep -q "^${key}=" /boot/dietpi.txt; then
    sed -i "s/^${key}=.*/${key}=${value}/" /boot/dietpi.txt
  else
    printf '%s=%s\n' "$key" "$value" >> /boot/dietpi.txt
  fi
}
if [ -f /boot/dietpi.txt ] && [ -d /sys/devices/system/cpu/cpufreq ]; then
  dietpi_set CONFIG_CPU_GOVERNOR schedutil
  dietpi_set CONFIG_CPU_MAX_FREQ 1008
  dietpi_set CONFIG_CPU_MIN_FREQ 408
fi

cat > /etc/apt/preferences.d/melacs-kernel << 'EOF'
# Melacs är ett PLC-system. Bara vendor-kärnan 6.1 får installeras.
Package: linux-image-current-* linux-image-edge-* linux-headers-current-* linux-headers-edge-* linux-dtb-current-* linux-dtb-edge-* linux-libc-dev-current-* linux-libc-dev-edge-* linux-u-boot-*-edge
Pin: version *
Pin-Priority: -1
EOF

export DEBIAN_FRONTEND=noninteractive
apt-get update -qq
apt-get install -y "$IMAGE"
apt-mark hold "$IMAGE" >/dev/null
if dpkg -s linux-image-current-rockchip64 >/dev/null 2>&1; then
  apt-mark hold linux-image-current-rockchip64 >/dev/null || true
fi

vendor=$(ls -1 /boot/vmlinuz-*-vendor-rk35xx 2>/dev/null | sort | tail -n 1 || true)
if [ -z "$vendor" ]; then
  echo "Vendor-kärnan kom inte på plats." >&2
  exit 1
fi
ver=${vendor#/boot/vmlinuz-}
if [ ! -f "/boot/dtb-$ver/rockchip/rk3588-rock-5b.dtb" ]; then
  echo "Enhetsträdet för Rock 5B saknas i /boot/dtb-$ver." >&2
  exit 1
fi
if [ ! -f "/boot/initrd.img-$ver" ]; then
  echo "initrd saknas för $ver." >&2
  exit 1
fi

ln -sfn "vmlinuz-$ver" /boot/Image
ln -sfn "initrd.img-$ver" /boot/initrd.img
ln -sfn "dtb-$ver" /boot/dtb
sed -i 's/^consoleargs=.*/consoleargs=console=ttyS2,1500000 console=ttyFIQ0,1500000 console=tty1/' /boot/dietpiEnv.txt

mkdir -p /etc/kernel/postinst.d
cat > /etc/kernel/postinst.d/zz-melacs-vendor << 'EOF'
#!/bin/sh
set -eu
vendor=$(ls -1 /boot/vmlinuz-*-vendor-rk35xx 2>/dev/null | sort | tail -n 1 || true)
[ -n "$vendor" ] || exit 0
ver=${vendor#/boot/vmlinuz-}
[ -f "/boot/dtb-$ver/rockchip/rk3588-rock-5b.dtb" ] || exit 0
[ -f "/boot/initrd.img-$ver" ] || exit 0
ln -sfn "vmlinuz-$ver" /boot/Image
ln -sfn "initrd.img-$ver" /boot/initrd.img
ln -sfn "dtb-$ver" /boot/dtb
EOF
chmod 755 /etc/kernel/postinst.d/zz-melacs-vendor

echo "Startkärnan är $ver. Den gamla 6.18-kärnan ligger kvar på kortet tills den nya har startat."
