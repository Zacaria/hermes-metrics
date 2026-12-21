# Propositions Consommation

Deux maquettes autonomes, à ouvrir directement dans un navigateur. Toutes les valeurs et tous les noms sont fictifs ; elles ne se connectent à aucune donnée Hermes. Elles reprennent le fond sombre, les cartes bordées et les onglets du thème visible dans les captures, sans toucher au code produit.

- **A — Lecture par barres** (`a-barres.html`, aperçu `a-barres.png`) : les modèles sont d'abord comparés par une mesure sélectionnable. La décomposition des tâches et les détails complets suivent. Recommandée pour repérer rapidement les principaux postes.
- **B — Matrice comparative** (`b-matrice.html`, aperçu `b-matrice.png`) : les indicateurs des modèles sont alignés dans une matrice, avec intensité sur les pourcentages ; tâches et projets sont côte à côte. Plus dense, utile pour comparer plusieurs mesures simultanément.

## Correspondance avec les captures

- **Modèles** : coût équivalent API, coût par million, évolution, réutilisation du cache, part du coût due aux écritures ; le tableau ajoute facturation, sessions, appels, tokens et dont cache, comme dans la seconde capture.
- **Tâches complètes** : barres empilées coût propre / sous-agents, total, profil, modèle et nombre de sous-agents. La matrice B propose aussi les valeurs exactes dans un volet dépliable.
- **Projets** : coût, part du total mesuré, tokens et sessions, conformément aux colonnes visibles de la première capture. **Jours** : exemple de coûts quotidiens ; le contenu des lignes « jours » n’est pas visible sur les captures.

Cliquer sur un modèle filtre uniquement les tâches de démonstration ; les projets et jours restent globaux, contrairement au croisement complet décrit dans le produit. Les boutons changent la mesure des barres ; « Tout afficher » réinitialise. Les données manquantes restent « non mesuré », pas zéro. La colonne « dont cache » est un calcul simplifié fictif explicitement signalé, pas la formule de réutilisation réelle.
