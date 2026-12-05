# szitu-asszisztens

AI-alapú döntés- és helyzetkezelő asszisztens, amely megadott személyiségjegyek és konkrét szituációk alapján személyre szabott megoldási javaslatokat, kommunikációs stratégiákat és lehetséges kimeneteleket kínál.

## Működési elv

1. **Szituáció megadása:** A felhasználó leírja a helyzetet (pl. munkahelyi visszajelzés, konfliktus, tárgyalás, határidős döntés vagy magánéleti beszélgetés), valamint a kontextust és a kívánt célt.
2. **Személyiségjegyek beállítása:** Megadható a felhasználó (és igény szerint a másik fél) jellemző profilja, stílusa vagy érzékenysége (pl. introvertált, analitikus, asszertív, konfliktuskerülő, direkt).
3. **AI-javaslatok generálása:** A rendszer több nézőpontból elemzi a helyzetet, és konkrét lépéseket, minta-megfogalmazásokat, valamint a várható reakciók rövid értékelését adja vissza.

## Tervezett funkciók

* Strukturált szituáció- és szereplőprofil-beviteli felület
* Testreszabható személyiségjegyek és tónusbeállítások (pl. empátiás, tömör, diplomatikus, határozott)
* Több alternatív megoldási javaslat és konkrét párbeszéd-minták összehasonlítása
* Előzmények mentése és visszakereshetősége
* Későbbi bővíthetőség külön prompt-/modell- és API-réteggel

## Projektstruktúra (tervezett)

```text
szitu-asszisztens/
├── docs/          # Termékterv, prompt-stratégia, architekturális jegyzetek
├── src/           # Alkalmazás forráskódja (frontend / backend / AI logika)
├── tests/         # Tesztek és példa-szituációk
└── README.md
