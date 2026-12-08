#include "display.h"

#include <string.h>

/*
 * Protokollet är OEM:s display.c och displayens Logo.c, sedda från Melacs7-sidan:
 *
 *   ATN hög under hela bildrutan.
 *   Först nibble 0 och sedan nibble 10. Tio ställer markören längst upp till vänster.
 *   Nollan gör att starten tas även om en tidigare bildruta avbröts mitt i ett tecken,
 *   eftersom displayen då fortfarande väntar på resten av tecknet.
 *   Varje tecken skickas som två nibble, hög först.
 *   För varje nibble: vänta tills ACK2 är låg, lägg nibble på DATA0–3, ACK1 hög,
 *   vänta tills ACK2 är hög, ACK1 låg.
 *   Efter sista tecknet går ATN låg och DATA släpps.
 *
 * Displayen bryter ett tecken som råkar vara 10. Texten här är vanlig ASCII.
 */

#define START_NIBBLE 10u

enum {
    ST_IDLE,
    ST_READY,
    ST_ACK,
    ST_FINISH
};

static int g_state;
static bool g_pending;
static bool g_present = true;
static bool g_dark;
static uint32_t g_retry_at;
static uint32_t g_phase_ms;
static uint32_t g_samples;
static uint32_t g_frames;
static uint16_t g_pos;
static char g_rows[DISPLAY_ROWS][DISPLAY_COLS + 1];

#define TOTAL_NIBBLES (2u + 2u * DISPLAY_ROWS * DISPLAY_COLS)

static int put_text(char *dst, int at, const char *text)
{
    while (*text && at < DISPLAY_COLS) {
        dst[at++] = *text++;
    }
    return at;
}

static int put_uint(char *dst, int at, uint32_t value, int width)
{
    char tmp[10];
    int n = 0;
    int i;

    do {
        tmp[n++] = (char)('0' + value % 10u);
        value /= 10u;
    } while (value != 0 && n < 10);
    for (i = n; i < width && at < DISPLAY_COLS; i++) {
        dst[at++] = '0';
    }
    while (n > 0 && at < DISPLAY_COLS) {
        dst[at++] = tmp[--n];
    }
    return at;
}

static void finish_row(char *row, int at)
{
    while (at < DISPLAY_COLS) {
        row[at++] = ' ';
    }
    row[DISPLAY_COLS] = 0;
}

void display_compose(char rows[DISPLAY_ROWS][DISPLAY_COLS + 1], const RtcClock *clk,
                     const PlcStatus *st, uint32_t sample, int ok)
{
    const char *stamp = __DATE__ " " __TIME__;
    int at;

    /* Rev: byggd revision. */
    at = put_text(rows[0], 0, "Rev: ");
    at = put_text(rows[0], at, FW_REV);
    finish_row(rows[0], at);

    /* Comp: datum och klockslag utan sekunder, med ett enda blanksteg mellan delarna.
     * __DATE__ fyller ut dagen med blanksteg ("Dec  8 2026"). */
    at = put_text(rows[1], 0, "Comp: ");
    {
        char tmp[24];
        int n = 0;
        int i;

        for (i = 0; stamp[i] && n < (int)sizeof(tmp) - 1; i++) {
            if (stamp[i] == ' ' && (n == 0 || tmp[n - 1] == ' ')) {
                continue;
            }
            tmp[n++] = stamp[i];
        }
        if (n >= 3) {
            n -= 3; /* ":SS" */
        }
        for (i = 0; i < n && at < DISPLAY_COLS; i++) {
            rows[1][at++] = tmp[i];
        }
    }
    finish_row(rows[1], at);

    /* Time: och Date: från kortets klocka. */
    at = put_text(rows[2], 0, "Time: ");
    at = put_uint(rows[2], at, clk->hour, 2);
    at = put_text(rows[2], at, ":");
    at = put_uint(rows[2], at, clk->minute, 2);
    at = put_text(rows[2], at, ":");
    at = put_uint(rows[2], at, clk->second, 2);
    finish_row(rows[2], at);

    at = put_text(rows[3], 0, "Date: ");
    at = put_uint(rows[3], at, clk->year, 4);
    at = put_text(rows[3], at, "-");
    at = put_uint(rows[3], at, clk->month, 2);
    at = put_text(rows[3], at, "-");
    at = put_uint(rows[3], at, clk->day, 2);
    finish_row(rows[3], at);

    /* Räknare som ändras för varje sampel och varje styrcykel visar att kortet lever. */
    at = put_text(rows[4], 0, "Smpl: ");
    at = put_uint(rows[4], at, sample, 7);
    at = put_text(rows[4], at, (sample & 1u) ? " *" : " .");
    finish_row(rows[4], at);

    at = put_text(rows[5], 0, "Cycl: ");
    at = put_uint(rows[5], at, st->scan_count, 8);
    finish_row(rows[5], at);

    at = put_text(rows[6], 0, "Logg: ");
    at = put_uint(rows[6], at, st->log_count, 5);
    at = put_text(rows[6], at, ok ? " OK" : " FEL");
    finish_row(rows[6], at);

    /* Raderna under den sista textraden är tomma. De skickas ändå, så att lösa tecken
     * som kan ha hamnat där suddas ut. */
    {
        int r;

        for (r = 7; r < DISPLAY_ROWS; r++) {
            finish_row(rows[r], 0);
        }
    }

}

void display_init(void)
{
    display_hw_init();
    display_hw_atn(0);
    display_hw_ack1(0);
    display_hw_data_release();
    g_state = ST_IDLE;
    g_pending = false;
    g_present = true;
    g_dark = false;
    g_retry_at = 0;
    g_samples = 0;
    g_frames = 0;
    g_pos = 0;
}

void display_request(void)
{
    g_samples++;
    g_pending = true;
}

bool display_present(void)
{
    return g_present;
}

uint32_t display_frames(void)
{
    return g_frames;
}

static uint8_t nibble_at(uint16_t pos)
{
    uint16_t index;
    uint8_t ch;

    if (pos == 0) {
        return 0;
    }
    if (pos == 1) {
        return START_NIBBLE;
    }
    index = (uint16_t)((pos - 2u) >> 1);
    ch = (uint8_t)g_rows[index / DISPLAY_COLS][index % DISPLAY_COLS];
    return (pos & 1u) ? (uint8_t)(ch & 0x0Fu) : (uint8_t)(ch >> 4);
}

static void abort_frame(uint32_t now)
{
    display_hw_ack1(0);
    display_hw_atn(0);
    display_hw_data_release();
    g_state = ST_IDLE;
    g_present = false;
    g_dark = true;
    g_retry_at = now + DISPLAY_RETRY_MS;
}

void display_poll(uint32_t now)
{
    switch (g_state) {
    case ST_IDLE:
        if (!g_pending) {
            return;
        }
        if (g_dark && (int32_t)(now - g_retry_at) < 0) {
            g_pending = false;
            return;
        }
        {
            RtcClock clk;
            const PlcStatus *st = plc_status();

            rtc_get(&clk);
            display_compose(g_rows, &clk, st, g_samples, st->logger_ok ? 1 : 0);
        }
        g_pending = false;
        g_pos = 0;
        display_hw_atn(1);
        g_state = ST_READY;
        g_phase_ms = now;
        return;

    case ST_READY:
        if (!display_hw_ack2()) {
            display_hw_data(nibble_at(g_pos));
            display_hw_ack1(1);
            g_state = ST_ACK;
            g_phase_ms = now;
        } else if (now - g_phase_ms > DISPLAY_NIBBLE_TIMEOUT_MS) {
            abort_frame(now);
        }
        return;

    case ST_ACK:
        if (display_hw_ack2()) {
            display_hw_ack1(0);
            g_pos++;
            if (g_pos >= TOTAL_NIBBLES) {
                /* ATN ligger kvar hög en stund så att displayen hinner se att ACK1 gick låg.
                 * Går ATN låg först missar displayen det och läser ett falskt nibble i början
                 * av nästa bildruta, vilket blir ett slumpmässigt tecken på rad 9. */
                display_hw_data_release();
                g_state = ST_FINISH;
                g_phase_ms = now;
            } else {
                g_state = ST_READY;
                g_phase_ms = now;
            }
        } else if (now - g_phase_ms > DISPLAY_NIBBLE_TIMEOUT_MS) {
            abort_frame(now);
        }
        return;

    case ST_FINISH:
        if (now - g_phase_ms >= DISPLAY_FINISH_MS) {
            display_hw_atn(0);
            g_state = ST_IDLE;
            g_present = true;
            g_dark = false;
            g_frames++;
        }
        return;

    default:
        g_state = ST_IDLE;
        return;
    }
}
