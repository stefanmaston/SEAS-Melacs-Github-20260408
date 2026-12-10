# Outage on the Rock 5B: what we know and how we test

Last updated 2026-12-07. The home box is 192.168.50.60, `http://melacs.local/`.

## Current state: the voltage test is running

We are testing whether the stops happen because the processor gets too little voltage for its frequency.
The test started on 2026-12-07 at about 01:00 (Swedish time) after the box was rebooted at 00:56 (23:56 UTC).

Setting (in `/boot/dietpi.txt`, DietPi's own configuration, written by `pin-kernel.sh`):

```
CONFIG_CPU_GOVERNOR=schedutil
CONFIG_CPU_MAX_FREQ=1008
CONFIG_CPU_MIN_FREQ=408
```

Every frequency from 408 to 1008 MHz has the same voltage, 675 mV, in the kernel tables for both the little cores and the big cores. Frequency follows the load, but no regulator has to change voltage. The kernel's temperature protection still applies (throttling from 75 and 85 °C, shutdown at 115 °C). The box showed 37 °C.

Backup of the previous file on the box: `/boot/dietpi.txt.melacs-before-cpu`.

### Pass

The box runs for at least seven days without systemd, Node, Docker or Cockpit crashing, without the guard restarting `melacs-dashboard`, and without errors of the kind "bad marshal data", `SyntaxError` in an unchanged file, or SEGV.

### Check (log in as root, password seas)

```
uptime
uname -r                      # 6.1.172-vendor-rk35xx
for p in /sys/devices/system/cpu/cpufreq/policy*; do echo $p $(cat $p/scaling_cur_freq) $(cat $p/scaling_min_freq) $(cat $p/scaling_max_freq) $(cat $p/scaling_governor); done
for r in /sys/class/regulator/regulator.*; do n=$(cat $r/name); case $n in *cpu*) echo $n $(cat $r/microvolts);; esac; done
ps -eo pid,stat,wchan:22,args | awk '$2 ~ /D/'     # no processes in D
journalctl -b -p err --no-pager | tail -n 30
journalctl -b | grep -E 'Caught <SEGV>|segfault|bad marshal|Freezing'
dmesg | grep -i -E 'segfault|Oops|BUG:'
tail -n 10 /var/lib/melacs/guard.log                # new lines "port 80 svarar inte" are a stop
systemctl show melacs-dashboard melacs-modbus-proxy -p NRestarts
ls -l /core                                         # a new core dump means systemd crashed
```

Do not use `ss`. It can hang. Do not use `systemctl daemon-reexec`.

### If the test fails

1. Save `journalctl -b`, `dmesg` and `/core` before rebooting.
2. Then suspect the hardware: run `memtester` against RAM (install it only for the test) and check the SD card (`dmesg | grep mmc1`, swap the card and compare).
3. Do not go back to schedutil across the whole span 408–2400 MHz.

## What happened from 2026-12-06 to 07

- 23:02:39 UTC: systemd (PID 1) received SIGSEGV and froze ("Freezing execution"). The page had already disappeared. Ping worked, HTTP did not. `systemctl` answered "Failed to connect to system scope bus". Journald complained about WATCHDOG.
- The box was rebooted with SysRq (`echo s`, `echo u`, `echo b` to `/proc/sysrq-trigger`). That is the only way when PID 1 is frozen.
- The memory dump `/core` (5.3 MB, 23:02) shows SEGV with `si_code` 1 (SEGV_MAPERR) and the address `0xaaaad147cb20`. It lies about 6 MB below systemd's heap, so it is a bad pointer. It was not a null pointer.
- Systemd 257.13-1~deb13u1 was unchanged on disk (`dpkg -V` clean after the reboot).

### Why we suspect the voltage

- The big cores were at 1608 MHz while `vdd_cpu_big0_s0` showed 675 mV. The table requires 762 to 850 mV for 1608 MHz.
- The thread `sugov:6` (the frequency changer for cores 6 and 7) sat in state D in `rk3x_i2c_xfer_common`, stuck in an I2C call to the regulator.
- The same evening and the days before: `discover.mjs` was read wrong (the checksum changed after `drop_caches`), `modbus.mjs` got `cobsD frame`, broken `.pyc` files ("bad marshal data"), `cockpit-session` SEGV, `tar` SEGV, and wrong checksums in `dpkg -V` that corrected themselves after `sync; echo 3 > /proc/sys/vm/drop_caches`. The disk was intact every time.
- It happened both on kernel 6.18.60 and on the vendor kernel 6.1.172. Changing the kernel was therefore not enough.

This is a suspicion. The alternatives are a real fault in systemd, a memory fault in DDR, or a read error on the SD card.

## Other facts that still apply

- There is no active hardware watchdog on the box: `/dev/watchdog` is missing, the node `watchdog@feaf0000` is `disabled` in the device tree, and `softdog` is not compiled in. `RuntimeWatchdogSec=60s` in `/etc/systemd/system.conf.d/melacs-watchdog.conf` therefore does nothing. If systemd freezes, the box does not reboot itself, and the guard (which is run by systemd) cannot help. Extra protection would require a change in the boot path or a supervisor outside systemd (runit or s6). None of that is built.
- The guard restarts only `melacs-net`, `melacs-modbus-proxy`, `melacs-dashboard` and `melacs-discover.timer`. It does not touch Docker, Cockpit, Avahi, Samba or RustDesk.
- The vendor kernel 6.1.172 is held with `apt-mark hold`. U-Boot has not been reflashed. Do not change the kernel again unless someone says so.
- Discovery (`melacs-discover-scan`) now pings only 192.168.1.160 on the board link instead of all 254 addresses. It also writes which step failed if it exits with status 1. Before that change it failed three times after the reboot with no explanation.
- These kernel messages at boot are harmless: ttyS2 waits 70 s, Bluetooth BCM timeout, PCIe link fail, RKNPU.

## Datalogger and clock

- The download (the buttons Ladda ned datafil and Hämta CSV) reads `/var/lib/melacs/datalogger/MELACS.CSV` on the Rock 5B. Each new row is appended every `log_period_s` seconds (default 6). No code deletes rows. The file is opened only for append and is not touched by setting the clock. The same timestamp is not written twice. `MELACS_DATALOGGER` can point at another file.
- The in-memory list `plant.rows()` (at most 1,500 rows) is used only for the table and the chart.
- Earlier the in-memory list was downloaded. It dropped older rows and was stamped with the board clock. The file was therefore short and had the wrong date.
- What was already on the Melacs7's own SD card (`MELACS.CSV`, `MELACS.BAK`) is not included in the Rock's file. We do not read the board's file there.
- The button Ställ efter den här datorn (Reglage, Klocka och datum) writes the computer's time to the board once: holding 209 = 0, then holding 202–209 = year, month, day, hour, minute, second, weekday, 1.
- The clock chip keeps time on the supercap. Year 2000 on the page was the program's fallback clock (start 2000-01-01), not an empty chip. The old Melacs code reads eight bytes and the year as two digits. The new code also read address 0x13 as the century and wrote 0x20 there, and when that did not match the chip's time was discarded. The source in `pic32_io.c` is corrected (the year is the two digits plus 2000, nothing is written to 0x13). The board still runs the old firmware until it is programmed again. Then the chip's time is used.
- At a test on 2026-12-06 the board reported `sd_ok` 0, `logger_ok` 0 and error code 3 (SD and RTC). Look at that when the board is programmed again.

## What to do at a stop

1. `ping 192.168.50.60`. If it does not answer at all, the box is down. Ask for a power cycle.
2. If ping answers but the page does not: log in over SSH. If `systemctl is-active melacs-dashboard` works, restart only that service.
3. If `systemctl` answers "Failed to connect to system scope bus", systemd is frozen. Save `/core` and the journal, and reboot with SysRq (`echo 1 > /proc/sys/kernel/sysrq; echo s > /proc/sysrq-trigger; sleep 3; echo u > /proc/sysrq-trigger; sleep 2; echo b > /proc/sysrq-trigger`).
4. A program that crashes in a strange way: compare `md5sum` before and after `sync; echo 3 > /proc/sys/vm/drop_caches`. If they differ, it is a memory error and not a broken file. Do not replace files from Debian, do not delete `.pyc`, and do not run `compileall -f`.

The Melacs7 (PIC32) continues with I/O, the clock and the datalogger when the Rock 5B hangs. The page, Cockpit, OpenPLC in Docker and the Modbus link follow the box.
