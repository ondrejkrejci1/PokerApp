# PokerApp 0.5.3

[Vývojový deník](DENIK.md) · [Plán 13 etap](PLAN.md) · [Cíle a ověření u stolu](CILE.md)

Vyvíjíme pro domácí turnaje 2–8 hráčů s jedním mobilem. Hráči mají hrát přirozeně. Rozsah je vývojový cíl, fyzické ověření teprve proběhne.

**Pozor na verzi.** Kořenový soubor `Instalovat.cmd`, složka `PokerApp` a původní dokumentace v `docs` patří ke [starší verzi 0.3](README-0.3.md). Pro vývojovou verzi 0.5.3 použij postup níže.

Hlavní aplikace je ve složce `rozbaleny-zip`. Po sestavení spusť `PokerApp.exe`. Po změně zdrojů použij `Spustit.cmd`, který aplikaci sestaví a otevře. Pro sestavení bez otevření použij `Spustit.cmd --build-only`.

- **Stůl** otevře evidenci hráčů, sázek a potů v prohlížeči na počítači.
- **Mobil** zpřístupní ovládání stolu v domácí síti. QR kód v tomto okně dává právo měnit hru.
- **Kamera** otevře samostatný QR kód pro živý přenos z telefonu a mapování stolu na PC.
- **Stůl → hráč → Ověřit z videa** otevře čtení žetonů z uloženého záznamu. Jednoznačný výsledek můžeš převzít jako návrh příhozu. Zápis nastane po potvrzení v detailu hráče. [Návod ke kalibraci](rozbaleny-zip/video/README.md)

## T00 · Porovnání poloh držáku

Po sestavení spusť aplikaci, otevři **Kamera**, zapni přenos a připoj telefon podle kroků 2–3 níže. Na PC v prohlížeči zvol **Test držáku**. Nepotřebuješ přidávat hráče, mapovat stůl ani spouštět zápis. Pro kontrolu záběru a otřesů použij **Zpět ke kameře**. Při přepínání zůstávají měření v okně. Pokud přenos nefunguje, otevři na PC přímo [samostatný test](rozbaleny-zip/live/mount.html) v prohlížeči a načti fotky JPG nebo PNG.

1. Připrav tři komínky po deseti stejných žetonech v různých vzdálenostech a rozdej karty na všechna zkoušená místa. Nech stejnou scénu i světlo. U každé polohy změř výšku objektivu od stolu, do popisu můžeš doplnit vzdálenost od hrany.
2. Na každém záběru klikni uprostřed přední stěny komínku na horní okraj stěny a přímo pod ním na spodní okraj. Horní plochu nezapočítej. Neviditelnou vrstvu označ jako nečitelnou. Zkontroluj pokrytí, karty a otřesy při sázce. Samotná fotografie stabilitu neprokáže.
3. Přidej měření do srovnání a zopakuj pro další polohu. Před zavřením stáhni JSON. Obsahuje i tvé poznámky, fotografie neobsahuje. Obraz se zpracovává v paměti. Při změně snímku se nedokončené měření zahodí.

## Živá kamera

1. Ve **Stole** přidej hráče a nastav hodnoty žetonů. Startovní stack každého hráče musí sedět s fyzickým stavem před první sázkou.
2. Připoj PC a mobil ke stejné soukromé Wi-Fi. Na PC v okně **Kamera** vyber adresu počítače a stiskni **Zapnout a zobrazit QR kód**. Při dotazu Windows povol připojení v soukromé síti. Okno s adresou můžeš zavřít. Pro ukončení přístupu vyber **Kamera → Odpojit**.
3. Naskenuj kód z monitoru mobilem, ověř adresu podle okna na počítači a otevři ji v prohlížeči. PokerApp vytváří místní HTTPS certifikát. Pokud ho mobil odmítne nebo nezpřístupní kameru, přenos přes tento prohlížeč nebude fungovat. Stiskni **Spustit kameru** a povol přístup. Mobil ponech odemknutý na stránce přenosu. Obraz se přenáší přímo přes WebRTC bez zvuku a bez záznamu na disk.
4. Upevni mobil šikmo, aby zachytil boční vrstvy komínků. Nech obraz ustálit a klikni na **Uložit prázdný stůl**. Tím zahájíš nové mapování. Připrav hráčům stacky. Tažením vyznač společnou oblast všech sázek a potu a potom celý prostor pro stack každého hráče. Zóny se nesmějí překrývat. Nech u žetonů okraj. Hráči mohou sázet na různá místa uvnitř společné oblasti.
5. Pokud máš uloženou mapu, po zachycení prázdné plochy použij **Načíst mapu**. Soubor `Stul-4-hraci.json` obsahuje odhad poloh a vzorky barev podle dodaného snímku. Počítá se záběrem na výšku 1080 × 1920 a hráči 1, 2, 3, 4 v tomto pořadí. Ověř rámečky a případně je překresli. Při ručním nastavení pro každou hodnotu vyber **Odebrat barvu hrany** a klikni na boční vrstvu. Přes **Uložit mapu** můžeš oblasti a barvy uložit do souboru.
6. Volitelně zapni **Sledovat i odhozy karet**. Označ místa, kde hráčům leží karty, odhazovací prostor a barvu rubu. Aplikace sleduje zmizení viditelného rubu u jednoho hráče a jeho přírůstek v odhozu. Nečte hodnoty karet. Zakryté karty nebo odhození na již plný balíček mohou vést k vynechanému či chybnému foldu.
7. Při stejných startovních sadách rozlož u každého hráče jeden viditelný komínek od každé hodnoty. V části **Startovní sada** ověř počty žetonů. Pro 8 000 je předvyplněno 10 × 50, 10 × 100, 5 × 500 a 4 × 1 000. Stiskni **Změřit sadu u všech hráčů** před první sázkou. Měření používá zadané počty jako výchozí hodnoty a z rozdílů výšek odhaduje velikost vrstvy u každého hráče. Různobarevné sousedící komínky rozlišuje podle barev. Smíšený komínek nebo několik dotýkajících se komínků stejné barvy může vést k chybnému odečtu. Pro odlišné startovní sestavy můžeš použít ruční kalibraci jedním komínkem se známým počtem žetonů a výškou horní elipsy v pixelech.
8. Spusť **automatický zápis** před blindy. Počkej na zelené potvrzení připravenosti. Nech na PC viditelnou stránku kamery. Pokud ji skryješ, zápis se pozastaví. Při posunutí mobilu zopakuj kalibraci.

Při pozastaveném zápisu se po dokončení mapy automaticky zobrazuje náhled měření. Pokud vidíš **Obraz ?**, přečti si hlášení u hráče a zkontroluj červené rámečky. Číslo v pixelech označuje šířku obrysu, která neodpovídá vzoru. Při úpravě prahu, vzorů nebo barev sleduj výsledek přímo v náhledu. Nové uložení prázdného stolu smaže dosavadní mapu.

Po kalibraci **Startovní sady** se jednotlivé hodnoty sledují zvlášť. Kamera porovnává výšku a barevnou plochu komínků s posledním potvrzeným stavem. Při příhozu ověřuje, které žetony v potu skutečně přibyly. Při rozjetém komínku zobrazí rozsah možných počtů a použije úbytek u hráče k upřesnění. Údaj **Obraz** ukazuje samostatný optický odhad. Historie zobrazuje zapsaný příhoz, rozpis žetonů a změnu zůstatku.

Příhoz se zapíše po čtyřech shodných odečtech při jednoznačném úbytku u jednoho hráče a odpovídajícím nárůstu v potu. Slité obrysy, ruce, karty ve společné oblasti, neviditelné žetony nebo několik rychlých akcí mohou rozpoznání zablokovat či zkreslit. Při chybě použij **Vrátit poslední změnu** nebo oprav evidenci ve **Stole**. Po opravě musí obraz opět souhlasit s evidencí.

Přepínání fáze handy, checky a rozdělení potu zůstávají na obsluze ve **Stole**. Po přerušení přenosu použij **Obnovit spojení**, při vypnutí přístupu naskenuj nový QR kód.

## Zdrojové soubory

Turnaj, startovní stack a evidence stolu používají dosavadní soubory v `%LOCALAPPDATA%\PokerApp`. Hlavní okno je v `PokerApp.cs`, evidence a lokální obsluha v `Table.cs` a obrazovka stolu v `table.html`. Složka `video` obsahuje výpočty a panel pro záznamy. Párování obsluhuje `Camera.cs` a živou kameru složka `live`. Testy spustíš ze složky `rozbaleny-zip` příkazem `node --test table.test.js video/chips.test.js live/tracker.test.js`.
