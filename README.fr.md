# styleloupe

[English](README.md)

styleloupe est une extension Chrome qui montre les couleurs, polices et espacements d'une page en un clic.

![Le panneau de styleloupe à côté d'un titre de page encadré](docs/panel.png)

Page montrée : [Typography](https://en.wikipedia.org/wiki/Typography) sur Wikipédia, texte sous [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/deed.fr).

## Installation

Il faut Chrome 127 ou plus récent.

1. Téléchargez le dépôt :

   ```
   git clone https://github.com/0qjr/styleloupe
   ```

2. Ouvrez `chrome://extensions` et activez le mode développeur.
3. Cliquez sur Charger l'extension non empaquetée et choisissez le dossier `extension` du dépôt.
4. Épinglez styleloupe depuis le menu des extensions pour garder son icône visible.

## Utilisation

Cliquez sur l'icône pour inspecter l'onglet courant.

- Survolez un élément pour l'encadrer et lire sa police, sa taille, sa graisse, son interligne, ses couleurs, son contraste, ses marges, son padding et ses arrondis.
- Cliquez sur un élément pour le figer, puis sur une valeur pour la copier. Les liens et boutons de la page ne réagissent pas pendant l'inspection.
- Ouvrez la vue Page pour lister les couleurs et polices de la page, triées par nombre d'éléments qui les utilisent.
- Appuyez sur Échap, ou cliquez à nouveau sur l'icône, pour fermer. Tout ce qui a été ajouté à la page est retiré.

La vue Page exporte la palette. Sur `https://example.com`, Copier en CSS donne :

```css
:root {
  --color-1: #000000;
  --color-2: #eeeeee;
  --color-3: #0000ee;
}
```

Copier en JSON donne :

```json
{
  "colors": [
    {
      "value": "#000000",
      "count": 6
    },
    {
      "value": "#eeeeee",
      "count": 1
    },
    {
      "value": "#0000ee",
      "count": 1
    }
  ]
}
```

### Police utilisée

Le navigateur n'indique pas aux extensions quelle police il dessine. styleloupe mesure le texte avec chaque police de la liste CSS et garde la première disponible. Le panneau ajoute « incertain » quand le résultat est une famille générique comme `system-ui`, ou quand la police ne contient pas tous les caractères du texte.

### Contraste

Le rapport et le niveau suivent les WCAG 2, avec les seuils plus bas prévus pour les grands textes. Les fonds transparents sont combinés avec ce qui se trouve derrière. Le panneau affiche « indéterminé » quand le texte est posé sur une image, un dégradé ou plusieurs couleurs, ou soumis à une opacité, un filtre ou un mode de fusion.

## Configuration

Chrome retient deux choix faits en bas du panneau :

- le format des couleurs : HEX, RGB ou HSL ;
- le côté de la fenêtre où se place le panneau.

L'interface est en français quand Chrome est en français, sinon en anglais.

## Permissions

styleloupe ne lit que l'onglet où vous cliquez sur son icône. Elle utilise pour cela `activeTab` et `scripting`, et `storage` pour les deux choix ci-dessus. Elle ne fait aucune requête réseau et ne collecte aucune donnée.

## Limites connues

- Chrome interdit les extensions sur ses propres pages, comme `chrome://settings`, et sur le Chrome Web Store. Un message l'indique.
- Le contenu des iframes n'est pas inspecté, et les clics dans une iframe l'atteignent toujours.
- Quand la page affiche une fenêtre modale, le panneau est visible mais ses boutons ne réagissent pas. Échap ferme toujours l'inspection.
- La vue Page lit les éléments affichés à ce moment, jusqu'à 20 000. Les couleurs des images, dégradés, ombres et formes SVG ne sont pas listées.
- Une page qui surveille les clics tout en haut de la fenêtre peut encore les remarquer.

## Développement

Il faut Node.js 22 ou plus récent. L'extension n'a ni dépendance ni étape de build.

```
npm ci
npm run lint
npm test
npx playwright install chromium
npm run test:browser
```

## Licence

[MIT](LICENSE)
