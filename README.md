# ScratchCraft 3D - Android app

This folder is a complete Android app that runs ScratchCraft 3D full-screen with touch controls.
`app/src/main/assets/index.html` is the game (Scratch project packaged with the TurboWarp engine).

## Get the APK (free, no Android Studio needed)

1. Make a new **empty** repository on GitHub (e.g. `scratchcraft-3d-android`).
2. Upload everything in this folder to it (on the repo page: "uploading an existing file", drag the
   whole folder contents in, including the hidden `.github` folder - or use `git push`).
3. Open the **Actions** tab. The "Build APK" workflow starts on every push
   (or press "Run workflow"). It takes about 3-5 minutes.
4. Open the finished run, scroll to **Artifacts**, download `ScratchCraft3D-apk`, unzip it.
5. Copy `ScratchCraft3D.apk` to your phone and open it. Android will ask you to allow installing
   from that app (Files / Chrome) the first time - allow it, then install.

The APK is a debug build signed with GitHub's temporary debug key, which is fine for installing
on your own phones. (For the Play Store you'd need a release build signed with your own key.)

## Updating the game

Replace `app/src/main/assets/index.html` with a newer packaged build and push - a new APK is built
automatically. To package an .sb3 yourself: https://packager.turbowarp.org - and paste the
contents of `mobile.js` into Advanced > Custom JS to keep the touch controls.

## Controls on the phone

- Left joystick: walk
- Drag anywhere else: look around
- MINE (hold), PLACE (tap), JUMP (hold)
- FLY toggles creative mode (then JUMP = up, DOWN = down)
- CRAFT crafts from the selected hotbar slot
- Tap the hotbar to pick a block
