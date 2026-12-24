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
