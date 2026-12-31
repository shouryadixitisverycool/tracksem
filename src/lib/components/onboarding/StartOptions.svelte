<script lang="ts">
	import type { ParsedCurriculumTemplate } from '$lib/curriculumTemplate';
	import { generateId } from '$lib/stores/grades.svelte';
	import TemplatePanel from './TemplatePanel.svelte';
	import RestorePanel from './RestorePanel.svelte';
	import ScratchPanel from './ScratchPanel.svelte';

	export type Hatch = 'template' | 'restore' | 'scratch' | null;

	type Props = {
		open: Hatch;
		busy?: boolean;
		firstRun: boolean;
		scratchLabel: string;
		disabled?: boolean;
		onreviewtemplate: (raw: unknown, parsed: ParsedCurriculumTemplate) => void;
		ondone: () => void | Promise<void>;
	};

	let {
		open = $bindable(),
		busy = $bindable(false),
		firstRun,
		scratchLabel,
		disabled = false,
		onreviewtemplate,
		ondone
	}: Props = $props();

	const uid = $props.id();
	const scratchId = generateId();
	let handoff = $state('');
	let panelEl = $state<HTMLDivElement | null>(null);
	const locked = $derived(disabled || busy);

	export function focusPanel(): void {
		if (!panelEl) return;
		panelEl.scrollIntoView({ block: 'nearest' });
		if (panelEl.contains(document.activeElement)) return;
		const control = panelEl.querySelector<HTMLElement>(
			'input:not([disabled]), textarea:not([disabled]), button:not([disabled])'
		);
		control?.focus({ preventScroll: true });
	}

	export function openPanel(target: Exclude<Hatch, null>): void {
		if (locked) return;
		handoff = '';
		if (open === target) {
			focusPanel();
		} else {
			open = target;
		}
	}

	$effect(() => {
		if (open && panelEl) {
			focusPanel();
		}
	});

	function toggle(kind: Exclude<Hatch, null>): void {
		if (locked) return;
		handoff = '';
		open = open === kind ? null : kind;
	}

	function handleRestoreInstead(text: string): void {
		if (locked) return;
		handoff = text;
		open = 'restore';
	}

	function handleReviewInstead(raw: unknown, parsed: ParsedCurriculumTemplate): void {
		if (locked) return;
		handoff = '';
		open = null;
		onreviewtemplate(raw, parsed);
	}
</script>

<section class="ob-hatches-section" aria-labelledby="{uid}-title">
	<h2 id="{uid}-title" class="ob-section-label mono">// other ways to start</h2>

	<div class="ob-hatches">
		<button
			type="button"
			class={['ob-hatch', open === 'template' && 'open']}
			disabled={locked}
			aria-expanded={open === 'template'}
			aria-controls={open === 'template' ? `${uid}-panel` : undefined}
			onclick={() => toggle('template')}
		>
			<span class="ob-hatch-icon mono" aria-hidden="true">{'{ }'}</span>
			<span class="ob-hatch-title mono">import a curriculum template</span>
			<span class="ob-hatch-sub">GradeVault or tracksem JSON for any college</span>
		</button>

		<button
			type="button"
			class={['ob-hatch', open === 'restore' && 'open']}
			disabled={locked}
			aria-expanded={open === 'restore'}
			aria-controls={open === 'restore' ? `${uid}-panel` : undefined}
			onclick={() => toggle('restore')}
		>
			<span class="ob-hatch-icon mono" aria-hidden="true">↺</span>
			<span class="ob-hatch-title mono">restore a tracksem backup</span>
			<span class="ob-hatch-sub">
				{firstRun
					? 'bring back your exported semesters and grades'
					: 'add exported semesters alongside your current ones'}
			</span>
		</button>

		<button
			type="button"
			class={['ob-hatch', open === 'scratch' && 'open']}
			disabled={locked}
			aria-expanded={open === 'scratch'}
			aria-controls={open === 'scratch' ? `${uid}-panel` : undefined}
			onclick={() => toggle('scratch')}
		>
			<span class="ob-hatch-icon mono" aria-hidden="true">+</span>
			<span class="ob-hatch-title mono">start from scratch</span>
			<span class="ob-hatch-sub">create an empty semester and add courses yourself</span>
		</button>
	</div>

	{#if open}
		<div id="{uid}-panel" class="ob-hatch-panel" bind:this={panelEl}>
			{#if open === 'template'}
				<TemplatePanel
					initialText={handoff}
					disabled={locked}
					onreview={handleReviewInstead}
					onrestoreinstead={handleRestoreInstead}
				/>
			{:else if open === 'restore'}
				<RestorePanel
					initialText={handoff}
					disabled={disabled}
					onbusy={(on) => (busy = on)}
					onrestored={ondone}
					onreviewinstead={handleReviewInstead}
				/>
			{:else}
				<ScratchPanel
					defaultLabel={scratchLabel}
					semesterId={scratchId}
					disabled={disabled}
					onbusy={(on) => (busy = on)}
					{ondone}
				/>
			{/if}
		</div>
	{/if}
</section>
