# Suite de tests de hass-day_planner

> **L7-07 — 11 novembre 2026 : 704 tests pytest réussis, dont le lanceur de 26 tests JavaScript ; couverture Python 100 % (3 407 instructions), 5 avertissements de dépendances.** Les blocs automatiques ci-dessous ont été régénérés depuis les rapports. Les états antérieurs sont conservés comme historique.

> **Contrôle local L7-01 v3 : 622 tests réussis, 3 203 instructions couvertes, 100 %, 5 avertissements ; Python 3.14.10, HA 2026.10.4.** Les blocs automatiques ci-dessous ont été régénérés avec le code du workflow Run Tests ; les mentions antérieures restent des états historiques.

> **État au 8 novembre 2026.** Base de développement : Day Planner 0.2.3, avec les modifications locales de reprise eedomus **v5.16**. Ces numéros `v5.x` sont ceux des correctifs de travail, pas des versions publiées de l’intégration. Le dernier rapport pytest **complet communiqué** (7 novembre) donne **517 tests réussis, 2 990 instructions, 243 non couvertes, 92 % de couverture**. Un complément de **55 tests** a été préparé et validé de façon ciblée ; **le 100 % global reste à confirmer par la prochaine exécution complète**.


Ce répertoire contient les tests automatisés de l'intégration personnalisée **Day Planner** pour Home Assistant : domaine métier, configuration, calcul du planning, planification, actions, stockage, services, WebSocket, entités et panneau.

Ce document est destiné à `scripts/tests/README.md`. Version publiée de référence : **0.2.0** ; documentation actualisée le **14 octobre 2026**. Il conserve la mise à jour automatique des statistiques par le workflow GitHub Actions **Run Tests**.

---

## Dernière synthèse automatisée publiée (historique)

Les trois blocs automatiques `TEST-STATS`, `COVERAGE-MODULES` et `TEST-ENV` sont **gérés par GitHub Actions**. Leur contenu ci-dessous demeure un instantané historique tant qu’une nouvelle exécution CI ne l’a pas remplacé. **Ne pas modifier manuellement les valeurs à l’intérieur des marqueurs.**

La **dernière exécution complète transmise manuellement** le 7 novembre 2026 est plus récente : **517 tests réussis, 2 990 instructions, 243 manquantes, 92 %, 5 avertissements, Python 3.14.3**. Les chiffres anciens ne représentent pas le dernier état du développement v5.16.

<!-- TEST-STATS-START -->
- Tests réussis : **849**
- Lignes mesurées : **3429**
- Lignes couvertes : **3429**
- Lignes non couvertes : **0**
- Couverture : **100.00%**
<!-- TEST-STATS-END -->

La dernière exécution réussie mesurant `custom_components/day_planner` et ses rapports font référence.

---

## Organisation des tests

### Cœur de l'intégration

- `test_init.py`
  - Initialisation avec configuration vide ou existante.
  - Création du runtime et nombre maximal de cycles.
  - Rechargement après modification des options.
  - Déchargement réussi ou refusé.
  - Suppression avec conservation ou effacement des données.
  - Migration des identifiants d'entités : entrées présentes, absentes ou déjà migrées.
  - Enregistrement des commandes WebSocket et du répertoire statique du frontend.

- `test_config_flow.py`
  - Création de la configuration depuis le flow utilisateur.
  - Obtention du flow des options.

- `test_options_flow.py`
  - Menus, formulaires, sélection et édition des objets du planning.
  - Ajout, modification et suppression des moments, journées, moments planifiés, semaines, cycles et exceptions.
  - Confirmations de suppression et dépendances empêchant une suppression.
  - Gestion des actions et refus des séquences vides.
  - Paramètres, limites des cycles et conservation des autres options.
  - Lien vers le panneau et retour au menu.

- `test_integration_info.py`
  - Version et attributs d'information de l'intégration.

---

## API et moteur de planification

- `test_websocket_api.py`
  - Enregistrement des commandes et récupération du runtime.
  - Lecture de la configuration et du calendrier.
  - Création, modification et suppression des objets et actions.
  - Dates et heures invalides, limites des cycles et doublons.
  - Erreurs métier, configuration absente et erreurs de mise à jour du runtime.
  - Contexte d'une exception dans le calendrier.

- `test_engine.py`
  - Recherche, ajout, modification et suppression des objets.
  - Moments planifiés et actions des moments.
  - Objets absents, références inconnues et dépendances de suppression.
  - Nombre maximal de cycles.

- `test_resolver.py`
  - Résolution sans cycle ou avant son début.
  - Alternance des semaines et choix du dernier cycle commencé.
  - Priorité des exceptions et contexte du jour.
  - Résolution des moments et mise à jour de la configuration.

- `test_scheduler.py`
  - Événements d'une date et prochain événement.
  - Absence d'événement, événement à l'instant courant et absence de rattrapage.
  - Événement actif et dernier moment atteint dans la journée.
  - Normalisation des dates/heures et fuseau horaire.
  - Replanification après modification de la configuration.
  - Calcul autour de minuit et regroupement des moments simultanés.
  - Trois tests DST : rattrapage au printemps, première occurrence en automne et regroupement à 03:00.

- `test_ha_scheduler.py`
  - Enregistrement du prochain rappel Home Assistant.
  - Exécution puis replanification.
  - Annulation et remplacement du rappel.
  - Fuseau horaire et replanification après erreur.
  - Absence de rattrapage général et protection contre l'exécution répétée du même rappel.
  - Exécution des moments simultanés avant replanification.

- `test_action_executor.py`
  - Exécution d'une action et des actions d'un moment.
  - Moment sans action.
  - Poursuite des actions suivantes après une erreur.

---

## Modèle métier et stockage

- `test_domain.py`
  - Sérialisation et désérialisation des modèles et de la configuration.
  - Moments avec actions, journées, semaines, cycles et exceptions.
  - Horaires fixes, moments planifiés et configuration vide.
  - Libellé d'action par défaut et données historiques sans libellé.
  - Construction de la classe `Audit` ; ce test ne garantit pas une traçabilité intégrée au stockage.

- `test_validator.py`
  - Configurations valides et identifiants en doublon.
  - Références aux moments et doublons dans une journée.
  - Contrôle des références de types de journée pour chacun des sept jours des semaines.
  - Cycles de 1 à 4 semaines et références de semaines inconnues.
  - Début des cycles un lundi, dates uniques et limite du nombre de cycles.
  - Références des exceptions et unicité de leurs dates.
  - Identifiants et séquences des actions.

- `test_storage.py`
  - Chargement vide ou existant, sauvegarde et suppression.
  - Conservation des actions lors de la conversion des données.

- `test_runtime.py`
  - Assemblage des composants du runtime.

La synchronisation `async_configuration_updated()` est également testée dans `test_services.py`.

---

## Plateformes d'entités

- `test_sensor.py`
  - Création des trois capteurs : prochain événement, type de journée et moment courant.
  - Valeurs, attributs et absence d'événement ou de contexte.
  - Actualisation après modification du planning.

- `test_calendar.py`
  - Création du calendrier et événement courant ou prochain.
  - Absence d'événement, liste d'événements et filtrage d'une plage.
  - Actualisation après modification et attributs de l'intégration.

---

## Services et interface de gestion

- `test_services.py`
  - Ajout, modification et suppression des objets du planning.
  - Modification ou effacement des actions d'un moment.
  - Configuration absente, erreurs métier et erreurs inattendues.
  - Sauvegarde, mise à jour du résolveur, replanification et signal de modification.

- `test_panel.py`
  - Enregistrement avec ou sans entrée dans le menu latéral.
  - Retrait du panneau au déchargement.

Les tests Python ne remplacent pas une vérification visuelle du panneau et de la carte Lovelace dans Home Assistant.

---

## Exécution des tests

Exécuter les commandes depuis la racine du projet, avec l'environnement virtuel de développement activé.

### Exécuter toute la suite

```bash
PYTEST_DISABLE_PLUGIN_AUTOLOAD=1 python3 -m pytest   -p pytest_asyncio scripts/tests/
```

Pour un affichage détaillé et des traces courtes :

```bash
PYTEST_DISABLE_PLUGIN_AUTOLOAD=1 python3 -m pytest   -p pytest_asyncio scripts/tests/ -v --tb=short
```

Pytest découvre les fichiers `test_*.py`. Aucun `test_all.py` n'est présent dans le ZIP de référence ; la découverte automatique est utilisée.

---

## Exécuter un module de tests

```bash
PYTEST_DISABLE_PLUGIN_AUTOLOAD=1 python3 -m pytest   -p pytest_asyncio scripts/tests/test_init.py -v
PYTEST_DISABLE_PLUGIN_AUTOLOAD=1 python3 -m pytest   -p pytest_asyncio scripts/tests/test_engine.py -v
PYTEST_DISABLE_PLUGIN_AUTOLOAD=1 python3 -m pytest   -p pytest_asyncio scripts/tests/test_ha_scheduler.py -v
PYTEST_DISABLE_PLUGIN_AUTOLOAD=1 python3 -m pytest   -p pytest_asyncio scripts/tests/test_config_flow.py -v
PYTEST_DISABLE_PLUGIN_AUTOLOAD=1 python3 -m pytest   -p pytest_asyncio scripts/tests/test_options_flow.py -v
```

---

## Exécuter un test individuel

```bash

PYTEST_DISABLE_PLUGIN_AUTOLOAD=1 python3 -m pytest \
  -p pytest_asyncio \
  scripts/tests/test_ha_scheduler.py::test_ha_scheduler_does_not_execute_same_callback_twice \
  -v
```

---

## Couverture du code

Le workflow **Run Tests** calcule la couverture, produit les rapports et actualise ce README après une exécution réussie.

Commande à utiliser pour Day Planner, également exécutable localement :

```bash
PYTEST_DISABLE_PLUGIN_AUTOLOAD=1 python3 -m pytest \
  -p pytest_asyncio \
  -p pytest_cov \
  scripts/tests/ \
  -v \
  --tb=short \
  --junitxml=pytest-results.xml \
  --cov=custom_components/day_planner \
  --cov-report=term-missing \
  --cov-report=xml \
  --cov-report=html
```

Les fichiers produits sont :

- `pytest-results.xml` : résultats JUnit pour le décompte des tests.
- `coverage.xml` : couverture globale et par module.
- `htmlcov/` : rapport HTML détaillé.
- `coverage-summary.md` : synthèse générée par le workflow.

Les artefacts publiés sont `coverage-html` (14 jours) et `coverage-summary` (30 jours).

### Rapport HTML dans GitHub Actions

Télécharger `coverage-html` depuis la dernière exécution réussie, extraire l'archive et ouvrir `index.html`. Selon l'organisation de l'archive, le fichier peut être directement à sa racine.

Le rapport montre les lignes couvertes et non couvertes de chaque fichier source.

### Synthèse de couverture

Télécharger `coverage-summary` et consulter `coverage-summary.md`.

### Rapport HTML local

Après une exécution locale avec couverture, ouvrir :

```text
htmlcov/index.html
```

### Résultat de référence

Les résultats Day Planner du workflow et les blocs automatiques ci-dessous font référence.

---

La couverture est suivie sans seuil bloquant. L'objectif de 100 % ne nécessite pas d'option imposant un seuil dans les commandes ou la CI.

## Couverture par module

Les valeurs ci-dessous proviennent de l'exécution GitHub Actions réussie datée dans le tableau. Elles seront actualisées automatiquement lors d'une prochaine exécution.

<!-- COVERAGE-MODULES-START -->
Dernière mise à jour : **2026-12-12 11:22:48 Europe/Paris**

| Package | Composant | Instructions | Non couvertes | Couverture |
|---|---|---:|---:|---:|
|  | `__init__.py` | 76 | 0 | 100.00% |
|  | `action_executor.py` | 131 | 0 | 100.00% |
|  | `binary_sensor.py` | 43 | 0 | 100.00% |
|  | `calendar.py` | 56 | 0 | 100.00% |
|  | `config_flow.py` | 12 | 0 | 100.00% |
|  | `const.py` | 42 | 0 | 100.00% |
|  | `eedomus_agenda_extract.py` | 222 | 0 | 100.00% |
|  | `eedomus_download.py` | 71 | 0 | 100.00% |
|  | `eedomus_excel.py` | 171 | 0 | 100.00% |
|  | `eedomus_import.py` | 204 | 0 | 100.00% |
|  | `frontend.py` | 7 | 0 | 100.00% |
|  | `ha_scheduler.py` | 50 | 0 | 100.00% |
|  | `integration_info.py` | 9 | 0 | 100.00% |
|  | `location.py` | 228 | 0 | 100.00% |
|  | `logbook.py` | 31 | 0 | 100.00% |
|  | `options_flow.py` | 616 | 0 | 100.00% |
|  | `panel.py` | 10 | 0 | 100.00% |
|  | `public_holidays.py` | 120 | 0 | 100.00% |
|  | `runtime.py` | 22 | 0 | 100.00% |
|  | `schemas.py` | 26 | 0 | 100.00% |
|  | `sensor.py` | 99 | 0 | 100.00% |
|  | `services.py` | 162 | 0 | 100.00% |
|  | `storage.py` | 16 | 0 | 100.00% |
|  | `websocket_api.py` | 470 | 0 | 100.00% |
| `domain` | `__init__.py` | 11 | 0 | 100.00% |
| `domain` | `action.py` | 13 | 0 | 100.00% |
| `domain` | `calendar_exception.py` | 16 | 0 | 100.00% |
| `domain` | `cycle.py` | 15 | 0 | 100.00% |
| `domain` | `day_type.py` | 15 | 0 | 100.00% |
| `domain` | `metadata.py` | 9 | 0 | 100.00% |
| `domain` | `moment.py` | 17 | 0 | 100.00% |
| `domain` | `planner_configuration.py` | 18 | 0 | 100.00% |
| `domain` | `resolved_day_context.py` | 5 | 0 | 100.00% |
| `domain` | `scheduled_event.py` | 5 | 0 | 100.00% |
| `domain` | `scheduled_moment.py` | 9 | 0 | 100.00% |
| `domain` | `time_definition.py` | 9 | 0 | 100.00% |
| `domain` | `week_schedule.py` | 14 | 0 | 100.00% |
| `planner` | `engine.py` | 156 | 0 | 100.00% |
| `planner` | `errors.py` | 3 | 0 | 100.00% |
| `planner` | `protocols.py` | 2 | 0 | 100.00% |
| `planner` | `resolver.py` | 45 | 0 | 100.00% |
| `planner` | `scheduler.py` | 67 | 0 | 100.00% |
| `planner` | `validator.py` | 106 | 0 | 100.00% |
| **TOTAL** | | **3429** | **0** | **100.00%** |
<!-- COVERAGE-MODULES-END -->

---

## GitHub Actions

Le workflow fourni conserve ce fonctionnement :

1. Push et pull requests ciblant `main` ou `unstable`, pour les chemins surveillés, ou lancement manuel.
2. Installation de Python 3.14 et des dépendances de développement.
3. Exécution de pytest avec couverture et rapport JUnit.
4. Génération de la synthèse après succès.
5. Remplacement des trois blocs automatiques du README.
6. Commit et push du README modifié après un événement `push` réussi. Aucun commit automatique pour une pull request ou un lancement manuel.
7. Publication du rapport HTML même après échec, s'il existe, et de la synthèse après succès.

La commande pytest ne masque plus les erreurs : un échec fait échouer l'étape de tests. L1-07 est terminé selon confirmation utilisateur ; le workflow, la mise à jour du README et la publication des rapports ont été validés par l'exécution communiquée.

---

## Stratégie de tests

La suite utilise pytest, les tests asynchrones et des doublures adaptées aux composants testés, notamment `MagicMock` et `AsyncMock`. `pytest-cov` mesure la couverture. Les fixtures Home Assistant peuvent être utilisées lorsque le niveau du test l'exige.

Les tests ne doivent pas agir sur des appareils réels ni dépendre d'un calendrier externe. Les rappels temporels, appels de services, écritures de stockage et ressources Home Assistant sont isolés selon les scénarios.

Le chargement automatique des plugins pytest est désactivé par `PYTEST_DISABLE_PLUGIN_AUTOLOAD=1`. Les commandes chargent explicitement `pytest_asyncio`, ainsi que `pytest_cov` pour les mesures de couverture.

La couverture ne garantit pas à elle seule la correction des règles métier. Vérifier les résultats attendus, limites et erreurs, puis compléter par les essais Home Assistant nécessaires.

---

## Dépendances de développement

```bash
python3 -m pip install -r requirements-dev.txt
```

Le workflow fourni utilise aussi `pytest-cov` pour les rapports et lit la version de `pytest-homeassistant-custom-component` pour le bloc d'environnement.

---

## Ajouter de nouveaux tests

1. Compléter de préférence le fichier de tests existant correspondant au module modifié.
2. Vérifier les comportements attendus et les chemins d'erreur pertinents.
3. Isoler les dépendances externes et les effets réels sur Home Assistant.
4. Utiliser les fixtures adaptées au niveau du test.
5. Exécuter le module concerné puis toute la suite.
6. Contrôler la couverture du code modifié, avec l'objectif de 100 % du code Python mesuré.
7. Consulter les rapports GitHub Actions après l'exécution.

Les nouveaux fichiers `test_*.py` sont découverts automatiquement ; aucun ajout à un lanceur `test_all.py` n'est requis.

---

## Périmètres actuellement testés

- Initialisation et cycle de vie de l'intégration.
- Config Flow et Options Flow.
- Modèles métier et sérialisation.
- Moteur et dépendances de suppression.
- Validation du planning.
- Résolution des cycles, semaines, journées et exceptions.
- Calcul des événements et du moment courant.
- Planification Home Assistant, annulation et replanification.
- Exécution des actions et poursuite après erreur.
- Stockage et runtime.
- Services et WebSocket.
- Capteurs et calendrier.
- Enregistrement et retrait du panneau.
- Informations de version.
- Scénarios d'erreur et de configuration absente.

Cette liste décrit les tests présents ; elle ne garantit pas une couverture exhaustive de toutes les règles.

---

## État de l'environnement de test

Environnement de l'exécution GitHub Actions communiqué par l'utilisateur :

<!-- TEST-ENV-START -->
```text
Python 3.14.10
Home Assistant 2026.12.1
pytest 9.2.0
pytest-cov 7.1.0
pytest-homeassistant 2026.12.1
Tests exécutés : 849 
Tests réussis : 849 
Couverture totale : 100.00%
Dernière exécution : 2026-12-12 11:22:48 Europe/Paris
```
<!-- TEST-ENV-END -->

Les versions GitHub Actions peuvent différer de l'environnement local : le rapport local fourni utilisait Python 3.14.3. Le résultat GitHub Actions ci-dessus est un instantané antérieur au dernier nettoyage de version/changelog. Les futurs blocs générés font référence pour les nouveaux commits ; ne pas recalculer leurs chiffres manuellement.


## Historique : essais Home Assistant L1-06 (depuis clôturés le 22/10)

Les tests Python du calcul à minuit et des changements d'heure passent. Le comportement réel doit encore être confirmé : rafraîchissement des capteurs et du calendrier à minuit, rechargement et redémarrage près d'un déclenchement, absence de doublon et de rattrapage général après un arrêt.

Ces essais historiques ont ensuite été confirmés par l’utilisateur le 22 octobre 2026. Les essais réels ne sont pas couverts par un pourcentage de couverture Python. Voir [la documentation technique](../../docs/day_planner_technique.md) et [la roadmap](../../docs/ROADMAP.md).

## Complément de couverture pour la reprise eedomus v5.16 — 8 novembre 2026

Le correctif `day_planner_v5_16_couverture_100_tests.zip` ne modifie **que les tests**, au nombre de **55 scénarios supplémentaires** répartis dans quatre fichiers :

| Fichier | Périmètre couvert |
| --- | --- |
| `test_eedomus_agenda_extract.py` (nouveau) | 40 tests de décodage, structure JSON, journées, phases, horaires, paramètres internes et entrées invalides. |
| `test_eedomus_import.py` | Registre, identité des box, correspondances, incompatibilités, sécurité des conversions et cas invalides. |
| `test_eedomus_excel.py` | Chaînes particulières et construction des feuilles du classeur. |
| `test_options_flow.py` | Chargement JSON, sélection de box active, prévalidation, confirmation, export et retour arrière. |

**Résultat avant complément : 517 passed, 5 warnings, 92 % (2 990 / 243 manquantes).** Les 90 tests ciblés existants ou nouveaux ont été exécutés en simulation avec succès. Les trois modules extracteur, importeur et générateur Excel ont obtenu **100 % en mesure isolée** ; toutes les lignes auparavant manquantes d’Options Flow ont été exercées dans les tests ciblés. Ces résultats ne prouvent **pas encore** le taux global après fusion dans HA.

**Résultat attendu, à confirmer** : 572 tests réussis et **100 %** sur le périmètre Python mesuré, sans ajuster les exclusions ni introduire un seuil bloquant. Le nombre réel et la couverture seront enregistrés à partir du prochain rapport de la suite complète, non estimés à partir des tests isolés.

```bash
PYTEST_DISABLE_PLUGIN_AUTOLOAD=1 python3 -m pytest \
  -p pytest_asyncio -p pytest_cov scripts/tests/ \
  --cov=custom_components/day_planner --cov-report=term-missing -q
```

Les cinq avertissements du rapport précédent proviennent de dépréciations Home Assistant/backoff et n’invalident pas les tests ; leur évolution doit toutefois être surveillée. Conserver Black, `isort --profile black` et flake8 dans les contrôles habituels.

Lire [qualification_couverture.md](../../docs/qualification_couverture.md) et [reprise_eedomus.md](../../docs/reprise_eedomus.md).


## Résolution géographique L7-01

44 nouveaux cas dans `test_runtime.py` : commune/département, Corse et territoires non couverts, pays et coordonnées invalides, réponses ambiguës/mal formées, erreurs HTTP/réseau/JSON et annulation. `test_init.py` vérifie le raccordement au runtime. Le réseau est simulé ; les essais HA réels restent à faire.


## Reconstruction L7-01 v2

Résolution internationale et cycle de vie dans `test_runtime.py`, entité binaire dans `test_sensor.py`, raccordement dans `test_init.py`. Cas France/Allemagne/Suisse/États-Unis/Belgique/Australie/Canada/Japon/Vatican ; requêtes simulées, ambiguïtés et erreurs explicites. Le capteur et la résolution sont implémentés ; essais HTTP réels et recette HA restent à faire. Le résultat v2 en tête remplace le bilan du prototype FR ci-dessus.


## Correctif L7-01 v3 — traductions

`test_sensor.py` utilise le chargeur natif HA pour vérifier les JSON livrés en français et anglais, le repli anglais, le nom de l’entité via translation_key et les motifs lisibles. La parité des catalogues et la couverture des motifs émis par location.py sont vérifiées. Aucun nouveau module de tests n’est créé.

## Régressions du calendrier frontend — L7-04

Les 15 contrôles JavaScript se lancent avec Node.js 22 ou supérieur.

```bash
node --test scripts/tests/frontend/calendar.test.mjs
```

La suite Python les lance également depuis `test_calendar_frontend` dans `test_calendar.py`. Si Node.js 22+ est absent, ce contrôle est signalé comme ignoré. Les statistiques de couverture Python portent sur `custom_components/day_planner`. La couverture JavaScript n’est pas mesurée. Les assertions portent sur les réponses annuelles, les changements de lieu et de langue, les erreurs et reprises, les repères et détails rendus, la coexistence avec les exceptions et l’échappement HTML. La recette visuelle desktop/mobile et clavier reste à réaliser dans HA.
