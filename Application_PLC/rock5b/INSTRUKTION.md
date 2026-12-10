# Melacs SEAS PLC — instruktion

DietPi är operativsystemet på Rock 5B. Melacs är programmen som läggs ovanpå efter DietPi:s första start. Den här sidan är till för den som ska installera en låda och sedan hitta varje program.

Startadressen är densamma på varje plats:

```text
http://melacs.local/
```

Den adressen gäller på samma switch och samma VLAN som lådan. Installationen sätter inget fast nummer. När den är klar skriver den också ut den adress routern har gett lådan, till exempel `http://192.168.50.60/`. Det numret är platsens, inte systemets. Reservera det i routern om det ska ligga stilla.

Kortet Melacs7 är inte webbsidan. Det är alltid `192.168.1.160`.

Versionerna nedan är de som står i `versions.env` i den här grenen. Kommandot från GitHub hämtar den senast publicerade releasen, inte olåsta commits. Den 10 december 2026 är den publicerade releasen `v1.0.0`. En nyare gren följer med först när den är publicerad som release.

## Det som behövs

- Rock 5B med DietPi på SD-kortet.
- Nätverkskabel till en switch som sitter på en router. Routern ska dela ut adress med DHCP.
- Internet via den routern, första gången. DietPi hämtar sina egna uppdateringar, och Melacs hämtar Node, Docker, OpenPLC, FUXA och RustDesk.
- Melacs7 i samma switch och samma VLAN. Switchens klientisolering ska vara av. Kortet ska inte sitta bakom en egen router.
- En dator på samma nät, för att öppna sidan.
- Platsens nät får inte vara `192.168.1.0/24`. Det nätet tillhör kortet. Många hemmaroutrar använder just det. Byt då platsens LAN, till exempel till `192.168.50.0/24`, innan installationen körs.

En ensam låda heter `melacs`. Finns redan en låda med det namnet på samma nät, ge den nya ett platsnamn när den installeras. Två Melacs7 i samma switch krockar, eftersom båda är `192.168.1.160`. Ett kort per switch.

## 1. DietPi

Flasha DietPi för Rock 5B med Balena Etcher. Starta lådan med kabeln i switchen och gör klart första starten.

Första starten kör DietPi-Update. Den provar internet med `ping 9.9.9.9`. Står det `Network is unreachable` har lådan ingen väg ut. En switch utan router ger varken adress eller väg ut. Koppla switchen till en router med internet och välj **Retry**.

Logga in som `root`. På en ny DietPi är lösenordet `dietpi` tills det byts i första starten. När Melacs sedan installeras sätts `root` till `seas`, om det inte redan är gjort av en tidigare Melacs-installation.

## 2. Installera från GitHub

På lådan, som root, efter att DietPi svarar på nätet:

```bash
curl -fsSL https://raw.githubusercontent.com/stefanmaston/SEAS-Melacs-Github-20260408/main/Application_PLC/rock5b/melacs-install.sh | bash
```

Kommandot läser den senaste publicerade releasen, hämtar den till `/opt/melacs-src` och installerar. Samma kommando är uppdateringen. Är lådan redan på den releasen skrivs versionen ut och inget byggs om. På lådan heter uppdateringen också:

```bash
melacs-update
```

En andra låda på samma nät får ett platsnamn. Namnet får innehålla `a–z`, siffror och bindestreck:

```bash
curl -fsSL https://raw.githubusercontent.com/stefanmaston/SEAS-Melacs-Github-20260408/main/Application_PLC/rock5b/melacs-install.sh | MELACS_SITE=lillang bash
```

Den lådan heter sedan `melacs-lillang` och öppnas på `http://melacs-lillang.local/`.

Installationen tar en stund. Avslutas den med ett fel, rätta felet och kör samma kommando igen. Logg, lösenord, licens och OpenPLC-programmet ligger kvar vid en uppdatering.

Ett färdigt paket, utan att hämta från GitHub, installeras från katalogen `Application_PLC/rock5b`:

```bash
sh install-site.sh
sh install-site.sh lillang
```

`install-box.sh` kräver en release-tagg. Saknas den avbryter den och ber om `melacs-install.sh`.

## 3. Öppna sidan

På en dator i samma switch:

```text
http://melacs.local/
```

Med platsnamn, till exempel `http://melacs-lillang.local/`. Från ett annat nät, bakom en annan router, används adressen installationen skrev ut. Ingen port behöver öppnas i routern. Sidan fungerar när internet är nere, så länge datorn och lådan sitter på samma nät.

Logga in på sidan som `root` med lösenordet `seas`. Det är sidans administratör. Servicekontot heter `maston`. Dess lösenord skapas vid första starten och ligger i `/opt/melacs-dashboard/data/owner-password.txt`. Anläggnings-id ligger i `/opt/melacs-dashboard/data/plant-id`.

Menyn är Översikt, I/O boards, Scada, Reglage, Logger, Cockpit och PLC editor. Cockpit och PLC editor syns för administratör och service.

OpenPLC startar först när licenskoden från leveransen är inskriven under PLC editor. Koden kontrolleras på lådan och gäller utan kontakt med molnet. Den är inte inloggningslösenordet.

## 4. Programmen vid sidan om DietPi

Allt i tabellen startar vid strömmen. Versionen som faktiskt ligger på lådan står i `/etc/melacs/release`. Källträdet från GitHub ligger i `/opt/melacs-src`.

| Program | Version | Var det finns | Hur det nås |
|---|---|---|---|
| Webbsida | den installerade releasen | `/opt/melacs-dashboard`, tjänst `melacs-dashboard.service` | `http://melacs.local/` port 80 |
| Node.js | 22.23.5 | `/usr/bin/node` | kör webbsidan |
| Docker | DietPi-program 162 | tjänst `docker` | `docker ps` |
| OpenPLC Runtime | v4.3.2, bootloader v1.1.0 | containern `openplc-runtime` | `https://melacs.local:8443`, inget webbgränssnitt |
| FUXA | 1.3.5 | containern `melacs-fuxa` | fliken Scada. Själva processen lyssnar bara på `127.0.0.1:1881` |
| Modbus-proxy | | tjänst `melacs-modbus-proxy.service` | `127.0.0.1:1502` mot kortet `192.168.1.160` port 502, slav 1 |
| Kortlänk | | tjänst `melacs-net.service`, skript `/usr/local/sbin/melacs-plc-net` | `192.168.1.10/24` på gränssnittet `plc0` |
| Avahi | DietPi-program 152 | tjänst `avahi-daemon` | namnet `melacs.local` |
| Cockpit | Debian-paketet | socket `cockpit.socket` | fliken Cockpit, internt `/console` |
| RustDesk | 1.5.3 | tjänst `rustdesk.service` | klient mot `194.103.95.171:21116`, lösenord `seas` |
| Dataloggerkopia | | timer `melacs-datalogger-backup.timer` | klockan 00:10, se nedan |
| Vakt | | timer `melacs-guard.timer` | kontrollerar Melacs egna tjänster |
| Nätsökning | | timer `melacs-discover.timer` | söker utrustning på det lokala nätet |
| Kärna | `linux-image-vendor-rk35xx` | `pin-kernel.sh` | 6.1-linjen, se nedan |

Webbsidan talar med kortet genom proxyn. Öppna portar på lådan, förutom webben:

| Port | Vem | Var den lyssnar |
|---|---|---|
| 80 | webbsidan | alla adresser på lådan |
| 8443 | OpenPLC Runtime | lådans adress, HTTPS, inte en sida |
| 1881 | FUXA | bara `127.0.0.1` |
| 1502 | Modbus-proxy, OpenPLC:s väg till kortet | bara `127.0.0.1` |
| 1503 | manuell körning från sidan | bara `127.0.0.1` |
| 1504 | sidans styrning av manuellt läge | bara `127.0.0.1` |
| 9090 | Cockpit | bara `127.0.0.1`, sidan vidarebefordrar `/console` |

Kortet svarar på Modbus port 502. Proxyn håller den sessionen ensam. OpenPLC ska inte tala direkt med `192.168.1.160`.

`plc0` är en egen länk ovanpå `eth0` och bär bara kortnätet. Avahi publicerar inte `192.168.1.10`, så `melacs.local` pekar på platsens adress.

### Cockpit

Fliken Cockpit är lådans systemkonsol. Logga in där som `root` med `seas`. Sidan tar inte emot det lösenordet och skriver inte om det. Efter fem minuter utan aktivitet loggar Cockpit ut. DietPi döljer normalt inloggningstjänsten som Cockpit behöver. Installationen slår på den och släpper in `root`.

### OpenPLC Editor

Editorn är ett program på en dator, inte en sida i lådan. Öppna mappen `Application_PLC/sd_pack` i OpenPLC Editor 4. Välj OpenPLC Runtime v4 mot `melacs.local` port 8443. Användes ett platsnamn, peka på det namnet i stället. På lådan heter containern `openplc-runtime`. `openplc/prepare-runtime.sh` lägger Modbus-kartan i runtimens konfiguration så att klienten går via proxyn.

### FUXA

Processbilden är fliken Scada. Sidan tar emot `/fuxa` och skickar det till FUXA utan det prefixet. FUXA-bilden är `frangoteam/fuxa:1.3.5`. En container som redan heter `melacs-fuxa` startas om och byts inte ut.

### Datalogger

Varje låda kopierar loggen från de kort som står i `/etc/melacs/datalogger-cards`. Källan på kortet är `MELACS.BAK`, och om den saknas `MELACS.CSV`. Kopian görs en gång per dygn, klockan 00:10, till `/var/lib/melacs/Datalogger_backup/<kort>/`. Samma dygn skrivs inte om.

### Vakt och nätsökning

`melacs-guard.timer` tittar på `melacs-net`, `melacs-modbus-proxy`, `melacs-dashboard` och `melacs-discover.timer`. Den startar om en av dem högst en gång per halvtimme, och tömmer sidcachen först. Docker, Avahi, Cockpit, RustDesk och OpenPLC sköter sig själva.

`melacs-discover.timer` söker SEAS-utrustning. På kortlänken pingas bara `192.168.1.160`. Vilka andra adresser som får sökas står i `/etc/melacs/discover.allow`.

### RustDesk

RustDesk är fjärrhjälp. Lådan är klient och ringer själv ut till `194.103.95.171` port 21116. Ingen port behöver öppnas mot lådan. Lösenordet i klienten är `seas`. ID-servern, reläet och nyckeln står i `RustDesk.md`. Installationen gör en vanlig plats till klient. Den gör den inte till RustDesk-server.

### Kärna och frekvens

Rock 5B ska köra kärnan 6.1, paketet `linux-image-vendor-rk35xx`. Det är den linje Radxa använder i sin avbild. Grenarna `current` och `edge`, bland annat 6.18, installeras inte. Varje installation och varje uppdatering kör `pin-kernel.sh`. Spärren ligger kvar, så en senare `apt-get`- eller `dietpi-update` kan inte byta in en testkärna. Första gången spärren läggs in ska lådan startas om en gång. Därefter ligger den kvar på 6.1.

`pin-kernel.sh` låter processorn byta frekvens efter last, med governorn `schedutil`, mellan 408 och 1008 MHz. Inställningen ligger i `/boot/dietpi.txt` (`CONFIG_CPU_GOVERNOR`, `CONFIG_CPU_MAX_FREQ`, `CONFIG_CPU_MIN_FREQ`) och gäller från nästa start. Installationen startar inte om för den skull. Kärnans temperaturskydd gäller som vanligt.

DietPi själv uppdateras med `dietpi-update`. Den uppdateringen kan inte lägga in `current`- eller `edge`-kärnan så länge spärren finns.

## 5. Hitta dem på lådan

```bash
cat /etc/melacs/release
systemctl is-active melacs-dashboard melacs-modbus-proxy melacs-net avahi-daemon cockpit.socket rustdesk docker
systemctl list-timers melacs-guard.timer melacs-discover.timer melacs-datalogger-backup.timer
docker ps
node -v
uname -r
```

Webbsidans filer ligger i `/opt/melacs-dashboard` (`dist/`, `server/`). Tjänsterna ligger i `/etc/systemd/system/melacs-*.service` och `melacs-*.timer`. Platsnamnet ligger i `/etc/melacs/hostname`.

## 6. När något stannar

**DietPi-Update säger att nätet inte går att nå.** Lådan har ingen väg till internet. Koppla switchen till en router som delar ut adresser och har internet, och välj Retry.

**Installationen säger att platsens nät krockar med Melacs7.** `eth0` har en adress i `192.168.1.0/24`. Byt LAN i routern och kör installationen igen.

**`melacs.local` öppnas inte.** Använd adressen installationen skrev ut. Datorn ska sitta i samma switch som lådan. En andra låda med samma namn på samma nät gör namnet tvetydigt. Ge den ena ett platsnamn.

**Melacs7 syns inte.** Kortet och Rocken ska sitta i samma switch, samma VLAN, utan klientisolering. Kortet är `192.168.1.160`. Rockens sida mot kortet är `192.168.1.10` på `plc0`.

**Cockpit säger fel lösenord.** Använd `root` och `seas` i fliken Cockpit. Sidans inloggning är en annan dialog, med samma `root` och `seas` för administratören.

**Sidan svarar inte efter installationen.** `systemctl is-active melacs-dashboard`. Är tjänsten inactive, starta bara den: `systemctl restart melacs-dashboard`. DietPi:s egen webbserver stängs av installationen om den tar port 80.

**OpenPLC startar inte från sidan.** Licenskoden från leveransen ska vara inskriven under PLC editor.
