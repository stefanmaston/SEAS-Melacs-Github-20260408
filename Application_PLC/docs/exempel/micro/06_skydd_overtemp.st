(* @MELACS SAFETY *)
(* Skyddsfunktion. Spärrar H-brygga 1 om AI10 är över 3000 i mer än en sekund.
   En skyddsfunktion kan bara spärra, aldrig driva en utgång. Bilden ligger i RAM
   och försvinner vid omstart av kortet, så den laddas upp igen efter varje start. *)
PROGRAM overtemp
  VAR
    ai10 AT %IW10 : WORD;
    hog : TON;
  END_VAR
  hog(IN := ai10 > 3000, PT := T#1s);
  MELACS_INHIBIT_H1 := hog.Q;
END_PROGRAM
