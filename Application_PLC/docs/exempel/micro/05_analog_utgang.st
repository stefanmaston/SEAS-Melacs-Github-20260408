(* @MELACS LOCAL *)
(* SIP4 (JP7, LED10) ger 10 V när spänningen på AD1 är över halva skalan och
   släpper först när den gått under en fjärdedel. Bara av och på, inget mellanläge. *)
PROGRAM analog
  VAR
    ad1 AT %IW1 : WORD;
    sip4 AT %QX4.4 : BOOL;
    on : BOOL;
  END_VAR
  on := (ad1 > 2048) OR (on AND (ad1 > 1024));
  sip4 := on;
END_PROGRAM
