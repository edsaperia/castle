// The page's way out for its sound (src/sounds/speaker.ts).
import { afterEach, expect, it, vi } from 'vitest';
import { createSpeaker } from '../src/sounds/speaker';

afterEach(() => vi.unstubAllGlobals());

it('is opened by a tap and not before, and asks an iPhone to be heard in silent mode too', () => {
  const session = { type: 'auto' };
  const resume = vi.fn();
  vi.stubGlobal('navigator', { audioSession: session });
  vi.stubGlobal('document', { addEventListener() {}, hidden: false });
  vi.stubGlobal('AudioContext', class { resume = resume; });
  const speaker = createSpeaker();
  expect([speaker.context, session.type]).toEqual([undefined, 'auto']);
  speaker.wake();
  expect([session.type, resume.mock.calls.length]).toEqual(['playback', 1]);
  // And every later tap wakes it again, as after a call.
  speaker.wake();
  expect(resume).toHaveBeenCalledTimes(2);
});
