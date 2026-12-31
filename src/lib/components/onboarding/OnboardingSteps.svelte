<script lang="ts">
	type Props = {
		step: 0 | 1 | 2;
		labels: readonly string[];
	};

	let { step, labels }: Props = $props();
</script>

<ol class="ob-steps mono" aria-label="setup progress">
	{#each labels as label, i (label)}
		<li
			class={['ob-step', i < step && 'done', i === step && 'current']}
			aria-current={i === step ? 'step' : undefined}
		>
			<span class="ob-step-num" aria-hidden="true">{i < step ? '✓' : i + 1}</span>
			<span class="ob-step-label">{label}</span>
			{#if i < step}
				<span class="visually-hidden"> (done)</span>
			{:else if i === step}
				<span class="visually-hidden"> (current)</span>
			{/if}
		</li>
	{/each}
</ol>
