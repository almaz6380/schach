// Eröffnungstraining: 12 wichtige Eröffnungen mit je zwei Varianten (Linien) in englischer Kurzschrift.
// farbe: 0 = du spielst Weiß, 1 = du spielst Schwarz (dann beginnt der Computer). Der Computer spielt die Züge der Gegenseite aus der Linie.
// de: Name, Idee (ein bis zwei Sätze) und Namen der Linien. Übersetzungen stehen in sprachen/xx.js unter „training“, in derselben Reihenfolge.
window.ERÖFFNUNGSTRAINING = [
  { farbe: 0, linien: ['e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d3 d6 O-O O-O', 'e4 e5 Nf3 Nc6 Bc4 Nf6 d3 Be7 O-O O-O Re1 d6'],
    de: { n: 'Italienische Partie', i: 'Der Läufer zielt von c4 auf f7, den schwächsten Punkt von Schwarz. Schnell entwickeln und früh rochieren.', l: ['Giuoco Piano', 'Zweispringerspiel'] } },
  { farbe: 0, linien: ['e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7 Re1 b5 Bb3 d6 c3 O-O', 'e4 e5 Nf3 Nc6 Bb5 Nf6 O-O Nxe4 d4 Nd6 Bxc6 dxc6 dxe5 Nf5'],
    de: { n: 'Spanische Partie', i: 'Der Läufer auf b5 setzt den Springer unter Druck, der den Bauern e5 deckt. Eine der ältesten und reichsten Eröffnungen.', l: ['Hauptvariante', 'Berliner Verteidigung'] } },
  { farbe: 0, linien: ['d4 d5 c4 e6 Nc3 Nf6 Bg5 Be7 e3 O-O Nf3 h6', 'd4 d5 c4 dxc4 Nf3 Nf6 e3 e6 Bxc4 c5 O-O a6'],
    de: { n: 'Damengambit', i: 'Weiß bietet den c-Bauern an, um Schwarz aus der Mitte zu locken. Nimmt Schwarz ihn, holt Weiß ihn meist bequem zurück.', l: ['Abgelehnt', 'Angenommen'] } },
  { farbe: 0, linien: ['d4 d5 Bf4 Nf6 e3 e6 Nf3 c5 c3 Nc6 Nbd2 Bd6 Bg3 O-O', 'd4 Nf6 Bf4 g6 e3 Bg7 Nf3 O-O Be2 d6 h3 c5'],
    de: { n: 'Londoner System', i: 'Ein einfacher Aufbau mit d4, Lf4, e3, Sf3 und c3. Fast immer spielbar und mit wenig Theorie.', l: ['Gegen d5', 'Gegen den Königsindischen Aufbau'] } },
  { farbe: 0, linien: ['e4 e5 Nf3 Nc6 d4 exd4 Nxd4 Bc5 Be3 Qf6 c3 Nge7 Bc4 O-O', 'e4 e5 Nf3 Nc6 d4 exd4 Nxd4 Nf6 Nxc6 bxc6 e5 Qe7 Qe2 Nd5'],
    de: { n: 'Schottische Partie', i: 'Weiß öffnet mit d4 sofort die Mitte und tauscht den Bauern e5 ab. Klare Stellungen mit freiem Figurenspiel.', l: ['Mit Lc5', 'Mit Sf6'] } },
  { farbe: 0, linien: ['c4 e5 Nc3 Nf6 Nf3 Nc6 g3 d5 cxd5 Nxd5 Bg2 Nb6 O-O Be7', 'c4 c5 Nc3 Nc6 g3 g6 Bg2 Bg7 Nf3 Nf6 O-O O-O'],
    de: { n: 'Englische Eröffnung', i: 'Weiß beginnt mit c4 und kontrolliert d5 von der Seite. Ruhig und flexibel, oft mit dem Läufer auf g2.', l: ['Gegen e5', 'Symmetrisch'] } },
  { farbe: 1, linien: ['e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6 Be2 e5 Nb3 Be7', 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 g6 Be2 Bg7 O-O O-O'],
    de: { n: 'Sizilianische Verteidigung', i: 'Schwarz antwortet auf e4 mit c5 und kämpft von der Seite um die Mitte. Die beliebteste Antwort, wenn Schwarz auf Sieg spielt.', l: ['Najdorf', 'Drachen'] } },
  { farbe: 1, linien: ['e4 e6 d4 d5 e5 c5 c3 Nc6 Nf3 Qb6 Be2 cxd4 cxd4 Nge7', 'e4 e6 d4 d5 Nc3 Bb4 e5 c5 a3 Bxc3+ bxc3 Ne7'],
    de: { n: 'Französische Verteidigung', i: 'Mit e6 und d5 baut Schwarz eine feste Bauernkette. Danach greift Schwarz mit c5 die weiße Mitte an.', l: ['Vorstoßvariante', 'Winawer'] } },
  { farbe: 1, linien: ['e4 c6 d4 d5 Nc3 dxe4 Nxe4 Bf5 Ng3 Bg6 Nf3 Nd7 h4 h6', 'e4 c6 d4 d5 e5 Bf5 Nf3 e6 Be2 c5 O-O Nc6'],
    de: { n: 'Caro-Kann-Verteidigung', i: 'Mit c6 bereitet Schwarz d5 vor, ohne den hellfeldrigen Läufer einzusperren. Solide und schwer zu knacken.', l: ['Klassische Variante', 'Vorstoßvariante'] } },
  { farbe: 1, linien: ['e4 d5 exd5 Qxd5 Nc3 Qa5 d4 Nf6 Nf3 Bf5 Bc4 e6 Bd2 c6', 'e4 d5 exd5 Nf6 d4 Nxd5 Nf3 g6 Be2 Bg7 O-O O-O'],
    de: { n: 'Skandinavische Verteidigung', i: 'Schwarz greift den Bauern e4 sofort mit d5 an. Leicht zu lernen und mit klarem Spiel.', l: ['Mit Dxd5', 'Mit Sf6'] } },
  { farbe: 1, linien: ['d4 Nf6 c4 g6 Nc3 Bg7 e4 d6 Nf3 O-O Be2 e5 O-O Nc6 d5 Ne7', 'd4 Nf6 c4 g6 Nc3 Bg7 e4 d6 f3 O-O Be3 e5 d5 Nh5'],
    de: { n: 'Königsindische Verteidigung', i: 'Schwarz überlässt Weiß zuerst die Mitte, stellt den Läufer nach g7 und schlägt später mit e5 zurück.', l: ['Klassisch', 'Sämisch-Variante'] } },
  { farbe: 1, linien: ['d4 d5 c4 c6 Nf3 Nf6 Nc3 dxc4 a4 Bf5 e3 e6 Bxc4 Bb4', 'd4 d5 c4 c6 Nf3 Nf6 e3 Bf5 Nc3 e6 Nh4 Bg6 Nxg6 hxg6'],
    de: { n: 'Slawische Verteidigung', i: 'Schwarz deckt d5 mit c6 und hält die Mitte fest. Der Läufer kommt oft nach f5, bevor e6 folgt.', l: ['Hauptvariante', 'Mit Lf5 und e6'] } }
];
