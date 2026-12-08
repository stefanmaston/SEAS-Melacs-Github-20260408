(* @MELACS LOCAL *)
(* En tryckknapp på DIO0 slår SIP0 (JP3, LED1) på och av. R_TRIG ger en enda
   puls när knappen trycks ner, så ett långt tryck vippar bara en gång. *)
PROGRAM vippa
  VAR
    knapp AT %IX0.0 : BOOL;
    sip0 AT %QX4.0 : BOOL;
    flank : R_TRIG;
    lage : BOOL;
  END_VAR
  flank(CLK := knapp);
  lage := lage XOR flank.Q;
  sip0 := lage;
END_PROGRAM
