# Kdy bude PokerApp stát za to používat?

**Parta si sama připraví turnaj, odehraje ho bez obsluhy aplikace a příště si znovu dobrovolně zapne i kameru a sledování žetonů.** Nikdo u stolu nemusí dostat na starost kontrolu čísel na obrazovce.

Cílem jsou domácí skupiny 2–8 hráčů včetně těch, které přísně dodržují pravidla. První zkouška bude pro čtyři hráče u jednoho stolu podle existující mapy. Jeden pevně umístěný mobil musí zvládnout přirozenou hru bez pokynů k manipulaci se žetony. Podmínky pro případnou druhou kameru a rozšíření na 9–10 hráčů určuje [vývojový plán](PLAN.md). Časové limity a hranice úspěchu níže jsou návrhy. Výsledky zatím nejsou změřené.

## 1. Příprava turnaje

Hráči si zvolí stálá místa u stolu libovolného tvaru. Pokerová podložka je volitelná. Pro každou hodnotu žetonů stačí jedna odlišná barva, takže příprava musí fungovat i se sadou bez potisku. Zpočátku necháme jídlo a pití mimo hrací plochu.

Organizátor na PC vybere předvolbu nebo poslední turnaj. Na jednom přehledu vidí pořadí hráčů kolem stolu, prvního dealera, hodnoty a počty žetonů, startovní stack, blindy, délky levelů, ante a přestávky. Mění jen to, co se dnes liší. Aplikace spočítá stack ze sady a upozorní na nesrovnalosti před startem.

Mobil se připojí naskenováním jediného QR kódu pro kameru a povolením přístupu. Organizátor jej upevní do pevné polohy. PC ukáže, co je v záběru, navrhne místa hráčů a přiřazení žetonů. Pokud něco chybí, poradí konkrétní krok, třeba „Posuň mobil výš, nevidím žetony u místa 3“. Po kontrole společného náhledu stačí spustit turnaj.

| Co ověřit | Navržená hranice úspěchu |
|---|---|
| První příprava od otevření aplikace po připravenost ke hře včetně připojení a upevnění mobilu | Do 5 minut bez návodu a pomoci autora u 4 z 5 nových organizátorů |
| Čas od zobrazení QR kódu po živý obraz na PC | Do 30 sekund u 4 z 5 organizátorů bez ručního zadávání adresy nebo změn nastavení zabezpečení |
| Další večer u stejného stolu po opětovném upevnění telefonu | Celá příprava do 1 minuty u 4 z 5 organizátorů |
| Správnost při startu | Při každém úspěšném startu souhlasí místa, dealer, struktura i stacky. Nikdo nekreslí zóny ani neladí barvy či pixely. |

Při měření jsou PC a mobil ve stejné domácí síti, držák a rozdělené sady žetonů leží na stole. Čas běží i během oprav a čekání na obraz. Neúspěšné připojení se počítá jako neúspěšný pokus.

## 2. Autonomní hra

PC zůstává na jediné obrazovce čitelné z míst hráčů. Mobil po celou hru snímá stůl. Hráči běžně sázejí, skládají karty a předávají výhru. Aplikace po nich nechce potvrzovat akce, čekat na odečet ani rovnat žetony kvůli kameře.

| Co hráče zajímá | Jak poznáme správné chování |
|---|---|
| Kdo má ještě karty a kolik jich je odkrytých na stole? | V první verzi (B) odpovídá přítomnost karet u každého místa i počet odkrytých společných karet skutečnosti. Zakrytí rukou nezpůsobí falešný fold. |
| Kolik času zbývá a kolik se platí? | Odpočet, aktuální i příští blindy, ante a pauzy odpovídají struktuře. Změna levelu uprostřed rozdání zachová jeho původní blindy a ukáže nové pro další rozdání. |
| Kdo rozdává a kdo platí blindy? | Mapa odpovídá pohledu na stůl. Po každé handě se správně označí dealer, malý a velký blind podle zvolených pravidel, včetně vyřazení a hry ve dvou. |
| Kolik komu zbývá a kolik už vsadil? | U každého místa je zvlášť zbývající stack, sázka v aktuálním kole a celkový vklad do handy. Přeskládání vlastních žetonů částky nezmění. |
| O kolik a o které poty hraju? | Uprostřed je hlavní pot a případné vedlejší poty s hráči, kteří je mohou vyhrát. Po foldu vklad zůstane v potu. Nedorovnaná část sázky se vrátí. |
| Co se stane po dohrání handy? | Aplikace podle skutečného přesunu výhry aktualizuje stacky, uzavře poty a připraví další handu. Zvládne i rozdělenou výhru. Hráči nezadávají checky, fáze hry ani vítěze. |

**Příklad pro kontrolu potů.** A vloží posledních 100, B a C po 250 a D po vkladu 50 zahodí. Hlavní pot je 350 pro A, B a C. O vedlejších 300 hrají B a C. Pokud A získá hlavní pot a B s C si vedlejší rozdělí, přibude jim postupně 350, 150 a 150. Ve hře zůstává všech 650 vsazených žetonových jednotek.

Výhledově přidáme variantu D. Při showdownu aplikace vyhodnotí odkryté karty a určí vítěze jednotlivých potů. Pro úspěch varianty B stačí sledovat skutečnou výplatu bez vyhodnocování kombinací.

### Co dělat při nejistotě

Když ruka zakryje žetony, aplikace označí dotčený údaj jako poslední ověřený a po odkrytí jej sama obnoví. Při výpadku přenosu dál běží hodiny a mobil se zkusí znovu připojit. Pokud se telefon posune nebo obraz nestačí k obnově stavu, aplikace řekne, čemu nerozumí, a nabídne cílenou opravu bez restartu turnaje. Každá nutná oprava se počítá jako zásah.

Samotné tiché čekání se nepočítá jako správný výsledek. Po ustálení viditelné situace má do 3 sekund souhlasit celý přehled. Zvlášť ověříme dvě rychlé sázky, výměnu nominálů, zakrytí rukou a výpadek spojení. U akcí bez pohybu žetonů, například checku, je důležité ověřit, zda kamera vůbec vidí dost informací pro správné pokračování hry.

## Rozhodující zkouška u stolu

1. **Snadné spuštění.** Pět organizátorů samostatně projde oběma pokusy z první fáze. Zaznamenáme, kde zaváhali, co přeskočili a proč.
2. **Hra bez obsluhy.** Tři různé skupiny odehrají po jednom celém turnaji, dohromady alespoň 100 rozdání. Cílem je nula povinných zásahů, žádná chybně potvrzená částka nebo pozice a správný přehled do 3 sekund u alespoň 99 % ustálených situací. Před začátkem každé další handy musí sedět všechny stacky i pozice. Chybějící scénáře z tabulky dohrajeme samostatně.
3. **Čitelnost.** Během zkušební handy se z každého místa zeptáme na čas, blindy, dealera, vlastní stack a pot. Hráč každou odpověď najde do 3 sekund bez klikání a vysvětlování.
4. **Dobrovolný návrat.** Při dalším setkání si všechny tři skupiny bez pobídky znovu spustí plný režim a nechají jej zapnutý do konce. Po hře zjistíme, které údaje skutečně použily a kdy jim překážely. Pouhé ponechání výchozí volby zapnuté nestačí.

Pozorovatel mimo hru porovná zobrazení s fyzickým stolem po každé dokončené akci a výplatě. Do zásahů zahrne i zastavení hry kvůli aplikaci nebo zvláštní zacházení se žetony. Když někdo přejde jen na hodiny, zaznamená první konkrétní překážku. Základní režim zůstane dostupný, ale takový test plného režimu neprošel.

| Skupina a datum | Příprava / QR | Handy | Včas správně / celkem | Chybné zápisy | Zásahy a důvod | Co hráči použili nebo vypnuli | Návrat |
|---|---|---|---|---|---|---|---|
| | | | | | | | |

## Co ověřit nejdřív ve verzi 0.5.3

Verze 0.5.3 už nabízí přenos přes QR kód a automatický zápis vybraných příhozů. Vyžaduje ruční mapování a kalibraci. Fáze handy, checky a rozdělení potu stále obsluhuje člověk.

První experiment bude deset běžných rozdání se čtyřmi hráči a jedním pevným mobilem. Pozorovatel u každého zásahu rozliší, zda informace v obraze chyběla, aplikace ji špatně rozpoznala, nebo vyžadovala zbytečné potvrzení. Zvlášť prověří konec handy a předání výhry. Výsledek ukáže, co lze odstranit úpravou ovládání a kde je potřeba změnit způsob snímání.
