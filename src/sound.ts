// Synthesized locally: no microphone, speech service or audio downloads.
export class SoundFeedback {
  private context: AudioContext | null = null;
  private lastWarning = -Infinity;
  async enable() {
    this.context = new AudioContext();
    await this.context.resume();
    if (this.context.state !== "running")
      throw new Error("Звук недоступен в этом браузере.");
  }
  signal(kind: "countdown" | "start" | "rep" | "warning" | "finish") {
    const ctx = this.context;
    if (!ctx || ctx.state !== "running") return;
    if (kind === "warning") {
      if (ctx.currentTime - this.lastWarning < 8) return;
      this.lastWarning = ctx.currentTime;
    }
    const notes = {
      countdown: [440],
      start: [660, 880],
      rep: [660],
      warning: [220, 220],
      finish: [660, 440],
    }[kind];
    notes.forEach((hz, i) => {
      const tone = ctx.createOscillator(),
        gain = ctx.createGain();
      const at = ctx.currentTime + i * 0.2;
      tone.frequency.value = hz;
      gain.gain.setValueAtTime(0, at);
      gain.gain.linearRampToValueAtTime(0.08, at + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, at + 0.14);
      tone.connect(gain);
      gain.connect(ctx.destination);
      tone.start(at);
      tone.stop(at + 0.15);
      tone.onended = () => {
        tone.disconnect();
        gain.disconnect();
      };
    });
  }
  close() {
    void this.context?.close().catch(() => {});
    this.context = null;
  }
}
