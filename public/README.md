# Assets publics — ETORF

Ce dossier contient les fichiers statiques servis directement par Next.js.

## Fichiers requis

| Fichier | Usage | Statut |
|---|---|---|
| `logo_etorf.png` | Logo principal (header, OG image, favicon Apple) | ⏳ **à uploader** |
| `logo_etorf.jpg` | Logo alternatif (fallback, partages) | ⏳ **à uploader** |
| `favicon.ico` | Icône navigateur (16×16 / 32×32 / 48×48) | ⏳ **à uploader** |

## Procédure d'upload

Depuis GitHub mobile ou web :
1. Ouvrir ce dossier `public/`
2. **Add file** → **Upload files**
3. Sélectionner les 3 fichiers depuis ton smartphone
4. **Commit changes** (message : `chore: add brand assets`)

## Spécifications recommandées

- **`logo_etorf.png`** : 1024×1024 px minimum, fond transparent, format PNG
- **`logo_etorf.jpg`** : 1200×630 px (ratio Open Graph), fond uni si possible
- **`favicon.ico`** : 32×32 px minimum (ou fournir un `favicon.png` 512×512)

## Utilisation dans le code

Le layout racine (`src/app/layout.tsx`) référence déjà ces fichiers :

- **OG image** : `/logo_etorf.png`
- **Icône Apple** : `/logo_etorf.png`
- **Favicon** : `/favicon.ico`

Une fois les fichiers uploadés, ils seront automatiquement servis sur :
