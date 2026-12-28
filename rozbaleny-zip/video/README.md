# Prototyp čtení pokerových žetonů

V PokerApp na počítači otevři **Stůl**, vyber hráče a stiskni **Ověřit z videa**. Do panelu načti video z mobilu. Záznam se zpracovává v prohlížeči na počítači a neopouští ho. Pro video použij MP4 s H.264, pokud prohlížeč původní formát nepřehraje.

## První zkouška u stolu

1. Upevni mobil šikmo tak, aby byly vidět boční vrstvy komínků v místě, které chceš zkoušet. Na začátku záznamu zachyť prázdnou plochu stolu a potom nech hráče hrát běžným způsobem. Zachovej stejný záběr a pokud možno stejné osvětlení.
2. Na začátku videa ulož snímek **Prázdný stůl**. Pak ulož snímek **Před sázkou** a snímek **Po sázce**. V obou vyber okamžik s odkrytými žetony. Snímek po sázce vyber před shrnutím žetonů do potu a před akcí dalšího hráče.
3. Na uloženém snímku vyznač obdélník okolo místa, kde leží stack hráče před akcí i po ní. Okolo všech komínků nech okraj. Volitelně vyznač zvlášť část stolu, kam hráč sázku posunul. V tomto místě mají mezi vybranými snímky přibýt jen žetony sledované sázky.
4. Vyber jeden dobře viditelný komínek se známým počtem žetonů v podobné vzdálenosti od kamery. Zadej počet a jeho obrys těsně označ myší. Výška horní plochy je svislý rozměr horní elipsy v pixelech původního snímku. U nízkého úhlu začni nulou. Pokud je vidět znatelná elipsa, zadej její změřenou výšku. Z výsledku odečti, kolik pixelů připadá na jednu vrstvu.
5. Zadej hodnotu a klikni do středu viditelné boční vrstvy žetonu. Opakuj pro všechny použité hodnoty. Pro jednu hodnotu lze uložit více vzorků z různě osvětlených vrstev. Pokud maska bere stín jako žeton, zkus zvýšit hranici změny pozadí. Pokud vynechává žetony, zkus ji snížit.
6. Panel převezme aktuální stack ze stolu. Volitelně zadej částku k ověření. Vyhodnoť snímky. V náhledu uvidíš nalezené komínky, možné počty a součty. Očekávaná sázka se porovná s výsledkem až po vyhodnocení obrazu. Pokud vyjde jediný kladný příhoz, použij **Přenést příhoz k potvrzení**. V detailu hráče částku ještě zkontroluj a stiskni **Potvrdit příhoz**.

Pro další sázku ze stejného záznamu znovu otevři panel a ulož nové snímky před a po. Kalibrace a barvy zůstanou v otevřené stránce. Po přechodu na jiného hráče překresli oblasti a přeměř vzorový komínek podle místního měřítka.

## Jak vznikne výsledek

- Program odečte prázdné pozadí a vyhledá oddělené obrysy. Počet vrstev odhaduje z výšky komínku a podle nasnímaných barev sestaví možné hodnoty. Výpočtem přes všechny viditelné komínky získá možné součty stacku.
- Známý počáteční stack omezí možné počáteční součty. Zůstatek určuje možné úbytky. Pokud je vyznačená i sázková oblast, aplikace hledá částky, které odpovídají úbytku stacku i přírůstku v sázkové oblasti.
- Překryvy, uříznuté objekty a více možných částek může prototyp zobrazit jako nejasný výsledek. Zcela skrytý komínek může v obrazu chybět bez zjevného varování. Především bez známého stacku a bez druhého odečtu v sázkové oblasti ber jednoznačný výsledek jako odhad.

Panel zpracovává jednu ručně vybranou akci hráče z uloženého videa. Výkon a přesnost na skutečném stole je potřeba změřit na vašem záznamu. Počítání je nejcitlivější na perspektivu, dotýkající se komínky, stejnou barvu stolu a žetonů a posuny kamery.

Automatická kontrola výpočtů a syntetického obrazu běží příkazem `node --test chips.test.js`.
