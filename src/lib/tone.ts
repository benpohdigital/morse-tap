const FREQ = 620;
const VOL = 0.25;
/** Delay before scheduled playback starts, so the first tone isn't clipped. */
export const LEAD_MS = 50;

/** A 620 Hz side tone: held while keying, or played from a schedule for listening. */
export class Tone {
	muted = false;
	#ac: AudioContext | null = null;
	#osc: OscillatorNode | null = null;
	#gain: GainNode | null = null;
	#playing: OscillatorNode | null = null;
	#hiss: AudioBufferSourceNode | null = null;

	/** Creates or wakes the audio context. Call from a tap or click so browsers allow sound. */
	unlock(): AudioContext | null {
		try {
			const AC =
				window.AudioContext ??
				(window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
			const ac = (this.#ac ??= new AC());
			if (ac.state === 'suspended') void ac.resume();
			return ac;
		} catch {
			return null;
		}
	}

	start() {
		if (this.muted) return;
		const ac = this.unlock();
		if (!ac) return;
		try {
			const osc = ac.createOscillator();
			const gain = ac.createGain();
			osc.type = 'sine';
			osc.frequency.value = FREQ;
			gain.gain.setValueAtTime(0, ac.currentTime);
			gain.gain.linearRampToValueAtTime(VOL, ac.currentTime + 0.01);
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

	/**
	 * Plays tones at the given times (ms, from LEAD_MS from now). Replaces any playback.
	 * `noise` (0 to 1) adds band hiss under the signal, like a real receiver.
	 */
	play(beeps: { at: number; len: number }[], noise = 0) {
		this.cancel();
		if (this.muted || !beeps.length) return;
		const ac = this.unlock();
		if (!ac) return;
		try {
			const osc = ac.createOscillator();
			const gain = ac.createGain();
			osc.type = 'sine';
			osc.frequency.value = FREQ;
			const t0 = ac.currentTime + LEAD_MS / 1000;
			gain.gain.setValueAtTime(0, ac.currentTime);
			let end = t0;
			for (const b of beeps) {
				const s = t0 + b.at / 1000;
				end = s + b.len / 1000;
				// 5 ms ramps stop the tone clicking on and off.
				gain.gain.setValueAtTime(0, s);
				gain.gain.linearRampToValueAtTime(VOL, s + 0.005);
				gain.gain.setValueAtTime(VOL, end - 0.005);
				gain.gain.linearRampToValueAtTime(0, end);
			}
			osc.connect(gain);
			gain.connect(ac.destination);
			osc.start();
			osc.stop(end + 0.05);
			this.#playing = osc;
			if (noise > 0) this.#startHiss(ac, noise, end + 0.3);
		} catch {
			this.#playing = null;
		}
	}

	/** Filtered white noise around the tone's pitch, until `until` (audio-clock seconds). */
	#startHiss(ac: AudioContext, level: number, until: number) {
		const buf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
		const data = buf.getChannelData(0);
		for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
		const src = ac.createBufferSource();
		src.buffer = buf;
		src.loop = true;
		const filter = ac.createBiquadFilter();
		filter.type = 'bandpass';
		filter.frequency.value = FREQ;
		filter.Q.value = 0.8;
		const gain = ac.createGain();
		gain.gain.value = 0.35 * level;
		src.connect(filter);
		filter.connect(gain);
		gain.connect(ac.destination);
		src.start();
		src.stop(until);
		this.#hiss = src;
	}

	/** Stops scheduled playback. */
	cancel() {
		for (const node of [this.#playing, this.#hiss]) {
			try {
				node?.stop();
			} catch {
				/* already stopped */
			}
		}
		this.#playing = null;
		this.#hiss = null;
	}
}
