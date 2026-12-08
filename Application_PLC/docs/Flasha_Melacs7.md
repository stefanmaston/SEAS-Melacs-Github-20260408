# Flasha Melacs7 och displayen

Färdiga hexfiler för Melacs7 och displayen finns i `firmware_pic32/release/`, med kontrollsummor och flashinstruktion.

Anteckningar till nästa gång. Gäller kortet MELACS7 (PIC32MX795F512L) och displaymodulen (PIC18F67J93).

## Bygga PIC32-firmwaren

```
cd Application_PLC/firmware_pic32
make test          # värdtester
make unit-test     # enhetstester, bland annat displaydrivrutinen
make pic32         # build/melacs_pic32.hex (XC32)
```

`FW_REV` tas från `git rev-parse --short HEAD` och visas på displayen som `Rev:`.
Makefilen bygger om `src/display.c` bara när filen ändras. Kör `touch` på filen om en `#define` i en header ändras.

## Flasha kortet med PICkit 3

PICkit 3 sitter på kortets programmeringskontakt. Använd MPLAB X:s `mdb`:

```
Device PIC32MX795F512L
Hwtool pickit3 -p 0
Program /sökväg/till/melacs_pic32.hex
Quit
```

Kör med `/Applications/microchip/mplabx/v6.20/mplab_platform/bin/mdb.sh skript.mdb`. `-p 0` betyder att PICkit inte matar kortet. Kortet måste ha egen matning.

Efter flash:

1. Dra ut PICkit från kortet. Kortet startar då av sig självt. Du behöver **inte** slå av matningen.
2. Klockan ska stå kvar. Se nästa avsnitt.

Om `mdb` säger "PICkit 3 removed" eller "Hardware tool selection [pickit3] not found": dra ut USB-kabeln, vänta, sätt tillbaka den. Kontrollera med `ioreg -p IOUSB | grep -i pickit`.

## Klockan (RTC DS1347)

Klockan sitter i en DS1347 med superkondensator som reservmatning. Den ska överleva flash och strömavbrott.

* Ställ klockan en gång i dashboarden (Reglage, "Ställ efter den här datorn"). Efter det håller kretsen tiden själv.
* Firmwaren skriver bara till kretsen när du ställer klockan (holding 202–208 med 209 = 1). Inget skrivs vid start.
* Bit-bangningen i `pic32_io.c` måste ge en sista stigande klockflank efter sista databiten (`rtc_latch_last`). Annars kastar DS1347 hela skrivningen. OEM löser samma sak med en extra nollbyte.
* Århundradet (register 0x13) skrivs separat. Burst-skrivningen rör det inte, och efter start står kretsen på 1970-01-01 med århundrade 19. En tid före 2000 räknas som ogiltig, och då visar kortet 2000-01-01 och felkod 2 (inputregister 20, bit 1).
* Felkod 2 med rätt visad tid betyder att kortet räknar i RAM men att kretsen inte har en giltig tid. Tiden försvinner då vid varje omstart.

## Displayen

Displaymodulen har en egen PIC18F67J93 med OEM:s firmware. Melacs7 skickar texten, och loggan ritar displayen själv vid start.

Visad text, en bildruta per datasampel (1 s):

```
Rev: <git>
Comp: Dec 8 2026 12:34
Time: HH:MM:SS
Date: ÅÅÅÅ-MM-DD
Smpl: 0000042 *
Cycl: 00123456
Logg: 00021 OK
```

Raderna 8–10 är tomma blanksteg. De skickas ändå, så att lösa tecken suddas ut. `Smpl` ökar för varje sampel, `Cycl` är kortets svepräknare, och `*` och `.` växlar för varje bildruta.

Protokollet och timingen:

* Pinnar: ATN RC2, ACK1 RE0, ACK2 RC1, DATA0–3 RG6, RE4, RG15, RE5 (se `pin_map.h`).
* Bildrutan börjar med nibble 0 och sedan 10 (startnibble). Nollan gör att starten tas även om en tidigare bildruta avbröts mitt i ett tecken.
* ATN ligger kvar hög i 10 ms efter sista nibblet (`DISPLAY_FINISH_MS`). Går ATN låg direkt missar displayen att ACK1 gick låg och läser ett falskt nibble i början av nästa bildruta, vilket blir ett löst tecken på skärmen.
* Om displayen inte svarar inom 500 ms avbryts bildrutan och nästa försök görs efter 5 s. En display som tappat matningen får alltså tillbaka texten inom några sekunder.
* RG6 är bara displayens DATA0. RS485-nodbussen (UART5) är borttagen, se avsnittet Reläer nedan.
* Loggan ritas bara när displayen själv startar. Det finns inget kommando för att rita om den.

## Flasha displayen

Displayen programmeras via J6 med PICkit 3. Pinnarna på J6: 1 MCLR, 2 3V3, 3 GND, 4 PGD, 5 PGC, 6 LVP. Displayen matas via J2 (pin 1 ON, pin 2 12 V, pin 3 GND). Den måste ha matning.

* Enhet i `mdb`: `PIC18F67J93`.
* Datapaketet `PIC18F-J_DFP` version **1.2.31** behövs i `~/.mchp_packs/Microchip/PIC18F-J_DFP/1.2.31`. Nyare versioner saknar PICkit 3. Hämta från `https://packs.download.microchip.com/Microchip.PIC18F-J_DFP.1.2.31.atpack` och packa upp där.
* Ta alltid en kopia av displayens flash först (`Read` eller `ipecmd`). Kopian från 2026-12-08 ligger i `firmware_pic32/build/backup/` (gitignorerad).
* Displayens hex är OEM:s `DispMelacs.X.Latest 07-02-2023.hex`. Dess egna texter (namn, version, "Compiled on:", datum och tid) är blankade genom att första byten i varje sträng satts till 0. Loggan är orörd. Teckenstorleken går inte att ändra utan att bygga om displayens firmware, och MPLAB C18 finns inte.

## Lokal bild på SD-kortet

`MELACS.LOC` ligger i roten på SD-kortet och läses vid start (`loc_load_sd`). Ogiltig eller saknad fil ger ingen lokal körning. Bygg den med `python3 tools/compile_local.py sd_pack -o MELACS.LOC` och kopiera filen till SD-kortet. Den kan också skickas över Modbus (holding 400) och sparas till SD med `loc_ctrl` = 4.

## Spärrar

Skyddsbilden (`MPI1`) krävs inte för att utgångarna ska kunna styras. Saknad eller ogiltig skyddsbild spärrar ingenting, och manuell körning från melacs.local och OpenPLC går igenom. Skyddsbilden ligger bara i RAM och försvinner vid omstart. Laddas den upp (`tools/compile_protect.py sd_pack --upload HOST PORT`) lägger den sina spärrar ovanpå. Utan master och utan lokal bild är utgångarna inaktiva.

## Reläer och SIP

Ändring 3 och 4 i `MLC-2022-002_RevB` (T3- och T2-baserna flyttas till RA2 och RA3) är inte gjorda på kortet. T2-basen (K1) ligger kvar på RF13 (ben 39, ex UART5 TX) och T3-basen (K4) på RF12 (ben 40, ex UART5 RX). Firmwaren driver därför K1 på både RA3 och RF13 och K4 på både RA2 och RF12, och UART5 slås aldrig på. RS485-nodbussen mot sensornoderna fungerar inte på detta kort. Gör man trådändringarna kan RF-benen (`PIN_K1B_*`, `PIN_K4B_*` i `pin_map.h`) tas bort och UART5 återinföras.

SIP0–SIP3 följer reläernas ordning på kortet: SIP0 = K1 = JP3 = LED1, SIP1 = K2 = JP4 = LED2, SIP2 = K3 = JP5 = LED4, SIP3 = K4 = JP6 = LED3. K4/JP6/LED3 drivs via RF12, eftersom RA2 inte slog något. Provat och bekräftat på kortet 2026-12-08, tillsammans med JP7–JP10. SIP4–SIP7 ger 0 eller 10 V på JP7–JP10 med LED10–LED13.

## Manuell körning (melacs.local)

OpenPLC skriver om utgångarna ungefär var 100:e ms via Modbus-proxyn. Under Drift på melacs.local finns väljaren Manuell körning. På betyder att proxyn svarar OK på OpenPLC:s skrivningar utan att skicka dem till kortet, medan sidans egna skrivningar (port 1503) går igenom. Läget gäller bara tills proxyn startar om. Styrning: `GET/POST http://127.0.0.1:1504/manual` med `{"on":true}`.
