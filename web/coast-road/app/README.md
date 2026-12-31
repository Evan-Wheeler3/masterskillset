# Coast Road as an app

[Capacitor](https://capacitorjs.com) 9 wraps the game for iPhone, iPad and Android. It needs Node 24 or newer.

    npm install
    npm run sync      # copies ../game into both apps
    npm run ios       # needs a Mac with Xcode
    npm run android   # needs Android Studio

`game/` must hold the models and pictures first (they are not in Git, see `../README.md`).

- `assets.py` puts `store/icon.png` into every size both apps need.
- `store/` has the store text and the privacy policy. The policy must be online at a web address before release.
- The app identifier is `com.coastroad.game`. Change it in `capacitor.config.json`, the Xcode project and `android/app` before the first upload if it is taken. It can't change later.
- The iPhone project has the motion wording, privacy manifest and export answer filled in. The Android project builds (`gradlew assembleDebug`). The iPhone project has not been built, and neither has run on a device yet.
