# Gather Mobile

Application Expo dédiée aux organisateurs : connexion Better Auth, scan QR pour
valider une entrée et liste des invités confirmés/arrivés.

## Démarrer

```bash
cd mobile
bun run start
```

Ouvrez l’application avec Expo Go sur un téléphone ou un simulateur. Le serveur
web et le téléphone doivent pouvoir se joindre sur le réseau. Depuis le compte
organisateur, ouvrez **Paramètres → Connecter l’application mobile**, générez le
QR et scannez-le dans Gather Mobile. Le QR configure l’adresse du serveur ;
connectez-vous ensuite avec l’adresse e-mail et le mot de passe de l’organisateur.

Si l’administration est ouverte sur `localhost`, le téléphone ne pourra pas
joindre l’ordinateur via cette adresse. Ouvrez le site avec l’adresse IP locale
de l’ordinateur, puis générez un nouveau QR.

## Fonctions

- Connexion et session persistée dans Expo SecureStore avec Better Auth.
- Scan des QR personnels et validation serveur anti-doublon.
- Consultation des invités confirmés et des personnes déjà arrivées.

Le scan caméra nécessite l’autorisation caméra au premier lancement. La mise en
production demandera une URL HTTPS publique pour l’API et une build native iOS /
Android.
