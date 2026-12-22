# duo.

Application web mobile-first de **18 jeux à deux** (sur place ou **en ligne avec un code à 3 chiffres**), sans pub et directement compatible **GitHub Pages**.

## Nouveautés principales

- **Petit Bac avec révélation bouton par bouton** : à la fin de chaque manche, toutes les réponses démarrent **cachées** (`••••••`) avec un bouton **👁️ Révéler** sur chacune (synchronisé en direct en ligne, sans spoiler du badge *Même mot*), plus **👁️ Tout révéler** et vote `10 pts / 5 pts / 0 pt`.
- **Base de données massive & pioche anti-répétition (`data.js` + `DeckMgr`)** :
  - **Qui de nous ?** : **240** questions
  - **Vrai ou Bluff** : **155** anecdotes
  - **Chrono Mots** : **136** thèmes
  - **Tu Préfères ?** : **126** dilemmes
  - **Onde** : **117** paires
  - **Bomb'Mots** : **120** thèmes
  - **Synchro** : **95** thèmes
  - **Mime** : **157** mimes
  - **Tête-à-Tête** : **245+** mots
  - **Petit Bac** : **22** catégories sélectionnables
  - **Dessine & Devine** : **134** mots • **Quiz Duo** : **105** questions • **Mot Mystère** : **547** mots de 5 lettres
- **6 nouveaux jeux (`games.js`, local & en ligne)** : **Puissance 4**, **Dessine & Devine** (canvas en direct), **Bataille Navale** (express 6×6), **Quiz Duo**, **Mot Mystère** (Wordle/Sutom AZERTY) et **Memory Duel**.
- **Mode unique mélangé** : fini les sélecteurs *Piquant / Couple / Chill / Drôle / Absurde*.
- **28+ gages par défaut** : roue lisible de 12 parts, *Mélanger*, *Tirage rapide* et synchro en ligne.
- **Mode en ligne 2 joueurs (code à 3 chiffres)** : sans serveur sur GitHub Pages via MQTT over WebSockets TLS (`wss://broker.emqx.io:8084/mqtt` / `wss://broker.hivemq.com:8884/mqtt`) + lien d'invitation `?room=427`.

## Les 18 jeux

1. **Petit Bac** (En ligne & Pass & Play)
2. **Mime** (En ligne & Pass & Play)
3. **Chrono Mots** (En ligne & Pass & Play — Oral & Écrit)
4. **Puissance 4** (En ligne & Pass & Play)
5. **Dessine & Devine** (En ligne & Pass & Play — Canvas temps réel)
6. **Bataille Navale** (En ligne & Pass & Play — Grille 6×6)
7. **Quiz Duo** (En ligne & Pass & Play)
8. **Mot Mystère** (En ligne & Pass & Play — 5 lettres AZERTY)
9. **Memory Duel** (En ligne & Pass & Play)
10. **Onde** (En ligne & Pass & Play)
11. **Bomb'Mots** (En ligne & Pass & Play)
12. **Tu Préfères ?** (En ligne & 180°)
13. **Tête-à-Tête** (En ligne & Pass & Play)
14. **Vrai ou Bluff** (En ligne & Pass & Play)
15. **Synchro** (En ligne & Pass & Play)
16. **Morpion Infini** (En ligne & Pass & Play)
17. **Qui de nous ?** (En ligne & 180°)
18. **Duel Flash** (Sur place 180°)

## Activer GitHub Pages

1. Ouvre le dépôt sur GitHub → **Settings** → **Pages**.
2. Sous **Build and deployment**, choisis **Deploy from a branch**.
3. Sélectionne la branche **`main`** et le dossier **`/ (root)`**, puis clique sur **Save**.
4. Ton jeu est accessible sur `https://lloydman3-art.github.io/Duo./` !