# Notara Studio · Česky

[English guide](guide.md) · [Stáhnout pro Windows](https://github.com/BurnyCoder/music-editor/releases/latest)

## První kroky

Spusťte instalační soubor pro Windows x64, zvolte složku a po dokončení otevřete Notara Studio v nabídce Start. Instalační soubor nemá digitální podpis. Stahujte ho ze stránky vydání projektu. Kontrolní součet SHA-256 najdete v [záznamu o vydání](https://github.com/BurnyCoder/music-editor/blob/main/results/package.json).

Tlačítkem **CS** přepnete aplikaci do češtiny. Zvolte **Otevřít** a vyberte vlastní soubor .mid nebo .midi. Aplikace žádné skladby neobsahuje. Prázdná skladba má nástroje Klavír, Klávesy, Bicí a Basa. Klávesy používají zvuk elektrického piana. Volbou **+ Stopa** přidáte stopu. Změna nástroje v nabídce nad notami nastaví pro celou stopu jeden nástroj a kanál. Původní stav obnovíte příkazem Zpět.

Ve verzi sestavené z aktuálního zdrojového kódu přepínač **CS** přeloží i známé anglické názvy importovaných stop. Například místo `lead guitar` uvidíte **Sólová kytara**. Tlačítkem **EN** zobrazíte původní názvy. Neznámé názvy zůstanou beze změny. Do souboru MIDI se vždy uloží původní názvy stop.

## Zápis a práce se stopami

- V režimu **Rozdělit** vidíte stopy, notový zápis a klavírní mřížku najednou. V režimech **Stopy** a **Partitura** přepínáte mezi kartami. Velikost panelů upravíte přetažením oddělovače. V předvolbách lze obnovit velikosti panelů, zvolit křížky či béčka a přepnout popisky kláves mezi QWERTZ a QWERTY.
- Zvolte délku noty a klikněte do osnovy nebo táhněte v mřížce. Notu posunete myší nebo šipkami. Pomocí Shift a šipky nahoru či dolů ji přenesete o oktávu. V mřížce změníte délku tažením za pravý okraj. Úhoz určuje sílu tónu. Pravé tlačítko myši notu odstraní.
- Kliknutím na pravítko posuňte kurzor. Posuvníkem pod stopami přejděte na další takty. **Kvantizovat** zarovná vybranou notu nebo noty ve vzoru k mřížce. Pouhé zobrazení not časování nemění.
- Otevřete **Klaviaturu** nebo vyberte **Bicí** a otevřete **Pady**. Hrát lze i na klávesnici počítače podle popisků. Při zastaveném přehrávání lze zadávat noty **Krokově**. Klávesou R spustíte nahrávání v reálném čase. V bicím sekvenceru upravujete první zobrazený takt.
- Dvojklikem do prázdné části stopy vytvoříte klip. Přetažením ho přesuňte nebo za okraje ořízněte. Nůžky rozdělí klip v místě kurzoru. Kopie je nezávislá. **Opakovat** vytvoří propojené opakování. Před úpravou zvolte **Toto opakování** nebo **Všechna opakování**. Volba **Osamostatnit** odpojí vybranou kopii. Smyčka přehrává vybraný klip nebo viditelné takty.
- V **Mixážním pultu** nastavíte hlasitost a polohu ve stereu. M ztlumí stopu a S ji nechá znít samostatně. Dvojklikem na posuvník panoramatu vrátíte zvuk doprostřed. Červený indikátor upozorňuje na přebuzení.

## Uložení a obnova

Při prvním ukládání importované skladby vyberte nový název. MIDI obsahuje skutečné časování, noty, opakování rozepsaná do jednotlivých událostí a původní řídicí zprávy. Ztlumené klipy se vynechají. Hlasitost, panorama, ztlumení a sólo v mixážním pultu ovlivňují poslech. Lokální koncept si pamatuje mix, propojení vzorů, předznamenání jednotlivých not a rozložení panelů.

Tlačítkem s hodinami otevřete starší koncept jako samostatnou kopii. Pokud se soubor změnil mimo aplikaci, původní koncept zůstane dostupný. Přesunutý soubor otevřete z nového umístění a potvrďte propojení. Na jiný počítač přenášejte uložený soubor MIDI. Místní nastavení a koncepty jsou vázané na účet ve Windows.

| Akce | Zkratka |
|---|---|
| Přehrát nebo pozastavit · nahrávat · začátek | Mezerník · R · Home |
| Nová skladba · otevřít · uložit · uložit jako | Ctrl+N · Ctrl+O · Ctrl+S · Ctrl+Shift+S |
| Zpět · znovu · kopírovat klip | Ctrl+Z · Ctrl+Y · Ctrl+D |
| Odstranit výběr · zrušit výběr noty | Delete · Esc |

Notový zápis je orientační. Složitý vícehlas, pomlky nebo nepravidelné dělení se mohou lišit od tištěné partitury. Aplikace podporuje standardní MIDI typu 0 a 1 s časováním podle čtvrťové noty. Zprávy specifické pro konkrétní zařízení nemusí znít stejně. Při přesunu klipu zůstávají původní změny nástrojů a kontrolérů na časové ose. Zvukové soubory, externí MIDI zařízení a nahrávání zvuku tato verze nepodporuje.
