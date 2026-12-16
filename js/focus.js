// Learning focus. In "speaking" focus (default) no exercise ever asks for typed Russian:
// typing exercises are converted into speaking (speech recognition) or recognition (tap) exercises.
import { state } from './state.js';
import { WORDS } from './content.js';
import { sample, shuffle, norm, stripStress } from './util.js';
import { canListen } from './audio.js';

export const speakingFocus = () => (state.settings.focus || 'speaking') === 'speaking';
const speakOK = () => state.settings.speakExercises !== false;

function distractorsRu(answer, pool, n = 3) {
  const seen = new Set([norm(answer)]);
  const take = list => list.filter(w => w.ru && !seen.has(norm(w.ru)) && (seen.add(norm(w.ru)), true));
  const near = take(shuffle(pool)).slice(0, n);
  if (near.length < n) near.push(...take(shuffle([...WORDS.values()])).slice(0, n - near.length));
  return near.map(w => w.ru);
}
function distractorsEn(answer, pool, n = 3) {
  const seen = new Set([norm(answer)]);
  const take = list => list.filter(w => w.en && !seen.has(norm(w.en)) && (seen.add(norm(w.en)), true));
  const near = take(shuffle(pool)).slice(0, n);
  if (near.length < n) near.push(...take(shuffle([...WORDS.values()])).slice(0, n - near.length));
  return near.map(w => w.en);
}
function tilesFor(answer, pool) {
  const words = stripStress(answer).split(/\s+/);
  const extra = shuffle(pool.flatMap(w => stripStress(w.ru || '').split(/\s+/))).filter(t => t && !words.some(a => norm(a) === norm(t)));
  return [...words, ...[...new Set(extra)].slice(0, 3)];
}

/** Convert one exercise for the current focus. `pool` = [{ru,en}] used for distractors. */
export function adapt(ex, pool = []) {
  if (!speakingFocus()) return ex;
  const useSpeech = speakOK() && canListen();
  switch (ex.type) {
    case 'listen_type': {
      // Hear it → either repeat it aloud, or tap the word you heard.
      if (useSpeech && Math.random() < 0.5) return { ...ex, type: 'speak', text: ex.answer, en: ex.hint?.replace(/^Meaning:\s*/i, '') || '', repeat: true, hint: undefined };
      return { ...ex, type: 'mc', prompt: 'Which word did you hear?', audio: ex.audio, options: [ex.answer, ...distractorsRu(ex.answer, pool)], answer: ex.answer, hint: ex.hint, speakOptions: false };
    }
    case 'translate': {
      if (ex.dir === 'ru-en') return { ...ex, type: 'mc', prompt: 'What does this mean?', big: ex.prompt, audio: ex.prompt, options: [ex.answer, ...distractorsEn(ex.answer, pool)], answer: ex.answer };
      // en → ru: produce it. Say it in Russian (hidden text) when speech is available, otherwise build it from tiles.
      if (useSpeech) return { ...ex, type: 'speak', text: ex.answer, en: ex.prompt, hide: true, accept: ex.accept };
      return { ...ex, type: 'tiles', prompt: `Translate: ${ex.prompt}`, answer: ex.answer, tiles: tilesFor(ex.answer, pool), accept: ex.accept };
    }
    default: return ex;
  }
}
export function adaptAll(exercises, pool = []) { return exercises.map(e => adapt(e, pool)); }

/** Extra pronunciation drills for a lesson: repeat-after-me on a few vocabulary items. */
export function pronunciationDrills(vocab = [], n = 2) {
  if (!speakingFocus() || !speakOK() || !vocab.length) return [];
  return sample(vocab, Math.min(n, vocab.length)).map(v => ({ type: 'speak', text: v.ru, en: v.en, repeat: true }));
}
