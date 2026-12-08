(* Mjukstart av H-brygga 1. EJ PROVKÖRD. Kör först utan last och med strömbegränsad matning.
   Bryggan släpps (h1_dis := FALSE) bara medan DIO3 är hög. Fyllfaktorn på A-sidan ökar
   mjukt med 1 procent per programvarv upp till cirka 61 procent. Värdet är 0 till 65535 och 65535 betyder 100 procent.
   Bryggan stängs direkt och fyllfaktorn nollas när DIO3 går låg.
   Interlocks i kortet (holding 300 och framåt) och skyddsbilden får spärra bryggan
   oavsett vad programmet gör. *)
PROGRAM mjukstart
  VAR
    kor AT %IX0.3 : BOOL;
    h1_dis AT %QX5.0 : BOOL;
    h1_bli AT %QX5.2 : BOOL;
    h1_ahi AT %QW10 : WORD;
    h2_dis AT %QX5.3 : BOOL;
    duty : UINT := 0;
  END_VAR

  IF kor THEN
    h1_dis := FALSE;
    h1_bli := TRUE;
    IF duty < 40000 THEN
      duty := duty + 655;
    END_IF;
  ELSE
    h1_dis := TRUE;
    h1_bli := FALSE;
    duty := 0;
  END_IF;

  h1_ahi := UINT_TO_WORD(duty);
  h2_dis := TRUE;
END_PROGRAM
