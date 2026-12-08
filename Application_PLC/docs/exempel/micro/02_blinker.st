(* @MELACS LOCAL *)
(* Blinkar DIO4 en halv sekund på och en halv sekund av. Ett svep är 10 ms,
   så T#500ms blir 50 svep. Två tidtagare växlar läget. *)
PROGRAM blinker
  VAR
    dio4 AT %QX0.0 : BOOL;
    ton_on : TON;
    ton_off : TON;
    state : BOOL;
  END_VAR
  ton_on(IN := NOT state, PT := T#500ms);
  ton_off(IN := state, PT := T#500ms);
  state := (NOT state AND ton_on.Q) OR (state AND NOT ton_off.Q);
  dio4 := state;
END_PROGRAM
