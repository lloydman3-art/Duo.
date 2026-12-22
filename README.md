# duo.

Application web mobile-first de **12 jeux à deux** (sur place ou **en ligne avec un code à 3 chiffres**), sans pub et directement compatible **GitHub Pages**.

## Nouveautés principales

- **Chrono Mots** (local & en ligne) : pendule d'échecs sur une lettre + un thème ! Chacun a son propre chrono (`20s / 30s / 45s / 60s`), disponible en **Mode Oral** (pour jouer en appel ou face à face) et **Mode Écrit** (vérification de la lettre & anti-doublon).
- **Mode unique mélangé** : fini les sélecteurs *Piquant / Couple / Chill / Drôle / Absurde*. Chaque jeu mélange directement toutes ses cartes.
- **Petit Bac** (local & en ligne) : tirage de lettre animé, catégories personnalisables, bouton `STOP !`, et **révision des réponses avec vote en direct `10 pts` / `5 pts` / `0 pt`** (+ pré-remplissage auto en 1 clic).
- **Mime** (local & en ligne) : 92 mimes variés à faire deviner sans parler (en face-à-face ou en visio). En ligne, le mot secret reste caché pour le devineur.
- **28 gages par défaut** : roue lisible de 12 parts avec bouton *Mélanger*, *Tirage rapide* sur tout le pool, restauration des gages par défaut et synchronisation en ligne.
- **Mode en ligne 2 joueurs (code à 3 chiffres)** : fonctionne **sans serveur** directement sur GitHub Pages grâce à MQTT over WebSockets TLS (`wss://broker.emqx.io:8084/mqtt` avec secours automatique `wss://broker.hivemq.com:8884/mqtt`), plus un lien d'invitation automatique (`?room=427`).

## Les 12 jeux

1. **Petit Bac** (En ligne & Pass & Play)
2. **Mime** (En ligne & Pass & Play)
3. **Chrono Mots** (En ligne & Pass & Play)
4. **Onde** (En ligne & Pass & Play)
5. **Bomb'Mots** (En ligne & Pass & Play)
6. **Tu Préfères ?** (En ligne & 180°)
7. **Tête-à-Tête** (En ligne & Pass & Play)
8. **Vrai ou Bluff** (En ligne & Pass & Play)
9. **Synchro** (En ligne & Pass & Play)
10. **Morpion Infini** (En ligne & Pass & Play)
11. **Qui de nous ?** (En ligne & 180°)
12. **Duel Flash** (Sur place 180°)

## Activer GitHub Pages

1. Ouvre le dépôt sur GitHub → **Settings** → **Pages**.
2. Sous **Build and deployment**, choisis **Deploy from a branch**.
3. Sélectionne la branche **`main`** et le dossier **`/ (root)`**, puis clique sur **Save**.
4. Ton jeu sera accessible sur `https://lloydman3-art.github.io/Duo./` !