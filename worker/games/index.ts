import type { PlayableGameId } from '../../shared/types.ts';
import type { ServerGameCartridge } from './types.ts';
import { cubeCountCartridge } from './g01-cube-count.ts';
import { memoryPokerCartridge } from './g02-memory-poker.ts';
import { removeOneCartridge } from './g03-remove-one.ts';
import { equationPyramidCartridge } from './g04-equation-pyramid.ts';
import { rectangleCountCartridge } from './g05-rectangle-count.ts';
import { goldenAppraiserCartridge } from './g06-golden-appraiser.ts';
import { ultimateQuizCartridge } from './g07-ultimate-quiz.ts';
import { heavy13Cartridge } from './g08-heavy-13.ts';
import { russianRouletteCartridge } from './g09-russian-roulette.ts';
import { wallGoCartridge } from './g10-wall-go.ts';
import { trafficLightCartridge } from './g11-traffic-light.ts';
import { secretCodeCartridge } from './g12-secret-code.ts';
import { fenceLoopCartridge } from './g13-fence-loop.ts';
import { piggyBankCartridge } from './g14-piggy-bank.ts';
import { equationHiLoCartridge } from './g15-equation-hilo.ts';
import { hiddenWordCartridge } from './g16-hidden-word.ts';
import { worldFlagsCartridge } from './g17-world-flags.ts';
import { equationTowerCartridge } from './g18-equation-tower.ts';
import { pointGomokuCartridge } from './g19-point-gomoku.ts';
import { hitStayCartridge } from './g20-hit-stay.ts';
import { gradationCartridge } from './g21-gradation.ts';
import { cardJanggiCartridge } from './g22-card-janggi.ts';
import { colorLinkCartridge } from './g23-color-link.ts';
import { symmetryPuzzleCartridge } from './g24-symmetry-puzzle.ts';

const REGISTRY: Record<PlayableGameId, ServerGameCartridge<any>> = {
  // devilsplan.jaehan.blog games
  rectangle_count: rectangleCountCartridge,
  russian_roulette: russianRouletteCartridge,
  memory_poker: memoryPokerCartridge,
  heavy_13: heavy13Cartridge,
  cube_count: cubeCountCartridge,
  wall_go: wallGoCartridge,
  traffic_light: trafficLightCartridge,
  secret_code: secretCodeCartridge,
  fence_loop: fenceLoopCartridge,
  piggy_bank: piggyBankCartridge,
  equation_hilo: equationHiLoCartridge,
  hidden_word: hiddenWordCartridge,
  world_flags: worldFlagsCartridge,
  equation_tower: equationTowerCartridge,
  point_gomoku: pointGomokuCartridge,
  hit_stay: hitStayCartridge,
  gradation: gradationCartridge,
  card_janggi: cardJanggiCartridge,
  color_link: colorLinkCartridge,
  symmetry_puzzle: symmetryPuzzleCartridge,
  // Devil's Eve retained games
  remove_one: removeOneCartridge,
  equation_pyramid: equationPyramidCartridge,
  golden_appraiser: goldenAppraiserCartridge,
  ultimate_quiz: ultimateQuizCartridge,
};

export function getServerGameCartridge(id: PlayableGameId): ServerGameCartridge<any> {
  return REGISTRY[id] ?? rectangleCountCartridge;
}
