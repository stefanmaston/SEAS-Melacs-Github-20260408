# Färdiga hexfiler

Filerna är flashade och provade på kortet 2026-12-08. Kontrollsummor finns i `SHA256SUMS.txt` (`shasum -a 256 -c SHA256SUMS.txt`).

| Fil | Enhet | Innehåll |
|---|---|---|
| `Melacs7_PIC32_20261208.hex` | Melacs7, PIC32MX795F512L | Realtidsfirmware (källa i `../`, byggd från commit `bf0bdb0`, som är samma källa som alla senare commits i `src/` och `include/`). Visar Rev `bf0bdb0` på displayen. |
| `DispMelacs_PIC18_20261208.hex` | Displaymodulen, PIC18F67J93 | OEM:s `DispMelacs.X.Latest 07-02-2023.hex` med displayens egna texter blankade (Rev, "Compiled on:", datum, tid). Loggan är orörd. |

## Vad Melacs7-firmwaren förutsätter om kortet

* Reläerna följer kortets ordning: SIP0 = K1 = JP3 = LED1, SIP1 = K2 = JP4 = LED2, SIP2 = K3 = JP5 = LED4, SIP3 = K4 = JP6 = LED3.
* Trådändring 3 och 4 i `MLC-2022-002_RevB` är inte gjorda. K1 drivs därför på både RA3 och RF13, och K4 på både RA2 och RF12. RS485-nodbussen (UART5) är borttagen.
* Har kortet trådändringarna gjorda (T2/T3-baserna på RA3/RA2) fungerar firmwaren ändå, men RS485-nodbussen fungerar inte förrän UART5 återinförs i källan.
* SIP4–SIP7 ger 0 eller 10 V på JP7–JP10.
* Skyddsbilden (`MPI1`) krävs inte för att utgångarna ska kunna styras.

## Flasha

Använd PICkit 3 och MPLAB X:s `mdb`. Kortet måste ha egen matning, och PICkit dras ut efteråt. Skript:

```
Device PIC32MX795F512L
Hwtool pickit3 -p 0
Program Melacs7_PIC32_20261208.hex
Quit
```

Displaymodulen använder samma upplägg med `Device PIC18F67J93`, PICkit på J6 och `Program DispMelacs_PIC18_20261208.hex`. Den kräver datapaketet `PIC18F-J_DFP` version 1.2.31. Hela beskrivningen, med felsökning, finns i `../../docs/Flasha_Melacs7.md`.
