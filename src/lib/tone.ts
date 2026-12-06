/** A 620 Hz side tone that plays while the key is held. */
export class Tone {
	muted = false;
	#ac: AudioContext | null = null;
	#osc: OscillatorNode | null = null;
	#gain: GainNode | null = null;

	start() {
		if (this.muted) return;
		try {
			const AC =
				window.AudioContext ??
				(window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
			const ac = (this.#ac ??= new AC());
			if (ac.state === 'suspended') void ac.resume();
			const osc = ac.createOscillator();
			const gain = ac.createGain();
			osc.type = 'sine';
			osc.frequency.value = 620;
			gain.gain.setValueAtTime(0, ac.currentTime);
			gain.gain.linearRampToValueAtTime(0.25, ac.currentTime + 0.01);
			osc.connect(gain);
			gain.connect(ac.destination);
			osc.start();
			this.#osc = osc;
			this.#gain = gain;
		} catch {
			this.#osc = null;
		}
	}

	stop() {
		const ac = this.#ac;
		const osc = this.#osc;
		const gain = this.#gain;
		if (!ac || !osc || !gain) return;
		try {
			const t = ac.currentTime;
			gain.gain.cancelScheduledValues(t);
			gain.gain.setValueAtTime(gain.gain.value, t);
			gain.gain.linearRampToValueAtTime(0, t + 0.02);
			osc.stop(t + 0.03);
		} catch {
			/* ignore */
		}
		this.#osc = null;
	}
}
