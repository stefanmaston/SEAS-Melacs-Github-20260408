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
