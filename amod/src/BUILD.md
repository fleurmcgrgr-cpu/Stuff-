# Building AMOD

The game source is in this folder. `../game.js` is the bundled build that the page and the APK load.

    npm i three@0.170 cannon-es esbuild
    npx esbuild main.js --bundle --minify --format=iife --target=es2020 --outfile=../game.js
