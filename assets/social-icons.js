(() => {
  // The first path carries the light wash, the second adds ink details.
  const shapes = {
    highlighter:['M4 14 15 3l6 6L10 20z','M4 14l-2 6 6-2M12 6l6 6M13 21h9'],
    book:['M2 5Q7 3 12 6Q17 3 22 5v15q-5-2-10 0-5-2-10 0Z','M12 6v14M5 9l4 1M15 10l4-1'],
    search:['M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0','M15 15l6 6M7 10q0-3 3-3'],
    bulb:['M9 17C9 14 5 14 5 9a7 7 0 1 1 14 0c0 5-4 5-4 8Z','M9 20h6m-4 2h2M12 17v-6l-2-2m2 2 2-2'],
    'shield-alert':['M12 2l9 4q0 12-9 16Q3 18 3 6Z','M12 8v5m0 3v.2'],
    'play-film':['M2 4h20v16H2Z','M10 9v6l5-3ZM5 4v16M19 4v16'],
    expand:['M8 8h8v8H8Z','M3 8V3h5m8 0h5v5M3 16v5h5m8 0h5v-5'],
    pin:['M7 3h10l-1 8 4 4H4l4-4Z','M12 15v7M8 7h8'],
    'check-circle':['M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0','M7 12l3 3 7-7'],
    sparkle:['M10 4Q11 12 19 13Q11 14 10 22Q9 14 2 13Q9 12 10 4Z','M18 2v6m-3-3h6'],
    question:['M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0','M9 9a3 3 0 1 1 5 2q-2 1-2 3m0 3v.1'],
    'arrow-next':['M3 10h10V5l8 7-8 7v-5H3Z',''],
    target:['M21 12a9 9 0 1 1-9-9 9 9 0 0 1 9 9','M16 12a4 4 0 1 1-4-4M12 12 21 3m-3 0v3h3'],
    refresh:['M4 4v6h6ZM20 20v-6h-6Z','M5 9Q12-3 20 8M19 15Q12 27 4 16'],
    compass:['M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0','M17 7l-3 7-7 3 3-7ZM10 10l4 4'],
    'map-pin':['M12 22S4 15 4 10a8 8 0 1 1 16 0q0 5-8 12Z','M15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0'],
    island:['M2 17Q10 4 15 12l7 5Z','M3 20q3-2 6 0t6 0 6 0M11 10V5m-4 2q4-9 8 0'],
    ship:['M2 12h20l-4 6H6ZM6 12V7h11l2 5Z','M10 7V3h4v4M3 21q3-2 6 0t6 0 6 0'],
    bridge:['M5 4h3v16H5ZM16 4h3v16h-3Z','M2 15h20M2 12l3-7m3 0q4 12 8 0m3 0 3 7'],
    pavilion:['M2 10q6-1 10-7 4 6 10 7l-2 2H4Z','M6 12v7m4-7v7m4-7v7m4-7v7M3 20h18'],
    camellia:['M8 7a4 4 0 0 1 8 0q9 0 4 8 0 8-8 4-8 4-8-4-5-8 4-8Z','M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0'],
    tide:['M2 15q3-3 6 0t6 0 8 0v5q-5-3-8 0t-6 0-6 0Z','M7 11V3L4 6m3-3 3 3m7-3v8l-3-3m3 3 3-3'],
    'clock-history':['M3 12a9 9 0 1 0 2-6L3 8','M3 3v5h5m4-1v6l4 2'],
    city:['M3 21V8h7V3h8v9h3v9Z','M10 8v13m4-14v1m0 4v1M6 12v1m0 3v1m11 0v4']
  };
  document.body.insertAdjacentHTML('afterbegin','<svg aria-hidden="true" width="0" height="0" style="position:absolute">'+
    Object.entries(shapes).map(([name,[wash,ink]])=>'<symbol id="ico-'+name+'" viewBox="0 0 24 24"><g stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path fill="var(--ico-fill, #dcf3f6)" d="'+wash+'"/><path fill="none" d="'+ink+'"/></g></symbol>').join('')+'</svg>');
})();