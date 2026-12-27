-- Table structure for table 'c_sortiment'
CREATE TABLE `c_sortiment` (
  `kod` int NOT NULL AUTO_INCREMENT COMMENT 'Kod sortimentu',
  `nazev` varchar(255) NOT NULL COMMENT 'Nazev sortimentu',
  `image_categories` varchar(255) NOT NULL COMMENT 'Kategorie obrazku',
  `publikovat` tinyint DEFAULT '1' COMMENT 'Zda se ma sortiment publikovat na webu',
  PRIMARY KEY (`kod`)
) COMMENT='Ciselnik nazvu sortimentu';

-- Table structure for table 'c_kategorie'
CREATE TABLE `c_kategorie` (
  `kod` int NOT NULL AUTO_INCREMENT COMMENT 'Kod kategorie',
  `ikona` varchar(255) DEFAULT NULL COMMENT 'Ikona kategorie zobrazovana na webu',
  `nazev` varchar(255) DEFAULT NULL COMMENT 'Nazev kategorie',
  `nazev_eng` varchar(255) DEFAULT NULL COMMENT 'Nazev kategorie v anglictine',
  PRIMARY KEY (`kod`)
) COMMENT='Ciselnik nazvu kategorii';

-- Table structure for table 'd_adapter'
CREATE TABLE `d_adapter` (
  `kod` int NOT NULL AUTO_INCREMENT COMMENT 'Kod adapteru',
  `sortiment` int DEFAULT NULL COMMENT 'Kod sortimentu',
  `kategorie` int DEFAULT NULL COMMENT 'Kod kategorie',
  `obrazek` varchar(255) DEFAULT NULL COMMENT 'Obrázek adapteru',
  `vektor` varchar(255) DEFAULT NULL COMMENT 'Vektor adapteru',
  `cislo_dilu` varchar(255) DEFAULT NULL COMMENT 'Cislo dilu',
  `typ` int DEFAULT NULL COMMENT 'Typ adapteru',
  `prumer` decimal(5,2) DEFAULT NULL COMMENT 'Prumer adapteru',
  `popis` varchar(255) DEFAULT NULL COMMENT 'Popis adapteru',
  `poznamka` varchar(255) DEFAULT NULL COMMENT 'Poznamka k adapteru',
  `publikovat` int DEFAULT NULL COMMENT 'Zda se ma adapter publikovat',
  `aktualizovano` timestamp NULL DEFAULT NULL ON UPDATE CURRENT_TIMESTAMP COMMENT 'Cas posledni aktualizace',
  `aktualizoval` int DEFAULT NULL COMMENT 'Kdo aktualizoval zaznam',
  `is_new` boolean NOT NULL DEFAULT FALSE,
  KEY `idx_product_news` (`is_new`, `publikovat`),
  PRIMARY KEY (`kod`),
  CONSTRAINT `FK_ADAPT_sortiment` FOREIGN KEY (`sortiment`) REFERENCES `c_sortiment` (`kod`),
  CONSTRAINT `FK_ADAPT_kategorie` FOREIGN KEY (`kategorie`) REFERENCES `c_kategorie` (`kod`)
) COMMENT='Tabulka adapteru';

-- Table structure for table 'd_brzdice'
CREATE TABLE `d_brzdice` (
  `kod` int NOT NULL AUTO_INCREMENT COMMENT 'Kod brzdice',
  `sortiment` int DEFAULT NULL COMMENT 'Kod sortimentu',
  `kategorie` int DEFAULT NULL COMMENT 'Kod kategorie',
  `obrazek` varchar(255) DEFAULT NULL COMMENT 'Obrazek brzdice',
  `vektor` varchar(255) DEFAULT NULL COMMENT 'Vektor brzdice',
  `cislo_dilu` varchar(255) DEFAULT NULL COMMENT 'Cislo dilu brzdice',
  `popis` varchar(255) DEFAULT NULL COMMENT 'Popis brzdice',
  `typ_uchyceni` varchar(10) DEFAULT NULL COMMENT 'Typ uchyceni brzdice',
  `pocet_pistku` int DEFAULT NULL COMMENT 'Pocet pistku brzdice',
  `poznamka` text COMMENT 'Poznamka k brzdicu',
  `publikovat` int DEFAULT NULL COMMENT 'Zda se ma adapter publikovat',
  `aktualizovano` timestamp NULL DEFAULT NULL ON UPDATE CURRENT_TIMESTAMP COMMENT 'Cas posledni aktualizace',
  `aktualizoval` int DEFAULT NULL COMMENT 'Kdo aktualizoval zaznam',
  `is_new` boolean NOT NULL DEFAULT FALSE,
  KEY `idx_product_news` (`is_new`, `publikovat`),
  PRIMARY KEY (`kod`),
  CONSTRAINT `FK_BRZD_sortiment` FOREIGN KEY (`sortiment`) REFERENCES `c_sortiment` (`kod`),
  CONSTRAINT `FK_BRZD_kategorie` FOREIGN KEY (`kategorie`) REFERENCES `c_kategorie` (`kod`)
) COMMENT='Tabulka brzdicu';

-- Table structure for table 'c_desticka_cast'
CREATE TABLE `c_desticka_cast` (
  `kod` int NOT NULL AUTO_INCREMENT COMMENT 'Kod casti desticky',
  `nazev` varchar(255) DEFAULT NULL COMMENT 'Nazev casti desticky',
  PRIMARY KEY (`kod`)
) COMMENT='Tabulka casti desticek';

-- Table structure for table 'c_desticka_typ'
CREATE TABLE `c_desticka_typ` (
  `kod` int NOT NULL AUTO_INCREMENT COMMENT 'Kod typu desticky',
  `nazev` varchar(255) NOT NULL COMMENT 'Nazev typu desticky',
  PRIMARY KEY (`kod`)
) COMMENT='Tabulka typu desticek';

-- Tabel structure for table 'd_desticka'
CREATE TABLE `d_desticka` (
  `kod` int NOT NULL AUTO_INCREMENT COMMENT 'Kod desticky',
  `sortiment` int DEFAULT NULL COMMENT 'Kod sortimentu',
  `kategorie` int DEFAULT NULL COMMENT 'Kod kategorie',
  `obrazek` varchar(255) DEFAULT NULL COMMENT 'Obrazek desticky',
  `vektor` varchar(255) COMMENT 'Vektor desticky',
  `cislo_dilu` varchar(255) DEFAULT NULL COMMENT 'Cislo dilu desticky',
  `typ` int DEFAULT NULL COMMENT 'Typ desticky',
  `plech_a_material` varchar(255) DEFAULT NULL COMMENT 'Material plechu A',
  `plech_a_tloustka` decimal(5,2) DEFAULT NULL COMMENT 'Tloustka plechu A',
  `plech_a_matrice` varchar(255) DEFAULT NULL COMMENT 'Matrice plechu A',
  `plech_b_material` varchar(255) DEFAULT NULL COMMENT 'Material plechu B',
  `plech_b_tloustka` decimal(5,2) DEFAULT NULL COMMENT 'Tloustka plechu B',
  `plech_b_matrice` varchar(255) DEFAULT NULL COMMENT 'Matrice plechu A',
  `izolator_a_material` varchar(255) DEFAULT NULL COMMENT 'Izolator materialu A',
  `izolator_a_tloustka` decimal(5,2) DEFAULT NULL COMMENT 'Tloustka izolatoru A',
  `izolator_a_matrice` varchar(255) DEFAULT NULL COMMENT 'Matrice izolatoru A',
  `izolator_b_material` varchar(255) DEFAULT NULL COMMENT 'Izolator materialu B',
  `izolator_b_tloustka` decimal(5,2) DEFAULT NULL COMMENT 'Tloustka izolatoru B',
  `izolator_b_matrice` varchar(255) DEFAULT NULL COMMENT 'Matrice izolatoru B',
  `segment_a_material` varchar(255) DEFAULT NULL COMMENT 'Material segmentu A',
  `segment_a_tloustka` decimal(5,2) DEFAULT NULL COMMENT 'Tloustka segmentu A',
  `segment_a_matrice` varchar(255) DEFAULT NULL COMMENT 'Matrice segmentu A',
  `segment_b_material` varchar(255) DEFAULT NULL COMMENT 'Material segmentu B',
  `segment_b_tloustka` decimal(5,2) DEFAULT NULL COMMENT 'Tloustka segmentu B',
  `segment_b_matrice` varchar(255) DEFAULT NULL COMMENT 'Matrice segmentu B',
  `konkurence_sbs` varchar(255) DEFAULT NULL COMMENT 'SBS konkurence',
  `konkurence_ebc` varchar(255) DEFAULT NULL COMMENT 'EBC konkurence',
  `konkurence_ferodo` varchar(255) DEFAULT NULL COMMENT 'FERODO konkurence',
  `konkurence_a2z` varchar(255) DEFAULT NULL COMMENT 'A2Z konkurence',
  `konkurence_rapco` varchar(255) DEFAULT NULL COMMENT 'RAPCO konkurence',
  `konkurence_grove` varchar(255) DEFAULT NULL COMMENT 'GROVE konkurence',
  `konkurence_cleveland` varchar(255) DEFAULT NULL COMMENT 'CLEVELAND konkurence',
  `konkurence_matco` varchar(255) DEFAULT NULL COMMENT 'MATCO konkurence',
  `material` varchar(255) DEFAULT NULL COMMENT 'Material',
  `poznamka` text DEFAULT NULL COMMENT 'Poznamka pro desticku',
  `oem_cisla` text DEFAULT NULL COMMENT 'OEM cislo desticky',
  `obchodni_nazev` varchar(255) DEFAULT NULL COMMENT 'Obchodni nazev desticky',
  `publikovat` int DEFAULT NULL COMMENT 'Zda se ma adapter publikovat',
  `aktualizovano` timestamp NULL DEFAULT NULL ON UPDATE CURRENT_TIMESTAMP COMMENT 'Cas posledni aktualizace',
  `aktualizoval` int DEFAULT NULL COMMENT 'Kdo aktualizoval zaznam',
  `is_new` boolean NOT NULL DEFAULT FALSE,
  KEY `idx_product_news` (`is_new`, `publikovat`),
  PRIMARY KEY (`kod`),
  KEY `FK_DEST_sortiment` (`sortiment`),
  KEY `FK_DEST_kategorie` (`kategorie`),
  KEY `FK_DEST_typ` (`typ`),
  CONSTRAINT `FK_DEST_kategorie` FOREIGN KEY (`kategorie`) REFERENCES `c_kategorie` (`kod`),
  CONSTRAINT `FK_DEST_sortiment` FOREIGN KEY (`sortiment`) REFERENCES `c_sortiment` (`kod`),
  CONSTRAINT `FK_DEST_typ` FOREIGN KEY (`typ`) REFERENCES `c_desticka_typ` (`kod`)
) COMMENT='Tabulka desticek';

-- Table structure for table 'c_kotouc_typ'
CREATE TABLE `c_kotouc_typ` (
  `kod` int NOT NULL AUTO_INCREMENT COMMENT 'Kod typu kotouce',
  `nazev` varchar(255) NOT NULL COMMENT 'Nazev typu kotouce',
  PRIMARY KEY (`kod`)
) COMMENT='Tabulka typu kotoucu';

-- Table structure for table 'd_kotouce'
CREATE TABLE `d_kotouce` (
  `kod` int NOT NULL AUTO_INCREMENT COMMENT 'Kod kotouce',
  `sortiment` int DEFAULT NULL COMMENT 'Kod sortimentu',
  `kategorie` int DEFAULT NULL COMMENT 'Kod kategorie',
  `obrazek` varchar(255) DEFAULT NULL COMMENT 'Obrazek kotouce',
  `vektor` varchar(255) DEFAULT NULL COMMENT 'Vektor kotouce',
  `cislo_dilu` varchar(255) DEFAULT NULL COMMENT 'Cislo dilu kotouce',
  `typ` int DEFAULT NULL COMMENT 'Typ kotouce',
  `konkurence_braking` varchar(255) DEFAULT NULL COMMENT 'Konkurence Braking',
  `konkurence_ngbrakes` varchar(255) DEFAULT NULL COMMENT 'Konkurence NGBrakes',
  `od` decimal(5,2) DEFAULT NULL COMMENT 'OD',
  `hd` decimal(5,2) DEFAULT NULL COMMENT 'HD',
  `id` decimal(5,2) DEFAULT NULL COMMENT 'ID',
  `thk` decimal(5,2) DEFAULT NULL COMMENT 'THK',
  `poznamka` text DEFAULT NULL COMMENT 'Poznamka ke kotouci',
  `publikovat` tinyint DEFAULT NULL COMMENT 'Zda se ma adapter publikovat',
  `aktualizovano` timestamp NULL DEFAULT NULL ON UPDATE CURRENT_TIMESTAMP COMMENT 'Cas posledni aktualizace',
  `aktualizoval` int DEFAULT NULL COMMENT 'Kdo aktualizoval zaznam',
  `is_new` boolean NOT NULL DEFAULT FALSE,
  KEY `idx_product_news` (`is_new`, `publikovat`),
  PRIMARY KEY (`kod`),
  UNIQUE KEY `cislo_dilu` (`cislo_dilu`),
  KEY `FK_KOTC_sortiment` (`sortiment`),
  KEY `FK_KOTC_typ` (`typ`),
  CONSTRAINT `FK_KOTC_sortiment` FOREIGN KEY (`sortiment`) REFERENCES `c_sortiment` (`kod`),
  CONSTRAINT `FK_KOTC_typ` FOREIGN KEY (`typ`) REFERENCES `c_kotouc_typ` (`kod`)
) COMMENT='Tabulka kotoucu';

-- Creates a config table that will track which columns should be visiabled for specific sortiment
CREATE TABLE `c_view_config` (
  `kod` int NOT NULL AUTO_INCREMENT COMMENT 'Kod zaznamu',
  `sortiment` int DEFAULT NULL COMMENT 'Kod sortimentu',
  `attribut` varchar(255) NOT NULL COMMENT 'Nazev atributu',
  `publikovat` tinyint DEFAULT 0 COMMENT 'Zda se ma attribut publikovat na webu a API',
  `vytvoreno` TIMESTAMP DEFAULT CURRENT_TIMESTAMP COMMENT 'Cas vytvoreni',
  `vytvoril` int DEFAULT NULL COMMENT 'Kdo vytvoril zaznam',
  `aktualizovano` timestamp NULL DEFAULT NULL ON UPDATE CURRENT_TIMESTAMP COMMENT 'Cas posledni aktualizace',
  `aktualizoval` int DEFAULT NULL COMMENT 'Kdo aktualizoval zaznam',
  PRIMARY KEY (`kod`),
  CONSTRAINT `FK_CONFIG_sortiment` FOREIGN KEY (`sortiment`) REFERENCES `c_sortiment` (`kod`)
) COMMENT='Tabulka nastaveni zobrazeni attributu na webu a API pro jednotlivy sortiment';

-- Creates table for attachment info about adapters
CREATE TABLE `d_adapter_attachment` (
  `adapter_kod` int NOT NULL COMMENT 'Kod adapteru',
  `typ_uchyceni` VARCHAR(10) NOT NULL COMMENT 'Typ uchyceni adapteru',
  `roztec_brzdic` decimal(5,2) DEFAULT NULL COMMENT 'Roztec pro brzdic',
  PRIMARY KEY (`adapter_kod`),
  CONSTRAINT `FK_ADAPT_attachment_adapter` FOREIGN KEY (`adapter_kod`) REFERENCES `d_adapter` (`kod`)
) COMMENT='Tabulka nastaveni zobrazeni attributu na webu a API pro jednotlivy sortiment';

-- Creates table for prislusenstvi
CREATE TABLE `d_prislusenstvi` (
  `kod` int NOT NULL AUTO_INCREMENT COMMENT 'Kod prislusenstvi',
  `sortiment` int DEFAULT NULL COMMENT 'Kod sortimentu',
  `kategorie` int DEFAULT NULL COMMENT 'Kod kategorie',
  `obrazek` varchar(255) DEFAULT NULL COMMENT 'Obrazek prislusenstvi',
  `vektor` varchar(255) DEFAULT NULL COMMENT 'Vektor prislusenstvi',
  `cislo_dilu` varchar(255) DEFAULT NULL COMMENT 'Cislo dilu prislusenstvi',
  `typ` varchar(255) DEFAULT NULL COMMENT 'Typ prislusenstvi',
  `popis` varchar(255) DEFAULT NULL COMMENT 'Popis prislusenstvi',
  `poznamka` text DEFAULT NULL COMMENT 'Poznamka k prislusenstvi',
  `publikovat` int DEFAULT NULL COMMENT 'Zda se ma prislusenstvi publikovat',
  `aktualizovano` timestamp NULL DEFAULT NULL ON UPDATE CURRENT_TIMESTAMP COMMENT 'Cas posledni aktualizace',
  `aktualizoval` int DEFAULT NULL COMMENT 'Kdo aktualizoval zaznam',
  `is_new` boolean NOT NULL DEFAULT FALSE,
  KEY `idx_product_news` (`is_new`, `publikovat`),
  PRIMARY KEY (`kod`),
  CONSTRAINT `FK_PRIS_sortiment` FOREIGN KEY (`sortiment`) REFERENCES `c_sortiment` (`kod`),
  CONSTRAINT `FK_PRIS_kategorie` FOREIGN KEY (`kategorie`) REFERENCES `c_kategorie` (`kod`)
) COMMENT 'Tabulka prislusenstvi';

-- Creates table for pumpy
CREATE TABLE `d_pumpa` (
  `kod` int NOT NULL AUTO_INCREMENT COMMENT 'Kod pumpy',
  `sortiment` int DEFAULT NULL COMMENT 'Kod sortimentu',
  `kategorie` int DEFAULT NULL COMMENT 'Kod kategorie',
  `obrazek` varchar(255) DEFAULT NULL COMMENT 'Obrazek pumpy',
  `vektor` varchar(255) DEFAULT NULL COMMENT 'Vektor pumpy',
  `cislo_dilu` varchar(255) DEFAULT NULL COMMENT 'Cislo dilu pumpy',
  `prumer` decimal(5,2) DEFAULT NULL COMMENT 'Prumer pumpy',
  `popis` varchar(255) DEFAULT NULL COMMENT 'Popis pumpy',
  `poznamka` text DEFAULT NULL COMMENT 'Poznamka k pumpe',
  `publikovat` int DEFAULT NULL COMMENT 'Zda se ma pumpa publikovat',
  `aktualizovano` timestamp NULL DEFAULT NULL ON UPDATE CURRENT_TIMESTAMP COMMENT 'Cas posledni aktualizace',
  `aktualizoval` int DEFAULT NULL COMMENT 'Kdo aktualizoval zaznam',
  `is_new` boolean NOT NULL DEFAULT FALSE,
  KEY `idx_product_news` (`is_new`, `publikovat`),
  PRIMARY KEY (`kod`),
  CONSTRAINT `FK_PUMP_sortiment` FOREIGN KEY (`sortiment`) REFERENCES `c_sortiment` (`kod`),
  CONSTRAINT `FK_PUMP_kategorie` FOREIGN KEY (`kategorie`) REFERENCES `c_kategorie` (`kod`)
) COMMENT 'Tabulka brzdových pump';

-- Creates table for brzdove hadicky
CREATE TABLE `d_hadicka` (
  `kod` int NOT NULL AUTO_INCREMENT COMMENT 'Kod hadicky',
  `sortiment` int DEFAULT NULL COMMENT 'Kod sortimentu',
  `kategorie` int DEFAULT NULL COMMENT 'Kod kategorie',
  `obrazek` varchar(255) DEFAULT NULL COMMENT 'Obrazek hadicky',
  `vektor` varchar(255) DEFAULT NULL COMMENT 'Vektor hadicky',
  `cislo_dilu` varchar(255) DEFAULT NULL COMMENT 'Cislo dilu hadicky',
  `popis` varchar(255) DEFAULT NULL COMMENT 'Popis hadicky',
  `poznamka` text COMMENT 'Poznamka hadicky',
  `publikovat` int DEFAULT NULL COMMENT 'Jestli se ma zaznam publikovat',
  `aktualizovano` timestamp NULL DEFAULT NULL ON UPDATE CURRENT_TIMESTAMP COMMENT 'Kdy byl zaznam aktualizovan',
  `aktualizoval` int DEFAULT NULL COMMENT 'Kdo zaznam aktualizoval',
  `is_new` boolean NOT NULL DEFAULT FALSE,
  KEY `idx_product_news` (`is_new`, `publikovat`),
  PRIMARY KEY (`kod`),
  KEY `FK_HADI_sortiment` (`sortiment`),
  KEY `FK_HADI_kategorie` (`kategorie`),
  CONSTRAINT `FK_HADI_kategorie` FOREIGN KEY (`kategorie`) REFERENCES `c_kategorie` (`kod`),
  CONSTRAINT `FK_HADI_sortiment` FOREIGN KEY (`sortiment`) REFERENCES `c_sortiment` (`kod`)
) COMMENT='Tabulka brzdovych hadicek';

-- Creates table for vyrobce
CREATE TABLE `d_vyrobce` (
  `kod` int NOT NULL AUTO_INCREMENT COMMENT 'Kod vyrobce',
  `kategorie` int DEFAULT NULL COMMENT 'Kod kategorie',
  `nazev` varchar(255) DEFAULT NULL COMMENT 'Nazev vyrobce',
  `aktualizovano` timestamp NULL DEFAULT NULL ON UPDATE CURRENT_TIMESTAMP COMMENT 'Kdy byl zaznam aktualizovan',
  `aktualizoval` int DEFAULT NULL COMMENT 'Kdo zaznam aktualizoval',
  `publikovat` tinyint DEFAULT '1' COMMENT 'Zda se ma vyrobce publikovat',
  PRIMARY KEY (`kod`),
  UNIQUE KEY `UQ_VYRO_kategorie` (`kategorie`,`nazev`),
  KEY `kategorie` (`kategorie`),
  CONSTRAINT `FK_VYRO_kategorie` FOREIGN KEY (`kategorie`) REFERENCES `c_kategorie` (`kod`)
) COMMENT='Tabulka vyrobcu vozidel';

-- Creates table for pozice of sortiment
CREATE TABLE `c_pozice` (
  `kod` int NOT NULL AUTO_INCREMENT COMMENT 'Kod pozice',
  `sortiment` int DEFAULT NULL COMMENT 'Kod sortimentu',
  `nazev` varchar(255) DEFAULT NULL COMMENT 'Nazev pozice v CZ',
  `nazev_eng` varchar(255) DEFAULT NULL COMMENT 'Nazev pozice v EN',
  PRIMARY KEY (`kod`),
  CONSTRAINT `FK_POZI_sortiment` FOREIGN KEY (`sortiment`) REFERENCES `c_sortiment` (`kod`)
) COMMENT='Tabulka pozice jednotliveho sortimentu';

-- Creates table for subkategorie
CREATE TABLE `c_subkategorie` (
  `kod` int NOT NULL AUTO_INCREMENT COMMENT 'Kod subkategorie',
  `kategorie` int DEFAULT NULL COMMENT 'Kod kategorie',
  `nazev` varchar(255) DEFAULT NULL COMMENT 'Nazev subkategorie v CZ',
  `nazev_eng` varchar(255) DEFAULT NULL COMMENT 'Nazev subkategorie v EN',
  PRIMARY KEY (`kod`),
  KEY `kategorie` (`kategorie`),
  CONSTRAINT `FK_SUBK_kategorie` FOREIGN KEY (`kategorie`) REFERENCES `c_kategorie` (`kod`)
) COMMENT='Tabulka subkategorii vozidel';

-- Creates table for vozidlo
CREATE TABLE `d_vozidlo` (
  `kod` int NOT NULL AUTO_INCREMENT COMMENT 'Kod vozidla',
  `subkategorie` int DEFAULT NULL COMMENT 'Kod subkategorie vozidla',
  `vyrobce` int DEFAULT NULL COMMENT 'Kod vyrobce vozidla',
  `typ` varchar(255) DEFAULT NULL COMMENT 'Typ vozidla',
  `objem` int DEFAULT NULL COMMENT 'Objem vozidla',
  `oznaceni` varchar(255) DEFAULT NULL COMMENT 'Oznaceni vozidla',
  `rok_od` smallint DEFAULT NULL COMMENT 'Rok vyroby vozidla od',
  `mesic_od` smallint DEFAULT NULL COMMENT 'Mesic vyroby vozidla od',
  `rok_do` smallint DEFAULT NULL COMMENT 'Rok vyroby vozidla do',
  `mesic_do` smallint DEFAULT NULL COMMENT 'Mesic vyroby vozidla do',
  `vykon` smallint DEFAULT NULL COMMENT 'Vykon vozidla',
  `poznamka` text COMMENT 'Poznamka k vozidlu',
  `index` smallint DEFAULT NULL COMMENT 'Index vozidla',
  `publikovat` int DEFAULT NULL COMMENT 'Jestli se ma vozidlo publikovat na webu',
  `aktualizovano` timestamp NULL DEFAULT NULL ON UPDATE CURRENT_TIMESTAMP COMMENT 'Kdy bylo vozidlo aktualizovano',
  `aktualizoval` int DEFAULT NULL COMMENT 'Kdo aktualizoval vozidlo',
  PRIMARY KEY (`kod`),
  KEY `subkategorie` (`subkategorie`),
  KEY `vyrobce` (`vyrobce`),
  KEY `typ` (`typ`),
  KEY `oznaceni` (`oznaceni`),
  KEY `rok_od` (`rok_od`),
  KEY `rok_do` (`rok_do`),
  CONSTRAINT `FK_VOZI_subkategorie` FOREIGN KEY (`subkategorie`) REFERENCES `c_subkategorie` (`kod`),
  CONSTRAINT `FK_VOZI_vyrobce` FOREIGN KEY (`vyrobce`) REFERENCES `d_vyrobce` (`kod`)
) COMMENT='Tabulka vozidel';

-- Creates table for vozidlo_adapter
CREATE TABLE `c_vozidlo_adapter` (
  `vozidlo` int NOT NULL COMMENT 'Kod vozidla',
  `adapter` int NOT NULL COMMENT 'Kod adapteru',
  `pozice` int NOT NULL COMMENT 'Kod pozice',
  `aktualizovano` timestamp NULL DEFAULT NULL ON UPDATE CURRENT_TIMESTAMP COMMENT 'Kdy byl zaznam aktualizovan',
  `aktualizoval` int DEFAULT NULL COMMENT 'Kdo zaznam aktualizoval',
  PRIMARY KEY (`vozidlo`,`adapter`,`pozice`),
  KEY `adapter` (`adapter`),
  KEY `pozice` (`pozice`),
  CONSTRAINT `FK_VZADPT_adapter` FOREIGN KEY (`adapter`) REFERENCES `d_adapter` (`kod`),
  CONSTRAINT `FK_VZADPT_pozice` FOREIGN KEY (`pozice`) REFERENCES `c_pozice` (`kod`),
  CONSTRAINT `FK_VZADPT_vozidlo` FOREIGN KEY (`vozidlo`) REFERENCES `d_vozidlo` (`kod`) ON DELETE CASCADE ON UPDATE CASCADE
) COMMENT='Tabulka pro spojeni adapteru s vozidly';

-- Creates table for vozidlo prislusenstvi
CREATE TABLE `c_vozidlo_prislusenstvi` (
  `vozidlo` int NOT NULL COMMENT 'Kod vozidla',
  `prislusenstvi` int NOT NULL COMMENT 'Kod prislusenstvi',
  `pozice` int NOT NULL COMMENT 'Kod pozice',
  `aktualizovano` timestamp NULL DEFAULT NULL ON UPDATE CURRENT_TIMESTAMP COMMENT 'Kdy byl zaznam aktualizovan',
  `aktualizoval` int DEFAULT NULL COMMENT 'Kdo zaznam aktualizoval',
  PRIMARY KEY (`vozidlo`,`prislusenstvi`,`pozice`),
  KEY `prislusenstvi` (`prislusenstvi`),
  KEY `pozice` (`pozice`),
  CONSTRAINT `FK_VZPRIS_prislusenstvi` FOREIGN KEY (`prislusenstvi`) REFERENCES `d_prislusenstvi` (`kod`),
  CONSTRAINT `FK_VZPRIS_pozice` FOREIGN KEY (`pozice`) REFERENCES `c_pozice` (`kod`),
  CONSTRAINT `FK_VZPRIS_vozidlo` FOREIGN KEY (`vozidlo`) REFERENCES `d_vozidlo` (`kod`) ON DELETE CASCADE ON UPDATE CASCADE
) COMMENT='Tabulka pro spojeni prislusenstvi s vozidly';

-- Creates table for vozidlo kotouc
CREATE TABLE `c_vozidlo_kotouc` (
  `vozidlo` int NOT NULL COMMENT 'Kod vozidla',
  `kotouc` int NOT NULL COMMENT 'Kod kotouce',
  `pozice` int NOT NULL COMMENT 'Kod pozice',
  `aktualizovano` timestamp NULL DEFAULT NULL ON UPDATE CURRENT_TIMESTAMP COMMENT 'Kdy byl zaznam aktualizovan',
  `aktualizoval` int DEFAULT NULL COMMENT 'Kdo zaznam aktualizoval',
  PRIMARY KEY (`vozidlo`,`kotouc`,`pozice`),
  KEY `pozice` (`pozice`),
  KEY `kotouc` (`kotouc`),
  CONSTRAINT `FK_VZKOTO_kotouc` FOREIGN KEY (`kotouc`) REFERENCES `d_kotouce` (`kod`),
  CONSTRAINT `FK_VZKOTO_pozice` FOREIGN KEY (`pozice`) REFERENCES `c_pozice` (`kod`),
  CONSTRAINT `FK_VZKOTO_vozidlo` FOREIGN KEY (`vozidlo`) REFERENCES `d_vozidlo` (`kod`) ON DELETE CASCADE ON UPDATE CASCADE
) COMMENT='Tabulka pro spojeni kotoucu s vozidly';

-- Creates table for vozidlo brzdic
CREATE TABLE `c_vozidlo_brzdic` (
  `vozidlo` int NOT NULL COMMENT 'Kod vozidla',
  `brzdic` int NOT NULL COMMENT 'Kod brzdice',
  `pozice` int NOT NULL COMMENT 'Kod pozice',
  `aktualizovano` timestamp NULL DEFAULT NULL ON UPDATE CURRENT_TIMESTAMP COMMENT 'Kdy byl zaznam aktualizovan',
  `aktualizoval` int DEFAULT NULL COMMENT 'Kdo zaznam aktualizoval',
  PRIMARY KEY (`vozidlo`,`brzdic`,`pozice`),
  KEY `brzdic` (`brzdic`),
  KEY `pozice` (`pozice`),
  CONSTRAINT `FK_VZBRZD` FOREIGN KEY (`brzdic`) REFERENCES `d_brzdice` (`kod`),
  CONSTRAINT `FK_VZBRZD_pozice` FOREIGN KEY (`pozice`) REFERENCES `c_pozice` (`kod`),
  CONSTRAINT `FK_VZBRZD_vozidlo` FOREIGN KEY (`vozidlo`) REFERENCES `d_vozidlo` (`kod`) ON DELETE CASCADE ON UPDATE CASCADE
) COMMENT='Tabulka pro spojeni brzdicu s vozidly';

-- Creates table for vozidlo desticka
CREATE TABLE `c_vozidlo_desticka` (
  `vozidlo` int NOT NULL COMMENT 'Kod vozidla',
  `desticka` int NOT NULL COMMENT 'Kod desticky',
  `pozice` int NOT NULL COMMENT 'Kod pozice',
  `aktualizovano` timestamp NULL DEFAULT NULL ON UPDATE CURRENT_TIMESTAMP COMMENT 'Kdy byl zaznam aktualizovan',
  `aktualizoval` int DEFAULT NULL COMMENT 'Kdo zaznam aktualizoval',
  PRIMARY KEY (`vozidlo`,`desticka`,`pozice`),
  KEY `desticka` (`desticka`),
  KEY `pozice` (`pozice`),
  CONSTRAINT `FK_VZDEST` FOREIGN KEY (`desticka`) REFERENCES `d_desticka` (`kod`),
  CONSTRAINT `FK_VZDEST_pozice` FOREIGN KEY (`pozice`) REFERENCES `c_pozice` (`kod`),
  CONSTRAINT `FK_VZDEST_vozidlo` FOREIGN KEY (`vozidlo`) REFERENCES `d_vozidlo` (`kod`) ON DELETE CASCADE ON UPDATE CASCADE
) COMMENT='Tabulka pro spojeni desticky s vozidly';

-- Creates table for vozidlo hadicka
CREATE TABLE `c_vozidlo_hadicka` (
  `vozidlo` int NOT NULL COMMENT 'Kod vozidla',
  `hadicka` int NOT NULL COMMENT 'Kod hadicky',
  `pozice` int NOT NULL COMMENT 'Kod pozice',
  `aktualizovano` timestamp NULL DEFAULT NULL ON UPDATE CURRENT_TIMESTAMP COMMENT 'Kdy byl zaznam aktualizovan',
  `aktualizoval` int DEFAULT NULL COMMENT 'Kdo zaznam aktualizoval',
  PRIMARY KEY (`vozidlo`,`hadicka`,`pozice`),
  KEY `hadicka` (`hadicka`),
  KEY `pozice` (`pozice`),
  CONSTRAINT `FK_VZHADI_hadicka` FOREIGN KEY (`hadicka`) REFERENCES `d_hadicka` (`kod`),
  CONSTRAINT `FK_VZHADI_pozice` FOREIGN KEY (`pozice`) REFERENCES `c_pozice` (`kod`),
  CONSTRAINT `FK_VZHADI_vozidlo` FOREIGN KEY (`vozidlo`) REFERENCES `d_vozidlo` (`kod`) ON DELETE CASCADE ON UPDATE CASCADE
) COMMENT='Tabulka pro spojeni desticky s vozidly';

-- Creates table for vozidlo pumpa
CREATE TABLE `c_vozidlo_pumpa` (
  `vozidlo` int NOT NULL COMMENT 'Kod vozidla',
  `pumpa` int NOT NULL COMMENT 'Kod pumpy',
  `pozice` int NOT NULL COMMENT 'Kod pozice',
  `aktualizovano` timestamp NULL DEFAULT NULL ON UPDATE CURRENT_TIMESTAMP COMMENT 'Kdy byl zaznam aktualizovan',
  `aktualizoval` int DEFAULT NULL COMMENT 'Kdo zaznam aktualizoval',
  PRIMARY KEY (`vozidlo`,`pumpa`,`pozice`),
  KEY `pumpa` (`pumpa`),
  KEY `pozice` (`pozice`),
  CONSTRAINT `FK_VZPUMP_pumpa` FOREIGN KEY (`pumpa`) REFERENCES `d_pumpa` (`kod`),
  CONSTRAINT `FK_VZPUMP_pozice` FOREIGN KEY (`pozice`) REFERENCES `c_pozice` (`kod`),
  CONSTRAINT `FK_VZPUMP_vozidlo` FOREIGN KEY (`vozidlo`) REFERENCES `d_vozidlo` (`kod`) ON DELETE CASCADE ON UPDATE CASCADE
) COMMENT='Tabulka pro spojeni pumpy s vozidly';

-- Creates table for kotouce varianty
CREATE TABLE `c_kotouc_varianta` (
  `varianta_kod` int NOT NULL AUTO_INCREMENT COMMENT 'Kod varianty kotouce',
  `kotouc` int DEFAULT NULL COMMENT 'Kod kotouce',
  `varianta` int DEFAULT NULL COMMENT 'Varianta kotouce',
  `obrazek` int DEFAULT NULL COMMENT 'Nazev obrazku',
  `publikovat` int DEFAULT NULL COMMENT 'Jestli se ma zaznam publikovat',
  `aktualizovano` timestamp NULL DEFAULT NULL ON UPDATE CURRENT_TIMESTAMP COMMENT 'Kdy byl zaznam aktualizovan',
  `aktualizoval` int DEFAULT NULL COMMENT 'Kdo zaznam aktualizoval',
  PRIMARY KEY (`varianta_kod`),
  UNIQUE KEY `UQ_KOTO_varianta` (`kotouc`,`varianta`),
  CONSTRAINT `FK_KOTO_varianta` FOREIGN KEY (`kotouc`) REFERENCES `d_kotouce` (`kod`) ON DELETE CASCADE ON UPDATE CASCADE
) COMMENT='Tabulka s varianty kotoucu';

CREATE TABLE `d_hadicka_prislusenstvi` (
  `prislusenstvi_kod` int NOT NULL AUTO_INCREMENT COMMENT 'Kod prislusenstvi hadicky',
  `hadicka` int NOT NULL COMMENT 'Kod hadicky',
  `nazev` varchar(255) DEFAULT NULL COMMENT 'Nazev prislusenstvi hadicky',
  `pocet` int DEFAULT NULL COMMENT 'Pocet kusu prislusenstvi',
  `aktualizovano` timestamp NULL DEFAULT NULL ON UPDATE CURRENT_TIMESTAMP COMMENT 'Kdy byl zaznam aktualizovan',
  `aktualizoval` int DEFAULT NULL COMMENT 'Kdo zaznam aktualizoval',
  PRIMARY KEY (`prislusenstvi_kod`),
  KEY `FK_HADI_PRIS_hadicka` (`hadicka`),
  CONSTRAINT `FK_HADI_PRIS_hadicka` FOREIGN KEY (`hadicka`) REFERENCES `d_hadicka` (`kod`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci COMMENT='Tabulka dat prislusenstvi pro brzdove hadicky';

CREATE TABLE `d_hadicka_trubicka` (
  `trubicka_kod` int NOT NULL AUTO_INCREMENT COMMENT 'Kod trubicky brzdove hadicky',
  `hadicka` int NOT NULL COMMENT 'Kod hadicky',
  `delka` float DEFAULT '0' COMMENT 'Delka trubicky',
  `fitting_kontektoru_a` varchar(255) DEFAULT NULL COMMENT 'Fitting pro konektor A',
  `fitting_kontektoru_b` varchar(255) DEFAULT NULL COMMENT 'Fitting pro konektor B',
  `zapojeni_a` varchar(255) DEFAULT NULL COMMENT 'Zapojeni trubicky A',
  `zapojeni_b` varchar(255) DEFAULT NULL COMMENT 'Zapojeni trubicky B',
  `aktualizovano` timestamp NULL DEFAULT NULL ON UPDATE CURRENT_TIMESTAMP COMMENT 'Kdy byl zaznam aktualizovan',
  `aktualizoval` int DEFAULT NULL COMMENT 'Kdo zaznam aktualizoval',
  PRIMARY KEY (`trubicka_kod`),
  KEY `FK_HADI_TRUB_hadicka` (`hadicka`),
  CONSTRAINT `FK_HADI_TRUB_hadicka` FOREIGN KEY (`hadicka`) REFERENCES `d_hadicka` (`kod`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci COMMENT='Tabulka detailu zapojeni trubicky pro brzdove hadicky';

CREATE TABLE catalog_import (
    id INT NOT NULL PRIMARY KEY CHECK (id = 1),
    source VARCHAR(16) NOT NULL,
    checksum CHAR(64) NOT NULL,
    next_table INT NOT NULL,
    completed BOOL NOT NULL DEFAULT FALSE
) ENGINE=InnoDB;

-- View structure for view 'v_adapter_detail'
CREATE SQL SECURITY INVOKER VIEW v_adapter_detail AS
SELECT a.kod, s.nazev as sortiment, k.nazev as kategorie, a.obrazek, a.vektor, a.cislo_dilu, a.typ, a.prumer, a.popis, aa.typ_uchyceni, aa.roztec_brzdic, a.poznamka, a.publikovat, a.aktualizovano, a.aktualizoval
FROM d_adapter a
LEFT JOIN c_sortiment s on s.kod = a.sortiment
LEFT JOIN c_kategorie k on k.kod = a.kategorie
LEFT JOIN d_adapter_attachment aa on a.kod = aa.adapter_kod;

-- View structure for view 'v_brzdice_detail'
CREATE SQL SECURITY INVOKER VIEW v_brzdice_detail AS
SELECT b.kod, s.nazev as sortiment, k.nazev as kategorie, b.obrazek, b.vektor, b.cislo_dilu, b.popis, b.typ_uchyceni, b.pocet_pistku, b.poznamka, b.publikovat, b.aktualizovano, b.aktualizoval
FROM d_brzdice b
LEFT JOIN c_sortiment s on s.kod = b.sortiment
LEFT JOIN c_kategorie k on k.kod = b.kategorie;

-- View structure for view 'v_desticka_detail'
CREATE SQL SECURITY INVOKER VIEW v_desticka_detail AS
SELECT d.kod, s.nazev as sortiment, k.nazev as kategorie, d.obrazek, d.vektor, d.cislo_dilu, dt.nazev as typ, d.plech_a_material, d.plech_a_tloustka, d.plech_a_matrice, d.plech_b_material,
d.plech_b_tloustka, d.plech_b_matrice, d.izolator_a_material, d.izolator_a_tloustka, d.izolator_a_matrice, d.izolator_b_material, d.izolator_b_tloustka,
d.izolator_b_matrice, d.segment_a_material, d.segment_a_tloustka, d.segment_a_matrice, d.segment_b_material, d.segment_b_tloustka, d.segment_b_matrice,
d.konkurence_sbs, d.konkurence_ebc, d.konkurence_ferodo, d.konkurence_a2z, d.konkurence_rapco, d.konkurence_grove, d.konkurence_cleveland, d.konkurence_matco,
d.material, d.poznamka, d.oem_cisla, d.obchodni_nazev, d.publikovat, d.aktualizovano, d.aktualizoval
FROM d_desticka d
LEFT JOIN c_sortiment s on s.kod = d.sortiment
LEFT JOIN c_kategorie k on k.kod = d.kategorie
LEFT JOIN c_desticka_typ dt on dt.kod = d.typ;

-- View structure for view 'v_kotouc_detail'
CREATE SQL SECURITY INVOKER VIEW v_kotouc_detail AS
SELECT * FROM
	(SELECT k.kod, k.cislo_dilu, s.nazev as sortiment, ka.nazev as kategorie, k.obrazek, k.vektor, kt.nazev as typ,
	k.konkurence_braking, k.konkurence_ngbrakes, k.od, k.hd, k.id, k.thk, k.poznamka,
	k.publikovat, k.aktualizovano, k.aktualizoval
	FROM d_kotouce k
	LEFT JOIN c_sortiment s on s.kod = k.sortiment
	LEFT JOIN c_kategorie ka on ka.kod = k.kategorie
	LEFT JOIN c_kotouc_typ kt on kt.kod = k.typ
	UNION
	SELECT k.kod, CONCAT(k.cislo_dilu, '-', ckv.varianta) as cislo_dilu, s.nazev as sortiment, ka.nazev as kategorie, k.obrazek, COALESCE(CONCAT(NULLIF(ckv.obrazek, ''), '.svg'), k.vektor) as vektor, kt.nazev as typ,
	k.konkurence_braking, k.konkurence_ngbrakes, k.od, k.hd, k.id, k.thk, k.poznamka,
	CASE WHEN COALESCE(ckv.publikovat, 1) = 1 THEN k.publikovat ELSE 0 END,
	k.aktualizovano, k.aktualizoval
	FROM d_kotouce k
	JOIN c_kotouc_varianta ckv ON ckv.kotouc = k.kod
	LEFT JOIN c_sortiment s on s.kod = k.sortiment
	LEFT JOIN c_kategorie ka on ka.kod = k.kategorie
	LEFT JOIN c_kotouc_typ kt on kt.kod = k.typ) kotouce
ORDER BY kotouce.cislo_dilu ASC;

-- View structure for view 'v_pumpy_detail'
CREATE SQL SECURITY INVOKER VIEW v_pumpy_detail AS
SELECT p.kod, s.nazev as sortiment, k.nazev as kategorie, p.obrazek, p.vektor, p.cislo_dilu, p.prumer, p.popis, p.poznamka, p.publikovat, p.aktualizovano, p.aktualizoval
FROM d_pumpa p
LEFT JOIN c_sortiment s on s.kod = p.sortiment
LEFT JOIN c_kategorie k on k.kod = p.kategorie;

-- View structure for view 'v_hadicky_detail'
CREATE SQL SECURITY INVOKER VIEW v_hadicky_detail AS
SELECT h.kod, s.nazev as sortiment, k.nazev as kategorie, h.obrazek, h.vektor, h.cislo_dilu, h.popis, h.poznamka, h.publikovat, h.aktualizovano, h.aktualizoval
FROM d_hadicka h
LEFT JOIN c_sortiment s on s.kod = h.sortiment
LEFT JOIN c_kategorie k on k.kod = h.kategorie;

-- View structure for view 'v_prislusenstvi_detail'
CREATE SQL SECURITY INVOKER VIEW v_prislusenstvi_detail AS
SELECT p.kod, s.nazev as sortiment, k.nazev as kategorie, p.obrazek, p.vektor, p.cislo_dilu, p.typ, p.popis, p.poznamka, p.publikovat, p.aktualizovano, p.aktualizoval
FROM d_prislusenstvi p
LEFT JOIN c_sortiment s on s.kod = p.sortiment
LEFT JOIN c_kategorie k on k.kod = p.kategorie;

-- Create view for vozidlo adapter data
CREATE SQL SECURITY INVOKER VIEW v_vozidlo_adapter AS
WITH pos AS (
  SELECT
    vk.adapter,
    vk.vozidlo,
    GROUP_CONCAT(DISTINCT pz.nazev_eng ORDER BY pz.nazev_eng SEPARATOR ', ') AS pozice
  FROM c_vozidlo_adapter vk
  JOIN c_pozice pz ON pz.kod = vk.pozice
  GROUP BY vk.adapter, vk.vozidlo
)
SELECT
  ad.kod,
  ad.cislo_dilu,
  ka.nazev AS kategorie,
  sk.nazev AS subkategorie,
  vr.nazev AS vyrobce,
  pos.vozidlo,
  CONCAT(
    vr.nazev, ' ',
    IFNULL(CONCAT(vz.typ,' '),''),
    IFNULL(CONCAT(vz.objem,' '),''),
    IFNULL(CONCAT(vz.oznaceni,' '),'')
  ) AS oznaceni_vozidla,
  vz.typ,
  vz.objem,
  ad.prumer,
  ad.typ_uchyceni,
  ad.roztec_brzdic,
  vz.oznaceni AS specialni_oznaceni,
  ad.obrazek,
  ad.vektor,
  vz.rok_od,
  vz.rok_do,
  pos.pozice,
  ad.publikovat
FROM pos
JOIN v_adapter_detail ad ON ad.kod = pos.adapter
JOIN d_vozidlo vz        ON vz.kod = pos.vozidlo
JOIN d_vyrobce vr        ON vr.kod = vz.vyrobce
JOIN c_subkategorie sk   ON sk.kod = vz.subkategorie
JOIN c_kategorie ka      ON ka.kod = sk.kategorie
ORDER BY ad.cislo_dilu ASC;

-- Create view for vozidlo desticky data
CREATE SQL SECURITY INVOKER VIEW v_vozidlo_desticka AS
WITH pozice AS (
  SELECT
    vd.desticka,
    vd.vozidlo,
    GROUP_CONCAT(DISTINCT pz.nazev_eng ORDER BY pz.nazev_eng SEPARATOR ', ') AS pozice
  FROM c_vozidlo_desticka vd
  JOIN c_pozice pz ON pz.kod = vd.pozice
  GROUP BY vd.desticka, vd.vozidlo
)
SELECT
  de.kod,
  de.cislo_dilu,
  ka.nazev AS kategorie,
  sk.nazev AS subkategorie,
  vr.nazev AS vyrobce,
  pz.vozidlo,
  CONCAT(
    vr.nazev, ' ',
    IFNULL(CONCAT(vz.typ,' '),''),
    IFNULL(CONCAT(vz.objem,' '),''),
    IFNULL(CONCAT(vz.oznaceni,' '),'')
  ) AS oznaceni_vozidla,
  de.typ,
  vz.objem,
  de.obrazek,
  de.vektor,
  de.konkurence_sbs,
  de.konkurence_ebc,
  de.konkurence_ferodo,
  de.konkurence_a2z,
  de.konkurence_rapco,
  de.konkurence_grove,
  de.konkurence_cleveland,
  de.konkurence_matco,
  de.material, de.oem_cisla,
  vz.oznaceni AS specialni_oznaceni,
  vz.rok_od,
  IFNULL(vz.rok_do, YEAR(CURDATE())) AS rok_do,
  pz.pozice,
  de.publikovat
FROM pozice pz
JOIN v_desticka_detail de ON de.kod = pz.desticka
JOIN d_vozidlo vz         ON vz.kod = pz.vozidlo
JOIN d_vyrobce vr         ON vr.kod = vz.vyrobce
JOIN c_subkategorie sk    ON sk.kod = vz.subkategorie
JOIN c_kategorie ka       ON ka.kod = sk.kategorie
ORDER BY cast(de.cislo_dilu as unsigned) ASC;

-- Create view for vozidlo hadicky data
CREATE SQL SECURITY INVOKER VIEW v_vozidlo_hadicka AS
WITH pozice AS (
  SELECT
    vb.hadicka,
    vb.vozidlo,
    GROUP_CONCAT(DISTINCT pz.nazev_eng ORDER BY pz.nazev_eng SEPARATOR ', ') AS pozice
  FROM c_vozidlo_hadicka vb
  JOIN c_pozice pz ON pz.kod = vb.pozice
  GROUP BY vb.hadicka, vb.vozidlo
)
SELECT
  ha.kod,
  ha.cislo_dilu,
  ka.nazev AS kategorie,
  sk.nazev AS subkategorie,
  vr.nazev AS vyrobce,
  pz.vozidlo,
  CONCAT(
    vr.nazev, ' ',
    IFNULL(CONCAT(vz.typ,' '),''),
    IFNULL(CONCAT(vz.objem,' '),''),
    IFNULL(CONCAT(vz.oznaceni,' '),'')
  ) AS oznaceni_vozidla,
  vz.typ,
  vz.objem,
  vz.oznaceni AS specialni_oznaceni,
  ha.obrazek,
  ha.vektor,
  ha.poznamka,
  vz.rok_od,
  vz.rok_do,
  pz.pozice,
  ha.publikovat
FROM pozice pz
JOIN v_hadicky_detail ha ON ha.kod = pz.hadicka
JOIN d_vozidlo vz        ON vz.kod = pz.vozidlo
JOIN d_vyrobce vr        ON vr.kod = vz.vyrobce
JOIN c_subkategorie sk   ON sk.kod = vz.subkategorie
JOIN c_kategorie ka      ON ka.kod = sk.kategorie
ORDER BY ha.cislo_dilu ASC;

-- Create view for vozidlo kotouc data
CREATE SQL SECURITY INVOKER VIEW v_vozidlo_kotouc AS
WITH pos AS (
  SELECT
    vk.kotouc,
    vk.vozidlo,
    GROUP_CONCAT(DISTINCT pz.nazev_eng ORDER BY pz.nazev_eng SEPARATOR ', ') AS pozice
  FROM c_vozidlo_kotouc vk
  JOIN c_pozice pz ON pz.kod = vk.pozice
  GROUP BY vk.kotouc, vk.vozidlo
)
SELECT
	ko.kod,
	ko.cislo_dilu,
	ka.nazev AS kategorie,
	sk.nazev AS subkategorie,
	vr.nazev AS vyrobce,
	pos.vozidlo,
	CONCAT(
		vr.nazev, ' ',
		IFNULL(CONCAT(vz.typ,' '), ''),
		IFNULL(CONCAT(vz.objem,' '), ''),
		IFNULL(CONCAT(vz.oznaceni,' '), '')
	) AS oznaceni_vozidla,
	vz.typ       AS typ_vozidla,
	vz.objem,
	ko.obrazek,
	ko.vektor,
	ko.od        AS vnejsi_prumer,
	ko.hd        AS roztecny_prumer,
	ko.id        AS vnitrni_prumer,
	ko.thk       AS tloustka,
	ko.typ,
	vz.rok_od,
	vz.rok_do,
	pos.pozice,
	ko.publikovat
FROM pos
JOIN v_kotouc_detail ko ON ko.kod = pos.kotouc AND ko.publikovat = 1
JOIN d_vozidlo vz       ON vz.kod = pos.vozidlo
JOIN d_vyrobce vr       ON vr.kod = vz.vyrobce
JOIN c_subkategorie sk  ON sk.kod = vz.subkategorie
JOIN c_kategorie ka     ON ka.kod = sk.kategorie
ORDER BY ko.cislo_dilu ASC;

-- Create view for vozidlo brzdic data
CREATE SQL SECURITY INVOKER VIEW v_vozidlo_brzdic AS
WITH pos AS (
  SELECT
    vb.brzdic,
    vb.vozidlo,
    GROUP_CONCAT(DISTINCT pz.nazev_eng ORDER BY pz.nazev_eng SEPARATOR ', ') AS pozice
  FROM c_vozidlo_brzdic vb
  JOIN c_pozice pz ON pz.kod = vb.pozice
  GROUP BY vb.brzdic, vb.vozidlo
)
SELECT
  bo.kod,
  bo.cislo_dilu,
  ka.nazev AS kategorie,
  sk.nazev AS subkategorie,
  vr.nazev AS vyrobce,
  pos.vozidlo,
  CONCAT(
    vr.nazev, ' ',
    IFNULL(CONCAT(vz.typ,' '),''),
    IFNULL(CONCAT(vz.objem,' '),''),
    IFNULL(CONCAT(vz.oznaceni,' '),'')
  ) AS oznaceni_vozidla,
  vz.typ,
  vz.objem,
  bo.obrazek,
  bo.vektor,
  bo.typ_uchyceni,
  bo.pocet_pistku,
  vz.oznaceni AS specialni_oznaceni,
  vz.rok_od,
  vz.rok_do,
  pos.pozice,
  bo.publikovat
FROM pos
JOIN v_brzdice_detail bo ON bo.kod = pos.brzdic
JOIN d_vozidlo vz        ON vz.kod = pos.vozidlo
JOIN d_vyrobce vr        ON vr.kod = vz.vyrobce
JOIN c_subkategorie sk   ON sk.kod = vz.subkategorie
JOIN c_kategorie ka      ON ka.kod = sk.kategorie
ORDER BY bo.cislo_dilu ASC;

-- Create view for vozidlo pumpy data
CREATE SQL SECURITY INVOKER VIEW v_vozidlo_pumpa AS
WITH pos AS (
  SELECT
    vp.pumpa,
    vp.vozidlo,
    GROUP_CONCAT(DISTINCT pz.nazev_eng ORDER BY pz.nazev_eng SEPARATOR ', ') AS pozice
  FROM c_vozidlo_pumpa vp
  JOIN c_pozice pz ON pz.kod = vp.pozice
  GROUP BY vp.pumpa, vp.vozidlo
)
SELECT
  vpd.kod,
  vpd.cislo_dilu,
  ka.nazev AS kategorie,
  sk.nazev AS subkategorie,
  vr.nazev AS vyrobce,
  pos.vozidlo,
  CONCAT(
    vr.nazev, ' ',
    IFNULL(CONCAT(vz.typ,' '),''),
    IFNULL(CONCAT(vz.objem,' '),''),
    IFNULL(CONCAT(vz.oznaceni,' '),'')
  ) AS oznaceni_vozidla,
  vz.typ,
  vz.objem,
  vpd.prumer,
  vpd.obrazek,
  vpd.vektor,
  vpd.popis,
  vpd.poznamka,
  vz.oznaceni AS specialni_oznaceni,
  vz.rok_od,
  vz.rok_do,
  pos.pozice,
  vpd.publikovat
FROM pos
JOIN v_pumpy_detail vpd ON vpd.kod = pos.pumpa
JOIN d_vozidlo vz       ON vz.kod = pos.vozidlo
JOIN d_vyrobce vr       ON vr.kod = vz.vyrobce
JOIN c_subkategorie sk  ON sk.kod = vz.subkategorie
JOIN c_kategorie ka     ON ka.kod = sk.kategorie
ORDER BY vpd.cislo_dilu ASC;

-- Create view for vozidlo prislusenstvi data
CREATE SQL SECURITY INVOKER VIEW v_vozidlo_prislusenstvi AS
WITH pos AS (
  SELECT
    vp.prislusenstvi,
    vp.vozidlo,
    GROUP_CONCAT(DISTINCT pz.nazev_eng ORDER BY pz.nazev_eng SEPARATOR ', ') AS pozice
  FROM c_vozidlo_prislusenstvi vp
  JOIN c_pozice pz ON pz.kod = vp.pozice
  GROUP BY vp.prislusenstvi, vp.vozidlo
)
SELECT
  vpd.kod,
  vpd.cislo_dilu,
  ka.nazev AS kategorie,
  sk.nazev AS subkategorie,
  vr.nazev AS vyrobce,
  pos.vozidlo,
  CONCAT(
    vr.nazev, ' ',
    IFNULL(CONCAT(vz.typ,' '),''),
    IFNULL(CONCAT(vz.objem,' '),''),
    IFNULL(CONCAT(vz.oznaceni,' '),'')
  ) AS oznaceni_vozidla,
  vz.typ,
  vz.objem,
  vpd.obrazek,
  vpd.vektor,
  vpd.typ AS typ_prislusenstvi,
  vz.oznaceni AS specialni_oznaceni,
  vz.rok_od,
  vz.rok_do,
  pos.pozice,
  vpd.publikovat
FROM pos
JOIN v_prislusenstvi_detail vpd ON vpd.kod = pos.prislusenstvi
JOIN d_vozidlo vz               ON vz.kod = pos.vozidlo
JOIN d_vyrobce vr               ON vr.kod = vz.vyrobce
JOIN c_subkategorie sk          ON sk.kod = vz.subkategorie
JOIN c_kategorie ka             ON ka.kod = sk.kategorie
ORDER BY vpd.cislo_dilu ASC;

-- Create view for vozidlo data, for filtering based on kategorie
CREATE SQL SECURITY INVOKER VIEW v_vozidla AS
SELECT data.vozidlo_kod, data.kategorie_kod, data.vyrobce_kod, data.vyrobce, data.objem, data.model, data.rok_vyroby, data.oznaceni
FROM (
	SELECT
		vz.kod AS vozidlo_kod,
		vr.kategorie AS kategorie_kod,
		vr.kod AS vyrobce_kod,
		vr.nazev AS vyrobce,
		vz.typ,
		IFNULL(vz.objem, 'Not available') AS objem,
		TRIM(
		  IFNULL(
		    CONCAT(
		      vz.typ, ' ',
		      IF(vz.objem IS NULL, '', CONCAT(vz.objem, ' ')),
		      IF(vz.oznaceni IS NULL, '', vz.oznaceni)
		    ),
		    vz.oznaceni
		  )
		) AS model,
		IFNULL(CONCAT(vz.rok_od, ' - ', IFNULL(vz.rok_do, YEAR(CURDATE()))), 'Not specified') AS rok_vyroby,
		vz.oznaceni,
		IFNULL(vz.publikovat, 1) as publikovat
	FROM
		d_vyrobce vr
	INNER JOIN d_vozidlo vz ON vr.kod = vz.vyrobce
	ORDER BY
		vyrobce ASC,
		cast(objem as unsigned) ASC,
		model ASC
) data
WHERE data.publikovat = 1;

-- Vozidlo detail view
CREATE SQL SECURITY INVOKER VIEW v_vozidla_detail AS
select
    data.kod AS kod,
    data.kategorie AS kategorie,
    data.subkategorie AS subkategorie,
    trim(ifnull(concat(data.vyrobce, ' ', data.model), data.model)) AS nazev_modelu,
    data.vyrobce AS vyrobce,
    data.model AS model,
    data.typ AS typ,
    data.oznaceni AS oznaceni,
    data.rok_od AS rok_od,
    data.rok_do AS rok_do,
    data.vykon AS vykon,
    data.objem AS objem,
    data.poznamka AS poznamka,
    data.publikovat AS publikovat,
    data.aktualizovano AS aktualizovano,
    data.aktualizoval AS aktualizoval
from
    (
    select
        dv.kod AS kod,
        ck.nazev AS kategorie,
        cs.nazev AS subkategorie,
        dv2.nazev AS vyrobce,
        trim(ifnull(concat(dv.typ, ' ', if((dv.objem is null), '', concat(dv.objem, ' ')), if((dv.oznaceni is null), '', dv.oznaceni)), dv.oznaceni)) AS model,
        dv.typ AS typ,
        dv.oznaceni AS oznaceni,
        dv.rok_od AS rok_od,
        ifnull(dv.rok_do, year(curdate())) AS rok_do,
        dv.vykon AS vykon,
        dv.objem AS objem,
        dv.poznamka AS poznamka,
        ifnull(dv.publikovat, 1) AS publikovat,
        dv.aktualizovano AS aktualizovano,
        dv.aktualizoval AS aktualizoval
    from
        (((d_vozidlo dv
    left join d_vyrobce dv2 on
        ((dv2.kod = dv.vyrobce)))
    left join c_kategorie ck on
        ((ck.kod = dv2.kategorie)))
    left join c_subkategorie cs on
        ((cs.kod = dv.subkategorie)))) data
order by
    data.vyrobce,
    data.model;
