# Plán vývoje PokerApp

[Deník](DENIK.md) · [Měřitelné cíle](CILE.md)

Domácí skupina má odehrát pohodový turnaj. Skupina s přísnými pravidly musí mít možnost předem zvolit pravidla a zpětně ověřit, jak vznikly částky a komu patřil který pot. Pro obě platí stejný požadavek na správnost.

## Podmínky pro všechny etapy

- Podporujeme libovolný tvar stolu, s pokerovou podložkou i bez ní. Každý hráč má po dobu hry své místo. Poloha žetonů a karet se může měnit i v rámci jednoho rozdání.
- Každý nominál má v dané sadě vlastní barvu. Při přípravě přiřadíme barvám hodnoty a při další hře nabídneme uloženou sadu. Číslice na žetonech nejsou potřeba.
- Zpočátku hrajeme bez jídla a pití na stole. Toto dočasné omezení platí i pro první fyzické testy.
- **Karty B · první verze.** Sledujeme přítomnost karet u jednotlivých míst a počet odkrytých společných karet. Nečteme jejich hodnoty ani barvy. Dočasné zakrytí rukou samo o sobě neznamená fold.
- **Karty D · výhled.** Při showdownu rozpoznáme hodnoty a barvy odkrytých karet a podle pravidel určíme vítěze jednotlivých potů. Pokud chybí údaje potřebné k rozhodnutí, výsledek necháme otevřený.
- Hráči mohou míchat a přerovnávat komínky, zakrýt je rukou, sázet různým tempem a používat běžná gesta. Každé čekání na kameru, povinné gesto či rovnání žetonů kvůli aplikaci je neúspěch testu autonomie.
- Začínáme s jedním pevným mobilem. Druhou kameru zvažujeme až v krajním případě, když opakované pokusy z různých poloh doloží, že potřebná informace v jediném záběru chybí a nelze ji spolehlivě odvodit z průběhu hry. Před rozhodnutím zapíšeme konkrétní situace a výsledky do deníku.
- Cíl je 2–8 hráčů. Po pilotu ve čtyřech ověříme samostatně hru ve dvou a v osmi, potom doplníme 3, 5, 6 a 7 míst. U každého počtu zaznamenáme úspěšnost a zásahy. Na 9 a 10 míst přejdeme až po splnění kritérií z dokumentu CILE.md v celém původním rozsahu.

## Etapy a důkaz dokončení

Etapy se mohou překrývat. Stav a výsledky průběžně zaznamenáváme v deníku.

| Etapa | Co má být na konci ověřeno |
|---|---|
| 0 · Prostředí | Známe vybavení, rozměry, světlo, žetony a podmínky, ve kterých proběhl pilot. |
| 1 · Příprava | Nový organizátor připraví celý turnaj bez pomoci a příště využije uložené nastavení. |
| 2 · Spojení | QR kód propojí mobil s PC. Ověříme obnovu spojení i výdrž po celý turnaj. |
| 3 · Kamera | Porovnáme výšky a úhly podle čitelnosti vzdálených stacků, potu a zakrytí rukama. |
| 4 · Stůl | Aplikace sama najde místa, oblast sázek a button. Posunutí telefonu rozpozná. |
| 5 · Žetony | Změříme přesnost podle nominálu, vzdálenosti, smíšení, překrytí a rozložení žetonů. |
| 6 · Pohyb | Rozlišíme sázku, přerovnání, rozměnění, vrácení přeplatku a výplatu i při rychlých akcích. |
| 7 · Akce | Porovnáme průběh celé handy se zápisem pozorovatele včetně checků, foldů a přechodů mezi koly. |
| 8 · Pravidla | Testy pokryjí pořadí, blindy, ante, all-in, vedlejší poty, dělení výhry a součet žetonů. |
| 9 · Autonomie | Skupina odehraje turnaj od prvních blindů po poslední výplatu bez obsluhy. |
| 10 · Obrazovka | Hráči ze všech míst rychle zjistí čas, blindy, pozice, stacky a poty. |
| 11 · Chyby | Ověříme zakrytí, posun kamery a výpadek sítě. Nejistá částka se nesmí vydávat za ověřenou. |
| 12 · Použitelnost | Při dalším setkání si skupiny samy znovu zapnou a využijí plný režim. |

## T00 · Uchycení telefonu před pilotem

Na stejném rameni s vytištěným držákem vyzkoušíme podle jeho dosahu kolmý, šikmý a boční pohled. U každého použijeme [stejný postup](README.md#t00--porovnání-poloh-držáku). Změříme tři komínky, zkontrolujeme okraje záběru, viditelnost karet a otřesy. U nejlepších poloh měření zopakujeme po novém upevnění. Pokud v jiné části stolu chybí důležitá informace, zaznamenáme ji i při dobré čitelnosti vrstev. Kandidáta ověříme skutečnou hrou v T01.

## První fyzický test T01

Čtyři hráči na stálých místech, jeden mobil, deset běžných rozdání bez jídla a pití na stole. Před začátkem pozorovatel zapíše verzi programu, tvar, rozměry a povrch stolu, použití podložky, polohu telefonu, světlo, barvy a hodnoty žetonů, přítomnost potisku a čas přípravy. Během hry sleduje každou akci, čas do správného zobrazení a potřebu zásahu. Hráče kvůli měření neusměrňuje.

U karet zvlášť zaznamená rozdání, zakrytí rukou, skutečný odhoz a každou změnu počtu společných karet. Chybějící funkci označí jako nedostupnou. Při dalších bězích vystřídáme tvary a povrchy stolů a zahrneme obyčejný stůl bez podložky i sadu bez potisku.

| Handa a akce | Skutečný stav | Stav na PC a prodleva | Nutný zásah | Možná příčina |
|---|---|---|---|---|
| | | | | |

U každé odchylky rozlišíme chybějící obrazovou informaci, chybu rozpoznání, chybu pravidel a chybějící automatizaci. Nejasné příčiny ponecháme otevřené. Cílem je deset správně uzavřených rozdání bez zásahu. Ve verzi 0.5.3 očekáváme ruční kroky a změříme jejich četnost.
