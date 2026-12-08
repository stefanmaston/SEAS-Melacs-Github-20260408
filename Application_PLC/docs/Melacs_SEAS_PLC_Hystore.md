# Melacs SEAS PLC

Beskrivning av delsystemen, med HYSTORE-piloten i Montserrat som exempel.

19 november 2026. Maston AB.

HYSTORE har finansiering från Europeiska unionens Horizon Europe-program, bidragsavtal 101096789. Projektets egen beskrivning av piloterna står på [hystore-project.eu/pilots](https://www.hystore-project.eu/pilots/).

## 1. Syfte

Den här texten räknar upp de delsystem som Melacs SEAS PLC består av nu, och visar hur de sitter i energisystemet vid klostret i Montserrat. Den är skriven så att den kan läsas tillsammans med HYSTORE:s pilotbeskrivning.

SEAS är anläggningens eget styrsystem. Det mäter, styr, skyddar och sparar data på plats, och det går att använda när internet är nere. HYSTORE:s smarta plattform och aggregator ligger ovanför den här lådan. Rapporten mot T5.3 står i avsnitt 6.

## 2. Montserrat i HYSTORE

I HYSTORE är Montserrat ett heterogent komplex med hög andel förnybar el. Byggnadstjänsterna är värme och kyla. Lagringen som ska provas är termokemisk lagring för värme och kyla, tillsammans med lågtemperatur-PCM för värme och kyla. Nyttorna mot nätet som piloten siktar på är att flytta topplast och att bidra till frekvens- och spänningshållning. Spridningen som projektet anger är hela komplexet, tio byggnader, och ett mindre fjärrvärme- och fjärrkylanät på 2,5 MWth.

I den anläggningen är en SEAS-låda installerad i energisystemet. Den är den lokala noden för styrning och drift av lagringen. Tio byggnader och fjärrnätet är pilotens spridning, inte tio lådor som redan står där.

## 3. Hur lådan sitter i anläggningen

Lådan står i energisystemets teknikutrymme. Den talar med ett Melacs7-kort över en egen länk. Kortet sitter vid givare och ställdon: temperatur, tryck, pumpar, ventiler och värmebärare kring lagringen. Operatören i klostret öppnar lådans sida i en webbläsare på det lokala nätet, på dator, platta eller mobil. Ingen extra programvara installeras hos användaren.

```mermaid
flowchart TD
  operator[Operatör i klostret]
  seas[SEAS-låda i teknikutrymmet]
  plc[OpenPLC Runtime]
  proxy[Modbus-proxy]
  card[Melacs7 PIC32]
  plant[Lager, pumpar, ventiler och givare]
  safety[Hårdkopplad säkerhetsslinga]
  log[Datalogg på kortet och en kopia per dygn]
  operator --> seas
  seas --> plc
  seas --> proxy
  plc --> proxy
  proxy --> card
  card --> plant
  safety --> plant
  card --> log
  seas --> log
```

Samma mönster kan upprepas när piloten växer mot fler byggnader: en låda per teknikutrymme, och senare en SEAS central som ser de lokala näten. Den centrala lådan är inte den som står i Montserrat i dag.

## 4. Delsystemen

| Delsystem | Var det kör | Uppgift i Montserrat |
|---|---|---|
| SEAS-lådan | Rock 5B med DietPi | Lokal nod. Sida, styrning och logg startar vid strömmen. |
| Operatörssida | Lådan, port 80 | Översikt, I/O, scada, reglage, logger, administration. |
| Scada | FUXA på lådan | Processbild av lagringen, inbäddad i sidan. |
| OpenPLC Runtime v4 | Container på lådan | Anläggningens sekvens, skriven i IEC 61131-3. |
| Modbus-proxy | Lådan | Ensam session mot Melacs7, delad av sida och OpenPLC. |
| Registerkarta | Gemensam för firmware, OpenPLC och sida | Samma adresser för temperatur, tryck och ställdon. |
| Melacs7 | PIC32 på I/O-kortet | Realtids-I/O, klocka, logg och säkra utgångar. |
| Skyddsbild och lokal bild | Bytekod i PIC32 | Spärrar och lokal reglering även om lådan tystnar. |
| Snabbfunktioner | 1 kHz i PIC32 | Förregling och PID utan att vänta på nästa PLC-svep. |
| Säkerhetsslinga | Hårdvara vid kraften | Nödstopp och övertryck bryter kraften till drivningen. |
| Datalogger | Kortets SD-kort och lådans dygnskopia | Pilotens mätdata med tid, kvar när nätet blinkar. |
| Inloggning och licens | Lådan | Vem som får se, vem som får styra, och rätt att köra OpenPLC. |
| Cockpit | Lådan, bakom sidan | Systemdrift för administratör och service. |
| Installation och uppdatering | Ett kommando efter DietPi | Samma paket på varje ny låda, fast versionsnummer. |
| Serviceåtkomst | RustDesk-klient på lådan | Service når skrivbordet utan att öppna portar in till klostret. |
| Challenger | RP2350, WiFi, Modbus | Extra I/O-nod där ett kabelkort inte räcker. |

### SEAS-lådan

Lådan är en Rock 5B med DietPi. DietPi installeras med Balena Etcher på vanligt sätt. Melacs läggs på efter första starten, från en publicerad version, och uppdateras med samma kommando när en ny version är publicerad. Operativsystemet uppdateras för sig.

Programmet ligger i en egen katalog med egna tjänster. En uppdatering av DietPi rör inte den katalogen. Sidan, kopplingen till kortet och OpenPLC startar när strömmen kommer tillbaka, så anläggningen inte är beroende av att någon loggar in.

På det lokala nätet nås lådan med namnet `melacs.local`. Det namnet är lådans, inte en adress som pekar ut på internet.

### Operatörssida

Sidan är det som klostrets personal använder. Menyn är översikt, I/O-kort, scada, reglage, logger, Cockpit och PLC-editor. Översikten är systemschemat. I/O-kort visar status och processbild för de kort som sitter på lådan. Reglage är de utgångar som får röras. Logger är mätdatan. Cockpit och PLC-editor syns för administratör och service.

Sidan fungerar utan molnet. Det som ännu inte är byggt är byte av lösenord vid första inloggningen, inbjudan via SEAS-webben och att lådan själv ringer upp molnet. I Montserrat är driften därför den lokala sidan.

### Scada

Processbilden är FUXA. Sidan tar emot sökvägen och visar FUXA som en del av samma inloggning. FUXA själv lyssnar bara på lådan, inte ut mot klostrets nät. Bilden ritas för anläggningens lager, kretsar och driftlägen. Den är inte en färdig montserratbild i programvaran. Den ritas för den krets som sitter där.

### OpenPLC Runtime

Den övergripande styrningen skrivs i OpenPLC Editor på en dator och laddas till runtime på lådan. Runtime är v4, utan egen webbsida. Editorn talar med den över HTTPS. Språken är de vanliga i IEC 61131-3, däribland strukturerad text.

I Montserrat är det här programmet som ska hålla ordning på laddning och urladdning av termokemisk lagring och lågtemperatur-PCM: vilka pumpar som går, vilka ventiler som står öppna, och när lagret tar emot eller lämnar värme och kyla. Själva reglerstrategin mot nätet, om piloten ska flytta last efter en signal utifrån, skrivs i det här programmet eller tas emot från HYSTORE:s plattform. Den strategin är anläggningens program, inte en fast funktion i lådan.

OpenPLC startar först när licenskoden från leveransen är inskriven. Koden är signerad och kontrolleras på lådan, så den gäller utan kontakt med molnet. Den är lådans rätt att köra anläggningen. Den är inte personalens lösenord.

### Modbus-proxy

Melacs7 tar en Modbus TCP-session åt gången. En andra klient får avvisas. Proxyn på lådan är därför den enda som håller sessionen mot kortet. Både sidan och OpenPLC går genom den. Utan den skulle sidan och styrningen turas om att slå ut varandra, och kortet skulle falla till säkra utgångar så fort sessionen bröts.

### Registerkarta

Firmware, OpenPLC och sidan använder samma registerkarta. Adresserna är stabila. Ett temperaturvärde, ett tryck eller ett pumpkommando har samma plats oavsett vem som läser. Klockan på kortet ställs genom kartan. Det är den kartan som gör att ett program skrivet för en Melacs-anläggning fortfarande träffar rätt givare i Montserrat.

### Melacs7

PIC32 på Melacs7 är anläggningens I/O-slav. Den läser ingångar, skriver utgångar, håller klockan och loggar, även när lådan eller OpenPLC är tyst. Utan ett färskt styrprogram, utan giltig skyddsbild, eller när säkert läge är begärt, är utgångarna av. Loggen skrivs ändå.

Kortet har digitala ingångar och utgångar, analoga ingångar, analoga utgångar, två H-bryggor för drivning, samt temperatur och tryck in i registerkartan. Ethernet är Modbus TCP, slav 1. PLC-svepet går var 10:e millisekund. En Modbus-fråga besvaras i samma varv, normalt inom en bråkdel av en millisekund. Loggning till SD-kortet släpper bussen så att frågan inte väntar på ett skrivet block.

### Skyddsbild och lokal bild

Strukturerad text som märks som skydd kompileras på en dator till en bild som PIC32 kör själv. Bilden kan bara hålla utgångar i säkert läge. Den kan inte stängas av från de vanliga förreglingarna, och den kan inte dra säkerhetsreläet. Saknas bilden, är den ogiltig eller tar ett varv för lång tid, går utgångarna till säkert läge.

En bild som märks som lokal styrning körs också i PIC32, oberoende av OpenPLC. Den får bara skriva de utgångar den äger. Det är vägen för en reglering som måste leva kvar om lådan tappar kontakten, till exempel en enkel temperaturgräns på en krets. OpenPLC lägger sin styrning ovanpå de utgångar som den lokala bilden inte äger. Skyddsbildens spärrar ligger överst.

### Snabbfunktioner

Fyra förreglingar och två PID-kanaler körs i ett avbrott på 1 kHz. En förregling kan spärra en H-brygga inom en millisekund och ligger kvar tills den kvitteras och ingången har återgått. PID läser de snabba analoga ingångarna och driver en PWM-kanal. Den driver bara när PLC-utgångarna är släppta och bryggans avstängning är låg. Från start är utsignalens tak noll.

Det här är driftfunktioner. De är inte nödstoppet.

### Säkerhetsslinga

Nödstopp, tryckvakt och en vakt som ser att PIC32 fortfarande pulsar sitter i en hårdkopplad slinga, i serie med spolen på ett säkerhetsrelä. När slingan öppnas försvinner kraften till H-bryggorna, oavsett vad programmet skriver. PIC32 har ingen ledning till den spolen. OpenPLC och sidan skriver bara register. Kvittering av reläet görs på reläet, efter att nödstopp och tryck har återgått. Kvittering i programmet släpper bara programmets egen spärr.

Slingan faller till av när matningen försvinner, när en ledare bryts och när pulsen från kortet uteblir. En anläggning som kan skada en person behöver dessutom ett säkerhetsrelä med känt tillförlitlighetsvärde och en beräkning mot ISO 13849. PIC32-koden är skyddsfunktionerna i styrningen. Den ersätter inte reläet. I Montserrat är det här gränsen kring lagrets tryck och kring drivningen av pumpar och ställdon.

### Datalogger

Kortet skriver en rad i taget till en fil på sitt SD-kort, med tidsstämpel. Ett sampel tas varje sekund. Medelvärdet sparas med ett intervall som kan ställas, med 6 sekunder som förval. Filen växer bara i slutet, så en lång pilotlogg inte gör varje skrivning långsammare. En avbruten sista rad tas bort nästa gång filen öppnas. Färdiga rader ligger kvar.

En andra fil på kortet får samma rad högst en gång i timmen. Säkerhetshändelser, start, skyddsbild, tappad master, säkert läge och förregling, skrivs för sig. De ligger i en kö tills lådan har läst dem och kvitterat. En kort nätglitch tömmer inte kön.

Lådan kopierar varje anslutet korts logg en gång per dygn, klockan 00:10. Samma dygn skrivs inte om. Kopian ligger på lådan. Det är den filen som följer med piloten, även om någon senare tar ur kortets SD-kort.

### Inloggning och licens

På det lokala nätet loggar personalen in med lösenordet som följer med lådan. Den som bara ska se värden och den som får styra reläer är två behörigheter. Ett ägarkonto ligger bredvid och kan inte tas bort av de andra kontona. Administratör och service ser även systemdrift och anslutningen till OpenPLC Editor.

Standardlösenordet gäller på plats. Tanken för åtkomst från ett annat land är SEAS-webben, där ägaren bjuder in med e-post och besökaren bara ser de anläggningar den blivit tillagd på. Lådan ska då själv ringa upp, så att ingen port öppnas i klostrets router. Den vägen är inte byggd än.

### Cockpit

Cockpit är lådans systemvy: tjänster, lagring och nät. Den visas inuti Melacs-sidan för administratör och service, så att systemdrift och processdrift har samma ingång. Övriga användare kommer inte dit.

### Installation och uppdatering

Varje ny låda börjar som en vanlig DietPi. Därefter hämtar ett kommando den publicerade Melacs-versionen och installerar Node, Docker, OpenPLC, scada, Cockpit, serviceklienten och Melacs egna tjänster. Samma kommando är uppdateringen. En låda som redan har den versionen lämnas orörd. Logg, lösenord, licens och det OpenPLC-program som är laddat i anläggningen ligger kvar.

Det gör att Montserrat och en senare byggnad i samma komplex kan hållas på samma version utan att någon bygger om lådan för hand.

### Serviceåtkomst

Lådan är klient mot en RustDesk-server och ringer ut. Service kan därmed nå lådans skrivbord från kontoret utan att klostret öppnar inkommande portar. Sidan för personalen är fortfarande webbläsaren på det lokala nätet. RustDesk är vägen för den som ska underhålla lådan, inte vägen för den dagliga driften.

### Challenger

Challenger är ett mindre kort, RP2350 med WiFi, som talar samma Modbus-karta för de signaler det har. Utan kontakt med sin master, utan WiFi, eller när säkert läge är begärt, är dess utgångar av. En master räknas som närvarande i 30 sekunder efter senaste giltiga fråga, så att enstaka tappade paket inte slår av utgångarna.

Kortet finns i systemet nu och kan läggas till där en givare eller ett ställdon inte nås med kabel till Melacs7. Planen för många sådana kort i ett solfält, med mesh och platsnummer, är inte byggd och ingår inte i Montserrat-installationen.

## 5. Vad som är i drift, och vad som kommer sen

I Montserrat kan personalen köra anläggningen lokalt: se schemat, läsa givare, styra de utgångar de har rätt till, följa loggen och låta OpenPLC köra den sekvens som är laddad. Kortet fortsätter att logga och att hålla säkra utgångar om lådan tystnar. Slingan kring nödstopp och tryck är oberoende av båda.

Det som systemet är ritat för, men som inte sitter i den här lådan än:

- SEAS central, en låda som ser flera lokala SEAS. Den hör till spridningen mot fler byggnader.
- Uppringning till SEAS-webben, inbjudan med e-post och lösenordsbyte vid första inloggningen.
- Dubbelskärmsdisplayen på Melacs-fronten. Det är ett koncept, inte en del av installationen i klostret.
- Solfältets mesh av Challenger-noder.

Nätnyttorna i HYSTORE, flyttad topplast samt frekvens- och spänningshållning, förutsätter en signal utifrån och ett program som handlar på den. SEAS är stället där den signalen kan tas emot och där pumpar och ventiler faktiskt rör sig. Strategin själv hör till pilotens styrprogram och till HYSTORE:s plattform. Rapporten mot uppgiften står i avsnitt 6.

## 6. Rapport mot T5.3

Källan är *T5.3- Operating systems and platform guidelines Maston.pdf* i WP5-mappen. Uppgiften är Operating systems and platform guidelines, standard integration with grid and EMS services, månad 32–42.

### Operativsystem

På edge-lådan är operativsystemet DietPi, en vanlig Debian för Rock 5B. Melacs är ett eget paket ovanpå det, med egna tjänster i en egen katalog. DietPi uppdateras med DietPi:s kommando. Melacs uppdateras med sitt, från en publicerad version, och rör inte logg, lösenord, licens eller det PLC-program som är laddat.

PIC32 på Melacs7 har inget allmänt operativsystem. Den kör sin fasta programvara, med klocka, logg, Modbus och säkra utgångar, även när lådans operativsystem är nere.

Planens SEAS Edge OS, ett eget paket med många APT-program och en assistent som hjälper till vid installation, är inte det som levererats. Förenklingen som finns är ett kommando efter den vanliga DietPi-installationen. Den tidigare linjen Application OEM.X ligger kvar i repot och är inte det system som körs. Den nya linjen är Application_PLC.

### Plattformsriktlinjer

Planen anger fyra riktlinjer för att kunna kopplas mot elnät och energistyrsystem.

1. Standardprotokoll. Modbus TCP är infört, med en gemensam registerkarta för firmware, OpenPLC och sidan, och med en proxy så att bara en session når kortet. IEC 61850, OpenADR, MQTT och BACnet är inte införda.
2. Övervakning och laststyrning i realtid. Sidan visar givare och reglage. OpenPLC kör sekvensen. Kortet svarar på Modbus inom en bråkdel av en millisekund och svepet går var 10:e millisekund. En order om förbrukningsflexibilitet har ännu inget eget gränssnitt. Den kan skrivas som ett PLC-program den dag signalen finns.
3. Öppen koppling mot energistyrsystem. Arkitekturen är öppen nedåt, mot kort och styrprogram, och uppåt är lådan en vanlig webbserver på det lokala nätet. Ett API mot ett externt energistyrsystem är inte byggt. Kärnan i planen, ThingsBoard på en server, är den tänkta platsen för den kopplingen.
4. Säkerhet. På lådan finns lokal inloggning, skilda rättigheter att se och att styra, och en signerad licens innan OpenPLC får köra. Service ringer ut, så anläggningen inte öppnar portar. Nödstopp och övertryck sitter i en hård slinga som programmet inte kan hålla sluten. En certifiering mot elnätets säkerhetsstandarder är inte gjord.

### Skikten i planen

Planen ritar tre skikt. Enhetsskiktet är Melacs7 och andra PLC:er, givare, ställdon, lokal styrning, datalogg och händelser. Edge-skiktet är en IoT-gateway på Rock 5B, med Modbus, lokal bearbetning och fördelning av uppgifter, och vid sidan av den en AI-nod. Kärnan är en server med ThingsBoard för samordning, regelmotor, scada, aggregering och AI-träning, och den talar med energistyrsystem och nätoperatör. På bilderna står också att installationspaketet, en SEAS-assistent tränad på tjugo års underlag, och ett Github för HYSTORE fortfarande var på väg.

Det nya Melacs SEAS PLC är enhetsskiktet och edge-gatewayen i den ritningen, byggda och installerbara. Kärnan, ThingsBoard, AI-noderna och protokollen mot energistyrsystem och nätoperatör är kvar som den övre delen av samma uppgift.

| Planens punkt | Läget i det nya systemet |
|---|---|
| Enhetsskikt: Melacs7, givare, ställdon, lokal styrning, logg, händelser | Melacs7 gör detta. Loggen ligger på kortet, säkerhetshändelserna kvitteras av lådan, och utgångarna faller till säkert läge om styrningen tystnar. |
| Edge-gateway på Rock 5B | SEAS-lådan. Operatörssida, OpenPLC, scada, Modbus-proxy och dygnskopia av loggen körs där. |
| Modbus mellan enhet och edge | Modbus TCP är bäraren. Proxyn håller den enda sessionen mot kortet. |
| Installation som förenklar driftsättning, och kod på Github | Ett kommando efter vanlig DietPi hämtar en publicerad version. Koden ligger i det publika repot. Assistenten som planen nämner är inte byggd. |
| Lokal drift när nätet eller molnet är borta | Sidan, loggen och de säkra utgångarna fungerar på plats. Det är planens ö-drift för anläggningen. |
| Realtidsövervakning och laststyrning | Sidan visar givare och reglage. OpenPLC kör sekvensen för pumpar och ventiler. Ett program kan därmed ladda och ladda ur lagret. |
| Data och styrning som underlag för frekvens och spänning | Kortet kan mäta och OpenPLC kan styra ställdon. En färdig frekvens- eller spänningsregulator mot elnätet ingår inte. |
| Signal från nätoperatör, topplast, arbitrage | Platsen där en sådan signal ska landa är OpenPLC på lådan. Gränssnittet som tar emot den, OpenADR eller motsvarande, ingår inte. |
| MQTT, BACnet, IEC 61850 | Ingår inte. Den byggda vägen är Modbus. |
| Virtuellt kraftverk, flera anläggningar som en enhet | En låda är en anläggning. SEAS central, som ska se flera lokala nät, är ritad och inte den låda som står i Montserrat. |
| Kärnserver, ThingsBoard, EMS-API | Ingår inte. Operatörssidan och FUXA är anläggningens egen scada, på lådan. |
| AI på edge (Jetson, Hailo) och AI i kärnan, samt GPT-assistenten | Ingår inte. |
| Svartstart av ett mikronät | Ingår inte. |
| Säkerhet mot elnätets krav | Lådan har lokal inloggning, skilda rättigheter att se och att styra, signerad licens för OpenPLC, och service som ringer ut så att klostret inte öppnar portar. Den hårda slingan kring nödstopp och tryck är skild från programmet. En certifiering mot elnätets säkerhetsstandarder är inte gjord. |

Arbetsflödet på bilderna blir därmed avklarat i de två första stegen. Givare och PLC samlar data och skickar dem till SEAS. Lådan bearbetar dem lokalt: visar dem, loggar dem och låter OpenPLC styra. Steg tre, kärnan som aggregerar och talar med energistyrsystem, och steg fyra, att en nätoperatörs order tas emot och verkställs lokalt, har sin verkställande ände i lådan men saknar ännu kärnan och ordergränssnittet.

Det som planen räknade som på väg, och som nu finns att rapportera, är installationspaketet och att program och beskrivning ligger på Github. Det som planen räknade som på väg, och som fortfarande är på väg, är assistenten. ThingsBoard var ryggraden i bilderna. I det nya systemet är ryggraden på anläggningen den egna sidan, FUXA och OpenPLC, så att Montserrat kan köras utan kärnservern. Kärnan kan läggas ovanpå när flera byggnader ska ses som en resurs mot nätet.
