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
import blockBlast from './assets/arcade/block-blast-2048.jpg';
import wordSearch from './assets/arcade/word-search-offline-puzzle.jpg';
import sudoku from './assets/arcade/sudoku-online.jpg';
import scoopEmpire from './assets/arcade/scoop-empire.jpg';
import mrRacer from './assets/arcade/mr-racer-car-racing.jpg';
import bubbleBoom from './assets/arcade/bubble-boom.jpg';
import original2048 from './assets/arcade/2048.jpg';
import worldguessr from './assets/arcade/worldguessr.jpg';
import vector_parkour_run from './assets/arcade/vector-parkour-run.jpg';
import rooftop_run from './assets/arcade/rooftop-run.jpg';
import golf_orbit from './assets/arcade/golf-orbit.jpg';
import tennis_masters from './assets/arcade/tennis-masters.jpg';
import super_bowling_mania from './assets/arcade/super-bowling-mania.jpg';
import pool_8_ball_mania from './assets/arcade/pool-8-ball-mania.jpg';
import extreme_car_driving_simulator from './assets/arcade/extreme-car-driving-simulator.jpg';
import eggy_car from './assets/arcade/eggy-car.jpg';
import car_crash_test_king from './assets/arcade/car-crash-test-king.jpg';
import snow_rider_3d from './assets/arcade/snow-rider-3d.jpg';
import hazmob_fps_online_shooter from './assets/arcade/hazmob-fps-online-shooter.jpg';
import aod__art_of_defense from './assets/arcade/aod--art-of-defense.jpg';
import epic_battle_simulator_2 from './assets/arcade/epic-battle-simulator-2.jpg';
import english_checkers_online_multiplayer from './assets/arcade/english-checkers-online-multiplayer.jpg';
import domino_online_multiplayer from './assets/arcade/domino-online-multiplayer.jpg';
import ludo_legend from './assets/arcade/ludo-legend.jpg';
import connect_4 from './assets/arcade/connect-4.jpg';
import gin_rummy from './assets/arcade/gin-rummy.jpg';
import nuts_puzzle_sort_by_color from './assets/arcade/nuts-puzzle-sort-by-color.jpg';
import ball_sort_puzzle from './assets/arcade/ball-sort-puzzle.jpg';
import good_sort_master from './assets/arcade/good-sort-master.jpg';
import arrow_puzzle from './assets/arcade/arrow-puzzle.jpg';
import jigpic_solitaire from './assets/arcade/jigpic-solitaire.jpg';
import happy_glass from './assets/arcade/happy-glass.jpg';
import twoPlayerGames from './assets/arcade/2-player-games-mini-games.jpg';
import daily2048 from './assets/arcade/2048-daily.jpg';
import tabwordCover from './assets/arcade/tabword.jpg';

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
  daily?: boolean;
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
    genre: 'board',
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
  {
    slug: 'worldguessr',
    title: 'WorldGuessr',
    developer: 'codergautam',
    genre: 'puzzle',
    mobile: true,
    multiplayer: true,
    description: 'Get dropped somewhere on Earth in Street View and guess where you are. Play solo rounds or race other players in multiplayer.',
    controls: 'Look around and move through the street view, then place your guess on the map. The closer the pin, the more points you score.',
    cover: worldguessr,
  },
  {
    slug: 'vector-parkour-run',
    title: 'Vector',
    developer: 'Nekki',
    genre: 'platformer',
    mobile: true,
    description: 'Escape a city full of guards in this silhouette parkour runner from Nekki. Vault, slide and flip across rooftops in a set of handmade levels.',
    controls: 'Swipe or use the arrow keys to jump, slide and grab ledges. Time your tricks to collect bonus points and stay ahead of the hunter.',
    cover: vector_parkour_run,
  },
  {
    slug: 'rooftop-run',
    title: 'Rooftop Run',
    developer: 'Madhook',
    genre: 'platformer',
    mobile: true,
    description: 'Sprint across city rooftops, leap over gaps and dodge whatever the chase throws at you.',
    controls: 'Swipe or use the arrow keys to jump, slide and switch lanes.',
    cover: rooftop_run,
  },
  {
    slug: 'golf-orbit',
    title: 'Golf Orbit',
    developer: 'TapNation',
    genre: 'sports',
    mobile: true,
    description: 'Hit a golf ball so hard it leaves the planet. Time each swing, chain bounces and spend your winnings on stronger clubs.',
    controls: 'Hold to charge the swing and release at the right moment. Tap again while the ball is in the air to bounce it further.',
    cover: golf_orbit,
  },
  {
    slug: 'tennis-masters',
    title: 'Tennis Masters',
    developer: 'MadPuffers',
    genre: 'sports',
    mobile: true,
    multiplayer: true,
    description: 'Fast arcade tennis with oversized heads, power-ups and silly transformations. Play the computer or a friend on the same screen.',
    controls: 'Move with the arrow keys and swing with the action key shown in the game. On mobile, use the on-screen buttons.',
    cover: tennis_masters,
  },
  {
    slug: 'super-bowling-mania',
    title: 'Super Bowling Mania',
    developer: 'Hammerplay Studios',
    genre: 'sports',
    mobile: true,
    description: 'Bowl against opponents for trophies and unlock new balls and lanes as you climb.',
    controls: 'Drag to aim, then swipe toward the pins. Curve the swipe to add spin.',
    cover: super_bowling_mania,
  },
  {
    slug: 'pool-8-ball-mania',
    title: 'Pool: 8 Ball Mania',
    developer: 'Inlogic Software',
    genre: 'sports',
    mobile: true,
    multiplayer: true,
    description: 'Classic eight-ball pool with clean physics. Play the computer or pass the device to a friend.',
    controls: 'Drag to aim the cue, pull back to set the power and release to shoot.',
    cover: pool_8_ball_mania,
  },
  {
    slug: 'extreme-car-driving-simulator',
    title: 'Extreme Car Driving Simulator',
    developer: 'AxesInMotion',
    genre: 'racing',
    mobile: true,
    description: 'Drive, drift and crash sports cars around an open city with no rules and no timer.',
    controls: 'Use WASD or the arrow keys to drive and Space for the handbrake. On mobile, use the pedals and steering wheel on screen.',
    cover: extreme_car_driving_simulator,
  },
  {
    slug: 'eggy-car',
    title: 'Eggy Car',
    developer: 'Beedo Games',
    genre: 'racing',
    mobile: true,
    description: 'Drive over hills with an egg balanced on the roof. Go too fast and it rolls off; go too slow and you never get anywhere.',
    controls: 'Hold the right arrow or the gas pedal to accelerate and the left arrow or brake to slow down. Keep the egg on the car.',
    cover: eggy_car,
  },
  {
    slug: 'car-crash-test-king',
    title: 'Car Crash Test King',
    developer: '888-Team',
    genre: 'simulation',
    mobile: true,
    description: 'Smash cars into walls, ramps and each other and watch soft-body physics crumple them.',
    controls: 'Use WASD or the arrow keys to drive. Pick a map and a car, then find the biggest crash you can.',
    cover: car_crash_test_king,
  },
  {
    slug: 'snow-rider-3d',
    title: 'Snow Rider 3D',
    developer: 'gamebiz',
    genre: 'arcade',
    mobile: true,
    description: 'Sled down an endless snowy slope, dodge trees and snowmen and grab gifts on the way.',
    controls: 'Use the left and right arrow keys or swipe to steer. Press Space or tap to jump.',
    cover: snow_rider_3d,
  },
  {
    slug: 'hazmob-fps-online-shooter',
    title: 'Hazmob FPS',
    developer: 'Hazmob',
    genre: 'shooter',
    mobile: true,
    multiplayer: true,
    description: 'An online first-person shooter with team modes, many maps and a big arsenal of weapons.',
    controls: 'Move with WASD, aim with the mouse and click to shoot. Follow the in-game controls for reloading, crouching and switching weapons.',
    cover: hazmob_fps_online_shooter,
  },
  {
    slug: 'aod--art-of-defense',
    title: 'AOD: Art of Defense',
    developer: 'Sateda Games',
    genre: 'tower-defense',
    mobile: true,
    description: 'Post-apocalyptic tower defense. Build and upgrade towers, deploy heroes and hold the line against waves of raiders.',
    controls: 'Tap an empty spot to build a tower and tap a tower to upgrade it. Use hero abilities when a wave starts to slip through.',
    cover: aod__art_of_defense,
  },
  {
    slug: 'epic-battle-simulator-2',
    title: 'Epic Battle Simulator 2',
    developer: 'Ermac Alex',
    genre: 'strategy',
    mobile: true,
    description: 'Place your army on the field, press start and watch hundreds of physics-driven soldiers clash.',
    controls: 'Pick units from the bottom bar and place them on your side of the field. Start the battle and see if your formation wins.',
    cover: epic_battle_simulator_2,
  },
  {
    slug: 'english-checkers-online-multiplayer',
    title: 'Checkers Online',
    developer: 'Smartberry',
    genre: 'board',
    mobile: true,
    multiplayer: true,
    description: 'English checkers against the computer or real players online.',
    controls: 'Tap a piece and then the square you want to move to. Jumps are required when available.',
    cover: english_checkers_online_multiplayer,
  },
  {
    slug: 'domino-online-multiplayer',
    title: 'Domino Online',
    developer: 'Smartberry',
    genre: 'board',
    mobile: true,
    multiplayer: true,
    description: 'Play dominoes against the computer or real opponents online.',
    controls: 'Tap a tile in your hand to play it on a matching end of the line.',
    cover: domino_online_multiplayer,
  },
  {
    slug: 'ludo-legend',
    title: 'Ludo Legend',
    developer: 'Inlogic Software',
    genre: 'board',
    mobile: true,
    multiplayer: true,
    description: 'The classic race-to-home board game. Play the computer or friends on one device.',
    controls: 'Tap the dice to roll and then tap the token you want to move. Roll a six to bring a new token out.',
    cover: ludo_legend,
  },
  {
    slug: 'connect-4',
    title: 'Connect 4',
    developer: '27Studio',
    genre: 'board',
    mobile: true,
    multiplayer: true,
    description: 'Drop discs into the grid and line up four before your opponent does. Play the computer or a friend.',
    controls: 'Click or tap a column to drop a disc. Four in a row in any direction wins.',
    cover: connect_4,
  },
  {
    slug: 'gin-rummy',
    title: 'Gin Rummy',
    developer: 'Ironjaw Studios',
    genre: 'card',
    mobile: true,
    description: 'Build sets and runs and knock before your opponent in this classic two-player card game.',
    controls: 'Draw from the deck or the discard pile, then drag a card to discard. Knock when your unmatched cards are low enough.',
    cover: gin_rummy,
  },
  {
    slug: 'nuts-puzzle-sort-by-color',
    title: 'Nuts Puzzle: Sort by Color',
    developer: 'Orange B',
    genre: 'puzzle',
    mobile: true,
    description: 'Move colored nuts between bolts until every bolt holds a single color.',
    controls: 'Tap a bolt to pick up its top nuts, then tap another bolt to drop them there.',
    cover: nuts_puzzle_sort_by_color,
  },
  {
    slug: 'ball-sort-puzzle',
    title: 'Ball Sort Puzzle',
    developer: 'DRA',
    genre: 'puzzle',
    mobile: true,
    description: 'Sort colored balls into tubes so each tube holds one color. Calm, quick and tricky in the later levels.',
    controls: 'Tap a tube to lift its top ball and tap another tube to drop it on a matching color or into an empty tube.',
    cover: ball_sort_puzzle,
  },
  {
    slug: 'good-sort-master',
    title: 'Good Sort Master',
    developer: 'Sergey Tikhonov',
    genre: 'puzzle',
    mobile: true,
    description: 'Clear crowded shelves by grouping three identical items together.',
    controls: 'Drag items between shelves. Three matching items on one shelf disappear.',
    cover: good_sort_master,
  },
  {
    slug: 'arrow-puzzle',
    title: 'Arrow Puzzle',
    developer: 'Green Train',
    genre: 'puzzle',
    mobile: true,
    description: 'Remove every arrow from the board, but an arrow can only leave when nothing blocks its path.',
    controls: 'Tap an arrow to send it off the board in the direction it points. Plan the order so none get stuck.',
    cover: arrow_puzzle,
  },
  {
    slug: 'jigpic-solitaire',
    title: 'Jigpic Solitaire',
    developer: 'DRA',
    genre: 'puzzle',
    mobile: true,
    description: 'A relaxing mix of jigsaw and solitaire: rebuild pictures one block at a time.',
    controls: 'Drag picture pieces to the place where they fit. Finish the picture to clear the level.',
    cover: jigpic_solitaire,
  },
  {
    slug: 'happy-glass',
    title: 'Happy Glass',
    developer: 'Zohu Labs',
    genre: 'puzzle',
    mobile: true,
    description: 'Draw lines that guide water into a glass. Each level has more than one way to solve it.',
    controls: 'Draw with the mouse or your finger. When you lift it, the water starts to flow.',
    cover: happy_glass,
  },
  {
    slug: '2-player-games-mini-games',
    title: '2 Player Mini Games',
    developer: 'VeturGames',
    genre: 'arcade',
    mobile: true,
    multiplayer: true,
    description: 'A box of quick mini games for two players on one screen, from air hockey to tennis.',
    controls: 'Each player uses their side of the screen or their own keys, shown at the start of each mini game.',
    cover: twoPlayerGames,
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

const player2048 = '/arcade/2048/index.html';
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

const dailyGames: ArcadeEntry[] = [
  {
    ...game2048,
    id: 'tabcade/2048-daily',
    slug: '2048-daily',
    path: '/play/2048-daily',
    title: 'Daily 2048',
    daily: true,
    description: 'The same 2048 board for everyone, once a day. Tiles appear in the same order for every player, so scores can be compared. Share yours when the game ends.',
    controls: 'Use the arrow keys or swipe on the board. New Game restarts today’s board from the beginning. A new board arrives at midnight.',
    cover: daily2048,
    sourceUrl: `${player2048}?daily`,
    embedUrl: `${player2048}?daily`,
  },
  {
    id: 'tabcade/tabword',
    slug: 'tabword',
    path: '/play/tabword',
    title: 'Tabword',
    developer: 'Tabcade',
    genre: 'puzzle',
    mobile: true,
    adFree: true,
    daily: true,
    description: 'Guess the five-letter word of the day in six tries. Each guess shows which letters are in the right spot and which are somewhere else in the word.',
    controls: 'Type a word with the keyboard or the on-screen keys and press Enter. Pink means the right letter in the right spot, blue means the letter is in the word but elsewhere. A new word arrives at midnight.',
    cover: tabwordCover,
    sourceUrl: '/arcade/tabword/index.html',
    embedUrl: '/arcade/tabword/index.html',
    provider: 'Tabcade',
    license: { name: 'Word list: ENABLE (public domain)', url: 'https://github.com/dolph/dictionary' },
  },
];

export const arcadeGames = [...dailyGames, ...playgamaGames, freedoomGame, game2048].map((game) => ({
  ...game,
  genreLabel: GENRES[game.genre],
}));

export const arcadeGenres = [...new Set(arcadeGames.map((game) => game.genre))]
  .sort()
  .map((genre) => [genre, GENRES[genre]] as const);

export type ArcadeGame = (typeof arcadeGames)[number];
