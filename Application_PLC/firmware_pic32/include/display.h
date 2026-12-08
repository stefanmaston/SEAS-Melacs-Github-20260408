#ifndef DISPLAY_H
#define DISPLAY_H

#include "plc_runtime.h"
#include "rtc.h"

#include <stdbool.h>
#include <stdint.h>

/*
 * Textskärmen på Genious-displayen. Displayen är en ren textterminal, 23 tecken
 * per rad. Loggan överst ritas av displayens egen firmware. All text kommer
 * härifrån och skickas en gång per datasampel.
 *
 * Överföringen är en stegmaskin som tar ett steg per anrop till display_poll.
 * Inget väntar, så Modbus och PLC-svepet påverkas inte, även om displayen
 * saknas eller är långsam.
 */
#define DISPLAY_COLS 23
#define DISPLAY_ROWS 10

/* Ett nibble i taget utan svar efter så här lång tid avbryter bildruta och markerar displayen som borta. */
#define DISPLAY_NIBBLE_TIMEOUT_MS 500u
/* Så ofta provas en borta markerad display igen. */
/* ATN hålls hög så här länge efter sista nibblet. */
#define DISPLAY_FINISH_MS 10u
#define DISPLAY_RETRY_MS 5000u

#ifndef FW_REV
#define FW_REV "dev"
#endif

void display_init(void);
/* Anropas när ett datasampel tagits. Startar en ny bildruta om ingen pågår. */
void display_request(void);
void display_poll(uint32_t now_ms);
bool display_present(void);
uint32_t display_frames(void);

/* Bygger texten, en NUL-avslutad rad per index. Prova gärna i tester. */
void display_compose(char rows[DISPLAY_ROWS][DISPLAY_COLS + 1], const RtcClock *clk,
                     const PlcStatus *st, uint32_t sample, int ok);

/*
 * Maskinvara. På kortet: pic32_display.c. ACK2 är låg när displayen är redo att ta emot
 * ett nibble och hög när den läst det. DATA hålls som ingångar mellan bildrutorna,
 * eftersom displayen då skickar knapptillstånd på samma ben.
 */
void display_hw_init(void);
void display_hw_atn(int high);
void display_hw_ack1(int high);
int display_hw_ack2(void);
void display_hw_data(uint8_t nibble);
void display_hw_data_release(void);

#endif
