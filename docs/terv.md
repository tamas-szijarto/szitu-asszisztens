# Terv

## Működés
Böngészős, mobilra és webre optimalizált, kétnyelvű (HU/EN) asszisztens. Fiók és szerveroldali tárolás nélkül: az előzmények csak a böngészőben maradnak.

1. **Helyzet:** választható helyzetek (több is), szabad leírás és cél.
2. **Rólad:** személyiségjegyek és állapotok (több is).
3. **A másik fél (opcionális):** kapcsolat típusa és jegyei.
4. **Stílus:** hangnem, "apró lépésekre bontva" kapcsoló (a fókuszt/terhelést jelző jegyeknél automatikusan bekapcsol), a válasz nyelve.

Minden listához tartozik egy **+ gomb**: saját tétel adható hozzá (max. 40 karakter, listánként max. 10), amit az AI ugyanúgy figyelembe vesz, és a böngésző megjegyez.

## Kimenet: 10–15 pontos terv
A modell egyetlen, a helyzetre és a jegyek **együttes hatására** szabott tervet ad (nem jegyenként elemez):
- **summary:** 2–3 mondat arról, hogyan hatnak egymásra a jegyeid ebben a helyzetben; **watch_out_for:** a legvalószínűbb csapda; **first_step:** egy 60 másodperces első mozdulat.
- **points (10–15):** időrendben, három szakaszban (felkészülés / közben / utána). Pontonként cím, konkrét teendő, becsült perc, és ahol kommunikáció kell, kimondható mondatminta.
- **Lépésbontás mód:** ha be van kapcsolva (szétszórt, nem tudok sokáig fókuszálni, kimerült, kialvatlan, túlterhelt, motiválatlan, halogató, kapkodó jegynél automatikusan), minden pont 1–5 perces mikrolépés, "elég jó" minimummal.
- **Fokozott érzékenység:** szakítás, coming out, szülővé válás, tartós betegség (és ha a saját tétel ilyen): meleg hang, nincs csodaígéret, biztonság az első.
- A szerver 10 alatti pontszámnál egyszer újrapróbál, 15 felett levág.

## Pontosító kérdések
Ha fontos adat hiányzik, a modell legfeljebb két körben 2–4 célzott kérdést tesz fel (gyors válaszgombokkal, kihagyható); "Kihagyom, adj tanácsot így is" esetén feltételezésekkel válaszol, és kiírja őket.

```text
POST /api/generate   (a böngésző csak a kiválasztást küldi, promptot nem)
→ { status: "needs_info", questions: [{ id, text, quick: [string] }] }
→ { status: "ready", summary, watch_out_for, first_step,
    points: [{ phase: "prepare"|"do"|"after", title, action, minutes, say }],
    assumptions[], to_clarify[], safety_note? }
→ { status: "crisis", message }   (önkárosítás/bántalmazás jelei: fix szöveg, nincs AI-hívás)
→ { status: "blocked" }           (a Gemini biztonsági szűrője megállította)
```

## Architektúra
- **Frontend (`src/`):** build nélküli statikus oldal, HU/EN, mobile-first.
- **AI-logika (`src/js/ai/`):** prompt, séma, validálás, krízis-szabály, normalizálás; a proxy (edge function és helyi szerver) használja.
- **Proxy (`server/`, Deno):** a Gemini-kulcs csak itt van. A system prompt is itt van, a kliens csak azonosítókat és szabad szöveget küld, ezért az endpoint nem használható általános Gemini-proxyként. Védelem: azonosító-ellenőrzés, méretkorlát, origin-lista, IP-nkénti óránkénti és napi korlát, a felhasználói szöveg a promptban kizárólag JSON-adat. A Gemini kimenete sémával (JSON mód) érkezik, és a szerver normalizálja.
- **Gemini-hívás:** REST `generateContent`, `responseSchema`-val. Modell: `GEMINI_MODEL` (alapértelmezett `gemini-3.8-flash`).

## Listák
**Jegyek:** Fókusz (szétszórt, nem tudok sokáig fókuszálni, halogató, kapkodó) · Energia (kimerült, kialvatlan, túlterhelt, motiválatlan) · Önkép (önbizalomhiányos, imposztor szindróma, "túl sok vagyok") · Társas és érzelmi (félénk/zárkózott, szociálisan ügyetlen, konfliktuskerülő, lámpaláz, hirtelenharagú) · Működés (maximalista, érzékeny a zajokra).

**Helyzetek:** Munka (első nap új helyen, fizetésemelés, szoros határidő, csapatépítő, nehéz ügyfél) · Hivatalos (ügyintézés) · Kapcsolatok (randi, szakítás, coming out, szülővé válás) · Társas események (buli, szalagavató) · Élet (nyaralás, lakásfelújítás, tartós betegség).

## Biztonság és adatvédelem
- Coming out: a biztonság az első szempont, nincs kényszerítés. Betegség: nem orvosi tanács.
- Krízis jelei esetén segélyvonal (HU: 112, 116-123); az eszköz nem pszichológus, orvos vagy jogász; nem diagnosztizál.
- Manipulációs vagy bántalmazó célú kérés elutasítása.
- A modell kimenete és a saját tételek csak szövegként jelennek meg (nincs innerHTML); a bemenet a promptban adat, nem utasítás.
- Nincs szerveroldali tárolás és naplózás; a felhasználó tudja, hogy a szöveg a Google Geminihez kerül. Ingyenes Gemini-szinten az adat tanításra használható lehet: ezt a szint kiválasztásánál mérlegelni kell.

## Telepítés
- **Oldal:** GitHub Pages (`src/`). **AI-proxy:** Supabase edge function (`supabase/functions/generate`), a kulcs function-secret (forrása a `GEMINI_API_KEY` repository secret). A kulcs sosem kerül az oldalba, és a látogatótól sem kérünk.
- A korlátok a function memóriájában élnek (példányonként), ezért puhák. Nagyobb forgalomnál Postgres-alapú számláló kell, és a Google AI Studióban érdemes költségkeretet/kvótát beállítani a kulcsra.
- Más hoszton (saját domain) az `ALLOWED_ORIGINS` listát frissíteni kell.

## Fázisok
1. **Váz (kész):** űrlap, listák + "+", HU/EN, pontosító kérdések, eredménynézet, demó mód.
2. **AI-réteg (kész, éles Gemini-kulccsal még nem próbálva):** prompt, séma, proxy, korlátok, krízis-szabály, tesztek hamis Gemini-válaszokkal (`deno test tests/`).
3. **Előzmények és PWA:** mentés, keresés, törlés, JSON-export, telepíthetőség.
4. **Finomítás:** promptok kiértékelése valós példákon (a tervek minősége, a pontszám betartása), hozzáférhetőség, mobil tesztelés.
