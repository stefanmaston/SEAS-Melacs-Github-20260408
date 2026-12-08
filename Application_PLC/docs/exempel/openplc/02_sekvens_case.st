(* Sekvens med CASE. En knapp på DIO0 startar en tvåstegs sekvens:
   SIP0 på i 5 sekunder, sedan SIP1 på i 10 sekunder, sedan klart.
   Varje steg är en rad i CASE. TON ger fördröjningen. *)
PROGRAM sekvens
  VAR
    start AT %IX0.0 : BOOL;
    sip0 AT %QX4.0 : BOOL;
    sip1 AT %QX4.1 : BOOL;
    h1_dis AT %QX5.0 : BOOL;
    h2_dis AT %QX5.3 : BOOL;
    steg : INT := 0;
    t1 : TON;
    t2 : TON;
    flank : R_TRIG;
  END_VAR

  flank(CLK := start);

  CASE steg OF
    0:
      IF flank.Q THEN steg := 1; END_IF;
    1:
      sip0 := TRUE;
      IF t1.Q THEN steg := 2; END_IF;
    2:
      sip0 := FALSE;
      sip1 := TRUE;
      IF t2.Q THEN steg := 3; END_IF;
    3:
      sip1 := FALSE;
      steg := 0;
  END_CASE;

  t1(IN := steg = 1, PT := T#5s);
  t2(IN := steg = 2, PT := T#10s);

  IF steg = 0 THEN
    sip0 := FALSE;
    sip1 := FALSE;
  END_IF;

  h1_dis := TRUE;
  h2_dis := TRUE;
END_PROGRAM
