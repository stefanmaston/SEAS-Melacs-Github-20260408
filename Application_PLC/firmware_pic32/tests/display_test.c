#include "display.h"

#include <stdio.h>
#include <string.h>

/*
 * En modell av displayens mottagning (Logo.c i displayens firmware) kopplas på de
 * maskinvarukrokar som display.c använder. Bildrutan som hamnar i modellens
 * 23 x 10 tecken jämförs med texten som display_compose byggt.
 */

static int g_fails;

static void expect(int cond, const char *msg)
{
    if (!cond) {
        fprintf(stderr, "fel: %s\n", msg);
        g_fails++;
    }
}

static int m_atn;
static int m_ack1;
static int m_ack2 = 1;
static uint8_t m_data;
static int m_data_out;
static int m_attached = 1;
static int m_phase;
static int m_w2;
static int m_start;
static int m_col;
static int m_line;
static unsigned m_nibble;
static int m_stale;
static char m_screen[10][DISPLAY_COLS + 1];

static void model_reset(void)
{
    int i;

    m_atn = 0;
    m_ack1 = 0;
    m_ack2 = 1;
    m_data_out = 0;
    m_attached = 1;
    m_phase = 0;
    m_w2 = 0;
    m_start = 0;
    m_col = 0;
    m_line = 0;
    m_nibble = 0;
    m_stale = 0;
    for (i = 0; i < 10; i++) {
        memset(m_screen[i], ' ', DISPLAY_COLS);
        m_screen[i][DISPLAY_COLS] = 0;
    }
}

/* Samma ordning som i Logo.c efter att ett nibble lästs. */
static void model_take(unsigned value)
{
    if (m_w2 == 1) {
        m_nibble = (m_nibble << 4) + (value & 0xFu);
    } else {
        m_nibble = value & 0xFu;
    }
    m_w2++;
    if (m_nibble == 10) {
        m_w2 = 0;
        m_start = 1;
        m_col = 0;
        m_line = 0;
    }
    if (m_start && m_w2 == 2) {
        m_screen[m_line][m_col++] = (char)m_nibble;
        m_nibble = 0;
        m_w2 = 0;
    }
    if (m_col == DISPLAY_COLS) {
        m_col = 0;
        m_line++;
    }
    if (m_line == 10) {
        m_line = 0;
    }
}

static void model_step(void)
{
    if (!m_attached) {
        return;
    }
    if (!m_atn) {
        /* Missar displayen att ACK1 gick låg innan ATN föll blir D_ACK1 kvar hög i Logo.c. */
        if (m_phase == 2) {
            m_stale = 1;
        }
        m_ack2 = 1;
        m_phase = 0;
        return;
    }
    switch (m_phase) {
    case 0:
        if (m_stale) {
            /* Falskt nibble direkt vid ATN hög, linjerna är då flytande. */
            model_take(0x7u);
            m_stale = 0;
            m_ack2 = 1;
            m_phase = 2;
            break;
        }
        m_ack2 = 0;
        m_phase = 1;
        break;
    case 1:
        if (m_ack1) {
            model_take(m_data & 0xFu);
            m_ack2 = 1;
            m_phase = 2;
        }
        break;
    default:
        if (!m_ack1) {
            m_phase = 0;
        }
        break;
    }
}

void display_hw_init(void) {}
void display_hw_atn(int high) { m_atn = high; }
void display_hw_ack1(int high) { m_ack1 = high; }
int display_hw_ack2(void) { return m_attached ? m_ack2 : 1; }
void display_hw_data(uint8_t nibble)
{
    m_data = nibble;
    m_data_out = 1;
}
void display_hw_data_release(void) { m_data_out = 0; }

static uint32_t run_frame(uint32_t now)
{
    int guard = 0;

    while (guard++ < 20000) {
        model_step();
        display_poll(now);
        now++;
        if (!m_atn && guard > 2) {
            break;
        }
    }
    return now;
}

int test_display(void)
{
    char rows[DISPLAY_ROWS][DISPLAY_COLS + 1];
    RtcClock clk = { 2026, 12, 8, 12, 31, 7, 2 };
    PlcStatus st;
    uint32_t now = 1000;
    int i;

    g_fails = 0;

    memset(&st, 0, sizeof(st));
    st.scan_count = 123456;
    st.log_count = 21;
    display_compose(rows, &clk, &st, 42, 1);
    expect(strncmp(rows[0], "Rev: ", 5) == 0, "rad 0 börjar med Rev:");
    expect(strncmp(rows[1], "Comp: ", 6) == 0, "rad 1 börjar med Comp:");
    {
        char comp[DISPLAY_COLS + 1];
        int n;

        strcpy(comp, rows[1]);
        n = (int)strlen(comp);
        while (n > 0 && comp[n - 1] == ' ') {
            comp[--n] = 0;
        }
        expect(strstr(comp, "  ") == NULL, "ett enda blanksteg i Comp:");
        expect(comp[n - 3] == ':' || comp[n - 2] == ':', "Comp: slutar på klockslag");
    }
    expect(strncmp(rows[2], "Time: 12:31:07", 14) == 0, "klockslag");
    expect(strncmp(rows[3], "Date: 2026-12-08", 16) == 0, "datum");
    expect(strncmp(rows[4], "Smpl: 0000042 .", 15) == 0, "samlingsräknare");
    expect(strncmp(rows[5], "Cycl: 00123456", 14) == 0, "styrcykelräknare");
    expect(strncmp(rows[6], "Logg: 00021 OK", 14) == 0, "loggräknare");
    expect(strspn(rows[7], " ") == DISPLAY_COLS && strspn(rows[9], " ") == DISPLAY_COLS, "raderna under Logg: är tomma");
    for (i = 0; i < DISPLAY_ROWS; i++) {
        expect(strlen(rows[i]) == DISPLAY_COLS, "alla rader har samma bredd");
    }
    display_compose(rows, &clk, &st, 43, 0);
    expect(strncmp(rows[4], "Smpl: 0000043 *", 15) == 0, "pulstecknet växlar");
    expect(strncmp(rows[6], "Logg: 00021 FEL", 15) == 0, "logg som misslyckats");

    /* Hel bildruta mot en fungerande display. */
    model_reset();
    display_init();
    display_request();
    now = run_frame(now);
    expect(display_frames() == 1 && display_present(), "en bildruta skickad");
    expect(m_atn == 0 && m_ack1 == 0 && m_data_out == 0, "ATN låg och DATA släppt efteråt");
    expect(strncmp(m_screen[0], "Rev: ", 5) == 0, "Rev: syns på skärmen");
    expect(strncmp(m_screen[1], "Comp: ", 6) == 0, "Comp: syns på skärmen");
    expect(strncmp(m_screen[2], "Time: ", 6) == 0 && m_screen[2][8] == ':', "Time: syns på skärmen");
    expect(strncmp(m_screen[3], "Date: ", 6) == 0, "Date: syns på skärmen");
    expect(strncmp(m_screen[4], "Smpl: 0000001 *", 15) == 0, "första samplet");
    expect(strncmp(m_screen[6], "Logg: ", 6) == 0, "Logg: syns på skärmen");
    expect(strspn(m_screen[7], " ") == DISPLAY_COLS, "rad 8 är tom");
    expect(strspn(m_screen[8], " ") == DISPLAY_COLS, "rad 9 är tom");

    display_request();
    now = run_frame(now);
    expect(display_frames() == 2, "andra bildrutan");
    expect(strncmp(m_screen[4], "Smpl: 0000002 .", 15) == 0, "räknaren går framåt");
    expect(strspn(m_screen[8], " ") == DISPLAY_COLS && strspn(m_screen[9], " ") == DISPLAY_COLS,
           "inga lösa tecken på rad 9 och 10");

    /* Displayen stod mitt i ett tecken när bildrutan började. */
    m_w2 = 1;
    m_nibble = 3;
    m_start = 1;
    display_request();
    now = run_frame(now);
    expect(display_frames() == 3, "tredje bildrutan");
    expect(strncmp(m_screen[0], "Rev: ", 5) == 0 && strncmp(m_screen[4], "Smpl: 0000003 *", 15) == 0,
           "bildrutan ritas rätt trots halvt tecken");

    /* Ingen display ansluten. */
    model_reset();
    m_attached = 0;
    display_init();
    display_request();
    now = run_frame(now);
    expect(!display_present(), "saknad display markeras");
    expect(m_atn == 0 && m_data_out == 0, "ATN låg och DATA släppt efter avbrott");
    display_request();
    now = run_frame(now);
    expect(display_frames() == 0 && m_atn == 0, "ingen ny bildruta före omprovningen");
    now += DISPLAY_RETRY_MS;
    m_attached = 1;
    model_reset();
    display_request();
    now = run_frame(now);
    expect(display_present() && display_frames() == 1, "displayen hittas igen efter omprovningen");
    expect(strncmp(m_screen[6], "Logg: ", 6) == 0,
           "skärmbilden återställs helt när displayen fått matning igen");

    if (g_fails) {
        fprintf(stderr, "display: %d fel\n", g_fails);
    }
    return g_fails;
}
