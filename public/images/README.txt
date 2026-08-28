YOUR PHOTOS GO HERE
===================

Drop your exported JPG/PNG/WebP files into this folder, then add one
line per photo to YOUR_PHOTOS at the top of src/data/photos.ts:

  { src: '/images/misty-morning.jpg', genre: 'Sky & Light', year: '2024' },

Vite serves this folder at the site root, so '/images/misty-morning.jpg'
is the correct reference. Only `src` is required — genre, year, light
and fmt are optional.

Suggested sizes:
  - long side ~1400px for the detail view
  - a ~360px copy for the ring keeps 100+ cards smooth — point the
    optional `thumb` field at it:

  {
    src: '/images/misty-morning.jpg',
    thumb: '/images/misty-morning-sm.jpg',
    genre: 'Sky & Light',
    year: '2024',
  },

    (omit `thumb` and the full file is used everywhere — fine for
    smaller archives)
