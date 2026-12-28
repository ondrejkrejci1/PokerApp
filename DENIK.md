# Vývojový deník PokerApp

[Plán etap](PLAN.md) · [Kritéria úspěchu](CILE.md) · [Historie změn](https://github.com/ondrejkrejci1/PokerApp/commits/main/)

## 28. 12. 2026 · Etapa 3 · Prototyp T00 na základě 0.5.3

**Důvod a změny.** Před výběrem polohy ramene porovnáme skutečné snímky. V panelu kamery přibyl test držáku s lupou, ručním měřením tří komínků, kontrolou pokrytí a stability a exportem JSON bez obrazu. Samostatná stránka umí pracovat i s fotkami. Výsledek popisuje viditelnou výšku vrstev, přesnost rozpoznávání žetonů zatím neznáme.

**Automatické ověření.** Prošlo 12 z 12 dosavadních testů, kontrola syntaxe desk.js a sestavení EXE včetně nové stránky. V Chromu na syntetickém obrazu prošlo porovnání dvou měření (2 a 4 px na vrstvu), volba vyššího minima a vrácení kroku. První kopírování sestavení selhalo kvůli šifrování souboru. Opakované sestavení a zápis EXE po bajtech uspěly.

**Fyzické ověření a další krok.** Přenos z iPhonu 13 mini ani polohy vytištěného držáku jsme fyzicky neověřili. Zbývá provést T00, porovnat nejhorší viditelné místo a zopakovat nejlepší polohy po novém uchycení.

## 28. 12. 2026 · Etapa 0 · Prostředí a karty · 0.5.3

**Rozhodnutí.** Domácí skupině má stačit běžný stůl libovolného tvaru bez povinné podložky. Hráči mají stálá místa. Hodnoty žetonů rozlišujeme podle jedinečných barev i bez potisku. Zpočátku necháme jídlo a pití mimo stůl.

**Rozsah.** Nejprve ověříme přítomnost hráčských karet a počet odkrytých společných karet (B). Vyhodnocení odkrytých karet a určení vítězů při showdownu (D) zůstává dlouhodobým cílem.

**Ověření.** Změnily se pouze cíle, plán a protokol T01. Automatické testy programu jsme znovu nespouštěli. Fyzický test zatím neproběhl.

**Další krok.** Upřesnit uchycení a napájení mobilu i pravidla prvního turnaje. V T01 ověřit mimo jiné rozdíl mezi zakrytím karet a odhozem.

## 28. 12. 2026 · Etapa 0 · Výchozí stav 0.5.3

**Rozhodnutí.** Začínáme s domácími turnaji pro 2–8 lidí. Hráči se nemusí přizpůsobovat kameře. Jediný mobil je výchozí řešení. Druhá kamera připadá v úvahu pouze při doloženém omezení obrazu. Rozšíření až na 10 hráčů závisí na výsledcích pro 2–8.

**Změny.** Doplnili jsme plán 13 etap, cíle a protokol T01. K původnímu zdrojovému kódu 0.3 přibyla vývojová verze 0.5.3 s mobilním přenosem a částečným rozpoznáváním sázek. V této etapě jsme chování aplikace neměnili.

**Automatické ověření.** Ve složce `rozbaleny-zip` prošlo 12 z 12 testů příkazem `node --test table.test.js video/chips.test.js live/tracker.test.js`. V kořeni prošel také původní test `node tests/browser.test.cjs` pro 0.3.

**Fyzické ověření.** T01 čeká na provedení. Přesnost při živé hře zatím neznáme. Fáze handy, checky a výplaty vyžadují ruční obsluhu.

**Další krok.** Změřit průběh deseti rozdání podle [T01](PLAN.md#první-fyzický-test-t01), zejména přechod mezi výplatou a další handou.
