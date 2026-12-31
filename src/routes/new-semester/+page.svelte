<script lang="ts">
	import '$lib/components/onboarding/onboarding.css';
	import { goto, pushState } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { untrack } from 'svelte';
	import type { ParsedCurriculumTemplate } from '$lib/curriculumTemplate';
	import { ONBOARDING_STEPS, programGroups } from '$lib/onboarding';
	import { getGrades } from '$lib/stores/grades.svelte';
	import { OnboardingWizard } from '$lib/components/onboarding/wizard.svelte';
	import OnboardingSteps from '$lib/components/onboarding/OnboardingSteps.svelte';
	import NextSemesterCard from '$lib/components/onboarding/NextSemesterCard.svelte';
	import ProgramGrid from '$lib/components/onboarding/ProgramGrid.svelte';
	import StartOptions, { type Hatch } from '$lib/components/onboarding/StartOptions.svelte';
	import ReviewStep from '$lib/components/onboarding/ReviewStep.svelte';
	import CreateStep from '$lib/components/onboarding/CreateStep.svelte';

	const grades = getGrades();
	const wizard = new OnboardingWizard(
		grades,
		untrack(() => grades.semesters),
		untrack(() => grades.semesters.length === 0)
	);
	const groups = programGroups();
	const currentBranch = untrack(() => grades.activeSemester?.branch ?? null);
	const scratchLabel = wizard.firstRun ? 'Semester 1' : `Semester ${wizard.existing.length + 1}`;
	const userName = $derived((page.data as { user?: { name?: string } | null }).user?.name ?? '');

	const initialMode = page.url.searchParams.get('mode');
	let hatch = $state<Hatch>(
		initialMode === 'template' || initialMode === 'restore' || initialMode === 'scratch'
			? initialMode
			: null
	);

	const step = $derived.by<0 | 1 | 2>(() => {
		if (wizard.draft && wizard.origin === 'review' && wizard.phase === 'creating') return 2;
		if (wizard.draft && page.state.onboardingStep === 1) {
			return wizard.origin === 'review' && wizard.phase === 'error' ? 2 : 1;
		}
		return 0;
	});

	let hatchBusy = $state(false);
	let resolving = $state(false);
	const pageBusy = $derived(wizard.phase === 'creating' || hatchBusy || resolving);

	const stepTitle = $derived.by(() => {
		if (step === 0) {
			if (!wizard.firstRun) return 'add a semester';
			return userName ? `welcome, ${userName}` : 'welcome';
		}
		if (step === 1) return `review ${wizard.draft?.title ?? ''}`;
		return wizard.phase === 'error' ? "couldn't create" : 'creating…';
	});

	let heading = $state<HTMLHeadingElement | null>(null);
	let startOptions = $state<StartOptions | null>(null);
	let lastFocusKey = '0:idle';

	$effect(() => {
		const key = `${step}:${wizard.phase}`;
		untrack(() => {
			if (key === lastFocusKey) return;
			const prevStep = Number(lastFocusKey.split(':')[0]);
			lastFocusKey = key;
			if (step !== prevStep) window.scrollTo({ top: 0 });
			if (step !== prevStep || step === 2) heading?.focus({ preventScroll: true });
		});
	});

	const toReview = () => pushState('', { onboardingStep: 1 });
	const done = () => goto(resolve('/'), { replaceState: true });

	async function guardUncertain(): Promise<boolean> {
		if (!wizard.uncertain) return true;
		resolving = true;
		try {
			const status = await wizard.resolveUncertain();
			if (status === 'committed') {
				await done();
				return false;
			}
			if (status === 'offline') {
				if (wizard.origin === 'review' && page.state.onboardingStep !== 1) toReview();
				return false;
			}
			return true;
		} finally {
			resolving = false;
		}
	}

	function openHatch(target: Exclude<Hatch, null>): void {
		if (pageBusy) return;
		startOptions?.openPanel(target);
	}

	async function pickProgram(branch: string): Promise<void> {
		if (pageBusy) return;
		if (!(await guardUncertain())) return;
		wizard.openCatalog(branch);
		toReview();
	}

	async function reviewTemplate(raw: unknown, parsed: ParsedCurriculumTemplate): Promise<void> {
		if (pageBusy) return;
		if (!(await guardUncertain())) return;
		wizard.openTemplate(raw, parsed);
		hatch = null;
		toReview();
	}

	function back(): void {
		if (pageBusy) return;
		if (page.state.onboardingStep === 1) history.back();
	}

	async function backFromCreate(): Promise<void> {
		if (await wizard.backToReview()) {
			await done();
			return;
		}
		if (wizard.phase === 'idle' && page.state.onboardingStep !== 1) toReview();
	}

	async function create(): Promise<void> {
		if (await wizard.create('review')) {
			await done();
		} else if (page.state.onboardingStep !== 1) {
			// If the user pressed Back while creation was in flight, bring the error screen back instead of hiding it.
			toReview();
		}
	}

	async function quickCreate(): Promise<void> {
		const s = wizard.suggestion;
		if (!s || pageBusy) return;
		hatch = null;
		const retrySameSuggestion =
			wizard.draft?.source === 'catalog' &&
			wizard.draft.branch === s.branch &&
			wizard.currentKey === s.semester &&
			wizard.phase === 'error' &&
			wizard.origin === 'quick';
		if (!retrySameSuggestion) {
			if (!(await guardUncertain())) return;
			wizard.openCatalog(s.branch, s.semester);
		}
		if (await wizard.create('quick')) await done();
	}

	async function quickReview(): Promise<void> {
		const s = wizard.suggestion;
		if (!s || pageBusy) return;
		if (!(await guardUncertain())) return;
		wizard.openCatalog(s.branch, s.semester);
		toReview();
	}

	async function signOut(): Promise<void> {
		await grades.settle();
		await fetch(resolve('/api/auth/logout'), { method: 'POST' }).catch(() => null);
		window.location.assign(resolve('/auth'));
	}
</script>

<div class="onboarding-page">
	<header class="ob-header">
		<div class="ob-header-inner">
			<div class="ob-brand mono">
				<span class="ob-brand-icon" aria-hidden="true">&gt;_</span>
				<span class="ob-brand-title">tracksem</span>
				<span class="ob-brand-sep" aria-hidden="true">/</span>
				<span class="ob-brand-sub">{wizard.firstRun ? 'setup' : 'new semester'}</span>
			</div>

			{#if wizard.firstRun}
				<button type="button" class="ob-header-action mono" onclick={signOut}>sign out</button>
			{:else}
				<a href={resolve('/')} class="ob-header-action mono">← dashboard</a>
			{/if}
		</div>
	</header>

	<main class="ob-main" id="main">
		<OnboardingSteps {step} labels={ONBOARDING_STEPS} />
		<h1 class="ob-title" tabindex="-1" bind:this={heading}>{stepTitle}</h1>

		{#if step === 0}
			<div class="ob-intro">
				{#if wizard.firstRun}
					<p class="ob-subcopy">
						pick your programme — every semester and course comes pre-filled with credits and, where we have them, evaluation breakdowns. you can untick anything next.
					</p>
					<p class="ob-quick-hatches mono">
						<span>already use tracksem?</span>
						<button type="button" class="ob-link mono" disabled={pageBusy} onclick={() => openHatch('restore')}>
							restore a backup
						</button>
						<span aria-hidden="true">·</span>
						<span>other college?</span>
						<button type="button" class="ob-link mono" disabled={pageBusy} onclick={() => openHatch('template')}>
							import a template
						</button>
						<span aria-hidden="true">·</span>
						<button type="button" class="ob-link mono" disabled={pageBusy} onclick={() => openHatch('scratch')}>
							start from scratch
						</button>
					</p>
				{:else}
					<p class="ob-subcopy">
						pick a programme to add one or more semesters, or use the options below to import a template, restore a backup, or start from scratch.
					</p>
				{/if}
			</div>

			{#if !wizard.firstRun && wizard.suggestion}
				<NextSemesterCard
					suggestion={wizard.suggestion}
					busy={wizard.phase === 'creating' && wizard.origin === 'quick'}
					disabled={pageBusy}
					error={wizard.phase === 'error' && wizard.origin === 'quick' ? wizard.error : null}
					uncertain={wizard.phase === 'error' && wizard.origin === 'quick' && wizard.uncertain}
					partialCommit={wizard.phase === 'error' && wizard.origin === 'quick' && wizard.partialCommit}
					oncreate={quickCreate}
					onreview={quickReview}
				/>
			{/if}

			<ProgramGrid {groups} {currentBranch} disabled={pageBusy} onpick={pickProgram} />

			<StartOptions
				bind:this={startOptions}
				bind:open={hatch}
				bind:busy={hatchBusy}
				firstRun={wizard.firstRun}
				{scratchLabel}
				disabled={wizard.phase === 'creating'}
				onreviewtemplate={reviewTemplate}
				ondone={done}
			/>
		{:else if step === 1}
			<ReviewStep {wizard} oncreate={create} onback={back} />
		{:else}
			<CreateStep {wizard} onretry={create} onback={backFromCreate} />
		{/if}
	</main>
</div>
