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
