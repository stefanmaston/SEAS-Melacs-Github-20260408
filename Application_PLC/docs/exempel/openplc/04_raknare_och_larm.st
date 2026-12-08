(* Räknare och larm. Varje stigande flank på DIO1 räknas (till exempel en pulsgivare).
   Efter 100 pulser tänds SIP3 (JP6, LED3) tills DIO2 kvitterar och nollställer räknaren.
   Skriver också antalet till %QW14 (holding 114, noteringen), så det syns i loggen. *)
PROGRAM raknare
  VAR
    puls AT %IX0.1 : BOOL;
    kvittera AT %IX0.2 : BOOL;
    sip3 AT %QX4.3 : BOOL;
    note AT %QW14 : WORD;
    h1_dis AT %QX5.0 : BOOL;
    h2_dis AT %QX5.3 : BOOL;
    antal : CTU;
  END_VAR

  antal(CU := puls, R := kvittera, PV := 100);
  sip3 := antal.Q;
  note := INT_TO_WORD(antal.CV);

  h1_dis := TRUE;
  h2_dis := TRUE;
END_PROGRAM
