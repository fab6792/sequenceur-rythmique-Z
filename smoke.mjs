import { chromium } from "playwright";

// Test de démarrage : ouvre l'application dans un navigateur sans écran,
// vérifie que la page se construit et qu'aucune erreur JavaScript bloquante
// n'est émise. Les erreurs de chargement de ressources (favicon, etc.)
// sont ignorées : seul un défaut réel du code fait échouer le test.

const BASE = process.env.APP_URL || "http://127.0.0.1:8080/index.html";
const erreurs = [];
let echec = false;

const navigateur = await chromium.launch({ args: ["--autoplay-policy=no-user-gesture-required"] });
const page = await navigateur.newPage();

page.on("pageerror", (err) => erreurs.push("pageerror: " + String(err)));
page.on("console", (msg) => {
    if (msg.type() === "error" && !msg.text().includes("Failed to load resource")) {
        erreurs.push("console: " + msg.text());
    }
});

try {
    await page.goto(BASE, { waitUntil: "load", timeout: 30000 });
} catch (e) {
    console.error("Impossible d'ouvrir la page :", e.message);
    process.exit(1);
}

// La grille de mesures doit avoir été construite au démarrage
await page.waitForFunction(
    () => {
        const c = document.querySelector("#mesuresContainer");
        return c && c.children.length > 0;
    },
    { timeout: 15000 }
).catch(() => {});

const nbEnfants = await page.evaluate(
    () => document.querySelector("#mesuresContainer")?.children.length || 0
);
const boutonLecture = await page.$("#btnPlay");
const titre = await page.title();

// Interaction légère : basculer le panneau de réglages
await page.click("#btnToggleSettings", { timeout: 5000 }).catch(() => {});
await page.waitForTimeout(1000);

// v1.6 : l'analyseur d'accords doit nommer un Am posé au clic sur le manche
try {
    // Le manche (et sa barre d'outils) est masqué par défaut : on l'affiche d'abord
    await page.click("#btnToggleManche", { timeout: 5000 }).catch(() => {});
    await page.waitForTimeout(400);
    await page.click("#btnOuvrirAnalyseur", { timeout: 5000 });
    await page.waitForTimeout(300);
    // Am ouvert : La à vide, Ré case 2, Sol case 2, Si case 1, Mi aigu à vide
    await page.click('#anaMancheZone [data-ana="s1"][data-fret="0"]');
    await page.click('#anaMancheZone [data-ana="s2"][data-fret="2"]');
    await page.click('#anaMancheZone [data-ana="s3"][data-fret="2"]');
    await page.click('#anaMancheZone [data-ana="s4"][data-fret="1"]');
    await page.click('#anaMancheZone [data-ana="s5"][data-fret="0"]');
    await page.waitForTimeout(400);
    const nomAnalyse = await page.evaluate(
        () => (document.getElementById("anaNomGrand")?.textContent || "").trim()
    );
    if (!/^Am(\/|$)/.test(nomAnalyse)) {
        console.error("ÉCHEC : l'analyseur affiche « " + nomAnalyse + " » au lieu d'un Am.");
        echec = true;
    } else {
        console.log("Analyseur d'accords OK — Am reconnu (« " + nomAnalyse + " »).");
    }
    // v1.6.1 : le doigté standard C6/9 (x3223x, sans quinte) doit renvoyer C6/9,
    // et non un renversement type Am/C (la quinte est facultative dans cette famille)
    await page.evaluate(() => window.anaEffacer && window.anaEffacer());
    await page.waitForTimeout(200);
    await page.click('#anaMancheZone [data-ana="s1"][data-fret="3"]');
    await page.click('#anaMancheZone [data-ana="s2"][data-fret="2"]');
    await page.click('#anaMancheZone [data-ana="s3"][data-fret="2"]');
    await page.click('#anaMancheZone [data-ana="s4"][data-fret="3"]');
    await page.waitForTimeout(400);
    const nomC69 = await page.evaluate(
        () => (document.getElementById("anaNomGrand")?.textContent || "").trim()
    );
    if (nomC69 !== "C6/9") {
        console.error("ÉCHEC : le doigté x3223x affiche « " + nomC69 + " » au lieu de C6/9.");
        echec = true;
    } else {
        console.log("Analyseur d'accords OK — doigté x3223x reconnu comme C6/9.");
    }
    // v1.6.2 : un accord sans sa quinte garde son nom — C sans Sol (x32x1x) → C
    await page.evaluate(() => window.anaEffacer && window.anaEffacer());
    await page.waitForTimeout(200);
    await page.click('#anaMancheZone [data-ana="s1"][data-fret="3"]');
    await page.click('#anaMancheZone [data-ana="s2"][data-fret="2"]');
    await page.click('#anaMancheZone [data-ana="s4"][data-fret="1"]');
    await page.waitForTimeout(400);
    const nomCSansQuinte = await page.evaluate(
        () => (document.getElementById("anaNomGrand")?.textContent || "").trim()
    );
    if (nomCSansQuinte !== "C") {
        console.error("ÉCHEC : le doigté C sans quinte (x32x1x) affiche « " + nomCSansQuinte + " » au lieu de C.");
        echec = true;
    } else {
        console.log("Analyseur d'accords OK — accord sans quinte conservé (« " + nomCSansQuinte + " »).");
    }
    // v1.6.2 : la basse = fondamentale l'emporte — doigté ouvert de C6 (x3221x) → C6
    // (et non plus un renversement de la triade La-Do-Mi)
    await page.evaluate(() => window.anaEffacer && window.anaEffacer());
    await page.waitForTimeout(200);
    await page.click('#anaMancheZone [data-ana="s1"][data-fret="3"]');
    await page.click('#anaMancheZone [data-ana="s2"][data-fret="2"]');
    await page.click('#anaMancheZone [data-ana="s3"][data-fret="2"]');
    await page.click('#anaMancheZone [data-ana="s4"][data-fret="1"]');
    await page.waitForTimeout(400);
    const nomC6 = await page.evaluate(
        () => (document.getElementById("anaNomGrand")?.textContent || "").trim()
    );
    if (nomC6 !== "C6") {
        console.error("ÉCHEC : le doigté ouvert x3221x affiche « " + nomC6 + " » au lieu de C6.");
        echec = true;
    } else {
        console.log("Analyseur d'accords OK — doigté x3221x reconnu comme C6.");
    }
    // v1.6.2 : bascule de notation ♯/♭ — le doigté de Eb affiche Eb en bémols
    await page.evaluate(() => window.anaEffacer && window.anaEffacer());
    await page.waitForTimeout(200);
    await page.click('#anaResultatZone #anaOptBemol', { timeout: 5000 });
    await page.waitForTimeout(200);
    await page.click('#anaMancheZone [data-ana="s1"][data-fret="6"]');
    await page.click('#anaMancheZone [data-ana="s2"][data-fret="8"]');
    await page.click('#anaMancheZone [data-ana="s3"][data-fret="8"]');
    await page.click('#anaMancheZone [data-ana="s4"][data-fret="8"]');
    await page.waitForTimeout(400);
    const nomEb = await page.evaluate(
        () => (document.getElementById("anaNomGrand")?.textContent || "").trim()
    );
    if (nomEb !== "Eb") {
        console.error("ÉCHEC : le doigté x6888x affiche « " + nomEb + " » en notation bémols au lieu de Eb.");
        echec = true;
    } else {
        console.log("Analyseur d'accords OK — notation bémols (« " + nomEb + " »).");
    }
    // retour à la notation par défaut (dièses) pour ne pas polluer l'état
    await page.click('#anaResultatZone #anaOptDiese', { timeout: 5000 }).catch(() => {});
    await page.click("#btnFermerAnalyseur", { timeout: 3000 }).catch(() => {});
} catch (e) {
    console.error("ÉCHEC : l'analyseur d'accords n'a pas pu être testé : " + e.message);
    echec = true;
}

// v1.7.0 : le 6/9 reconnu par l'analyseur s'ouvre dans la bibliothèque (44 familles)
try {
    await page.click("#btnOuvrirAnalyseur", { timeout: 5000 });
    await page.waitForTimeout(300);
    await page.evaluate(() => window.anaEffacer && window.anaEffacer());
    await page.waitForTimeout(200);
    // doigté x3223x = C6/9 (cordes 5, 4, 3, 2)
    await page.click('#anaMancheZone [data-ana="s1"][data-fret="3"]');
    await page.click('#anaMancheZone [data-ana="s2"][data-fret="2"]');
    await page.click('#anaMancheZone [data-ana="s3"][data-fret="2"]');
    await page.click('#anaMancheZone [data-ana="s4"][data-fret="3"]');
    await page.waitForTimeout(400);
    const boutonBiblio = await page.evaluate(() => {
        const b = [...document.querySelectorAll('#anaResultatZone button')]
            .find(x => x.textContent.includes('Bibliothèque'));
        return !!b;
    });
    if (!boutonBiblio) {
        console.error("ÉCHEC : le bouton 📚 Bibliothèque n'apparaît pas pour un C6/9.");
        echec = true;
    } else {
        await page.evaluate(() => window.anaOuvrirBibliotheque());
        await page.waitForTimeout(500);
        const biblio = await page.evaluate(() => {
            const modal = document.getElementById("bibliothequeAccordsModal");
            const sel = document.getElementById("biblioSelType");
            const cartes = document.querySelectorAll("#biblioCorps .biblio-carte").length;
            return {
                visible: !!(modal && modal.style.display === "flex"),
                type: sel ? sel.value : null,
                familles: (typeof BIBLIO_TYPES !== "undefined") ? BIBLIO_TYPES.length : 0,
                cartes
            };
        });
        if (!biblio.visible || biblio.type !== "69" || biblio.cartes < 1) {
            console.error("ÉCHEC : la bibliothèque n'affiche pas le C6/9 (modal=" +
                biblio.visible + ", type=" + biblio.type + ", cartes=" + biblio.cartes + ").");
            echec = true;
        } else {
            console.log("Bibliothèque OK — C6/9 ouvert depuis l'analyseur (« " +
                biblio.type + " », " + biblio.cartes + " diagrammes, " +
                biblio.familles + " familles).");
        }
        await page.evaluate(() => window.fermerBibliothequeAccords && window.fermerBibliothequeAccords());
    }
    await page.click("#btnFermerAnalyseur", { timeout: 3000 }).catch(() => {});
} catch (e) {
    console.error("ÉCHEC : le lien analyseur → bibliothèque (6/9) a échoué : " + e.message);
    echec = true;
}

// v1.7.0 : audit harmonique — tous les diagrammes des 44 familles sont accordés
try {
    const audit = await page.evaluate(() => window.auditBibliotheque());
    if (audit.defauts.length > 0) {
        console.error("ÉCHEC : audit harmonique en défaut sur " + audit.defauts.length +
            " diagramme(s), ex. : " + JSON.stringify(audit.defauts[0]));
        echec = true;
    } else {
        console.log("Audit harmonique OK — " + audit.total + " diagrammes contrôlés, 0 défaut.");
    }
} catch (e) {
    console.error("ÉCHEC : l'audit harmonique n'a pas pu être exécuté : " + e.message);
    echec = true;
}

// v1.8.0 : « Maj-Min » / « min-Maj » — chaque famille porte sa description
try {
    // 1. les 44 options du menu portent une info-bulle (description en français)
    const infoBulles = await page.evaluate(() => {
        const sel = document.getElementById("biblioSelType");
        const opts = [...sel.querySelectorAll("option")];
        return { total: opts.length, avecTitre: opts.filter((o) => (o.getAttribute("title") || "").length > 5).length };
    });
    if (infoBulles.total !== 44 || infoBulles.avecTitre !== 44) {
        console.error("ÉCHEC : info-bulles des familles incomplètes (" + infoBulles.avecTitre + "/" + infoBulles.total + ").");
        echec = true;
    } else {
        console.log("Bibliothèque OK — 44 familles décrites en info-bulle du menu.");
    }
    // 2. la page C mMaj7 explique « min-Maj », la page C7 explique « Maj-Min »
    await page.evaluate(() => window.ouvrirBibliothequeAccords("CmMaj7"));
    await page.waitForTimeout(400);
    const descMinMaj = await page.evaluate(
        () => document.getElementById("biblioDescFamille")?.textContent || ""
    );
    if (!descMinMaj.includes("min-Maj") || !descMinMaj.includes("majeure")) {
        console.error("ÉCHEC : la page C mMaj7 n'explique pas « min-Maj » (reçu : « " + descMinMaj + " »).");
        echec = true;
    } else {
        console.log("Bibliothèque OK — C mMaj7 décrit comme accord « min-Maj ».");
    }
    await page.evaluate(() => window.ouvrirBibliothequeAccords("C7"));
    await page.waitForTimeout(400);
    const descMajMin = await page.evaluate(
        () => document.getElementById("biblioDescFamille")?.textContent || ""
    );
    if (!descMajMin.includes("Maj-Min") || !descMajMin.includes("mineure")) {
        console.error("ÉCHEC : la page C7 n'explique pas « Maj-Min » (reçu : « " + descMajMin + " »).");
        echec = true;
    } else {
        console.log("Bibliothèque OK — C7 décrit comme accord « Maj-Min » (dominante).");
    }
    await page.evaluate(() => window.fermerBibliothequeAccords());
    // 3. l'analyseur nomme le doigté ouvert EmMaj7 (021000) et affiche sa formule
    await page.click("#btnOuvrirAnalyseur", { timeout: 5000 });
    await page.waitForTimeout(300);
    await page.evaluate(() => window.anaEffacer && window.anaEffacer());
    await page.waitForTimeout(200);
    for (const [s, f] of [[0, 0], [1, 2], [2, 1], [3, 0], [4, 0], [5, 0]]) {
        await page.click('#anaMancheZone [data-ana="s' + s + '"][data-fret="' + f + '"]');
    }
    await page.waitForTimeout(400);
    const resEmMaj7 = await page.evaluate(() => ({
        nom: (document.getElementById("anaNomGrand")?.textContent || "").trim(),
        tout: document.getElementById("anaResultatZone")?.textContent || ""
    }));
    if (resEmMaj7.nom !== "EmMaj7") {
        console.error("ÉCHEC : le doigté 021000 affiche « " + resEmMaj7.nom + " » au lieu de EmMaj7.");
        echec = true;
    } else if (!resEmMaj7.tout.includes("min-Maj")) {
        console.error("ÉCHEC : la formule « min-Maj » n'est pas affichée sous EmMaj7.");
        echec = true;
    } else {
        console.log("Analyseur OK — EmMaj7 reconnu avec sa formule « min-Maj ».");
    }
    // 4. v1.8.0 — priorité à la basse : le barré x8888x (F Bb Eb G C) doit renvoyer
    //    F9sus4 (fondamentale à la basse) et non plus un renversement Eb6/9/F
    await page.evaluate(() => window.anaEffacer && window.anaEffacer());
    await page.waitForTimeout(200);
    for (const s of [1, 2, 3, 4, 5]) {
        await page.click('#anaMancheZone [data-ana="s' + s + '"][data-fret="8"]');
    }
    await page.waitForTimeout(400);
    const nomF9sus4 = await page.evaluate(
        () => (document.getElementById("anaNomGrand")?.textContent || "").trim()
    );
    if (nomF9sus4 !== "F9sus4") {
        console.error("ÉCHEC : le barré x8888x affiche « " + nomF9sus4 + " » au lieu de F9sus4.");
        echec = true;
    } else {
        console.log("Analyseur OK — x8888x reconnu comme F9sus4 (fondamentale à la basse).");
    }
    // 5. v1.8.0 — voicing jazz sans fondamentale : x3x355 (C Bb E A) → C13
    await page.evaluate(() => window.anaEffacer && window.anaEffacer());
    await page.waitForTimeout(200);
    await page.click('#anaMancheZone [data-ana="s1"][data-fret="3"]');
    await page.click('#anaMancheZone [data-ana="s3"][data-fret="3"]');
    await page.click('#anaMancheZone [data-ana="s4"][data-fret="5"]');
    await page.click('#anaMancheZone [data-ana="s5"][data-fret="5"]');
    await page.waitForTimeout(400);
    const nomC13 = await page.evaluate(
        () => (document.getElementById("anaNomGrand")?.textContent || "").trim()
    );
    if (nomC13 !== "C13") {
        console.error("ÉCHEC : le voicing x3x355 affiche « " + nomC13 + " » au lieu de C13.");
        echec = true;
    } else {
        console.log("Analyseur OK — voicing jazz x3x355 reconnu comme C13.");
    }
    await page.evaluate(() => window.anaEffacer && window.anaEffacer());
    await page.click("#btnFermerAnalyseur", { timeout: 3000 }).catch(() => {});
} catch (e) {
    console.error("ÉCHEC : descriptions et familles jazz : " + e.message);
    echec = true;
}

// 12. v1.8.1 — l'aide est à jour : les nouvelles fonctions sont documentées
try {
    await page.click("#btnHelp");
    await page.waitForTimeout(300);
    const aideTxt = await page.evaluate(
        () => document.getElementById("modalAide")?.innerText || ""
    );
    const attendus = [
        ["Ctrl+Z", "raccourci Annuler/Rétablir"],
        ["Bibliothèque d'accords — 44 familles", "section bibliothèque d'accords"],
        ["posez vos doigts", "section analyseur d'accords"],
        ["Mode Partition & Tablature", "section partition"],
        ["Statistiques de pratique", "section statistiques"],
        ["Basse automatique", "basse automatique documentée"],
        ["Annuler / Rétablir", "geste Annuler/Rétablir en section 1"],
        ["13. 📦", "sections renumérotées jusqu'à 13"],
        ["Guide à jour de la", "bandeau de mise à jour"],
    ];
    for (const [motif, quoi] of attendus) {
        if (!aideTxt.includes(motif)) {
            console.error("ÉCHEC aide : « " + motif + " » absent (" + quoi + ").");
            echec = true;
        } else {
            console.log("Aide OK — " + quoi + " présente.");
        }
    }
    await page.keyboard.press("Escape");
    await page.waitForTimeout(200);
} catch (e) {
    console.error("ÉCHEC : test de l'aide : " + e.message);
    echec = true;
}

// 13. v1.8.2 — tempo dans la barre de lecture ; v1.8.3 — bouton Biblio. comme Tab/Fig.
try {
    const tempoOk = await page.evaluate(() => {
        const lblT = document.getElementById("labelTempoTransport");
        const inpT = document.getElementById("inputTempoTransport");
        const btnMoins = document.getElementById("btnTempoMoins");
        const btnPlus = document.getElementById("btnTempoPlus");
        return !!(lblT && inpT && btnMoins && btnPlus);
    });
    if (!tempoOk) throw new Error("bloc tempo de la barre de lecture incomplet");
    console.log("Tempo transport OK — bloc 🥁 présent dans la barre de lecture.");

    // Le curseur du transport pilote le tempo global (réglages synchronisés)
    await page.evaluate(() => {
        const inpT = document.getElementById("inputTempoTransport");
        inpT.value = "95";
        inpT.dispatchEvent(new Event("input", { bubbles: true }));
    });
    const sync = await page.evaluate(() => ({
        transport: document.getElementById("labelTempoTransport").textContent,
        reglages: document.getElementById("labelTempo").textContent,
        curseur: document.getElementById("inputTempo").value,
    }));
    if (sync.transport !== "95" || sync.reglages !== "95" || sync.curseur !== "95") {
        throw new Error("désynchronisation tempo : " + JSON.stringify(sync));
    }
    console.log("Tempo transport OK — curseur transport → 95 répercuté (label transport, réglages, curseur).");

    // Boutons − / + : ±1 BPM (±5 avec Maj)
    await page.click("#btnTempoPlus");
    await page.waitForTimeout(120);
    const apresPlus = await page.evaluate(() => document.getElementById("labelTempoTransport").textContent);
    if (apresPlus !== "96") throw new Error("bouton + inopérant : " + apresPlus);
    await page.click("#btnTempoMoins");
    await page.waitForTimeout(120);
    const apresMoins = await page.evaluate(() => document.getElementById("labelTempoTransport").textContent);
    if (apresMoins !== "95") throw new Error("bouton − inopérant : " + apresMoins);
    console.log("Tempo transport OK — boutons − / + fonctionnels (±1 BPM).");

    // v1.8.3 : le bouton 📚 Biblio. adopte le style des toggles Tab / Fig.
    // (même classe .btn-score-toggle, + classe "active" quand la bibliothèque est ouverte)
    // NB : on compare par les classes et, pour les couleurs, on laisse finir la
    // transition CSS (150 ms) et on ne touche pas à Tab/Fig. (renderTout les rétablit).
    const repos = await page.evaluate(() => {
        const biblio = document.getElementById("btnOpenInversions");
        return {
            memeClasse: biblio.classList.contains("btn-score-toggle"),
            eteint: !biblio.classList.contains("active"),
        };
    });
    if (!repos.memeClasse || !repos.eteint) {
        throw new Error("Biblio. au repos anormale : " + JSON.stringify(repos));
    }
    console.log("Biblio OK — au repos : classe .btn-score-toggle, éteint comme Tab/Fig. désactivés.");

    // 2) Bibliothèque ouverte : le bouton s'illumine exactement comme Tab/Fig. actifs
    await page.click("#btnOpenInversions");
    await page.waitForTimeout(400);
    const ouvert = await page.evaluate(() => {
        const biblio = document.getElementById("btnOpenInversions");
        return {
            active: biblio.classList.contains("active"),
            fondBiblio: getComputedStyle(biblio).backgroundColor,
            fondTab: getComputedStyle(document.getElementById("btnToggleTablature")).backgroundColor,
            modal: document.getElementById("bibliothequeAccordsModal")?.style.display,
        };
    });
    if (!ouvert.active || ouvert.modal !== "flex") {
        throw new Error("bibliothèque non ouverte ou bouton non activé : " + JSON.stringify(ouvert));
    }
    if (ouvert.fondBiblio !== ouvert.fondTab) {
        throw new Error("Biblio. ouverte ≠ style actif de Tab (transition ?) : " +
            ouvert.fondBiblio + " vs " + ouvert.fondTab);
    }
    console.log("Biblio OK — bibliothèque ouverte, fond " + ouvert.fondBiblio +
        " identique à Tab actif (Tab/Fig. éclairés).");

    // 3) Fermeture par Échap : retour au repos
    await page.keyboard.press("Escape");
    await page.waitForTimeout(250);
    const ferme = await page.evaluate(() => ({
        active: document.getElementById("btnOpenInversions").classList.contains("active"),
        modal: document.getElementById("bibliothequeAccordsModal")?.style.display,
    }));
    if (ferme.active || ferme.modal === "flex") {
        throw new Error("retour au repos raté après fermeture : " + JSON.stringify(ferme));
    }
    console.log("Biblio OK — bibliothèque fermée (Échap), bouton retourné au repos.");
} catch (e) {
    console.error("ÉCHEC : tempo transport / bouton Biblio : " + e.message);
    echec = true;
}

// 14. v1.8.4 — bascule ♯/♭ globale : bibliothèque d'accords + accords fréquents
try {
    // 1) Mode dièses (défaut) : rien ne change pour les chips
    const chipD = await page.evaluate(() => {
        const chip = document.querySelector('.popover-chip[data-acc="F#m"]');
        return chip ? chip.textContent : null;
    });
    if (chipD !== "F#m") throw new Error("chip F#m absente ou incorrecte en mode dièses : " + chipD);
    console.log("Bascule ♯/♭ OK — mode dièses : la pastille affiche F#m.");

    // 2) Mode bémols : la chip s'affiche Gbm et la bibliothèque suit
    await page.evaluate(() => window.anaDefinirNotation(true));
    await page.waitForTimeout(150);
    const etatBemol = await page.evaluate(() => {
        const chip = document.querySelector('.popover-chip[data-acc="F#m"]');
        window.ouvrirBibliothequeAccords("C#m", null, "Test v1.8.4");
        const selR = document.getElementById("biblioSelFondamento");
        const optFsharp = selR ? selR.querySelector('option[value="F#"]') : null;
        return {
            chip: chip ? chip.textContent : null,
            titre: document.getElementById("biblioTitreAccord").textContent,
            labelGb: optFsharp ? optFsharp.textContent : null,
            cartes: document.getElementById("biblioCorps").textContent.includes("Dbm"),
        };
    });
    if (etatBemol.chip !== "Gbm") throw new Error("chip non convertie en bémol : " + etatBemol.chip);
    if (etatBemol.titre !== "Dbm") throw new Error("titre biblio non converti : " + etatBemol.titre);
    if (etatBemol.labelGb !== "Gb") throw new Error("sélecteur de tonique non converti : " + etatBemol.labelGb);
    if (!etatBemol.cartes) throw new Error("titres de cartes non convertis (Dbm attendu)");
    console.log('Bascule ♯/♭ OK — mode ♭ : chip "Gbm", titre biblio "Dbm", sélecteur "Gb", cartes "Dbm …".');

    // 3) Retour dièses : la bibliothèque ouverte se re-rend immédiatement
    await page.evaluate(() => window.anaDefinirNotation(false));
    await page.waitForTimeout(150);
    const retour = await page.evaluate(() => ({
        titre: document.getElementById("biblioTitreAccord").textContent,
        labelF: document.querySelector('#biblioSelFondamento option[value="F#"]')?.textContent,
    }));
    if (retour.titre !== "C#m") throw new Error("retour dièses raté : " + retour.titre);
    if (retour.labelF !== "F#") throw new Error("sélecteur non restauré : " + retour.labelF);
    console.log("Bascule ♯/♭ OK — retour dièses instantané dans la bibliothèque ouverte.");

    // 4) Popover ouvert en mode bémols : la banque complète propose Gbm (valeur cliquable)
    await page.evaluate(() => window.anaDefinirNotation(true));
    await page.evaluate(() => window.ouvrirPopoverAccord(new Event("click", { bubbles: true }), 0));
    await page.waitForTimeout(200);
    // Pose l'accord via la pastille F#m (affichée Gbm), puis rouvre : le titre doit suivre
    await page.click('.popover-chip[data-acc="F#m"]');
    await page.evaluate(() => window.fermerPopoverAccord());
    await page.evaluate(() => window.ouvrirPopoverAccord(new Event("click", { bubbles: true }), 0));
    await page.waitForTimeout(150);
    const pop = await page.evaluate(() => {
        const select = document.getElementById("popoverSelectAccordComplet");
        const chip = document.querySelector('.popover-chip[data-acc="F#m"]');
        const opt = select ? select.querySelector('option[value="Gbm"]') : null;
        const titre = document.getElementById("chordPopoverTitle").textContent;
        window.fermerPopoverAccord();
        return { optGbm: !!opt, chip: chip?.textContent, titreGbm: titre.includes("Gbm") };
    });
    if (!pop.optGbm) throw new Error("banque complète sans option Gbm en mode ♭");
    if (pop.chip !== "Gbm") throw new Error("chip du popover non convertie : " + pop.chip);
    if (!pop.titreGbm) throw new Error("titre du popover ne montre pas l'accord posé (Gbm)");
    console.log('Bascule ♯/♭ OK — popover en ♭ : chip "Gbm", option value "Gbm" dans la banque complète.');

    // 5) Nettoyage : retour au mode dièses
    await page.evaluate(() => window.anaDefinirNotation(false));
} catch (e) {
    console.error("ÉCHEC : bascule ♯/♭ globale : " + e.message);
    echec = true;
}

// 15. v1.8.5 — banque complète d'accords : plus aucun doublon en mode ♭
try {
    // Mode dièses : la liste d'origine est intacte (les deux orthographes y figurent)
    await page.evaluate(() => window.anaDefinirNotation(false));
    await page.evaluate(() => window.ouvrirPopoverAccord(new Event("click", { bubbles: true }), 0));
    await page.waitForTimeout(250);
    const etatSharp = await page.evaluate(() => {
        const sel = document.getElementById("popoverSelectAccordComplet");
        const grpMaj = sel.querySelector('optgroup[label="Majeurs"]');
        const vals = [...grpMaj.querySelectorAll("option")].map(o => o.value);
        window.fermerPopoverAccord();
        return { nb: vals.length, diese: vals.includes("C#"), bemol: vals.includes("Db"),
                 doublons: vals.length !== new Set(vals).size };
    });
    if (etatSharp.nb !== 17 || !etatSharp.diese || !etatSharp.bemol || etatSharp.doublons) {
        throw new Error("liste ♯ inattendue : " + JSON.stringify(etatSharp));
    }
    console.log("Banque d'accords OK — mode ♯ : 17 majeurs, C# et Db présents, aucun doublon.");

    // Mode bémols : chaque accord une seule fois, en orthographe ♭
    await page.evaluate(() => window.anaDefinirNotation(true));
    await page.evaluate(() => window.ouvrirPopoverAccord(new Event("click", { bubbles: true }), 0));
    await page.waitForTimeout(250);
    const etatBemol = await page.evaluate(() => {
        const sel = document.getElementById("popoverSelectAccordComplet");
        const tous = [...sel.querySelectorAll("option")].map(o => o.value).filter(v => v);
        const grpMaj = sel.querySelector('optgroup[label="Majeurs"]');
        const valsMaj = [...grpMaj.querySelectorAll("option")].map(o => o.value);
        window.fermerPopoverAccord();
        return {
            totalUnique: tous.length === new Set(tous).size,
            maj: valsMaj.length,
            majUnique: valsMaj.length === new Set(valsMaj).size,
            pasDeDiese: valsMaj.every(v => !v.includes("#")),
            gbm: [...sel.querySelectorAll("option")].some(o => o.value === "Gbm")
        };
    });
    if (!etatBemol.totalUnique || etatBemol.maj !== 12 || !etatBemol.majUnique || !etatBemol.pasDeDiese || !etatBemol.gbm) {
        throw new Error("liste ♭ inattendue : " + JSON.stringify(etatBemol));
    }
    console.log("Banque d'accords OK — mode ♭ : plus aucun doublon, 12 majeurs en orthographe bémol (C, Db, D, Eb…), Gbm présent.");

    // L'accord posé reste sélectionné : pose Gbm via la pastille (affichée Gbm en ♭) puis rouvre
    await page.evaluate(() => window.ouvrirPopoverAccord(new Event("click", { bubbles: true }), 0));
    await page.waitForTimeout(150);
    await page.click('.popover-chip[data-acc="F#m"]');
    await page.evaluate(() => window.fermerPopoverAccord());
    await page.evaluate(() => window.ouvrirPopoverAccord(new Event("click", { bubbles: true }), 0));
    await page.waitForTimeout(200);
    const selVal = await page.evaluate(() => {
        const v = document.getElementById("popoverSelectAccordComplet").value;
        window.fermerPopoverAccord();
        return v;
    });
    if (selVal !== "Gbm") throw new Error("accord posé non sélectionné dans la banque : " + selVal);
    console.log("Banque d'accords OK — l'accord posé (Gbm) reste sélectionné dans la liste.");

    // Nettoyage : retour au mode dièses
    await page.evaluate(() => window.anaDefinirNotation(false));
} catch (e) {
    console.error("ÉCHEC : banque complète d'accords (dédoublonnage ♭) : " + e.message);
    echec = true;
}

// 16. v1.8.6 — pilules ♯/♭ visibles dans la bibliothèque et le popover (réglage unique)
try {
    // Les deux pilules existent dans le DOM, avec 2 boutons chacune, celle du
    // popover bien placée avant le bouton ✕
    const pilules = await page.evaluate(() => {
        const hd = document.querySelector("#chordPopoverModal .chord-popover-header");
        const sw = hd ? hd.querySelector(".nota-switch") : null;
        return {
            biblio: !!document.querySelector("#bibliothequeAccordsModal .biblio-nav .nota-switch"),
            popover: !!sw,
            nbBtns: document.querySelectorAll(".nota-opt").length,
            avantFermer: !!(sw && sw.nextElementSibling && sw.nextElementSibling.classList.contains("chord-popover-close")),
        };
    });
    if (!pilules.biblio || !pilules.popover || pilules.nbBtns !== 4 || !pilules.avantFermer) {
        throw new Error("pilules ♯/♭ mal placées : " + JSON.stringify(pilules));
    }
    console.log("Pilules ♯/♭ OK — présentes dans la bibliothèque et le popover (4 boutons, avant le ✕).");

    // Clic ♭ DANS la bibliothèque : réglage global mémorisé + pilule du popover synchronisée
    await page.evaluate(() => document.querySelector('#bibliothequeAccordsModal .biblio-nav .nota-opt[data-bemol="1"]').click());
    await page.waitForTimeout(250);
    const apresBiblio = await page.evaluate(() => ({
        mem: localStorage.getItem("analyseurNotation"),
        biblioBemolActive: document.querySelector('#bibliothequeAccordsModal .biblio-nav .nota-opt[data-bemol="1"]').classList.contains("est-active"),
        popBemolActive: document.querySelector('#chordPopoverModal .chord-popover-header .nota-opt[data-bemol="1"]').classList.contains("est-active"),
    }));
    if (apresBiblio.mem !== "bemol" || !apresBiblio.biblioBemolActive || !apresBiblio.popBemolActive) {
        throw new Error("clic ♭ bibliothèque non propagé : " + JSON.stringify(apresBiblio));
    }
    console.log("Pilules ♯/♭ OK — clic ♭ dans la bibliothèque : réglage mémorisé, pilule du popover synchronisée.");

    // Clic ♯ DANS le popover : retour global instantané (bibliothèque resynchronisée)
    await page.evaluate(() => document.querySelector('#chordPopoverModal .chord-popover-header .nota-opt[data-bemol="0"]').click());
    await page.waitForTimeout(250);
    const retour = await page.evaluate(() => ({
        mem: localStorage.getItem("analyseurNotation"),
        biblioDieseActive: document.querySelector('#bibliothequeAccordsModal .biblio-nav .nota-opt[data-bemol="0"]').classList.contains("est-active"),
        popDieseActive: document.querySelector('#chordPopoverModal .chord-popover-header .nota-opt[data-bemol="0"]').classList.contains("est-active"),
    }));
    if (retour.mem === "bemol" || !retour.biblioDieseActive || !retour.popDieseActive) {
        throw new Error("clic ♯ popover non propagé : " + JSON.stringify(retour));
    }
    console.log("Pilules ♯/♭ OK — clic ♯ dans le popover : retour global instantané (bibliothèque + popover + mémoire).");
} catch (e) {
    console.error("ÉCHEC : pilules ♯/♭ bibliothèque/popover : " + e.message);
    echec = true;
}

// 17. v1.8.7 — barres de temps (maquette A) + mobile compact (maquette C)
try {
    // a) Les règles sont bien embarquées dans la feuille de style inline
    const css = await page.evaluate(() => {
        let tout = "";
        for (const feuille of document.styleSheets) {
            try { tout += [...feuille.cssRules].map(r => r.cssText).join("\n") + "\n"; } catch (e) {}
        }
        return tout;
    });
    const verifs = {
        partitionBarres: css.includes(".score-beat-chord-cell + .score-beat-chord-cell"),
        grilleBarres: css.includes(".step-cell.beat-start"),
        groupes: css.includes(".step-column-wrapper.pair-start") && css.includes("margin-left: 10px"),
        mediaMobile: css.includes("(max-width: 720px)") && css.includes("(max-height: 500px)"),
        cases26: css.includes("minmax(26px, 1fr)"),
    };
    if (Object.values(verifs).some(v => !v)) {
        throw new Error("règles v1.8.7 absentes : " + JSON.stringify(verifs));
    }
    console.log("v1.8.7 OK — règles barres de temps (partition + grille) et mobile compact embarquées.");

    // b) Vérification réelle sur un téléphone en portrait (390 × 844)
    const mobile = await navigateur.newPage({ viewport: { width: 390, height: 844 } });
    const errsMobile = [];
    mobile.on("pageerror", (err) => errsMobile.push(String(err)));
    await mobile.goto(BASE, { waitUntil: "load", timeout: 30000 });
    await mobile.waitForFunction(
        () => document.querySelector("#mesuresContainer") && document.querySelector("#mesuresContainer").children.length > 0,
        { timeout: 15000 }
    );
    // La vue par défaut est la partition : basculer en vue Grille pour vérifier les cases
    await mobile.evaluate(() => { const b = document.getElementById("btnModeGrille"); if (b) b.click(); });
    await mobile.waitForTimeout(600);
    const etatMobile = await mobile.evaluate(() => {
        const cell = document.querySelector(".step-cell");
        const t = document.querySelector(".transport-strip");
        const pal = document.querySelector(".palette-container");
        return {
            caseLargeur: cell ? Math.round(cell.getBoundingClientRect().width) : 0,
            caseHauteur: cell ? Math.round(cell.getBoundingClientRect().height) : 0,
            transportWrap: t ? getComputedStyle(t).flexWrap : null,
            paletteWrap: pal ? getComputedStyle(pal).flexWrap : null,
        };
    });
    if (etatMobile.caseLargeur < 26) {
        throw new Error("mobile : cases trop étroites (" + etatMobile.caseLargeur + " px < 26)");
    }
    if (etatMobile.transportWrap !== "nowrap" || etatMobile.paletteWrap !== "nowrap") {
        throw new Error("mobile : bandeaux non compactés : " + JSON.stringify(etatMobile));
    }
    if (errsMobile.length > 0) {
        throw new Error("erreurs sur vue mobile : " + errsMobile[0]);
    }
    await mobile.close();
    console.log("v1.8.7 OK — téléphone 390 px : cases ≥ 26 px, transport et palette sur une ligne qui défile.");
} catch (e) {
    console.error("ÉCHEC : barres de temps + mobile compact : " + e.message);
    echec = true;
}

// 18. v1.8.8 — groupes de double-croches (V2) + « Autres noms possibles » + altération
try {
    // a) Nommage : x35333 → C7sus2 (exact), x34333 → C7sus2(#11) avec avertissement
    await page.goto(BASE, { waitUntil: "load", timeout: 30000 });
    await page.waitForFunction(
        () => document.querySelector("#mesuresContainer") && document.querySelector("#mesuresContainer").children.length > 0,
        { timeout: 15000 }
    );
    const ana = await page.evaluate(() => {
        anaDefinirNotation(false);   // lecture en dièses, quel que soit l'état laissé par les blocs 14-16
        const lire = () => ({
            nom: (document.getElementById("anaNomGrand") || {}).textContent?.trim() || "",
            avert: [...document.querySelectorAll(".ana-sous-nom")].map(e => e.textContent).find(t => t.includes("Lecture approchée")) || "",
            alts: [...document.querySelectorAll(".ana-alt")].map(b => b.textContent.trim()),
        });
        anaCordes = [-1, 3, 5, 3, 3, 3];   // x35333 : Do-Sol-Sib-Ré-Sol
        anaRendre();
        const x35333 = lire();
        anaCordes = [-1, 3, 4, 3, 3, 3];   // x34333 : le même avec un Fa#
        anaRendre();
        return { x35333, x34333: lire() };
    });
    if (ana.x35333.nom !== "C7sus2" || ana.x35333.avert !== "" || ana.x35333.alts[0] !== "C7sus2" || !ana.x35333.alts.includes("A#6/9/C")) {
        throw new Error("x35333 attendu C7sus2 exact : " + JSON.stringify(ana.x35333));
    }
    if (ana.x34333.nom !== "C7sus2(#11)" || !ana.x34333.avert.includes("F# (#11)") || ana.x34333.alts[0] !== "C7sus2(#11)") {
        throw new Error("x34333 attendu C7sus2(#11) : " + JSON.stringify(ana.x34333));
    }
    console.log("Analyseur v1.8.8 OK — x35333 → C7sus2 (basse honorée), x34333 → C7sus2(#11) avec altération annoncée.");

    // b) Espacement V2 réel : vue grille, marges 5/10 px et pointillés partis
    await page.click("#btnModeGrille");
    await page.waitForTimeout(500);
    const grille = await page.evaluate(() => {
        const pair = document.querySelector(".step-column-wrapper.pair-start");
        const croche = document.querySelector(".step-column-wrapper.croche-start");
        const cell = document.querySelector(".step-cell:not(.beat-start)");
        return {
            margePair: pair ? getComputedStyle(pair).marginLeft : null,
            margeCroche: croche ? getComputedStyle(croche).marginLeft : null,
            separateurGrille: cell ? getComputedStyle(cell).borderLeftStyle : null,
        };
    });
    if (grille.margePair !== "5px" || grille.margeCroche !== "10px") {
        throw new Error("espacement V2 grille incorrect : " + JSON.stringify(grille));
    }
    if (grille.separateurGrille === "dashed") {
        throw new Error("pointillés uniformes encore présents : " + grille.separateurGrille);
    }

    // c) Vue partition (v1.8.9) : les marges ont quitté les 3 rangées, la rangée RYTHME
    //    porte le pointillé fin par groupe de 2 (variante A) ; les en-têtes de grille gardent leurs marges
    await page.click("#btnModePartition");
    await page.waitForTimeout(500);
    const partition = await page.evaluate(() => {
        const cs = (e) => e ? getComputedStyle(e) : null;
        const rhythm = cs(document.querySelector(".rhythm-step-slot.pair-start"));
        const croche = cs(document.querySelector(".rhythm-step-slot.croche-start"));
        const med = cs(document.querySelector(".score-med-unit.pair-start"));
        const tab = cs(document.querySelector(".tab-step-slot.pair-start"));
        return {
            margeRhythm: rhythm?.marginLeft, ligneRhythm: rhythm?.borderLeftStyle,
            margeCroche: croche?.marginLeft, margeMed: med?.marginLeft, margeTab: tab?.marginLeft,
        };
    });
    if (partition.margeRhythm !== "0px" || partition.margeCroche !== "0px" || partition.margeMed !== "0px" || partition.margeTab !== "0px") {
        throw new Error("marges encore présentes en partition (v1.8.9 = continu) : " + JSON.stringify(partition));
    }
    if (partition.ligneRhythm !== "dashed") {
        throw new Error("pointillé de groupe absent sur la rangée rythme : " + JSON.stringify(partition));
    }
    await page.click("#btnModeGrille");
    await page.waitForTimeout(500);
    const grilleH = await page.evaluate(() => {
        const pair = document.querySelector(".time-header-cell.pair-start");
        const med = document.querySelector(".mediator-header-cell.pair-start");
        return { h: pair ? getComputedStyle(pair).marginLeft : null, m: med ? getComputedStyle(med).marginLeft : null };
    });
    if (grilleH.h !== "5px" || grilleH.m !== "5px") {
        throw new Error("marges des en-têtes de grille altérées : " + JSON.stringify(grilleH));
    }
    console.log("v1.8.8 OK — grille : espacement des groupes (5 px paires / 10 px croches) et liste « Autres noms possibles » en place.");

    // 19. v1.8.9 — pastilles du manche de l'analyseur en degrés (variante A)
    await page.evaluate(() => anaDefinirNotation(false));
    const past = await page.evaluate(() => {
        const lirePastilles = () => [...document.querySelectorAll('#anaMancheZone text[fill="#fff"]')].map(t => t.textContent);
        anaCordes = [-1, 3, 5, 3, 3, 3];   // x35333 → C7sus2
        anaRendre();
        const x35333 = lirePastilles();
        anaCordes = [-1, 3, 4, 3, 3, 3];   // x34333 → C7sus2(#11)
        anaRendre();
        const x34333 = lirePastilles();
        anaCordes = [-1, 5];               // note seule → aucune lecture → repli n° de case
        anaRendre();
        const noteSeule = lirePastilles();
        anaCordes = [-1, 3, 5, 3, 3, 3];
        anaRendre();
        anaChoisirCandidat(1);             // lecture alternative A#6/9/C → degrés recalculés
        const autreLecture = lirePastilles();
        return { x35333, x34333, noteSeule, autreLecture };
    });
    if (past.x35333.join(",") !== "1,5,7,9,5") {
        throw new Error("pastilles x35333 attendues 1,5,7,9,5 : " + past.x35333.join(","));
    }
    if (past.x34333.join(",") !== "1,#11,7,9,5") {
        throw new Error("pastilles x34333 attendues 1,#11,7,9,5 : " + past.x34333.join(","));
    }
    if (past.noteSeule.join(",") !== "5") {
        throw new Error("repli n° de case attendu (note seule) : " + past.noteSeule.join(","));
    }
    if (past.autreLecture.join(",") !== "9,6,1,3,6") {
        throw new Error("pastilles recalculées attendues 9,6,1,3,6 (A#6/9/C) : " + past.autreLecture.join(","));
    }
    console.log("v1.8.9 OK — partition : continu + pointillé par groupe de 2 ; pastilles de l'analyseur en degrés (suivent la lecture, repli n° de case).");
} catch (e) {
    console.error("ÉCHEC : partition pointillée / pastilles en degrés : " + e.message);
    echec = true;
}

// 20. v1.8.10 — défilement automatique : la vue suit la mesure jouée (lissé, systématique, sans bouton)
try {
    await page.goto(BASE, { waitUntil: "load", timeout: 30000 });
    await page.waitForFunction(
        () => document.querySelector("#mesuresContainer") && document.querySelector("#mesuresContainer").children.length > 0,
        { timeout: 15000 }
    );
    if (await page.$("#btnSuiviLecture")) {
        throw new Error("bouton de suivi présent alors que le suivi est systématique (choix utilisateur)");
    }
    // le bloc précédent a replié le panneau réglages (état persisté) : le rouvrir
    // pour atteindre le sélecteur « Longueur totale »
    await page.evaluate(() => {
        localStorage.removeItem("settingsPanelCollapsed");
        const panel = document.getElementById("panelSettings");
        if (panel) panel.classList.remove("is-collapsed");
    });
    await page.waitForTimeout(200);
    await page.selectOption("#selectNbMesures", "4");
    await page.waitForTimeout(700);
    await page.evaluate(() => { changerBoucleDebut(1); changerBoucleFin(4); });
    await page.waitForTimeout(300);
    await page.click("#btnCountIn");   // pas de décompte : test plus court
    await page.waitForTimeout(200);
    // enregistreur des scrolls (l'app appelle aussi scrollTo(0, y) à 2 arguments ailleurs)
    await page.evaluate(() => {
        window.__scrolls = [];
        const orig = window.scrollTo.bind(window);
        window.scrollTo = function (...args) {
            window.__scrolls.push(typeof args[0] === "object" ? args[0] : { top: args[1] });
            return orig(...args);
        };
    });
    await page.click("#btnPlay");
    // au lancement, la vue se cale sur M1 (1er appel lissé) ; au premier changement
    // de mesure (~2 s à 120 BPM), un 2e appel lissé cale la vue sur la mesure 2
    await page.waitForFunction(() => window.__scrolls.filter(s => s.behavior === "smooth").length >= 2, { timeout: 15000 });
    const suivi = await page.evaluate(() => ({
        cibles: window.__scrolls.filter(s => s.behavior === "smooth").map(s => Math.round(s.top)),
    }));
    if (suivi.cibles.length < 2 || suivi.cibles[1] <= suivi.cibles[0]) {
        throw new Error("la vue n'a pas suivi le changement de mesure : " + JSON.stringify(suivi));
    }
    // fin de l'animation lissée : la vue doit être posée sur la cible du 2e appel (mesure 2)
    await page.waitForFunction(
        (cible) => Math.abs(Math.round(window.scrollY) - cible) <= 10,
        suivi.cibles[1],
        { timeout: 5000 }
    );
    const scrollYFinal = await page.evaluate(() => Math.round(window.scrollY));
    await page.evaluate(() => stopperLecture());
    await page.waitForTimeout(300);
    const apresArret = await page.evaluate(() => window.__scrolls.filter(s => s.behavior === "smooth").length);
    if (apresArret !== suivi.cibles.length) {
        throw new Error("scroll après l'arrêt alors que la vue doit rester en place : " + apresArret);
    }
    // reprise : le suivi repart tout seul (systématique — aucun bouton pour le réactiver)
    await page.evaluate(() => { window.__scrolls = []; });
    await page.click("#btnPlay");
    await page.waitForFunction(() => window.__scrolls.filter(s => s.behavior === "smooth").length >= 1, { timeout: 15000 });
    await page.evaluate(() => stopperLecture());
    console.log("v1.8.10 OK — vue calée au démarrage (" + suivi.cibles[0] + " px) puis sur la mesure suivante (" + suivi.cibles[1] + " px, posée à " + scrollYFinal + " px) : défilement lissé, systématique, sans bouton, et il repart à la reprise.");
} catch (e) {
    console.error("ÉCHEC : défilement automatique des mesures : " + e.message);
    echec = true;
}

// 21. v1.8.11 — pause ≠ stop : ▶ met en pause sur place, ▶ reprend à la position, ⏹ ramène au début
try {
    await page.goto(BASE, { waitUntil: "load", timeout: 30000 });
    await page.waitForFunction(
        () => document.querySelector("#mesuresContainer") && document.querySelector("#mesuresContainer").children.length > 0,
        { timeout: 15000 }
    );
    await page.evaluate(() => {
        localStorage.removeItem("settingsPanelCollapsed");
        const panel = document.getElementById("panelSettings");
        if (panel) panel.classList.remove("is-collapsed");
    });
    await page.waitForTimeout(200);
    await page.selectOption("#selectNbMesures", "4");
    await page.waitForTimeout(700);
    await page.evaluate(() => { changerBoucleDebut(1); changerBoucleFin(4); });
    await page.waitForTimeout(300);
    await page.click("#btnCountIn");
    await page.waitForTimeout(200);
    await page.evaluate(() => {
        window.__scrolls = [];
        const orig = window.scrollTo.bind(window);
        window.scrollTo = function (...args) {
            window.__scrolls.push(typeof args[0] === "object" ? args[0] : { top: args[1] });
            return orig(...args);
        };
    });
    await page.click("#btnPlay");
    await page.waitForFunction(() => window.__scrolls.filter(s => s.behavior === "smooth").length >= 2, { timeout: 15000 });
    await page.waitForTimeout(500);   // animation posée sur la mesure 2
    const avantPause = await page.evaluate(() => ({
        cibles: window.__scrolls.filter(s => s.behavior === "smooth").map(s => Math.round(s.top)),
        scrollY: Math.round(window.scrollY),
        chrono: document.getElementById("chronoDisplay").textContent,
    }));
    if (avantPause.cibles.length < 2) throw new Error("pas assez de calages avant la pause : " + JSON.stringify(avantPause));

    await page.click("#btnPlay");     // ▶ pendant la lecture = pause sur place
    await page.waitForTimeout(250);
    const etatPause = await page.evaluate(() => ({
        texte: document.getElementById("btnPlay").textContent,
        curseur: document.querySelectorAll(".step-cell.lecture-active, [data-score-index].lecture-active").length,
        chrono: document.getElementById("chronoDisplay").textContent,
        scrollY: Math.round(window.scrollY),
        nbAppels: window.__scrolls.filter(s => s.behavior === "smooth").length,
    }));
    if (etatPause.texte !== "▶") throw new Error("le bouton n'annonce pas la reprise après la pause : « " + etatPause.texte + " »");
    if (etatPause.curseur < 1) throw new Error("curseur de position perdu à la pause");
    if (etatPause.chrono === "00:00") throw new Error("chronomètre remis à zéro par la pause");
    await page.waitForTimeout(1500);  // en pause, rien ne doit bouger
    const pendantPause = await page.evaluate(() => ({
        scrollY: Math.round(window.scrollY),
        nbAppels: window.__scrolls.filter(s => s.behavior === "smooth").length,
        chrono: document.getElementById("chronoDisplay").textContent,
    }));
    if (pendantPause.scrollY !== etatPause.scrollY || pendantPause.nbAppels !== etatPause.nbAppels || pendantPause.chrono !== etatPause.chrono) {
        throw new Error("la vue ou le chrono bougent pendant la pause : " + JSON.stringify({ etatPause, pendantPause }));
    }

    await page.click("#btnPlay");     // ▶ = reprise à la position
    // une nouvelle mesure doit arriver SANS repartir du début : cible différente
    // du début de boucle ET de la mesure 2 (donc la mesure 3)
    await page.waitForFunction(
        (connus) => {
            const lisses = window.__scrolls.filter(s => s.behavior === "smooth").map(s => Math.round(s.top));
            return lisses.length > connus.nb && connus.valeurs.indexOf(lisses[lisses.length - 1]) === -1;
        },
        { nb: etatPause.nbAppels, valeurs: avantPause.cibles },
        { timeout: 12000 }
    );
    const reprise = await page.evaluate(() => {
        const lisses = window.__scrolls.filter(s => s.behavior === "smooth").map(s => Math.round(s.top));
        return { derniereCible: lisses[lisses.length - 1] };
    });
    await page.waitForFunction(
        (cible) => Math.abs(Math.round(window.scrollY) - cible) <= 10,
        reprise.derniereCible,
        { timeout: 5000 }
    );

    await page.click(".btn-transport-stop");   // ⏹ = stop complet
    await page.waitForTimeout(250);
    const apresStop = await page.evaluate(() => ({
        chrono: document.getElementById("chronoDisplay").textContent,
        curseur: document.querySelectorAll(".step-cell.lecture-active, [data-score-index].lecture-active").length,
    }));
    if (apresStop.chrono !== "00:00" || apresStop.curseur !== 0) {
        throw new Error("le stop ne remet pas tout à zéro : " + JSON.stringify(apresStop));
    }
    // après un stop, la lecture repart du début de boucle
    await page.click("#btnPlay");
    await page.waitForFunction(() => window.__scrolls.filter(s => s.behavior === "smooth").length >= 1, { timeout: 15000 });
    const redemarrage = await page.evaluate(() => {
        const lisses = window.__scrolls.filter(s => s.behavior === "smooth").map(s => Math.round(s.top));
        return lisses[lisses.length - 1];
    });
    if (Math.abs(redemarrage - avantPause.cibles[0]) > 10) {
        throw new Error("après un stop, la lecture ne repart pas du début : " + redemarrage + " px (attendu ≈ " + avantPause.cibles[0] + " px)");
    }
    await page.evaluate(() => stopperLecture());
    console.log("v1.8.11 OK — ▶ pause sur place (vue/curseur/chrono gelés), reprise à la position (nouvelle cible " + reprise.derniereCible + " px, début = " + avantPause.cibles[0] + " px), ⏹ remet au début (redémarrage à " + redemarrage + " px).");
} catch (e) {
    console.error("ÉCHEC : pause ≠ stop : " + e.message);
    echec = true;
}

await navigateur.close();

if (!boutonLecture) {
    console.error("ÉCHEC : le bouton Lecture (#btnPlay) est introuvable.");
    echec = true;
}
if (nbEnfants === 0) {
    console.error("ÉCHEC : la grille de mesures (#mesuresContainer) est vide au démarrage.");
    echec = true;
}
if (erreurs.length > 0) {
    console.error("ÉCHEC : erreurs détectées pendant le démarrage :");
    erreurs.forEach((e) => console.error("  - " + e));
    echec = true;
}

if (echec) process.exit(1);

console.log("Test de démarrage OK — titre : « " + titre + " », " +
    nbEnfants + " bloc(s) rendu(s), aucune erreur bloquante.");
