# 💬 Bavard

Un seul chat web global, sans inscription (style tlk.io).
C'est 100 % statique, donc hébergeable gratuitement sur **GitHub Pages**.

## Comment ça marche

GitHub Pages ne sert que des fichiers statiques, il ne peut pas faire tourner un serveur de chat.
Les messages passent donc par des **relais publics Nostr** (WebSocket) :

- temps réel, et les 200 derniers messages sont rechargés à l'arrivée
- présence "en ligne" + "est en train d'écrire…"
- identité anonyme générée dans le navigateur (localStorage)
- commande `/nick nouveau-pseudo`

⚠️ Les messages sont publics : n'importe qui peut lire les relais.

## Mise en ligne sur GitHub Pages

1. Crée un repo sur GitHub (ex. `bavard`) et pousse ce dossier dessus, sur la branche `main`.
2. Sur GitHub : **Settings → Pages → Source : GitHub Actions**.
3. Le workflow `.github/workflows/pages.yml` déploie automatiquement à chaque push.
4. Le chat est en ligne sur `https://<ton-user>.github.io/bavard/`.

## Tester en local

```
python -m http.server 8080
```
puis ouvre http://localhost:8080
