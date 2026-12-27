# Build prompt: explore the Milky Way

Build an interactive 3D web page where anyone can **fly around our galaxy, find Earth in it, and then pull back until the galaxy is one of thousands**. It is one continuous space: the same zoom runs from standing on the ground at night to a view 700 million light-years wide, with no loading screens and no cuts.

## Hard rules

- **Everything procedural.** No 3D models, no textures, no image files, no audio files. Light, dust, planets and sound are all worked out in code. Open catalogues may be used for the positions of real stars, real galaxies and coastlines, packed as plain numbers.
- **three.js (WebGL 2)** with your own GLSL, vendored locally, ES modules, no build step. It runs from a plain static server and loads nothing from outside.
- One coordinate system for everything: light-years, the Sun at 0,0,0, x toward the middle of the galaxy. Keep positions in double precision in JavaScript and send the shaders only distances from the eye, so a doorstep and a galaxy can share one scene.
- One function of time for the guided film. The page and a frame-by-frame video renderer in Node share it.
- Very little text, in plain words, for someone seeing this for the first time. No long dashes.

## Facts (use these, and check them)

- The Milky Way is a barred spiral about 100,000 light-years across, with at least 100 billion stars. The Sun is about 26,600 light-years from the middle.
- Build the arms from measured positions: Reid and others 2019, table 2 (log spirals with a kink, for Norma, Scutum-Centaurus, Sagittarius-Carina, Perseus, Outer, and the short Local arm we sit by). Carry them on around the far side at about ten degrees of pitch, and say that half is a guess.
- The bar is about 5 kiloparsecs each way from the middle, turned about 30 degrees from our line of sight (Wegg and others 2015).
- Sagittarius A*: about 4 million Suns.
- Real stars: everything brighter than magnitude 6.3 plus the nearest ones, from the HYG database. One brightness rule for all: light falls with the square of distance. Then the constellations appear by themselves when you stand on Earth.
- Real galaxies: every galaxy with a redshift in OpenNGC between 12 and 700 million light-years. Distance is speed divided by 70 km/s per megaparsec, after removing our own motion.
- Andromeda 2.5 million light-years, Triangulum about 2.9 million, the Large and Small Magellanic Clouds about 160,000 and 200,000, Whirlpool 31 million, Sombrero 28 million. Give each its real tilt.
- Planets on their real orbits for July 1, 2026. Around then the night side of Earth faces the middle of the galaxy.

Say on the page what is modelled: the far side of the galaxy, dust and gas detail, the black hole's glowing gas, the clouds and lights on Earth, the hills, and brightness that adapts at each stop. Say that nobody has photographed the galaxy from outside.

## How to draw it

- **The galaxies are volumes, not pictures.** In a shader, work out a map seen from above: old stars, young blue stars, dust, pink gas. Wind noise along the spirals so the dust makes threads. Then ray-march light and dust through a thin disc built on that map, with a boxy bar in the middle, and let dust redden what is behind it. The same volume must make the spiral from above, the thin edge with its dark lane, and the band across the night sky from the ground.
- Take small steps near the disc and long ones away from it. Skip the fine noise where there is no dust.
- **The black hole** bends light for real: step each ray through Schwarzschild's equation, with a thick, swirling ring of glowing gas that is brighter on the side coming toward you, and bend the stars behind it too.
- **Earth** from coastline numbers: deserts, forests, ice, clouds, a thin blue rim, a true line between day and night, city lights on the dark side.
- **The night sky** is that same Earth, from the ground: dark hills, a line of trees, stars fading near the horizon.
- Travel between any two places on the smooth zoom path of van Wijk and Nuij: back off, cross over, come in. Measure from whichever end is nearer so it never shakes.

## The page

- Starts on the galaxy, slowly turning. Drag to turn, pinch or scroll to zoom, tap a name to go there.
- **Find Earth** is the main button. A green ring marks home at every size: "You are here", then "The Sun and Earth", then "Earth".
- A row of places from small to large: Night sky, Earth, Saturn, Solar System, Nearest stars, Where we are, Black hole, Milky Way, From the side, Magellanic Clouds, Andromeda, Triangulum, Our group, Whirlpool, Sombrero, Every galaxy.
- "Across this view: 120,000 light-years" always shows how much you are looking at.
- **Fly**: point or drag to steer, hold to speed up. Speed grows with the empty space around you, and the page tells you how fast it is.
- **Take the tour**: the film, with a timeline.
- Works with touch, mouse and keyboard. Trade the sharpness of the dust first when a device is slow.

## The tour (90 seconds, no cuts)

1. The whole galaxy from above. "This is the Milky Way. You live in it."
2. Tip to the edge. "100,000 light-years across, and thin."
3. Dive to the middle, through the crowd of stars, to the black hole.
4. "So where is Earth?" Back out, and a line runs from the middle to a green ring in the disc.
5. Fall to the Sun, past the planets, to Earth in daylight. It turns to night under you.
6. Down to the ground. Look up. "From the ground, our galaxy looks like this."
7. Leave: Earth, planets, stars, the whole galaxy, then across to Andromeda.
8. Pull back until every dot is a galaxy. "9,645 of them. Ours is in the middle."

## Sound

Space is silent, and the page says so. A very quiet low bed, a soft rumble at the black hole, a few faint notes among the galaxies. The one place with real sound is the night on Earth: crickets and a little wind. No swooshes.
