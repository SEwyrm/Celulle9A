// Niveaux, lettres et énigmes.
// # mur · . sol · P départ · E sortie · M elle · L armoire · T lit · C coffre · K bougie
// F fusible · B pile · N lettre · H horloge · D dessin · S sang
export const LEVELS = [
  {
    name: 'Le rez-de-chaussée', walls: 'paper1', lower: 'plank', ceil: 'plaster',
    lamp: 0xff6a50, fog: 0x0e0304, speed: 3.15,
    lock: { type: 'fuses' },
    goal: 'Le courant est coupé. Trouve 2 fusibles.',
    writings: ['ne fais pas de bruit', 'elle compte'],
    notes: [
      'Courses :\npain, lait,\ndes piles, des allumettes.\n\nRappeler le serrurier\npour la cave.',
      'Michel,\nle compteur a encore sauté.\nLes fusibles de rechange sont\nquelque part en bas.\nLucie joue avec, je lui ai\npourtant dit non.\n\nH.',
      'Lucie,\non ne joue plus à cache-cache\naprès huit heures.\n\nMaman ne trouve pas ça drôle.',
    ],
    grid: [
      '#########',
      '#P..K..L#',
      '#N#.#.#.#',
      '#F..#..C#',
      '###.#.###',
      '#L.S.M.B#',
      '#.#.###.#',
      '#T.NS..F#',
      '####E####',
    ],
  },
  {
    name: "L'étage", walls: 'paper2', lower: 'dark', ceil: 'plaster',
    lamp: 0xd85a48, fog: 0x0c0204, speed: 3.4,
    lock: { type: 'code', code: '2140' },
    goal: 'La porte a un cadenas à 4 chiffres.',
    writings: ['je te vois', 'cherche encore'],
    notes: [
      "Le cadenas de l'escalier :\nl'heure de l'horloge.\nCelle du soir.\n\nComme ça je ne risque pas\nde l'oublier.",
      "12 novembre.\nJ'ai compté jusqu'à cent.\nJ'ai regardé partout.\nL'horloge a sonné et je me suis\nassise. Je n'aurais pas dû\nm'asseoir.\n\nDepuis je ne la remonte plus.",
      "Hélène,\nje dors chez mon frère.\nLes coups dans le mur,\nc'est la tuyauterie.\nArrête d'ouvrir les armoires\nla nuit.\n\nMichel",
    ],
    grid: [
      '###########',
      '#P..S..T.L#',
      '#.###.###.#',
      '#N..#..K..#',
      '###.#.#.#.#',
      '#L..M.#..H#',
      '#.#.###.###',
      '#B.S..T..C#',
      '#.#.###.#.#',
      '#N..#..SNL#',
      '#####E#####',
    ],
  },
  {
    name: 'Le grenier', walls: 'brick', lower: null, ceil: 'plank',
    lamp: 0xff4030, fog: 0x130202, speed: 3.65,
    lock: { type: 'code', code: '8253' },
    goal: 'Dernière porte. Un code à 4 chiffres.',
    writings: ['trouvée ?', 'un deux trois', 'reste cachée'],
    notes: [
      "Maman,\nle code c'est mes dessins.\nIl y a un numéro dans le coin,\nça dit l'ordre.\nAprès tu comptes.\n\nLulu",
      "Je ne suis plus sûre\nqu'elle soit sortie de la maison.\n\nSi quelqu'un lit ça,\nne la laissez pas vous prendre\npour elle.",
    ],
    grid: [
      '###########',
      '#P.S.C..LD#',
      '#.###.###.#',
      '#..D#..S.N#',
      '#.#.#.###.#',
      '#L..M..T..#',
      '###.###.#.#',
      '#B.S..#..D#',
      '#.#.#.###.#',
      '#D..SN.L.K#',
      '#####E#####',
    ],
  },
];

// Dessins d'enfant du grenier : [ordre, nombre à compter, motif]
export const DRAWINGS = [[1, 8, 'candles'], [2, 2, 'cats'], [3, 5, 'stars'], [4, 3, 'balloons']];

export const ENDING = "Dehors, le jour se lève.\nDerrière la fenêtre du grenier, une femme compte encore, le front contre la vitre.\nÀ côté d'elle, une petite main se pose sur le carreau.";

export function drawChild([order, n, kind]) {
  const c = document.createElement('canvas');
  c.width = 640; c.height = 480;
  const g = c.getContext('2d');
  g.fillStyle = '#e8e0cc'; g.fillRect(0, 0, 640, 480);
  g.lineCap = g.lineJoin = 'round';
  let s = order * 97;
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const line = (pts, color, w = 5) => {
    for (let k = 0; k < 2; k++) {
      g.strokeStyle = color; g.lineWidth = w * (k ? 0.5 : 1); g.globalAlpha = k ? 0.6 : 0.85;
      g.beginPath();
      pts.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](x + rnd() * 6 - 3, y + rnd() * 6 - 3));
      g.stroke();
    }
    g.globalAlpha = 1;
  };
  const ring = (x, y, rx, ry, color, w) => line(Array.from({ length: 19 }, (_, i) => [x + Math.cos(i / 18 * 6.4) * rx, y + Math.sin(i / 18 * 6.4) * ry]), color, w);
  if (kind === 'candles') {
    line([[90, 300], [550, 300], [550, 410], [90, 410], [90, 300]], '#8a3b2a', 7);
    line([[90, 340], [160, 370], [230, 340], [300, 370], [370, 340], [440, 370], [550, 340]], '#c2567a');
    for (let i = 0; i < n; i++) { const x = 130 + i * 54; line([[x, 298], [x, 230]], '#2f5f9e', 9); ring(x, 208, 8, 16, '#d8891f', 5); }
  } else if (kind === 'cats') {
    for (let i = 0; i < n; i++) {
      const x = 180 + i * 280;
      ring(x, 300, 70, 90, '#2b2b2b'); ring(x, 175, 55, 48, '#2b2b2b');
      line([[x - 48, 150], [x - 40, 100], [x - 15, 130]], '#2b2b2b'); line([[x + 48, 150], [x + 40, 100], [x + 15, 130]], '#2b2b2b');
      ring(x - 20, 170, 6, 6, '#2f7a3a'); ring(x + 20, 170, 6, 6, '#2f7a3a');
      line([[x + 65, 330], [x + 115, 300], [x + 105, 240]], '#2b2b2b');
    }
  } else if (kind === 'stars') {
    [[130, 130], [320, 90], [500, 150], [210, 250], [430, 290]].slice(0, n).forEach(([x, y]) =>
      line(Array.from({ length: 6 }, (_, i) => [x + Math.sin(i * 2.513) * 42, y - Math.cos(i * 2.513) * 42]), '#c99a1c', 6));
    line([[0, 400], [200, 385], [420, 410], [640, 390]], '#3b7a4a', 8);
  } else {
    for (let i = 0; i < n; i++) {
      const x = 170 + i * 150, y = 150 + (i % 2) * 50;
      ring(x, y, 55, 70, ['#b0302a', '#2f5f9e', '#7a3f8f'][i], 8);
      line([[x, y + 72], [320, 400]], '#444', 3);
    }
    ring(320, 415, 18, 18, '#444'); line([[320, 433], [320, 462]], '#444');
  }
  g.fillStyle = '#333'; g.font = '52px "Caveat", cursive';
  ring(575, 55, 32, 32, '#333', 3); g.fillText(String(order), 565, 72);
  return c;
}
