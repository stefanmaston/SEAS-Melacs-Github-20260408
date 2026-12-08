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
