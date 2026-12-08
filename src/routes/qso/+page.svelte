<script lang="ts">
	import '#lib/crt.css';
	import { onMount } from 'svelte';
	import { FIELDS, NOISE, SPEEDS, Sim } from '#lib/sim.svelte.js';
	import type { LogField } from '#lib/qso.js';
	import Typer from './Typer.svelte';

	const sim = new Sim();
	onMount(() => sim.init());

	const LABELS: Record<LogField, string> = { call: 'CALL', rst: 'RST', name: 'NAME', qth: 'QTH' };

	let copyEl = $state<HTMLInputElement | null>(null);
	// Put the cursor in the copy line whenever they start sending.
	$effect(() => {
		if (sim.phase === 'on' && sim.turn?.who === 'them') copyEl?.focus({ preventScroll: true });
	});

	let sending = $derived(sim.phase === 'on' && sim.turn?.who === 'me');
	let words = $derived(sim.keyer.text.trim().split(/\s+/).filter(Boolean));

	function onkeydown(e: KeyboardEvent) {
		if (e.metaKey || e.ctrlKey || e.altKey) return;
		if (sending) {
			if (e.code === 'Space') {
				e.preventDefault();
				if (!e.repeat) sim.keyer.down();
			} else if (e.key === 'Backspace') {
				e.preventDefault();
				sim.keyer.backspace();
			} else if (e.key === 'Enter') {
				e.preventDefault();
				sim.done();
			}
			return;
		}
		if (e.key !== 'Enter' || e.target instanceof HTMLButtonElement) return;
		e.preventDefault();
		if (sim.phase === 'on') sim.done();
		else sim.start();
	}

	function onkeyup(e: KeyboardEvent) {
		if (sending && e.code === 'Space') {
			e.preventDefault();
			sim.keyer.up();
		}
	}

	function keyDown(e: PointerEvent) {
		e.preventDefault();
		try {
			(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
		} catch {
			/* not supported */
		}
		sim.keyer.down();
	}

	const mmss = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
</script>

<svelte:head>
	<title>QSO Simulator · Morse Tap</title>
	<meta
		name="description"
		content="Practise a real Morse contact: copy a station by ear, then answer it."
	/>
</svelte:head>

<svelte:document {onkeydown} {onkeyup} />

{#snippet statusBar(mode: 'RX' | 'TX')}
	<div class="crt-rev flex justify-between gap-2 px-2">
		<span>QSO SIM</span>
		<span class="hidden sm:inline">14.060 MHZ</span>
		<span>{mode}</span>
		<span>{sim.setup.wpm} WPM</span>
	</div>
{/snippet}

{#snippet choose<T>(options: readonly T[], value: T, set: (v: T) => void, label: (v: T) => string)}
	<span class="flex flex-wrap gap-x-1">
		{#each options as o (o)}
			<button type="button" class="crt-opt" aria-pressed={o === value} onclick={() => set(o)}>
				{label(o)}
			</button>
		{/each}
	</span>
{/snippet}

{#snippet logTable(highlight: boolean)}
	<div class="overflow-x-auto text-[18px]">
		<div class="crt-rev grid min-w-[460px] grid-cols-[4em_6.5em_3.5em_3.5em_4.5em_1fr] px-1">
			<span>UTC</span><span>CALL</span><span>SENT</span><span>RCVD</span><span>NAME</span><span>
				QTH
			</span>
		</div>
		{#each sim.log.slice(0, 5) as e, i (i)}
			<div
				class="grid min-w-[460px] grid-cols-[4em_6.5em_3.5em_3.5em_4.5em_1fr] px-1 {highlight &&
				i === 0
					? 'crt-hi'
					: i
						? 'crt-dim'
						: ''}"
			>
				<span>{e.utc}</span><span>{e.call}</span><span>{e.sent}</span><span>{e.rcvd}</span><span>
					{e.name}
				</span><span>{e.qth}</span>
			</div>
		{/each}
	</div>
{/snippet}

<main class="mx-auto flex min-h-dvh max-w-[760px] flex-col gap-5 px-8 py-10 sm:px-16 sm:py-14">
	<header class="flex items-baseline justify-between gap-3 text-sm text-muted-foreground">
		<a href="/" class="hover:text-foreground">← Morse Tap</a>
		<span>QSO simulator</span>
	</header>

	<section class="crt flex min-h-[600px] flex-col px-8 py-6 sm:px-12 sm:py-8">
		<div class="relative z-[1] flex flex-1 flex-col">
			{#if sim.phase === 'setup'}
				<!-- Power on: boot text, then station setup. -->
				<div class="crt-dim">
					<Typer
						text={'MORSE TAP QSO SIMULATOR  V1.0\n(C) 1984 OH DIGITAL\n64K RAM OK\n'}
						cps={60}
						cursor={false}
					/>
				</div>
				<hr class="crt-rule" />
				<div class="mt-2">STATION SETUP</div>
				<div class="mt-2 grid grid-cols-[8.5em_1fr] items-baseline gap-y-1.5">
					<label for="s-call" class="crt-dim">YOUR CALL</label>
					<input
						id="s-call"
						class="crt-input max-w-[9em]"
						placeholder="G4ABC"
						maxlength="8"
						autocomplete="off"
						autocapitalize="characters"
						spellcheck="false"
						value={sim.setup.call}
						oninput={(e) =>
							(sim.setup.call = e.currentTarget.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))}
					/>
					<label for="s-name" class="crt-dim">YOUR NAME</label>
					<input
						id="s-name"
						class="crt-input max-w-[9em]"
						placeholder="BEN"
						maxlength="8"
						autocomplete="off"
						autocapitalize="characters"
						spellcheck="false"
						value={sim.setup.name}
						oninput={(e) =>
							(sim.setup.name = e.currentTarget.value.toUpperCase().replace(/[^A-Z]/g, ''))}
					/>
					<label for="s-qth" class="crt-dim">YOUR QTH</label>
					<input
						id="s-qth"
						class="crt-input max-w-[9em]"
						placeholder="LEEDS"
						maxlength="10"
						autocomplete="off"
						autocapitalize="characters"
						spellcheck="false"
						value={sim.setup.qth}
						oninput={(e) =>
							(sim.setup.qth = e.currentTarget.value.toUpperCase().replace(/[^A-Z]/g, ''))}
					/>
					<span class="crt-dim">SPEED</span>
					{@render choose(SPEEDS, sim.setup.wpm, (v) => (sim.setup.wpm = v), String)}
					<span class="crt-dim">BAND NOISE</span>
					{@render choose(
						[0, 1, 2],
						sim.setup.noise,
						(v) => (sim.setup.noise = v),
						(v) => NOISE[v]
					)}
					<span class="crt-dim">PROMPTS</span>
					{@render choose(
						[true, false],
						sim.setup.prompts,
						(v) => (sim.setup.prompts = v),
						(v) => (v ? 'ON' : 'OFF')
					)}
					<span class="crt-dim">ROLE</span>
					<span>ANSWER A CQ</span>
				</div>
				<div class="crt-dim mt-2 text-[17px]">
					SPEED IS WORDS A MINUTE. LETTERS ALWAYS PLAY AT 18. PROMPTS SHOW WHAT TO SEND.
				</div>
				{#if sim.log.length}
					<hr class="crt-rule mt-3" />
					<div class="mb-1">RECENT LOG</div>
					{@render logTable(false)}
				{/if}
				<hr class="crt-rule mt-3" />
				<div class="mt-auto pt-2">
					{#if sim.ready}
						<button type="button" class="crt-btn" onclick={() => sim.start()}>GO ON AIR</button>
						<span class="crt-dim ml-2">OR PRESS ENTER</span> <span class="crt-cursor"></span>
					{:else}
						<span class="crt-dim">ENTER YOUR CALL, NAME AND QTH</span>
						<span class="crt-cursor"></span>
					{/if}
				</div>
			{:else if sim.phase === 'on' && sim.turn?.who === 'them'}
				{@const t = sim.turn}
				<!-- Receive: you only hear it. What you type is your copy. -->
				{@render statusBar('RX')}
				<div class="mt-3 flex items-center justify-between gap-3">
					<span class="crt-dim">
						{sim.turnI === 0 ? 'SOMEONE IS CALLING CQ.' : 'THEY ARE SENDING.'} COPY WHAT YOU HEAR.
					</span>
					<span class={sim.toneOn ? 'crt-rev px-1' : 'crt-dim px-1'} aria-hidden="true">RX</span>
				</div>
				<div class="flex items-center gap-2" aria-hidden="true">
					<span class="crt-dim">SIG</span>
					<span>
						{'▮'.repeat(Number(sim.them?.rst[1] ?? 9))}<span class="crt-dim">
							{'▯'.repeat(9 - Number(sim.them?.rst[1] ?? 9))}
						</span>
					</span>
					<span class="crt-dim">{sim.playing ? 'RECEIVING' : 'LISTENING'}</span>
				</div>
				<hr class="crt-rule" />
				<label for="copy" class="crt-dim">YOUR COPY</label>
				<input
					id="copy"
					bind:this={copyEl}
					class="crt-input text-[24px]"
					autocomplete="off"
					autocapitalize="characters"
					spellcheck="false"
					placeholder="TYPE WHAT YOU HEAR"
					value={sim.copy}
					oninput={(e) => sim.setCopy(e.currentTarget.value)}
				/>
				{#if t.fields.length || sim.fields.call}
					<hr class="crt-rule mt-3" />
					<div class="crt-dim">
						LOG <span class="text-[17px]">· FILLS AS YOU COPY, OR TYPE IT IN</span>
					</div>
					<div class="grid grid-cols-[5em_1fr] items-baseline gap-y-1">
						{#each FIELDS.filter((f) => t.fields.includes(f) || sim.fields[f]) as f (f)}
							<label for="f-{f}" class="crt-dim">{LABELS[f]}</label>
							<input
								id="f-{f}"
								class="crt-input max-w-[9em]"
								autocomplete="off"
								autocapitalize="characters"
								spellcheck="false"
								value={sim.fields[f]}
								oninput={(e) => sim.setField(f, e.currentTarget.value)}
							/>
						{/each}
					</div>
				{/if}
				<div class="mt-auto flex flex-wrap items-center gap-x-4 gap-y-2 pt-4">
					<button type="button" class="crt-btn" onclick={() => sim.again()}>AGN</button>
					<button type="button" class="crt-btn" onclick={() => sim.done()}>DONE ▸</button>
					<span class="crt-dim text-[17px]">AGN ASKS FOR A REPEAT · ENTER WHEN DONE</span>
				</div>
			{:else if sim.phase === 'on' && sim.turn?.who === 'me'}
				{@const t = sim.turn}
				<!-- Send: a checklist of what this turn needs, ticked as you key. -->
				{@render statusBar('TX')}
				<div class="mt-3">YOUR TURN.</div>
				<div class="mt-1 text-[20px]">
					{#each t.checks as c (c.label)}
						{@const ok = c.ok(words)}
						<div class="flex gap-3">
							<span class={ok ? '' : 'crt-dim'}>[{ok ? 'X' : ' '}]</span>
							<span class="w-[7em] flex-none {ok ? '' : 'crt-dim'}">{c.label}</span>
							{#if sim.setup.prompts}
								<span class={ok ? 'crt-hi' : 'crt-dim'}>{c.hint}</span>
							{/if}
						</div>
					{/each}
				</div>
				{#if sim.setup.prompts}
					<div class="crt-dim mt-1 text-[17px]">E.G. {t.suggest}</div>
				{/if}
				<hr class="crt-rule" />
				<div class="crt-dim">SENT</div>
				<div class="min-h-[2.5em] text-[22px] break-words">
					{sim.keyer.text}<span class="crt-cursor"></span>
				</div>
				<div class="mt-auto pt-3">
					<div
						role="button"
						tabindex="-1"
						aria-label="Morse key. Tap for a dot, hold for a dash."
						class="cursor-pointer touch-none border-2 px-3 py-3 text-center select-none {sim.keyer
							.pressing
							? 'border-[var(--amber)] bg-[rgb(255_176_0/0.12)]'
							: 'border-[var(--amber-faint)]'}"
						onpointerdown={keyDown}
						onpointerup={() => sim.keyer.up()}
						onpointercancel={() => sim.keyer.up()}
						oncontextmenu={(e) => e.preventDefault()}
					>
						<div class="crt-dim text-[17px]">HOLD SPACE OR TAP HERE TO KEY</div>
						<div class="min-h-[1.3em] text-[30px] tracking-[0.3em]">
							{sim.keyer.seq.replaceAll('.', '▪').replaceAll('-', '▬')}{#if sim.keyer.pressing}<span
									class="opacity-50"
								>
									{sim.keyer.dashing ? '▬' : '▪'}
								</span>{/if}
							{#if !sim.keyer.seq && !sim.keyer.pressing && sim.keyer.last}
								<span class={sim.keyer.last.ok ? 'crt-hi' : ''}>{sim.keyer.last.text}</span>
							{/if}
						</div>
					</div>
					<div class="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
						<button type="button" class="crt-btn" onclick={() => sim.keyer.backspace()}>⌫</button>
						<button type="button" class="crt-btn" onclick={() => sim.done()}>SEND ▸</button>
						<span class="crt-dim text-[17px]">
							8 DOTS = ERR, RUBS OUT A WORD · {t.over[0]} ENDS YOUR TURN
						</span>
					</div>
				</div>
			{:else if sim.phase === 'log' && sim.result}
				{@const r = sim.result}
				<!-- Logbook and score. -->
				{@render statusBar('RX')}
				<div class="mt-3">QSO COMPLETE. 73.</div>
				<hr class="crt-rule" />
				<div class="mb-1">LOGBOOK</div>
				{@render logTable(true)}
				<hr class="crt-rule" />
				<div class="mb-1">YOUR COPY</div>
				<div class="grid grid-cols-[5em_6em_1fr] gap-y-0.5">
					{#each FIELDS as f (f)}
						{@const ok = r.fields[f] === r.truth[f]}
						<span class="crt-dim">{LABELS[f]}</span>
						<span>{r.fields[f] || '—'}</span>
						<span class={ok ? '' : 'crt-hi'}>{ok ? 'OK' : `✕ WAS ${r.truth[f]}`}</span>
					{/each}
				</div>
				<hr class="crt-rule" />
				<div class="grid grid-cols-[9em_1fr] gap-y-0.5">
					<span class="crt-dim">COPY</span><span>{r.entry.copy}%</span>
					<span class="crt-dim">SENDING</span><span>{r.entry.sending}%</span>
					<span class="crt-dim">TIME ON AIR</span><span>{mmss(r.secs)}</span>
					<span class="crt-dim">REPEATS ASKED</span><span>{r.repeats}</span>
				</div>
				<div class="mt-auto flex flex-wrap items-center gap-x-4 gap-y-2 pt-4">
					<button type="button" class="crt-btn" onclick={() => sim.start()}>NEXT QSO</button>
					<button type="button" class="crt-btn" onclick={() => sim.offAir()}>SETUP</button>
					<span class="crt-dim">ENTER FOR NEXT</span> <span class="crt-cursor"></span>
				</div>
			{/if}
		</div>
	</section>

	{#if sim.phase === 'on'}
		<nav class="flex justify-between text-sm text-muted-foreground">
			<span>Turn {sim.turnI + 1} of {sim.turns.length}</span>
			<button type="button" class="hover:text-foreground" onclick={() => sim.offAir()}>
				Go off air
			</button>
		</nav>
	{/if}
</main>
