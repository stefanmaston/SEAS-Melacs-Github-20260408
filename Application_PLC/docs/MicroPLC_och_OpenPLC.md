# MicroPLC i Melacs7 och OpenPLC på DietPi

Det finns två PLC:er i systemet. Den ena sitter i kortet och den andra på Rock 5B. De löser olika problem och kan köras tillsammans.

## 1. Översikt

```
 Webbläsare ── melacs.local ──► Dashboard (Node, port 80)
                                    │
 OpenPLC Runtime v4 (Docker)        │ Modbus
   kör ditt ST-program              ▼
   Modbus-klient ───────► melacs-modbus-proxy ◄── manuell körning (HTTP 1504)
        127.0.0.1:1502       │  1502 OpenPLC  1503 dashboard
                             │  en enda session mot kortet
                             ▼
                      Melacs7, PIC32 (192.168.1.160:502)
                      ┌──────────────────────────────────────┐
                      │ fast_ctrl  (1 kHz, avbrott)          │
                      │ skyddsbild (spärrar)                 │
                      │ lokal bild MELACS.LOC (10 ms-svep)   │
                      │ kommandobild från OpenPLC            │
                      │ säkra utgångar                       │
                      └──────────────────────────────────────┘
```

Kortet är den som styr utgångarna. OpenPLC och dashboarden skickar bara kommandon till det.

## 2. MicroPLC i Melacs7

MicroPLC är den lilla PLC som sitter i PIC32. Den kör utan Rock och utan nätverk, och den startar direkt när kortet får ström. Den består av tre skikt som skiljer sig i hastighet och uppgift.

| Skikt | Vad det gör | Hur det laddas |
|---|---|---|
| `fast_ctrl` | Avbrott 1 kHz. Förreglingar på H-bryggorna och två PID-regulatorer. | Inställningar i holding 300–329 |
| Skyddsbild | Spärrar utgångar (`MELACS_INHIBIT_*`). Kan aldrig sätta något, bara släppa eller spärra. | Ligger i RAM. Laddas via holding 360–381 |
| Lokal bild | Egen styrlogik som äger vissa utgångar. Ett svep är 10 ms. | SD-kortet (`MELACS.LOC`) eller via Modbus holding 400–422 |

### Vad som händer varje svep

1. Kortet tar kommandobilden som OpenPLC senast skrev. Slutar OpenPLC skriva släpps den efter 50 svep.
2. Den lokala bilden skriver över de utgångar den äger.
3. Skyddsbilden spärrar det som den vill spärra. Den får sista ordet.
4. Är `safe_mode` (holding 200) satt, eller finns varken färsk kommandobild eller lokal bild, går utgångarna till sina säkra värden.

En utgång som en lokal bild äger kan alltså inte ändras av OpenPLC. Det är poängen: reglerna i kortet gäller även när Rocken har hängt sig.

### Vad språket klarar

Den lokala bilden är avsiktligt liten. En bild får vara högst 1024 byte och 256 steg.

- Booleska uttryck: `NOT`, `AND`, `OR`, `XOR`
- Jämförelser mellan ord: `=`, `<>`, `<`, `>`, `<=`, `>=`
- `TON`, `R_TRIG`, `F_TRIG` (högst 16 tidtagare och 16 flanker)
- Lokala variabler som minne (högst 32)
- Inga `IF`, `CASE`, `FOR`, ingen aritmetik och inga flyttal

Ingångar som går att läsa i en lokal bild: `%IX0.0`–`%IX0.3` och `%IW0`–`%IW7`, `%IW10`–`%IW15`. En skyddsbild kan bara läsa `%IX0.0`–`%IX0.3` och `%IW10`–`%IW15`. Utgångar som en lokal bild kan äga: `%QX0.x` (DIO4–DIO7), `%QX4.x` (SIP0–SIP7) och `%QX5.x` (H-bryggornas DIS/ALI/BLI).

Behöver du matte, flyttal eller `IF`, lägg den delen i OpenPLC. Lägg det som måste fungera utan Rocken i den lokala bilden.

### Så här kompilerar och laddar du

Källfilen är en vanlig `.st`-fil med markeringen `(* @MELACS LOCAL *)` på första raden. Alla sådana filer under `pous/` i projektet kompileras ihop.

```
python3 tools/compile_local.py sd_pack -o MELACS.LOC     # bygg filen
python3 tools/compile_local.py sd_pack --upload 192.168.1.160 502   # ladda i RAM
python3 tools/compile_protect.py sd_pack --upload 192.168.1.160 502   # skyddsbild, i RAM
python3 tools/test_examples.py                          # prova att alla exempel kompilerar
```

Lägg `MELACS.LOC` i roten på SD-kortet, så läser kortet den vid start. Via Modbus sparar du den med `loc_ctrl = 4` (holding 400). Skriptet `05_ladda_lokal_bild.py` nedan gör båda stegen. Status finns i `loc_loaded` och `loc_running` (discrete 12–13) samt input 370–374.

Filformatet är en header `MPL1` med version, längd och CRC32, sedan en lista med opkoder. En termostat blir 39 byte.

## 3. OpenPLC Runtime på DietPi

OpenPLC Runtime v4 körs i Docker på Rock 5B. Det är en vanlig, hel PLC med alla IEC 61131-3-språk. Den går i en egen cykel och är beroende av att Rocken och nätverket lever.

- Programmet skrivs och kompileras i OpenPLC Editor 4 på datorn och laddas upp till `melacs.local:8443`.
- Runtime är Modbus-klient och läser och skriver kortets register var 100:e ms. Mappningen står i `rock5b/openplc/modbus_master.json` och följer `shared/register_map.json`.
- Den pratar inte direkt med kortet. Den går genom `melacs-modbus-proxy` på `127.0.0.1:1502`, som ensam håller sessionen mot kortet. Dashboarden använder port 1503.
- Manuell körning (listan på Reglage-fliken) gör att proxyn kastar OpenPLC:s skrivningar. Dashboardens knappar går fram. Då kan du provköra reläer utan att programmet skriver över dem.

Adresser i ST (de viktigaste):

| IEC | Modbus | Betydelse |
|---|---|---|
| `%IX0.0`–`%IX0.3` | discrete 0–3 | DIO0–DIO3 in |
| `%IX1.0`–`%IX1.3` | discrete 8–11 | sd_ok, logger_ok, plc_loaded, plc_running |
| `%IW0`–`%IW7` | input 0–7 | AD0–AD7, 12 bit |
| `%IW10`–`%IW15` | input 10–15 | AI10–AI15 |
| `%IW20` | input 20 | error_code |
| `%QX0.0`–`%QX0.3` | coil 16–19 | DIO4–DIO7 ut |
| `%QX4.0`–`%QX4.7` | coil 32–39 | SIP0–SIP7. SIP0–3 är reläerna JP3, JP4, JP5, JP6. SIP4–7 är analoga JP7–JP10 |
| `%QX5.0`–`%QX5.5` | coil 40–45 | H1/H2 DIS, ALI, BLI |
| `%QW10`–`%QW13` | holding 110–113 | H-bryggornas nivåer (0–65535 är 0–100 procent) |
| `%MW0`–`%MW9` | holding 200–209 | safe_mode, loggperiod, RTC |

`h1_dis` och `h2_dis` ska vara TRUE så länge bryggorna ska vara av. Alla exempel nedan sätter dem så.

## 4. Vilken ska jag använda?

| Behov | Välj |
|---|---|
| Måste gå utan Rocken eller nätet (termostat, nivåvakt, larm) | Lokal bild |
| Måste spärra något vid fel | Skyddsbild |
| Matte, flyttal, tidkanaler, sekvenser, receptur | OpenPLC |
| Prova eller rattas för hand | Manuell körning på melacs.local |
| Egna skript, loggning, kopplingar mot annat | Python mot Modbus |

Vill du blanda: låt den lokala bilden äga det som är kritiskt och låt OpenPLC styra resten. OpenPLC kan läsa ingångarna men får inte skriva de utgångar som bilden äger.

## 5. Exempel: lokal bild (MicroPLC)

Alla sex filerna kompileras av `tools/test_examples.py`. De ligger i `docs/exempel/micro/`.

### 01_termostat.st

Värmen slår på under 20 grader och av över 22. Jämförelserna görs på råvärdet, eftersom den lokala bilden bara räknar heltal.
```pascal
(* @MELACS LOCAL *)
(* Termostat med hysteres. LM35 på AD0 ger 10 mV per grad.
   Råvärde = grader x 10 / 3300 x 4096, alltså 20 grader = 248 och 22 grader = 273.
   Värme på under 20, av över 22. Reläet är SIP1 (JP4, LED2). *)
PROGRAM termostat
  VAR
    ad0 AT %IW0 : WORD;
    sip1 AT %QX4.1 : BOOL;
    heat : BOOL;
  END_VAR
  heat := (ad0 < 248) OR (heat AND (ad0 < 273));
  sip1 := heat;
END_PROGRAM
```

### 02_blinker.st

Två tidtagare som släpper efter varandra. `state` är ett lokalt minne som inte syns utanför bilden.
```pascal
(* @MELACS LOCAL *)
(* Blinkar DIO4 en halv sekund på och en halv sekund av. Ett svep är 10 ms,
   så T#500ms blir 50 svep. Två tidtagare växlar läget. *)
PROGRAM blinker
  VAR
    dio4 AT %QX0.0 : BOOL;
    ton_on : TON;
    ton_off : TON;
    state : BOOL;
  END_VAR
  ton_on(IN := NOT state, PT := T#500ms);
  ton_off(IN := state, PT := T#500ms);
  state := (NOT state AND ton_on.Q) OR (state AND NOT ton_off.Q);
  dio4 := state;
END_PROGRAM
```

### 03_tryckknapp_vippa.st

`R_TRIG` ger en puls per nedtryckning. `XOR` vänder läget.
```pascal
(* @MELACS LOCAL *)
(* En tryckknapp på DIO0 slår SIP0 (JP3, LED1) på och av. R_TRIG ger en enda
   puls när knappen trycks ner, så ett långt tryck vippar bara en gång. *)
PROGRAM vippa
  VAR
    knapp AT %IX0.0 : BOOL;
    sip0 AT %QX4.0 : BOOL;
    flank : R_TRIG;
    lage : BOOL;
  END_VAR
  flank(CLK := knapp);
  lage := lage XOR flank.Q;
  sip0 := lage;
END_PROGRAM
```

### 04_pump_efterlopp.st

Pumpen håller sig själv på (`gar AND NOT lag.Q`) tills nivån varit låg i 30 sekunder.
```pascal
(* @MELACS LOCAL *)
(* Pumpen på SIP2 (JP5, LED4) startar när nivåvakten på DIO1 ger hög nivå.
   Den fortsätter 30 sekunder efter att nivån gått låg (efterlopp). Tidtagaren
   TON mäter hur länge nivån varit låg. *)
PROGRAM pump
  VAR
    niva AT %IX0.1 : BOOL;
    sip2 AT %QX4.2 : BOOL;
    lag : TON;
    gar : BOOL;
  END_VAR
  lag(IN := NOT niva, PT := T#30s);
  gar := niva OR (gar AND NOT lag.Q);
  sip2 := gar;
END_PROGRAM
```

### 05_analog_utgang.st

SIP4 till SIP7 är analoga steg (0 eller cirka 10 V) och styrs som vilken BOOL som helst.
```pascal
(* @MELACS LOCAL *)
(* SIP4 (JP7, LED10) ger 10 V när spänningen på AD1 är över halva skalan och
   släpper först när den gått under en fjärdedel. Bara av och på, inget mellanläge. *)
PROGRAM analog
  VAR
    ad1 AT %IW1 : WORD;
    sip4 AT %QX4.4 : BOOL;
    on : BOOL;
  END_VAR
  on := (ad1 > 2048) OR (on AND (ad1 > 1024));
  sip4 := on;
END_PROGRAM
```

### 06_skydd_overtemp.st

Märkt `@MELACS SAFETY`, kompileras med `compile_protect.py` och laddas som skyddsbild.
```pascal
(* @MELACS SAFETY *)
(* Skyddsfunktion. Spärrar H-brygga 1 om AI10 är över 3000 i mer än en sekund.
   En skyddsfunktion kan bara spärra, aldrig driva en utgång. Bilden ligger i RAM
   och försvinner vid omstart av kortet, så den laddas upp igen efter varje start. *)
PROGRAM overtemp
  VAR
    ai10 AT %IW10 : WORD;
    hog : TON;
  END_VAR
  hog(IN := ai10 > 3000, PT := T#1s);
  MELACS_INHIBIT_H1 := hog.Q;
END_PROGRAM
```


## 6. Exempel: OpenPLC (strukturerad text)

Filerna ligger i `docs/exempel/openplc/`. Kompilatorn finns i OpenPLC Editor 4 och har inte körts på dem här. Klistra in programmet, tryck Compile och läs loggen. Deklarationerna är desamma som i `sd_pack/pous/programs/main.st`.

### Termostat med flyttal och IF/ELSIF

```pascal
(* Termostat med flyttal. LM35 på AD0 ger 10 mV per grad.
   Temperatur = råvärde x 3,3 V / 4096 x 100 grader per volt.
   Värme på under 20 grader, av över 22. Reläet är SIP1 (JP4, LED2). *)
PROGRAM termostat
  VAR
    ad0 AT %IW0 : WORD;
    sip1 AT %QX4.1 : BOOL;
    h1_dis AT %QX5.0 : BOOL;
    h2_dis AT %QX5.3 : BOOL;
    temp : REAL;
    heat : BOOL;
  END_VAR

  temp := WORD_TO_REAL(ad0) * 3.3 / 4096.0 * 100.0;

  IF temp < 20.0 THEN
    heat := TRUE;
  ELSIF temp > 22.0 THEN
    heat := FALSE;
  END_IF;

  sip1 := heat;
  h1_dis := TRUE;
  h2_dis := TRUE;
END_PROGRAM
```

### Sekvens med CASE och tidtagare

```pascal
(* Sekvens med CASE. En knapp på DIO0 startar en tvåstegs sekvens:
   SIP0 på i 5 sekunder, sedan SIP1 på i 10 sekunder, sedan klart.
   Varje steg är en rad i CASE. TON ger fördröjningen. *)
PROGRAM sekvens
  VAR
    start AT %IX0.0 : BOOL;
    sip0 AT %QX4.0 : BOOL;
    sip1 AT %QX4.1 : BOOL;
    h1_dis AT %QX5.0 : BOOL;
    h2_dis AT %QX5.3 : BOOL;
    steg : INT := 0;
    t1 : TON;
    t2 : TON;
    flank : R_TRIG;
  END_VAR

  flank(CLK := start);

  CASE steg OF
    0:
      IF flank.Q THEN steg := 1; END_IF;
    1:
      sip0 := TRUE;
      IF t1.Q THEN steg := 2; END_IF;
    2:
      sip0 := FALSE;
      sip1 := TRUE;
      IF t2.Q THEN steg := 3; END_IF;
    3:
      sip1 := FALSE;
      steg := 0;
  END_CASE;

  t1(IN := steg = 1, PT := T#5s);
  t2(IN := steg = 2, PT := T#10s);

  IF steg = 0 THEN
    sip0 := FALSE;
    sip1 := FALSE;
  END_IF;

  h1_dis := TRUE;
  h2_dis := TRUE;
END_PROGRAM
```

### Tidkanal från kortets klocka

```pascal
(* Tidkanal. SIP2 (JP5, LED4) är på mellan 06:00 och 22:00 alla dagar utom söndag.
   Klockan hämtas från kortets RTC (holding 202 och framåt, %MW2 till %MW8).
   Veckodag 0 är söndag. Om RTC inte är satt är året 2000, och då stängs kanalen av. *)
PROGRAM tidkanal
  VAR
    sip2 AT %QX4.2 : BOOL;
    h1_dis AT %QX5.0 : BOOL;
    h2_dis AT %QX5.3 : BOOL;
    rtc_year AT %MW2 : WORD;
    rtc_hour AT %MW5 : WORD;
    rtc_weekday AT %MW8 : WORD;
  END_VAR

  sip2 := (rtc_year >= 2024)
          AND (rtc_hour >= 6) AND (rtc_hour < 22)
          AND (rtc_weekday <> 0);

  h1_dis := TRUE;
  h2_dis := TRUE;
END_PROGRAM
```

### Räknare med larm

```pascal
(* Räknare och larm. Varje stigande flank på DIO1 räknas (till exempel en pulsgivare).
   Efter 100 pulser tänds SIP3 (JP6, LED3) tills DIO2 kvitterar och nollställer räknaren.
   Skriver också antalet till %QW14 (holding 114, noteringen), så det syns i loggen. *)
PROGRAM raknare
  VAR
    puls AT %IX0.1 : BOOL;
    kvittera AT %IX0.2 : BOOL;
    sip3 AT %QX4.3 : BOOL;
    note AT %QW14 : WORD;
    h1_dis AT %QX5.0 : BOOL;
    h2_dis AT %QX5.3 : BOOL;
    antal : CTU;
  END_VAR

  antal(CU := puls, R := kvittera, PV := 100);
  sip3 := antal.Q;
  note := INT_TO_WORD(antal.CV);

  h1_dis := TRUE;
  h2_dis := TRUE;
END_PROGRAM
```

### Mjukstart av H-brygga (ej provkörd)

```pascal
(* Mjukstart av H-brygga 1. EJ PROVKÖRD. Kör först utan last och med strömbegränsad matning.
   Bryggan släpps (h1_dis := FALSE) bara medan DIO3 är hög. Fyllfaktorn på A-sidan ökar
   mjukt med 1 procent per programvarv upp till cirka 61 procent. Värdet är 0 till 65535 och 65535 betyder 100 procent.
   Bryggan stängs direkt och fyllfaktorn nollas när DIO3 går låg.
   Interlocks i kortet (holding 300 och framåt) och skyddsbilden får spärra bryggan
   oavsett vad programmet gör. *)
PROGRAM mjukstart
  VAR
    kor AT %IX0.3 : BOOL;
    h1_dis AT %QX5.0 : BOOL;
    h1_bli AT %QX5.2 : BOOL;
    h1_ahi AT %QW10 : WORD;
    h2_dis AT %QX5.3 : BOOL;
    duty : UINT := 0;
  END_VAR

  IF kor THEN
    h1_dis := FALSE;
    h1_bli := TRUE;
    IF duty < 40000 THEN
      duty := duty + 655;
    END_IF;
  ELSE
    h1_dis := TRUE;
    h1_bli := FALSE;
    duty := 0;
  END_IF;

  h1_ahi := UINT_TO_WORD(duty);
  h2_dis := TRUE;
END_PROGRAM
```


## 7. Exempel: Python

Skripten ligger i `docs/exempel/python/` och behöver bara Python 3. Kör dem på Rocken (`ssh root@melacs.local`). Port 1503 går genom proxyn till kortet. Miljövariablerna `MELACS_HOST`, `MELACS_PORT` och `MELACS_CONTROL` byter adress.

Skripten 01 och melacs_modbus.py är provkörda mot det hemmakort som sitter på Rocken. De andra är syntaxkontrollerade men inte körda mot ett kort med belastning.

### Modbus-klienten som de andra skripten använder

Ligger bredvid de andra skripten och behöver bara Python 3. Fil: `docs/exempel/python/melacs_modbus.py`.

```python
"""Minimal Modbus TCP-klient för Melacs7. Bara standardbiblioteket.

Kör skripten på Rock 5B (DietPi). Port 1503 är dashboardens port i melacs-modbus-proxy.
Skrivningar därifrån går alltid fram till kortet. Port 1502 är OpenPLC:s, och i manuell
körning kastar proxyn skrivningar därifrån. Utifrån, från en annan dator, används proxyn på
Rocken eller kortet direkt på 192.168.1.160 port 502 (kortet tar bara en session i taget).

Adresserna är de i shared/register_map.json och är 0-baserade.
"""

import json
import os
import socket
import struct
import urllib.request

HOST = os.environ.get("MELACS_HOST", "127.0.0.1")
PORT = int(os.environ.get("MELACS_PORT", "1503"))
CONTROL = os.environ.get("MELACS_CONTROL", "http://127.0.0.1:1504/manual")
SLAVE = 1


class ModbusError(Exception):
    pass


def _exchange(fc, body):
    with socket.create_connection((HOST, PORT), timeout=3) as sock:
        sock.settimeout(3)
        sock.sendall(struct.pack(">HHHBB", 1, 0, 2 + len(body), SLAVE, fc) + body)
        head = sock.recv(7)
        if len(head) < 7:
            raise ModbusError("kort svar")
        size = struct.unpack(">H", head[4:6])[0] - 1
        data = b""
        while len(data) < size:
            chunk = sock.recv(size - len(data))
            if not chunk:
                raise ModbusError("avbruten")
            data += chunk
    if data[0] & 0x80:
        raise ModbusError(f"undantag {data[1]}")
    return data[1:]


def read_bits(fc, addr, count):
    """fc 1 = coils (utgångar), fc 2 = discrete inputs (ingångar)."""
    data = _exchange(fc, struct.pack(">HH", addr, count))
    return [bool((data[1 + i // 8] >> (i % 8)) & 1) for i in range(count)]


def read_regs(fc, addr, count):
    """fc 3 = holding registers, fc 4 = input registers."""
    data = _exchange(fc, struct.pack(">HH", addr, count))
    return list(struct.unpack(f">{count}H", data[1:1 + 2 * count]))


def write_coil(addr, value):
    _exchange(5, struct.pack(">HH", addr, 0xFF00 if value else 0))


def write_reg(addr, value):
    _exchange(6, struct.pack(">HH", addr, value & 0xFFFF))


def write_regs(addr, values):
    body = struct.pack(">HHB", addr, len(values), 2 * len(values))
    body += b"".join(struct.pack(">H", v & 0xFFFF) for v in values)
    _exchange(16, body)


def manual(on=None):
    """Läs eller sätt manuell körning i proxyn. I manuellt läge ignoreras OpenPLC:s skrivningar."""
    if on is None:
        with urllib.request.urlopen(CONTROL, timeout=3) as res:
            return json.load(res)["manual"]
    req = urllib.request.Request(
        CONTROL, data=json.dumps({"on": bool(on)}).encode(), method="POST"
    )
    with urllib.request.urlopen(req, timeout=3) as res:
        return json.load(res)["manual"]


# Namn mot adress, enligt register_map.json
SIP_COIL = 32          # SIP0 = 32 ... SIP7 = 39
DIO_OUT_COIL = 16      # DIO4 = 16 ... DIO7 = 19
H_DIS_COIL = {1: 40, 2: 43}
```

### Läs status och mätvärden

Säker att köra när som helst, den läser bara. Fil: `docs/exempel/python/01_las_status.py`.

```python
"""Läser status och mätvärden från Melacs7 och skriver ut dem."""

from melacs_modbus import read_bits, read_regs

status = read_bits(2, 8, 6)
namn = ["sd_ok", "logger_ok", "plc_loaded", "plc_running", "loc_loaded", "loc_running"]
print("Status:", dict(zip(namn, status)))

felkod = read_regs(4, 20, 1)[0]
print("Felkod:", felkod, "(bit1 = RTC ogiltig)" if felkod & 2 else "")

ad = read_regs(4, 0, 8)
print("AD0-AD7:", ad)
# LM35 på AD0: 10 mV per grad, 12 bit mot 3,3 V
print("AD0 som temperatur: %.1f grader" % (ad[0] * 3.3 / 4096 * 100))

klocka = read_regs(3, 202, 7)
print("Klocka: %04d-%02d-%02d %02d:%02d:%02d (veckodag %d, 0=söndag)" % tuple(klocka))

sip = read_bits(1, 32, 8)
print("SIP0-SIP7:", [int(b) for b in sip])
```

### Slå ett relä på eller av

Slår på manuell körning först, annars skriver OpenPLC över reläet inom 100 ms. Fil: `docs/exempel/python/02_styr_rele.py`.

```python
"""Slår ett relä på eller av. Exempel: python3 02_styr_rele.py 0 på

SIP0 = JP3/LED1, SIP1 = JP4/LED2, SIP2 = JP5/LED4, SIP3 = JP6/LED3.
OpenPLC skriver om utgångarna var 100:e ms, så slå på manuell körning först.
Skriptet gör det och lämnar det som det var när det är klart.
"""

import sys

from melacs_modbus import SIP_COIL, manual, read_bits, write_coil

if len(sys.argv) != 3 or sys.argv[1] not in "01234567" or sys.argv[2] not in ("på", "av"):
    sys.exit("Användning: 02_styr_rele.py <SIP 0-7> <på|av>")

nr = int(sys.argv[1])
tidigare = manual()
manual(True)
try:
    write_coil(SIP_COIL + nr, sys.argv[2] == "på")
    print("SIP%d är nu %s" % (nr, "på" if read_bits(1, SIP_COIL + nr, 1)[0] else "av"))
finally:
    if not tidigare:
        print("Manuellt läge lämnas på så att reläet blir kvar. Stäng av det på melacs.local när du är klar.")
```

### Termostat i Python

Samma idé som i ST-exemplen, men som ett skript på Rocken. Fil: `docs/exempel/python/03_termostat.py`.

```python
"""Termostat i Python på Rocken. Samma funktion som den lokala bilden, men med flyttal.

Läser AD0 (LM35) var 5:e sekund och slår SIP1 (JP4/LED2) med hysteres.
Kör i manuellt läge, så OpenPLC lägger sig inte i. Avsluta med Ctrl+C. Reläet släpps då.
Den lokala bilden i kortet fortsätter även utan Rocken. Det gör inte det här skriptet.
"""

import time

from melacs_modbus import SIP_COIL, manual, read_regs, write_coil

SIP = 1
PA_UNDER = 20.0
AV_OVER = 22.0

manual(True)
varme = False
try:
    while True:
        raw = read_regs(4, 0, 1)[0]
        temp = raw * 3.3 / 4096 * 100
        if temp < PA_UNDER:
            varme = True
        elif temp > AV_OVER:
            varme = False
        write_coil(SIP_COIL + SIP, varme)
        print("%.1f grader, värme %s" % (temp, "på" if varme else "av"))
        time.sleep(5)
except KeyboardInterrupt:
    pass
finally:
    write_coil(SIP_COIL + SIP, False)
```

### Logga till CSV

Kortets egen logger skriver också CSV på SD-kortet. Den här är ett komplement på Rocken. Fil: `docs/exempel/python/04_logga_csv.py`.

```python
"""Loggar AD0-AD3 och DIO0-DIO3 till en CSV-fil på Rocken var 10:e sekund."""

import csv
import time
from datetime import datetime

from melacs_modbus import read_bits, read_regs

with open("melacs_logg.csv", "a", newline="") as fil:
    skriv = csv.writer(fil)
    if fil.tell() == 0:
        skriv.writerow(["tid", "AD0", "AD1", "AD2", "AD3", "DIO0", "DIO1", "DIO2", "DIO3"])
    while True:
        ad = read_regs(4, 0, 4)
        dio = [int(b) for b in read_bits(2, 0, 4)]
        skriv.writerow([datetime.now().isoformat(timespec="seconds")] + ad + dio)
        fil.flush()
        time.sleep(10)
```

### Bygg och ladda en lokal bild

Använder `tools/compile_local.py` och sparar bilden som `MELACS.LOC` på SD-kortet. Fil: `docs/exempel/python/05_ladda_lokal_bild.py`.

```python
"""Bygger en lokal bild från en projektmapp, lägger den i kortet och sparar den på SD-kortet.

Exempel (kör i Application_PLC på Rocken eller datorn):
    python3 docs/exempel/python/05_ladda_lokal_bild.py sd_pack

Kortet tar bara en Modbus-session. Gå därför via proxyn på Rocken (port 1503), inte direkt mot
192.168.1.160 om Rocken är uppkopplad. Efter sparandet ligger bilden som MELACS.LOC på SD-kortet
och körs vid varje start, även utan OpenPLC.
"""

import sys
import time
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
sys.path.insert(0, str(HERE.parent.parent.parent / "tools"))

import compile_local  # noqa: E402
import melacs_modbus as mb  # noqa: E402

if len(sys.argv) != 2:
    sys.exit("Användning: 05_ladda_lokal_bild.py <projektmapp>")

bild = compile_local.compile_project(sys.argv[1])
print(len(bild), "byte")
compile_local.upload(bild, mb.HOST, mb.PORT)

status = mb.read_regs(4, 370, 1)[0]
if not status & 1:
    sys.exit("Kortet godkände inte bilden. loc_fault = %d" % mb.read_regs(4, 374, 1)[0])

mb.write_reg(400, 4)  # loc_ctrl 4: spara MELACS.LOC på SD-kortet
time.sleep(1)
print("Bilden är giltig och sparad. loc_status = 0x%04x" % mb.read_regs(4, 370, 1)[0])
```


## 8. Om Python kraschar på lådan

Kärnan på Rock-lådorna kan lämna en trasig kopia av en fil i minnet. Python (och ibland Node eller Cockpit) säger då `Illegal instruction` eller `Segmentation fault`, fast filen på kortet är hel. Kontrollsumman visar det: `dpkg --verify python3.13-minimal`. Rensa minnet med

```
sync; echo 1 > /proc/sys/vm/drop_caches
```

och kör igen. Det ändrar inget på disken.
