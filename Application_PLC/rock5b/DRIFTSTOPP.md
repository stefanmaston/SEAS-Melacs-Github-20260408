# Driftstopp på Rock 5B: vad vi vet och hur vi testar

Senast uppdaterad 2026-12-07. Hemmalådan är 192.168.50.60, `http://melacs.local/`.

## Läge just nu: spänningstestet pågår

Vi testar om stoppen beror på att processorn får för låg spänning för sin frekvens.
Testet startade 2026-12-07 ca 01:00 (svensk tid) efter att lådan startats om 00:56 (23:56 UTC).

Inställning (i `/boot/dietpi.txt`, DietPis egen konfiguration, sätts av `pin-kernel.sh`):

```
CONFIG_CPU_GOVERNOR=schedutil
CONFIG_CPU_MAX_FREQ=1008
CONFIG_CPU_MIN_FREQ=408
```

Alla frekvenser 408–1008 MHz har samma spänning, 675 mV, i kärnans tabeller för både de små och de stora kärnorna. Frekvensen följer lasten, men ingen regulator behöver byta spänning. Temperaturskyddet i kärnan gäller som vanligt (strypning från 75 och 85 °C, avstängning 115 °C). Lådan visade 37 °C.

Säkerhetskopia av den gamla filen på lådan: `/boot/dietpi.txt.melacs-before-cpu`.

### Godkänt

Lådan går minst sju dygn utan att systemd, Node, Docker eller Cockpit kraschar, utan omstart av `melacs-dashboard` av vakten, och utan fel av typen "bad marshal data", `SyntaxError` i en oförändrad fil eller SEGV.

### Kontroll (logga in som root, lösenord seas)

```
uptime
uname -r                      # 6.1.172-vendor-rk35xx
for p in /sys/devices/system/cpu/cpufreq/policy*; do echo $p $(cat $p/scaling_cur_freq) $(cat $p/scaling_min_freq) $(cat $p/scaling_max_freq) $(cat $p/scaling_governor); done
for r in /sys/class/regulator/regulator.*; do n=$(cat $r/name); case $n in *cpu*) echo $n $(cat $r/microvolts);; esac; done
ps -eo pid,stat,wchan:22,args | awk '$2 ~ /D/'     # inga processer i D
journalctl -b -p err --no-pager | tail -n 30
journalctl -b | grep -E 'Caught <SEGV>|segfault|bad marshal|Freezing'
dmesg | grep -i -E 'segfault|Oops|BUG:'
tail -n 10 /var/lib/melacs/guard.log                # nya rader "port 80 svarar inte" är stopp
systemctl show melacs-dashboard melacs-modbus-proxy -p NRestarts
ls -l /core                                         # ny kärndump betyder att systemd kraschade
```

Använd inte `ss`. Det kan hänga. Använd inte `systemctl daemon-reexec`.

### Faller testet

1. Spara `journalctl -b`, `dmesg` och `/core` innan du startar om.
2. Misstänk då hårdvaran: kör `memtester` mot RAM-minnet (installeras bara för testet) och kontrollera SD-kortet (`dmesg | grep mmc1`, byt kort och jämför).
3. Gå inte tillbaka till schedutil över hela spannet 408–2400 MHz.

## Vad som hände 2026-12-06 till 07

- 23:02:39 UTC: systemd (PID 1) fick SIGSEGV och frös ("Freezing execution"). Sidan hade då redan försvunnit. Ping gick, HTTP gick inte. `systemctl` svarade "Failed to connect to system scope bus". Journald klagade på WATCHDOG.
- Lådan startades om med SysRq (`echo s`, `echo u`, `echo b` till `/proc/sysrq-trigger`). Det är enda sättet när PID 1 är fryst.
- Minnesdumpen `/core` (5,3 MB, 23:02) visar SEGV med `si_code` 1 (SEGV_MAPERR) och adressen `0xaaaad147cb20`. Den ligger ca 6 MB under systemds heap, alltså en felaktig pekare. Det var ingen tom pekare.
- Systemd 257.13-1~deb13u1 var oförändrat på disk (`dpkg -V` rent efter omstarten).

### Varför vi misstänker spänningen

- Stora kärnor stod på 1608 MHz medan `vdd_cpu_big0_s0` visade 675 mV. Tabellen kräver 762 till 850 mV för 1608 MHz.
- Tråden `sugov:6` (frekvensbytaren för kärnorna 6 och 7) satt i tillstånd D i `rk3x_i2c_xfer_common`, alltså fast i ett I2C-anrop mot regulatorn.
- Samma kväll och dagarna innan: `discover.mjs` lästes fel (summan ändrades efter `drop_caches`), `modbus.mjs` fick `cobsD frame`, trasiga `.pyc` ("bad marshal data"), `cockpit-session` SEGV, `tar` SEGV, och fel summor i `dpkg -V` som rättade sig efter `sync; echo 3 > /proc/sys/vm/drop_caches`. Disken var hel varje gång.
- Det hände både på kärnan 6.18.60 och på vendor-kärnan 6.1.172. Kärnbytet räckte alltså inte.

Detta är en misstanke. Alternativen är ett riktigt fel i systemd, minnesfel i DDR eller läsfel på SD-kortet.

## Annat som gäller

- Det finns ingen aktiv hårdvaru-watchdog på lådan: `/dev/watchdog` saknas, noden `watchdog@feaf0000` är `disabled` i enhetsträdet och `softdog` är inte kompilerad. `RuntimeWatchdogSec=60s` i `/etc/systemd/system.conf.d/melacs-watchdog.conf` gör därför ingenting. Fryser systemd startar lådan inte om själv, och vakten (som körs av systemd) kan inte hjälpa. Ett extra skydd kräver ändring i uppstarten eller en övervakare utanför systemd (runit eller s6). Inget av det är byggt.
- Vakten startar bara om `melacs-net`, `melacs-modbus-proxy`, `melacs-dashboard` och `melacs-discover.timer`. Den rör inte Docker, Cockpit, Avahi, Samba eller RustDesk.
- Vendor-kärnan 6.1.172 är låst med `apt-mark hold`. U-Boot är inte omflashad. Ändra inte kärnan igen utan att någon säger till.
- Upptäckten (`melacs-discover-scan`) pingar nu bara 192.168.1.160 på kortlänken i stället för alla 254 adresser. Den skriver också vilket steg som föll om den slutar med status 1. Före ändringen föll den tre gånger efter omstarten utan förklaring.
- Dessa kärnmeddelanden vid start är ofarliga: ttyS2 väntar 70 s, Bluetooth BCM timeout, PCIe link fail, RKNPU.

## Datalogger och klocka

- Hämtningen (knapparna Ladda ned datafil och Hämta CSV) läser `/var/lib/melacs/datalogger/MELACS.CSV` på Rock 5B. Varje ny rad läggs sist var `log_period_s` sekund (förval 6). Ingen kod tar bort rader. Filen öppnas bara för tillägg och rörs inte av klockställning. Samma tidsstämpel skrivs inte två gånger. `MELACS_DATALOGGER` kan peka på en annan fil.
- Minneslistan `plant.rows()` (högst 1 500 rader) används bara för tabellen och diagrammet.
- Tidigare hämtades minneslistan. Den slängde äldre rader och stämplades med kortets klocka. Därför blev filen kort och fick fel datum.
- Det som redan låg på Melacs7:s eget SD-kort (`MELACS.CSV`, `MELACS.BAK`) kommer inte med i Rocks fil. Där läser vi inte kortets fil.
- Knappen Ställ efter den här datorn (Reglage, Klocka och datum) skriver datorns tid till kortet en gång: holding 209 = 0, sedan holding 202–209 = år, månad, dag, timme, minut, sekund, veckodag, 1.
- Klockkretsen behåller tiden på supercapen. År 2000 på sidan var programmets reservklocka (start 2000-01-01), inte en tömd krets. Den gamla Melacs-koden läser åtta byte och året som två siffror. Nya koden läste dessutom adress 0x13 som sekel och skrev dit 0x20, och när det inte stämde slängdes kretsens tid. Källkoden i `pic32_io.c` är rättad (året är de två siffrorna plus 2000, inget skrivs till 0x13). Kortet kör fortfarande den gamla firmwaren tills det programmeras om. Då används kretsens tid.
- Vid test 2026-12-06 meldade kortet `sd_ok` 0, `logger_ok` 0 och felkod 3 (SD och RTC). Undersök det när kortet programmeras om.

## Så gör vi vid ett stopp

1. `ping 192.168.50.60`. Svarar den inte alls är lådan nere. Be om strömcykel.
2. Svarar ping men inte sidan: logga in över SSH. Fungerar `systemctl is-active melacs-dashboard`, starta om bara den tjänsten.
3. Svarar `systemctl` med "Failed to connect to system scope bus", då är systemd fryst. Spara `/core` och journalen, och starta om med SysRq (`echo 1 > /proc/sys/kernel/sysrq; echo s > /proc/sysrq-trigger; sleep 3; echo u > /proc/sysrq-trigger; sleep 2; echo b > /proc/sysrq-trigger`).
4. Ett program som kraschar konstigt: jämför `md5sum` före och efter `sync; echo 3 > /proc/sys/vm/drop_caches`. Skiljer de sig är det ett minnesfel och inte en trasig fil. Ersätt inte filer från Debian, ta inte bort `.pyc` och kör inte `compileall -f`.

Melacs7 (PIC32) fortsätter med I/O, klocka och datalogger när Rock 5B hänger. Sidan, Cockpit, OpenPLC i Docker och Modbus-länken följer lådan.
