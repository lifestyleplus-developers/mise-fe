# Deployment

| Store               | App          | Package                          | EAS profile  | Goes to          |
| :------------------ | :----------- | :------------------------------- | :----------- | :--------------- |
| App Store Connect   | Mise Preview | `com.lifestyleplus.mise.preview` | `preview`    | TestFlight       |
| Google Play Console | Mise         | `com.lifestyleplus.mise`         | `production` | Internal testing |

Build numbers go up automatically. Change `version` in `app.json` only when you want a new version number.

## One-time setup

```bash
npm i -g eas-cli
eas login
```

**Android only.** EAS needs a Google key to upload to Play. Use `oth-files/mise-6b473-508d6f5feba6.json` (`mise-prod@mise-6b473.iam.gserviceaccount.com`).

1. In Play Console, go to **Users and permissions** and invite `mise-prod@mise-6b473.iam.gserviceaccount.com`. Give it access to the Mise app with permission to release to testing tracks.
2. Run `eas credentials -p android`, then choose **production** → **Google Service Account** → **Set up a Google Service Account Key for Play Store Submissions**. Pick the existing `mise-prod` key. It is already stored in EAS for push notifications, so you don't upload it again.

## Before every release

Commit your changes and run the checks:

```bash
pnpm do
```

## iOS → TestFlight

```bash
eas build -p ios --profile preview --auto-submit
```

1. Wait for Apple to process the build (about 5–15 minutes).
2. In App Store Connect, open **Mise Preview → TestFlight** and add the build to your tester group. Answer the export compliance question if it asks.

## Android → Play internal testing

```bash
eas build -p android --profile production --auto-submit
```

1. The build is uploaded to **Internal testing** as a draft release.
2. In Play Console, open **Mise → Test and release → Internal testing**, open the draft release and click **Review release** → **Start rollout**.

Play only accepts draft releases while it lists the app as a **Draft app**. When it stops doing so, change `releaseStatus` in `eas.json` from `"draft"` to `"completed"`. Releases then go live without step 2.

## Notes

- The server address (`EXPO_PUBLIC_API_BASE_URL`) is set in each profile's `env` in `eas.json`. Never put a secret there.
- Track builds and submissions at https://expo.dev → project → **Builds** / **Submissions**.
