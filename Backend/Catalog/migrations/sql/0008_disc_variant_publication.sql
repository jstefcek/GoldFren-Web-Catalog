CREATE OR REPLACE SQL SECURITY INVOKER VIEW v_kotouc_detail AS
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
