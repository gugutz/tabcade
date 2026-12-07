const p = (x, y) => ({ x, y })
const wall = (x, y, angle) => ({ x, y, angle })
export const tables = [
  {
    name: ['The Short Bank', 'Tabela curta'],
    color: '#296c5b',
    coin: p(324, 220),
    spring: p(176, 132),
    walls: [wall(208, 216, 2)]
  },
  {
    name: ['Across the Grain', 'Na diagonal'],
    color: '#396884',
    coin: p(308, 72),
    spring: p(284, 192),
    walls: [wall(200, 144, 1), wall(76, 88, 0)]
  },
  {
    name: ['Side Pocket', 'Bolso lateral'],
    color: '#705376',
    coin: p(92, 52),
    spring: p(164, 176),
    walls: [wall(84, 132, 0), wall(192, 88, 2)]
  },
  {
    name: ['Switchback', 'Zigue-zague'],
    color: '#8a574b',
    coin: p(324, 136),
    spring: p(176, 84),
    walls: [wall(196, 180, 1), wall(304, 212, 0), wall(112, 116, 3)]
  },
  {
    name: ['The Alley', 'O corredor'],
    color: '#506954',
    coin: p(316, 240),
    spring: p(300, 136),
    walls: [wall(184, 224, 2), wall(240, 176, 0), wall(324, 192, 0)]
  },
  {
    name: ['The Vault', 'O cofre'],
    color: '#4f587d',
    coin: p(328, 76),
    spring: p(188, 180),
    walls: [wall(260, 112, 2), wall(324, 152, 0), wall(324, 40, 0)]
  }
]
