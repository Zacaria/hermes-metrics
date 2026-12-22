# Réglages du routeur : proposer, appliquer, mesurer

Tous les 2 jours, `scripts/propose_router_setting.py` lit les mesures du routeur et propose au plus un réglage à Zacaria, dans une carte bloquée. Rien ne change sans son oui. Le script n'appelle aucun modèle, tient dans un seul fichier et ne modifie jamais le routeur.

## Ce qu'est un réglage

Un réglage ne porte que sur ce que le routeur sait **avant** le run. Le niveau (simple, moyenne, complexe) est calculé après le run : il ne sert donc jamais de condition.

Clé : `profil,type,décision,confiance,cible`, par exemple `builder,worktree,opus,0.6,sonnet`.

| Champ | Valeurs |
|---|---|
| `profil` | profil de la carte, jamais `reviewer` |
| `type` | `worktree` (carte liée à un dépôt) ou `autre` |
| `décision` | choix du décideur : `haiku`, `sonnet`, `opus` ; `aucune` si aucun décideur n'a répondu et que le repli s'est appliqué |
| `confiance` | le réglage vaut sous ce seuil (`0.6`, `0.7`, `0.8`) ; `-` pour toutes les confiances |
| `cible` | modèle à utiliser à la place : `haiku`, `sonnet`, `opus` |

Jamais concernés : le profil `reviewer`, les cartes sensibles (l'expression `SENSITIVE` du routeur, appliquée au texte qu'il lit avant le run), les cartes dont le modèle a été épinglé.

## Quand un réglage est proposé

Mesures : runs routés des 30 derniers jours, regroupés par `profil,type,décision`, hors runs déjà soumis à un réglage. La réussite est celle du premier passage ; un blocage d'environnement n'est pas jugé (`hm_core.failure_cause`).

- **Trop faible** (prioritaire) : au moins 20 runs jugés, au moins 3 échecs et moins de 90 % de réussite. Cible : le modèle juste au-dessus. Écarté si ce modèle a lui-même 20 runs jugés dans le même profil et le même type sans faire mieux de plus de 5 points.
- **Trop cher** : au moins 20 runs jugés, et le modèle juste en dessous a lui aussi 20 runs jugés dans le même profil et le même type, avec une réussite à 5 points près. L'économie estimée doit atteindre 1 $.

Le seuil de confiance le plus bas qui réunit assez de runs est retenu : le changement le plus prudent d'abord. Entre plusieurs réglages, un trop faible passe avant un trop cher, puis le plus gros montant gagne.

Le minimum de 20 runs se règle avec `router_min_runs` dans les réglages du plugin.

**Réussite** : seuls comptent les runs où le modèle choisi a vraiment tourné. Un run donné à Sonnet mais exécuté par OMR ne prouve rien sur Sonnet ; quand OMR est allumé, les runs builder confiés à Haiku ou Sonnet sont comptés pour OMR. Son coût n'est pas mesuré : aucune économie n'est alors proposée vers OMR ni depuis OMR.

**Économie** : les mêmes tokens au tarif du modèle cible, comparés au coût des mêmes runs. Seuls les tokens de l'agent principal sont repricés : la compression du contexte tourne déjà sur un autre modèle, qu'un réglage ne change pas. Jamais un écart de coût moyen entre cartes : les cartes confiées à Haiku sont souvent plus courtes. Les runs sans tarif connu (`omr/economy`) n'entrent pas dans la somme. C'est un équivalent API, pas une facture.

**Limite** : la cible a été mesurée sur les cartes que le routeur lui a données, peut-être plus faciles. L'effet reste donc à prouver, et la carte le dit.

## Aucune carte

Le script ne crée rien si les données sont trop minces, si une question ou une application attend encore, ou si Zacaria a déjà refusé. Un refus vaut pour le même `profil,type,décision,cible`, quel que soit le seuil.

## Les cartes portent l'état

| Carte | Clé d'idempotence |
|---|---|
| Question à Zacaria | `ask:reglage-routeur:<clé>` |
| Application (builder) | `reglage-routeur:<clé>` |
| Question du retour arrière | `ask:reglage-routeur:retour:<clé>` |
| Retour arrière (builder) | `reglage-routeur:retour:<clé>` |

Question terminée ou archivée sans carte d'application : c'est un non. Carte d'application terminée : le réglage est installé ; il est actif à partir du premier run qui porte sa clé. Carte d'application archivée : réglage abandonné, traité comme un non.

## Appliquer un réglage (carte builder)

Dans `/home/hermes/repos/hermes-kanban-manager`, fichier `hermes_kanban_manager/router.py` :

1. Ajouter la clé à `RULES`, un tuple de chaînes au format ci-dessus. Le créer s'il n'existe pas.
2. Dans `decide()`, une fois le choix connu (décideur ou repli), appliquer la première règle dont toutes les conditions sont vraies : `cible` remplace le choix avant `_target()`. Ne rien appliquer si `SENSITIVE` correspond au texte de la carte ou si le profil est `reviewer`.
3. Ajouter `"rule": "<clé>"` à l'événement `model_routed`. Sans ce champ, l'effet ne peut pas être mesuré. `reason` garde la décision d'origine et sa confiance, par exemple `opus p=0.55, réglage sonnet`.
4. Tester : règle appliquée, seuil non atteint, carte sensible, autre profil. Mettre à jour `SPEC.md`, fusionner sur `main`, lancer `install.sh`.
5. Terminer la carte. Le réglage prend effet au prochain redémarrage de la passerelle Hermes ; ne pas la redémarrer soi-même.

Retour arrière : retirer la clé de `RULES`, mêmes tests, même installation.

## Mesurer l'effet

À chaque passage, pour chaque réglage actif :

- **Avant** : runs du même `profil,type,décision` et de la même confiance, pendant les 30 jours qui précèdent le premier run réglé.
- **Après** : runs dont l'événement porte `rule` = la clé.
- **Économie mesurée** : mêmes tokens de l'agent principal des runs « après » au tarif de l'ancien modèle, moins leur coût au modèle utilisé.

Le retour arrière est proposé si la réussite « après » a baissé de plus de 5 points, avec 20 runs jugés, ou dès 3 échecs. Il passe avant toute autre proposition.

Le résultat s'affiche dans Consommation › Routage › Évolution, « Réglages du routeur », et dans la carte suivante. Il est écrit dans `~/.hermes/plugin-data/hermes-metrics/router-settings.json`, refait à chaque passage.

## Planification

Cron Hermes `0 9 */2 * *`, fuseau `Europe/Paris` : les jours impairs à 9 h. Au changement de mois, deux passages peuvent se suivre d'un jour ; sans effet, puisqu'une question en attente bloque toute nouvelle carte.

## Lancer à la main

```sh
~/.hermes/hermes-agent/venv/bin/python scripts/propose_router_setting.py --dry-run
```

`--dry-run` affiche la carte sans la créer ni rien écrire. `--board` choisit le board (`personal-projects` par défaut), `--min-runs` remplace le minimum réglé.
