# Pastelly native

Native iPhone- og Android-app for Pastelly, skrevet med Expo og React Native. Appen bruker samme Supabase-prosjekt, innlogging og kalenderdata som nettstedet.

Den eksisterende Capacitor-appen i repoet er fortsatt webappen pakket inn i et native skall. Denne mappen er en egen native app med egne skjermer.

## Kjør

```bash
cd mobile
npm install
npx expo start
```

- Trykk `w` for nettleser
- Skann QR-koden med Expo Go på telefon
- iOS-simulator krever macOS. Android-emulator krever Android Studio.

Nettleser:

```bash
npx expo start --web
```

## Hva som er med

- Innlogging, registrering med 6-sifret kode, og glemt passord
- Opprette kalender eller bli med med invitasjonskode
- Månedskalender, dagvisning, aktiviteter og dagens liste
- Ny aktivitet, redigere og slette
- Profil, medlemmer, invitasjon og utlogging

Google Kalender, Planday, bildeimport, nedtellinger og push ligger fortsatt i webappen.

## Supabase

`mobile/.env` bruker den samme offentlige anon-nøkkelen som nettstedet. Innloggede kall går gjennom RLS.

For e-postlenker tilbake til den native appen, legg disse inn under Authentication → URL Configuration:

- `pastellynative://auth/callback`
- `pastellynative://auth/callback?intent=recovery`

Bekreftelse med 6-sifret kode virker uten den lenken.

Bundle-ID er `no.studiopah.pastelly.native`, slik at appen kan installeres ved siden av Capacitor-appen `no.studiopah.pastelly`.
