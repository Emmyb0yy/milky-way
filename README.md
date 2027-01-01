# Explore the Milky Way

Fly around our galaxy, find Earth in it, then pull back until the galaxy is one of thousands. One continuous space, from standing on the ground at night to a view 700 million light-years wide.

Everything is made in code: the spiral, the dust, the black hole, the planets and the sound. No 3D models, no images, no audio files.

**Live:** https://emmyb0yy.github.io/milky-way/

**Demo videos:** [landscape](https://emmyb0yy.github.io/milky-way/media/milky-way-x-demo-1920x1080.mp4) (83 s) and [portrait](https://emmyb0yy.github.io/milky-way/media/milky-way-ig-demo-1080x1920.mp4) (74 s), with someone clicking and tapping through the page.

The prompt is in [PROMPT.md](PROMPT.md).

## Run it

```bash
python3 serve.py
```

Then open the address it prints. Any static server works. There is nothing to install for the page.

- **Drag** to turn, **pinch or scroll** to zoom, **tap a name** to go there. Arrow keys, + and - work too
- **Find Earth** takes you home from anywhere
- **Fly:** point to steer, hold to speed up, S to stop. On a phone, drag, and add a second finger to speed up
- **Take the tour:** the 90 second film, with a timeline

## What is known

| On screen | Source |
| --- | --- |
| About 100,000 light-years across, four main arms, a bar | [NASA, Imagine the Universe](https://imagine.gsfc.nasa.gov/science/objects/milkyway1.html) |
| Between 100 and 400 billion stars | [NASA Blueshift](https://asd.gsfc.nasa.gov/blueshift/?p=7791) |
| Where the arms run, and the Sun 8.15 kiloparsecs (about 26,600 light-years) from the middle | [Reid and others 2019](https://arxiv.org/pdf/1910.03357), table 2 |
| The bar: 5 kiloparsecs each way, 28 to 33 degrees from our line of sight | [Wegg and others 2015](https://arxiv.org/abs/1504.01401v1) |
| Sagittarius A*: four million Suns, about 27,000 light-years away | [US National Science Foundation](https://www.nsf.gov/news/we-got-it-astronomers-reveal-first-image-black) |
| The Sun goes around once in about 230 million years | [NASA StarChild](https://starchild.gsfc.nasa.gov/docs/StarChild/questions/question18.html) |
| Andromeda, 2.5 million light-years | [NASA Hubble, Messier 31](https://science.nasa.gov/mission/hubble/science/explore-the-night-sky/hubble-messier-catalog/messier-31/) |
| Triangulum, about 3 million light-years, third-largest in our group | [NASA Hubble, Messier 33](https://science.nasa.gov/mission/hubble/science/explore-the-night-sky/hubble-messier-catalog/messier-33) |
| Whirlpool, 31 million light-years, seen face-on | [NASA Hubble, Messier 51](https://science.nasa.gov/mission/hubble/science/explore-the-night-sky/hubble-messier-catalog/messier-51) |
| Sombrero, 28 million light-years | [NASA Scientific Visualization Studio](https://svs.gsfc.nasa.gov/30855) |
| Magellanic Clouds, about 160,000 and 200,000 light-years | [Wikipedia](https://en.wikipedia.org/wiki/Magellanic_Cloud) |
| Saturn's rings: ice and rock, from dust to pieces the size of a house | [NASA, Saturn facts](https://science.nasa.gov/saturn/facts) |

`node test/story-check.mjs` checks the main distances, a few star positions, the Solar System's date and every trip between two places.

## What is modelled

- **The galaxy from outside.** Nobody has photographed it. The near side follows measured arms. The far side carries them on at the same average pitch. Dust threads, pink gas and all stars beyond the 7,033 real ones are made up to match the pattern.
- **The black hole's gas.** The bending of light is calculated. The gas, its color, its tilt and its brightness are not measurements.
- **The other galaxies.** Place, tilt, size and general shape are real. Fine detail is not.
- **The 9,645 dots.** Real galaxies in real directions. Distance comes from redshift at 70 km/s per megaparsec, which smears groups along our line of sight.
- **Earth.** Coastlines are real. Clouds, city lights and the hills at night are drawn by rule. The night view has no Moon and no city glow.
- **Brightness** is adjusted at every stop, the way an eye or a camera would. The trips are far faster than light.
- **Sound.** Space is silent. The bed, the rumble and the notes are company, not data.

## How it is built

- `js/places.js` where everything is · `js/galaxy.js` the ray-marched galaxies · `js/stars.js` stars and far galaxies · `js/solar.js` planets and Earth · `js/hole.js` the black hole and the ground · `js/world.js` puts the sky together · `js/maths.js` the trip between two places
- `js/story.js` the film · `js/overlay.js` the words · `js/audio.js` the sound · `js/app.js` the page
- `tools/render-video.mjs` records the film frame by frame with headless-gl, `tools/sound.mjs` writes its sound, `tools/demo/` records the page in use, with a pointer or fingers working the real `js/app.js`, `tools/dev/make-data.py` packs the catalogues

## Credits

- Stars: [HYG Database](https://codeberg.org/astronexus/hyg) by David Nash, CC BY-SA 4.0
- Galaxies: [OpenNGC](https://github.com/mattiaverga/OpenNGC) by Mattia Verga, CC BY-SA 4.0
- `js/data.js` is made from those two, so that file is shared under CC BY-SA 4.0
- Coastlines: Natural Earth, public domain, through world-atlas
- [three.js](https://threejs.org), MIT · Schibsted Grotesk, SIL Open Font License
