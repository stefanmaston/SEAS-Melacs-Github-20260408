(* @MELACS LOCAL *)
(* Pumpen på SIP2 (JP5, LED4) startar när nivåvakten på DIO1 ger hög nivå.
   Den fortsätter 30 sekunder efter att nivån gått låg (efterlopp). Tidtagaren
   TON mäter hur länge nivån varit låg. *)
PROGRAM pump
  VAR
    niva AT %IX0.1 : BOOL;
    sip2 AT %QX4.2 : BOOL;
    lag : TON;
    gar : BOOL;
  END_VAR
  lag(IN := NOT niva, PT := T#30s);
  gar := niva OR (gar AND NOT lag.Q);
  sip2 := gar;
END_PROGRAM
