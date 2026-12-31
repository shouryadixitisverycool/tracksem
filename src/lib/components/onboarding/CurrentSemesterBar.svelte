<script lang="ts">
	import type { OnboardingWizard } from './wizard.svelte';

	type Props = {
		wizard: OnboardingWizard;
	};

	let { wizard }: Props = $props();
	const uid = $props.id();
	const draft = $derived(wizard.draft!);
</script>

<section class="ob-current" aria-label="current semester">
	<div class="ob-current-row">
		<label class="ob-current-label mono" for="{uid}-sem">which semester are you in now?</label>
		<select
			id="{uid}-sem"
			class="ob-select mono"
			value={wizard.activeKey ?? ''}
			onchange={(e) => wizard.setCurrent(e.currentTarget.value)}
		>
			{#if wizard.activeKey === null}
				<option value="" disabled>none selected</option>
			{/if}
			{#each draft.semesters as sem (sem.key)}
				<option value={sem.key}>
					{sem.name}{sem.existing ? ' (already added)' : ''}
				</option>
			{/each}
		</select>
	</div>

	<fieldset class="ob-segmented">
		<legend class="visually-hidden">semesters to create</legend>
		<label class={['ob-seg', wizard.range === 'upto' && 'active']}>
			<input
				class="visually-hidden"
				type="radio"
				name="{uid}-range"
				value="upto"
				checked={wizard.range === 'upto'}
				onchange={() => wizard.setRange('upto')}
			/>
			<span class="mono">this + earlier</span>
		</label>
		<label class={['ob-seg', wizard.range === 'only' && 'active']}>
			<input
				class="visually-hidden"
				type="radio"
				name="{uid}-range"
				value="only"
				checked={wizard.range === 'only'}
				onchange={() => wizard.setRange('only')}
			/>
			<span class="mono">just this one</span>
		</label>
	</fieldset>

	<p class="ob-current-hint">
		{#if wizard.range === 'custom'}
			custom selection — pick below
		{:else if wizard.range === 'upto'}
			becomes your active semester; earlier ones keep your history for CGPA
		{:else}
			only this semester will be created and set as active
		{/if}
	</p>
</section>
