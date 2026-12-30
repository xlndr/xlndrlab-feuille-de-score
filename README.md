# Feuille de score

PWA hors ligne pour compter les points, 2 à 12 joueur·euses : jeux tout prêts (Mölkky, pétanque, belote, libre), fin de partie et revanche, correction d'une manche, victoires et dernières parties gardées sur le téléphone. Mode mesure : aucun achat réel, aucun envoi de données.

- `www/` : l'app. Le compte, les droits, le consentement, les thèmes et le hors ligne viennent du socle commun (`www/kit/`, `www/xlndr-compte.js`) : ne pas les modifier ici.
- `node www/kit/outils/heritage.js` : contrôle d'héritage, obligatoire avant publication.
- `node test/navigateur.cjs` : partie complète, consentement, thèmes et hors ligne, en gabarits iPhone et Android (Playwright).

## En ligne

https://xlndr.github.io/xlndrlab-feuille-de-score/ (GitHub Pages, publiée depuis `www/` à chaque fusion sur main, en mode mesure).
