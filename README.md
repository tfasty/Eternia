# Les Ruines d'Éternia

Un jeu d'action-RPG jouable dans le navigateur : explorez des étages, combattez des monstres, collectionnez des armes et façonnez votre héros.

## Fonctionnalités

- Plus de 500 armes réparties en 7 styles de combat.
- Exploration avec mini-carte, portails de donjon, saisons et progression par étages.
- Combat en temps réel, compétences, ennemis, butin et équipement.
- Forge : améliorez armes et équipements jusqu'au rang +10 avec des éclats.
- Personnalisation du héros : coiffures, tenues, couleurs, expressions et accessoires.
- Progression AFK et sauvegarde locale dans le navigateur.
- Mode multijoueur expérimental pour voir les autres joueurs connectés.
- Interface pensée pour ordinateur et mobile.

## Prérequis

- Node.js (version 18 ou ultérieure recommandée)
- npm
- Une connexion Internet pour charger Tailwind CSS et les polices depuis leurs CDN.

## Lancer le jeu en local

Dans le dossier du projet :

```bash
npm install
npm start
```

Ouvrez ensuite <http://localhost:3001> dans votre navigateur. Le serveur sert le jeu et le point de connexion WebSocket `/ws`.

Pour vérifier la syntaxe du serveur :

```bash
npm run check
```

## Commandes

- **Déplacement** : ZQSD, WASD ou flèches directionnelles.
- **Attaque** : clic gauche.
- **Esquive** : Espace ou clic droit.
- **Mobile** : utilisez les commandes tactiles affichées à l'écran.

Le bouton **AFK** active le combat automatique et la progression hors ligne (jusqu'à 24 heures).

## Sauvegarde

La progression est conservée dans le stockage local du navigateur utilisé. Elle n'est pas synchronisée entre navigateurs ou appareils.

## Multijoueur

Le multijoueur est expérimental. Lancez le serveur Node.js ci-dessus puis connectez-vous à `ws://localhost:3001/ws` depuis le jeu. Pour des joueurs distants, le serveur doit être déployé et accessible sur Internet avec une adresse WebSocket adaptée (généralement `wss://` derrière HTTPS). Le serveur actuel relaie la présence et l'état visuel des joueurs ; il ne s'agit pas d'un service public hébergé.

## Technologies

- HTML, CSS et JavaScript côté navigateur
- Canvas 2D et Web Audio
- Node.js et `ws` pour le serveur HTTP/WebSocket

## Licence

La licence du projet reste à définir.
