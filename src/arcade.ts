import type { ImageMetadata } from 'astro';
import { GENRES } from './content.config';
import moto from './assets/arcade/moto-x3m.jpg';
import mahjong from './assets/arcade/mahjong-classic.jpg';
import solitaire from './assets/arcade/solitaire-the-collection.jpg';
import basket from './assets/arcade/basket-random.jpg';
import descent from './assets/arcade/deadly-descent.jpg';
import freedoom from './assets/arcade/freedoom.jpg';
import basketball from './assets/arcade/basketball-stars.jpg';
import geometry from './assets/arcade/geometry-arrow-2.jpg';
import chess from './assets/arcade/chess-online-playing.jpg';
import cake from './assets/arcade/piece-of-cake-merge--bake.jpg';
import soccer from './assets/arcade/soccer-random.jpg';
import blockBlast from './assets/arcade/block-blast-2048.jpg';
import wordSearch from './assets/arcade/word-search-offline-puzzle.jpg';
import sudoku from './assets/arcade/sudoku-online.jpg';
import towerDefense from './assets/arcade/tower-defense.jpg';
import scoopEmpire from './assets/arcade/scoop-empire.jpg';
import mrRacer from './assets/arcade/mr-racer-car-racing.jpg';
import bubbleBoom from './assets/arcade/bubble-boom.jpg';
import original2048 from './assets/arcade/2048.jpg';

const playgama = 'https://playgama.com';
const clid = import.meta.env.PUBLIC_PLAYGAMA_CLID?.trim();

interface GameDetails {
  slug: string;
  title: string;
  developer: string;
  genre: keyof typeof GENRES;
  mobile: boolean;
  multiplayer?: boolean;
  adFree?: boolean;
  playerRedirectOrigin?: string;
  description: string;
  controls: string;
  cover: ImageMetadata;
}

// The Playgama Partners catalog supplies the embeds and cover art for these titles.
const catalog: GameDetails[] = [
  {
    slug: 'moto-x3m',
    title: 'Moto X3M',
    developer: 'MadPuffers',
    genre: 'racing',
    mobile: true,
    description: 'Race a dirt bike through obstacle courses. Keep your balance over jumps and shave seconds off your best time.',
    controls: 'Use the arrow keys to accelerate, brake and tilt the bike. On a phone, use the on-screen controls.',
    cover: moto,
  },
  {
    slug: 'basket-random',
    title: 'Basket Random',
    developer: 'RHM Interactive',
    genre: 'sports',
    mobile: true,
    multiplayer: true,
    description: 'Play a basketball match where the court and the players can change after every point. Play the computer or a friend on the same screen.',
    controls: 'Player one presses W and player two presses the up arrow to jump and shoot. On mobile, tap the on-screen buttons.',
    cover: basket,
  },
  {
    slug: 'mahjong-classic',
    title: 'Mahjong Classic',
    developer: 'Igrunka Games',
    genre: 'puzzle',
    mobile: true,
    description: 'Clear the board by matching pairs of tiles. Open up the layers and plan ahead so your next pair is always within reach.',
    controls: 'Click or tap two matching tiles with an open side and nothing stacked on top of them.',
    cover: mahjong,
  },
  {
    slug: 'deadly-descent',
    title: 'Deadly Descent',
    developer: 'Andrey Melnikov',
    genre: 'racing',
    mobile: true,
    description: 'Take a car down a steep obstacle course and see how far you can get before the track wrecks your ride.',
    controls: 'Follow the driving controls shown in the game. Try a slower run to learn where the track drops and the obstacles begin.',
    cover: descent,
  },
  {
    slug: 'solitaire-the-collection',
    title: 'Solitaire The Collection',
    developer: 'DarkPlay',
    genre: 'card',
    mobile: true,
    description: 'Play Klondike, Spider, FreeCell and other solitaire variants. Pick up an unfinished game or try a daily challenge.',
    controls: 'Drag cards with a mouse or finger. Tap a card once to move it when the game offers a legal move.',
    cover: solitaire,
  },
  {
    slug: 'geometry-arrow-2',
    title: 'Geometry Arrow 2',
    developer: 'faraonovvit',
    genre: 'arcade',
    mobile: true,
    description: 'Pilot an arrow and a wheel through narrow caves. Learn when to change direction to reach the portal.',
    controls: 'Press Space, click or touch the screen to steer. Use Escape to leave a level.',
    cover: geometry,
  },
  {
    slug: 'chess-online-playing',
    title: 'Chess Online Playing',
    developer: 'MIKMOK',
    genre: 'strategy',
    mobile: true,
    multiplayer: true,
    description: 'Play chess against the computer, invite a friend or find an opponent online.',
    controls: 'Select a piece and then its destination. Choose your opponent and game mode from the main menu.',
    cover: chess,
  },
  {
    slug: 'piece-of-cake-merge--bake',
    title: 'Piece of Cake: Merge & Bake',
    developer: 'Happy Games Studio',
    genre: 'simulation',
    mobile: true,
    description: 'Combine ingredients, fill orders and use the proceeds to restore a countryside café.',
    controls: 'Drag matching items together on the kitchen board. Follow the orders and repair tasks shown in the game.',
    cover: cake,
  },
  {
    slug: 'basketball-stars',
    title: 'Basketball Stars',
    developer: 'MadPuffers',
    genre: 'sports',
    mobile: true,
    multiplayer: true,
    description: 'Play arcade basketball in quick matches or tournaments. Take on the computer or share a screen with a friend.',
    controls: 'Choose a mode to see the movement, shot and block controls for each player.',
    cover: basketball,
  },
  {
    slug: 'block-blast-2048',
    title: 'Block Blast 2048',
    developer: 'Dmitry FTD',
    genre: 'puzzle',
    mobile: true,
    description: 'Merge neighboring number blocks to make room on the board and chase a higher score.',
    controls: 'Tap or click adjacent blocks with the same number to merge them.',
    cover: blockBlast,
  },
  {
    slug: 'soccer-random',
    title: 'Soccer Random',
    developer: 'RHM Interactive',
    genre: 'sports',
    mobile: true,
    multiplayer: true,
    description: 'Play one-button soccer with changing pitches and unpredictable physics. Play solo or challenge a friend on the same screen.',
    controls: 'Press W for player one and the up arrow for player two. On a touch screen, use the player buttons.',
    cover: soccer,
  },
  {
    slug: 'word-search-offline-puzzle',
    title: 'Word Search: Offline Puzzle',
    developer: 'Alexander Denisov',
    genre: 'puzzle',
    mobile: true,
    description: 'Find hidden words in a grid where paths can bend around corners. The puzzles support Portuguese as well as English.',
    controls: 'Drag across connected letters with a mouse or finger, then release to submit the word.',
    cover: wordSearch,
  },
  {
    slug: 'sudoku-online',
    title: 'Sudoku Online',
    developer: 'Smartberry',
    genre: 'puzzle',
    mobile: true,
    description: 'Solve classic Sudoku grids and try variants when you want new rules. Choose a difficulty before you start.',
    controls: 'Select a cell and enter a number. Use pencil marks to track candidates before committing to an answer.',
    cover: sudoku,
  },
  {
    slug: 'tower-defense',
    title: 'Tower Defense',
    developer: 'Inlogic Software s.r.o.',
    genre: 'tower-defense',
    mobile: true,
    description: 'Build and upgrade towers to stop waves of monsters before they reach the kingdom. Mix tower types and save your spells for tough waves.',
    controls: 'Click or tap an open spot to build a tower. Select an existing tower to upgrade it or use the spell controls to help hold the line.',
    cover: towerDefense,
  },
  {
    slug: 'scoop-empire',
    title: 'Scoop Empire',
    developer: 'Loop Kind',
    genre: 'simulation',
    mobile: true,
    description: 'Run an ice cream shop, serve customers and hire staff to help expand your business. The menus support Portuguese and English.',
    controls: 'Use WASD or the arrow keys to move. On a touch screen, drag to guide your character around the shop.',
    cover: scoopEmpire,
  },
  {
    slug: 'mr-racer-car-racing',
    title: 'MR RACER – Car Racing',
    developer: 'ChennaiGames',
    genre: 'racing',
    mobile: true,
    playerRedirectOrigin: 'https://mrracer.online',
    description: 'Weave through traffic in career races, timed challenges or an endless drive. Upgrade your cars as you progress.',
    controls: 'Use WASD or the arrow keys to steer, accelerate and brake. On a phone, follow the in-game driving controls.',
    cover: mrRacer,
  },
  {
    slug: 'bubble-boom',
    title: 'Bubble Boom',
    developer: 'Mnogoigrovka',
    genre: 'puzzle',
    mobile: true,
    description: 'Pop clusters of bubbles before they reach the bottom of the screen. Bank shots off the walls to reach awkward corners.',
    controls: 'Aim with your mouse or finger and shoot at matching bubbles. A group of three or more of the same color pops.',
    cover: bubbleBoom,
  },
];

interface ArcadeEntry extends GameDetails {
  id: string;
  path: string;
  sourceUrl: string;
  embedUrl: string;
  provider: 'Playgama' | 'doom-web' | 'Tabcade';
  sourceCodeUrl?: string;
  license?: { name: string; url: string };
}

const playgamaGames: ArcadeEntry[] = catalog.map((game) => {
  const embed = new URL(`/export/game/${game.slug}`, playgama);
  if (clid) embed.searchParams.set('clid', clid);

  return {
    ...game,
    id: `playgama/${game.slug}`,
    path: `/play/${game.slug}`,
    sourceUrl: `${playgama}/game/${game.slug}`,
    embedUrl: embed.href,
    provider: 'Playgama',
  };
});

const freedoomPlayer = 'https://danborden1.github.io/doom-web/';
const freedoomGame: ArcadeEntry = {
  id: 'freedoom/phase-1',
  slug: 'freedoom',
  path: '/play/freedoom',
  title: 'Freedoom: Phase 1',
  developer: 'The Freedoom project',
  genre: 'shooter',
  mobile: true,
  adFree: true,
  description: 'Explore a full retro first-person shooter campaign with open-source levels, art and sound. This browser build uses Chocolate Doom.',
  controls: 'After loading, choose Tap to Start and then New Game. Use the arrow keys to move and turn, Ctrl to fire and Space to open doors. Touch controls are available below the game.',
  cover: freedoom,
  sourceUrl: freedoomPlayer,
  embedUrl: freedoomPlayer,
  provider: 'doom-web',
  sourceCodeUrl: 'https://github.com/danborden1/doom-web',
  license: { name: 'Freedoom license', url: '/licenses/freedoom.txt' },
};

const player2048 = '/arcade/2048/';
const game2048: ArcadeEntry = {
  id: 'gabrielecirulli/2048',
  slug: '2048',
  path: '/play/2048',
  title: '2048',
  developer: 'Gabriele Cirulli',
  genre: 'puzzle',
  mobile: true,
  adFree: true,
  description: 'Slide numbered tiles and merge matching pairs to reach 2048. This is Gabriele Cirulli’s original game.',
  controls: 'Use the arrow keys or swipe on the board to move all tiles. Matching tiles merge when they collide.',
  cover: original2048,
  sourceUrl: player2048,
  embedUrl: player2048,
  provider: 'Tabcade',
  sourceCodeUrl: 'https://github.com/gabrielecirulli/2048/tree/478b6ec346e3787f589e4af751378d06ded4cbbc',
  license: { name: 'MIT license', url: '/licenses/2048.txt' },
};

export const arcadeGames = [...playgamaGames, freedoomGame, game2048].map((game) => ({
  ...game,
  genreLabel: GENRES[game.genre],
}));

export const arcadeGenres = [...new Set(arcadeGames.map((game) => game.genre))]
  .sort()
  .map((genre) => [genre, GENRES[genre]] as const);

export type ArcadeGame = (typeof arcadeGames)[number];
