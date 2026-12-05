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


## Állapot

Működik: űrlap (jegyek és helyzetek több választással, "+" gombbal), pontosító kérdések, 10–15 pontos terv, HU/EN, demó mód, saját-kulcsos mód, Gemini-proxy korlátokkal és krízis-szabállyal.

**Felépítés:**
- **Oldal:** GitHub Pages (`src/`), statikus. Nincs benne kulcs, és a látogatótól sem kér.
- **AI-proxy:** Supabase edge function (`supabase/functions/generate`, a `server/handler.ts`-t használja; ingyenes szint, Cloudflare nem kell). A Gemini-kulcs function-secretként él, a workflow a `GEMINI_API_KEY` repository secretből állítja be. Csak a GitHub Pages origin-ről fogad kérést (`ALLOWED_ORIGINS`), IP-nkénti és napi korláttal.
- **Demó:** `?demo=1`, illetve a hibaoldalon a demó gomb, előre elkészített válaszokkal.

**Egyszeri beállítás** (Settings → Secrets and variables → Actions → Repository secrets):
- `GEMINI_API_KEY`: megvan.
- `SUPABASE_ACCESS_TOKEN`: supabase.com → Account → Access Tokens → Generate new token.
- `SUPABASE_PROJECT_REF`: a projekt 20 karakteres azonosítója (Project Settings → General → Reference ID; az URL-ben is benne van: `https://<ref>.supabase.co`). Használhatod a panelwatch projektjét is, a function külön névvel (`generate`) fut mellette.

Ezek után minden push a `main` ágra: teszt → function telepítése → `src/config.js` a function címével → Pages publikálás. Amíg a Supabase-secretek hiányoznak, a telepítés kimarad, az oldal kimegy, és "még nem érhető el" üzenetet mutat demó lehetőséggel. Saját domainhez az `SZITU_API_BASE` repository variable felülírja a címet. Az ingyenes Supabase-projekt egy hét inaktivitás után szünetel; ilyenkor a Supabase felületén egy kattintással újraindítható.

```bash
./scripts/prepare-edge.sh                                          # a function mellé másolja a közös kódot
deno test tests/
deno check server/*.ts supabase/functions/generate/*.ts src/js/*.js
# helyi proxy + oldal:
GEMINI_API_KEY=... deno run --allow-net --allow-env --allow-read server/main.ts
```


Proxy környezeti változók: `GEMINI_API_KEY`, `GEMINI_MODEL` (alap: `gemini-2.5-flash`), `ALLOWED_ORIGINS`, `RATE_PER_HOUR` (10), `DAILY_CAP` (500), `PORT`. A részletes terv: `docs/terv.md`.
