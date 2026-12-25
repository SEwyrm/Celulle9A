# Cache-cache

Jeu d'horreur à la première personne, dans le navigateur (PC et mobile). Trois étages, trois énigmes, et quelqu'un qui cherche toujours.

## Jouer en local
`python3 -m http.server` puis ouvrir http://localhost:8000 (ouvrir le fichier directement ne marche pas).

## Mettre en ligne sur Cloudflare
Dans le tableau de bord Cloudflare : Workers & Pages → créer une application → importer ce dépôt GitHub. La commande de déploiement est `npx wrangler deploy`, sans étape de build. La configuration est déjà dans `wrangler.jsonc`.

## Fichiers
- `js/story.js` : niveaux (plans), lettres, codes
- `js/world.js` : maison, meubles, décor
- `js/monster.js` : la créature et son comportement
- `js/main.js` : contrôles, énigmes, peurs
- `js/audio.js` : bande son
- `js/musicbox.js` : la boîte à musique qui attire la créature (touche R)
- `js/gun.js` : pistolet (clic ou T), elle réapparaît 35 s après être tombée
- `js/scares.js` : porte, chaise, silhouette, pas, coupure de courant
- `js/weather.js` : pluie, éclairs, tonnerre
- `assets/` : textures et sons (créés pour ce jeu)

## Solutions (spoilers)
Étage 1 : 2 fusibles, puis le boîtier près de la porte. Étage 2 : 2140. Grenier : 8253.
