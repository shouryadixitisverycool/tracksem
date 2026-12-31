<script lang="ts">
	import type { ProgramGroup } from '$lib/onboarding';
	import ProgramCard from './ProgramCard.svelte';

	type Props = {
		groups: ProgramGroup[];
		currentBranch?: string | null;
		disabled?: boolean;
		onpick: (branch: string) => void;
	};

	let { groups, currentBranch = null, disabled = false, onpick }: Props = $props();
	const uid = $props.id();
</script>

<div class="ob-groups">
	{#each groups as group (group.id)}
		<section class="ob-group" aria-labelledby="{uid}-{group.id}">
			<h2 id="{uid}-{group.id}" class="ob-section-label mono">// {group.title}</h2>
			<ul class="ob-program-grid" role="list">
				{#each group.programs as program (program.branch)}
					<li>
						<ProgramCard {program} current={program.branch === currentBranch} {disabled} {onpick} />
					</li>
				{/each}
			</ul>
		</section>
	{/each}
</div>
