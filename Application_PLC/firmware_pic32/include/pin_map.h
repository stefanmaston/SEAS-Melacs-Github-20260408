#ifndef PIN_MAP_H
#define PIN_MAP_H

/*
 * PIC32MX795F512L på MELACS7 R3A.
 * Samma ben som OEM-kortet. Namnen är pin-nummer för PLC, inte pump, fläkt eller brännare.
 * U1-pin och J1-nät kommer från MELACS7_R3A och MCU-kortet R3A.
 *
 * DIO0–DIO3 är ingångar. DIO4–DIO7 är utgångar.
 */

#define PIN_DIO0_TRIS TRISDbits.TRISD11
#define PIN_DIO0_LAT  LATDbits.LATD11
#define PIN_DIO0_PORT _RD11
#define PIN_DIO0_U1   71

#define PIN_DIO1_TRIS TRISDbits.TRISD9
#define PIN_DIO1_LAT  LATDbits.LATD9
#define PIN_DIO1_PORT _RD9
#define PIN_DIO1_U1   69

#define PIN_DIO2_TRIS TRISDbits.TRISD8
#define PIN_DIO2_LAT  LATDbits.LATD8
#define PIN_DIO2_PORT _RD8
#define PIN_DIO2_U1   68

#define PIN_DIO3_TRIS TRISDbits.TRISD10
#define PIN_DIO3_LAT  LATDbits.LATD10
#define PIN_DIO3_PORT _RD10
#define PIN_DIO3_U1   70

#define PIN_DIO4_TRIS TRISBbits.TRISB8
#define PIN_DIO4_LAT  LATBbits.LATB8
#define PIN_DIO4_PORT _RB8

#define PIN_DIO5_TRIS TRISBbits.TRISB0
#define PIN_DIO5_LAT  LATBbits.LATB0
#define PIN_DIO5_PORT _RB0
#define PIN_DIO5_U1   25

#define PIN_DIO6_TRIS TRISBbits.TRISB1
#define PIN_DIO6_LAT  LATBbits.LATB1
#define PIN_DIO6_PORT _RB1
#define PIN_DIO6_U1   24

#define PIN_DIO7_TRIS TRISBbits.TRISB2
#define PIN_DIO7_LAT  LATBbits.LATB2
#define PIN_DIO7_PORT _RB2
#define PIN_DIO7_U1   23

/*
 * Kortet har fyra reläer K1–K4 (JP3–JP6, LED1, LED2, LED4, LED3) som drivs av T2, T1, T4 och T3.
 * Registren SIP0–SIP3 följer reläernas ordning på kortet: SIP0 = K1 = JP3 = LED1,
 * SIP1 = K2 = JP4 = LED2, SIP2 = K3 = JP5 = LED4 och SIP3 = K4 = JP6 = LED3.
 *
 * Benen är kortets, uppmätta mot kortet och inte OEM:s namn:
 *   K1 (T2): RA3 och RF13. T2-basen ligger kvar på gamla SIP1-nätet, RF13 (ben 39, ex UART5 TX).
 *   K2 (T1): RA1 (TCK, så JTAG stängs i io_init).
 *   K3 (T4): RB12.
 *   K4 (T3): RA2 och RF12 (ben 40, ex UART5 RX). RF12 är gamla SIP2-nätet.
 * Trådändring 3 och 4 i MLC-2022-002_RevB är alltså inte gjorda. Båda benen i varje par drivs lika,
 * och RS485-nodbussen på UART5 är borttagen.
 *
 * SIP4–SIP7 är inga reläer. De matar var sitt RC-filter (360 kΩ och 470 nF) och en LM258-förstärkare
 * som ger fyra analoga utgångar, JP7–JP10 med LED10–LED13. Som digital utgång ger de 0 V eller cirka 10 V.
 */
#define PIN_K1_TRIS  TRISAbits.TRISA3
#define PIN_K1_LAT   LATAbits.LATA3
#define PIN_K1B_TRIS TRISFbits.TRISF13
#define PIN_K1B_LAT  LATFbits.LATF13
#define PIN_K2_TRIS  TRISAbits.TRISA1
#define PIN_K2_LAT   LATAbits.LATA1
#define PIN_K3_TRIS  TRISBbits.TRISB12
#define PIN_K3_LAT   LATBbits.LATB12
#define PIN_K4_TRIS  TRISAbits.TRISA2
#define PIN_K4_LAT   LATAbits.LATA2
#define PIN_K4B_TRIS TRISFbits.TRISF12
#define PIN_K4B_LAT  LATFbits.LATF12
/* SIP4 matar analog utgång JP7 och LED10. Låg nivå är 0 V. */
#define PIN_SIP4_TRIS TRISDbits.TRISD12
#define PIN_SIP4_LAT  LATDbits.LATD12
#define PIN_SIP5_TRIS TRISCbits.TRISC13
#define PIN_SIP5_LAT  LATCbits.LATC13
#define PIN_SIP6_TRIS TRISCbits.TRISC14
#define PIN_SIP6_LAT  LATCbits.LATC14
#define PIN_SIP7_TRIS TRISDbits.TRISD13
#define PIN_SIP7_LAT  LATDbits.LATD13

/*
 * Sensormatning (VCCout_ON, RA0). Hög nivå drar relä K5, som kopplar 5 V via
 * säkring Fuse1 (0,4 A) till stift 1 på AN0–AN7 och IO0–IO7. Efter reset är RA0 en
 * ingång och reläet är av, så pinnen måste göras till utgång och sättas hög.
 * OEM-koden gör samma sak i setup.c.
 */
#define PIN_VCCOUT_ON_TRIS TRISAbits.TRISA0
#define PIN_VCCOUT_ON_LAT  LATAbits.LATA0

/* LED7, gul minnesdiod. 3V3 via motstånd, så låg nivå tänder. */
#define PIN_LED7_TRIS TRISFbits.TRISF1
#define PIN_LED7_LAT  LATFbits.LATF1

/* Summer på RF4. Hög nivå ger ton. */
#define PIN_BUZZER_TRIS TRISFbits.TRISF4
#define PIN_BUZZER_LAT  LATFbits.LATF4

/* Gemensam SPI3-buss: SCK RD15, MOSI RF8, MISO RF2. */
#define PIN_SPI_SCK_TRIS  TRISDbits.TRISD15
#define PIN_SPI_SCK_LAT   LATDbits.LATD15
#define PIN_SPI_MOSI_TRIS TRISFbits.TRISF8
#define PIN_SPI_MOSI_LAT  LATFbits.LATF8
#define PIN_SPI_MISO_TRIS TRISFbits.TRISF2
#define PIN_SPI_MISO_PORT PORTFbits.RF2
#define PIN_CS_AD_TRIS    TRISGbits.TRISG0
#define PIN_CS_AD_LAT     LATGbits.LATG0
#define PIN_CS_RTC_TRIS   TRISGbits.TRISG1
#define PIN_CS_RTC_LAT    LATGbits.LATG1
#define PIN_CS_SD_TRIS    TRISFbits.TRISF5
#define PIN_CS_SD_LAT     LATFbits.LATF5
#define PIN_CS_ETH_TRIS   TRISAbits.TRISA6
#define PIN_CS_ETH_LAT    LATAbits.LATA6

/*
 * Odelbara SET/CLR-skrivningar för ben som delar port med H-bryggornas
 * spärr- och lågsidesben (port A, E och G). Timer1-avbrottet sätter de benen,
 * och en vanlig bitfältsskrivning (läs-ändra-skriv) i huvudloopen kan annars
 * skriva tillbaka ett gammalt värde.
 */
#define PIN_CS_AD_HI()    (LATGSET = 1u << 0)
#define PIN_CS_AD_LO()    (LATGCLR = 1u << 0)
#define PIN_CS_RTC_HI()   (LATGSET = 1u << 1)
#define PIN_CS_RTC_LO()   (LATGCLR = 1u << 1)
#define PIN_CS_ETH_HI()   (LATASET = 1u << 6)
#define PIN_CS_ETH_LO()   (LATACLR = 1u << 6)

#define PIN_H1_DIS_TRIS TRISAbits.TRISA14
#define PIN_H1_DIS_LAT  LATAbits.LATA14
#define PIN_H1_AHI_TRIS TRISDbits.TRISD0
#define PIN_H1_AHI_LAT  LATDbits.LATD0
#define PIN_H1_ALI_TRIS TRISGbits.TRISG9
#define PIN_H1_ALI_LAT  LATGbits.LATG9
#define PIN_H1_BHI_TRIS TRISDbits.TRISD1
#define PIN_H1_BHI_LAT  LATDbits.LATD1
#define PIN_H1_BLI_TRIS TRISGbits.TRISG13
#define PIN_H1_BLI_LAT  LATGbits.LATG13

#define PIN_H2_DIS_TRIS TRISAbits.TRISA15
#define PIN_H2_DIS_LAT  LATAbits.LATA15
#define PIN_H2_AHI_TRIS TRISDbits.TRISD2
#define PIN_H2_AHI_LAT  LATDbits.LATD2
#define PIN_H2_ALI_TRIS TRISEbits.TRISE7
#define PIN_H2_ALI_LAT  LATEbits.LATE7
#define PIN_H2_BHI_TRIS TRISDbits.TRISD3
#define PIN_H2_BHI_LAT  LATDbits.LATD3
#define PIN_H2_BLI_TRIS TRISEbits.TRISE3
#define PIN_H2_BLI_LAT  LATEbits.LATE3

/* Odelbara skrivningar som avbrottets förregling använder. */
#define PIN_H1_DIS_SET()  (LATASET = 1u << 14)
#define PIN_H2_DIS_SET()  (LATASET = 1u << 15)
#define PIN_H1_ALI_CLR()  (LATGCLR = 1u << 9)
#define PIN_H1_BLI_CLR()  (LATGCLR = 1u << 13)
#define PIN_H2_ALI_CLR()  (LATECLR = 1u << 7)
#define PIN_H2_BLI_CLR()  (LATECLR = 1u << 3)

/*
 * RS485-nodbussen på UART5 är borttagen. RF13 (ben 39) är nu SIP1 och RG6 används bara av displayen.
 */

/*
 * Inbyggd ADC, samma skanningsordning som på kortet:
 * AN0 RB0, AN1 RB1, AN2 RB2, AN3 RB3, AN4 RB4, AN5 RB5,
 * AN10 RB10, AN13 RB13, AN14 RB14, AN15 RB15.
 * AD0–AD7 är de åtta yttre analogkanalerna.
 * AI10–AI15 är ingångsregister 10–15. AO0–AO2 är holding 100–102.
 */

/*
 * Genious-displayen, fyra bitar plus handskakning. Benen är OEM:s (pinDefines.h).
 */
#define PIN_DISP_ATN_TRIS   TRISCbits.TRISC2
#define PIN_DISP_ATN_LAT    LATCbits.LATC2
#define PIN_DISP_ACK1_TRIS  TRISEbits.TRISE0
#define PIN_DISP_ACK1_LAT   LATEbits.LATE0
#define PIN_DISP_ACK2_TRIS  TRISCbits.TRISC1
#define PIN_DISP_ACK2_PORT  PORTCbits.RC1
#define PIN_DISP_D0_TRIS    TRISGbits.TRISG6
#define PIN_DISP_D0_LAT     LATGbits.LATG6
#define PIN_DISP_D1_TRIS    TRISEbits.TRISE4
#define PIN_DISP_D1_LAT     LATEbits.LATE4
#define PIN_DISP_D2_TRIS    TRISGbits.TRISG15
#define PIN_DISP_D2_LAT     LATGbits.LATG15
#define PIN_DISP_D3_TRIS    TRISEbits.TRISE5
#define PIN_DISP_D3_LAT     LATEbits.LATE5

#endif
