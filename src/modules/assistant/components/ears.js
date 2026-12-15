// The microphone for the better voice. It listens all the time, but only keeps a
// sentence when someone talks, and hands that one sentence over. Nothing is
// recorded to disk and nothing leaves the laptop.

import { createSegmenter, toInt16Bytes, FRAME, RATE } from "@/modules/assistant/voice-logic";

// A tiny program that runs next to the page and passes the sound along.
const TAP = `
class Tap extends AudioWorkletProcessor {
  process(inputs) {
    const channel = inputs[0][0];
    if (channel) this.port.postMessage(channel.slice(0));
    return true;
  }
}
registerProcessor("tap", Tap);
`;

// onSentence(bytes)  one spoken sentence, as 16-bit sound
// isMuted()          true while Jarvis talks or thinks, so it never hears itself
export async function startEars({ onSentence, isMuted }) {
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true },
  });
  let context;
  try {
    context = new AudioContext({ sampleRate: RATE });
    const url = URL.createObjectURL(new Blob([TAP], { type: "text/javascript" }));
    try {
      await context.audioWorklet.addModule(url);
    } finally {
      URL.revokeObjectURL(url);
    }
    await context.resume();
  } catch (err) {
    stream.getTracks().forEach((t) => t.stop());
    context?.close();
    throw err;
  }

  const source = context.createMediaStreamSource(stream);
  const tap = new AudioWorkletNode(context, "tap", { numberOfInputs: 1, numberOfOutputs: 1 });
  const silent = context.createGain(); // the node needs an exit, but nothing should be played
  silent.gain.value = 0;
  source.connect(tap).connect(silent).connect(context.destination);

  const segmenter = createSegmenter();
  let pending = new Float32Array(FRAME);
  let filled = 0;

  tap.port.onmessage = ({ data }) => {
    for (let i = 0; i < data.length; i++) {
      pending[filled++] = data[i];
      if (filled < FRAME) continue;
      const { utterance } = segmenter.push(pending, { mute: isMuted() });
      pending = new Float32Array(FRAME);
      filled = 0;
      if (utterance) onSentence(toInt16Bytes(utterance));
    }
  };

  return {
    stop() {
      tap.port.onmessage = null;
      source.disconnect();
      stream.getTracks().forEach((t) => t.stop());
      context.close();
    },
  };
}
