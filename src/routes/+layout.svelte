<script lang="ts">
	import "./layout.css";
	import { provideGrades } from "$lib/stores/grades.svelte";
	import { theme } from "$lib/stores/theme.svelte";
	import { onMount, untrack } from "svelte";
	import { base, resolve } from "$app/paths";
	import UndoToast from "$lib/components/UndoToast.svelte";

	let { children, data } = $props();

	// The sign-in page renders without grades (and without a signed-in user)
	const signedIn = $derived(data.user !== null);

	// Seed SSR and hydration from the same snapshot. Keep this store across navigation
	// so new layout data cannot overwrite optimistic edits or pending saves.
	const grades = provideGrades(untrack(() => data.grades));

	let bypassBeforeUnload = false;

	function handleAccountDeleted() {
		bypassBeforeUnload = true;
		grades.clearPendingForSignOut();
	}

	onMount(() => {
		const stopTheme = theme.init();
		window.addEventListener("tracksem:account-deleted", handleAccountDeleted);
		return () => {
			stopTheme();
			window.removeEventListener("tracksem:account-deleted", handleAccountDeleted);
		};
	});

	// Refetch when an agent changes data, or sign out if the account is deleted.
	$effect(() => {
		if (!signedIn) return;
		const events = new EventSource(`${base}/api/events`);
		let retry: ReturnType<typeof setTimeout> | null = null;
		let lastErrorCheck = 0;

		const redirectDeleted = () => {
			if (retry) clearTimeout(retry);
			handleAccountDeleted();
			events.close();
			window.dispatchEvent(new CustomEvent("tracksem:account-deleted"));
			window.location.assign(resolve("/auth"));
		};

		events.addEventListener("change", () => {
			grades.refresh();
			if (!grades.hasPendingWrites) return;
			if (retry) clearTimeout(retry);
			retry = setTimeout(() => {
				retry = null;
				grades.refresh();
			}, 1500);
		});
		events.addEventListener("deleted", redirectDeleted);
		events.addEventListener("error", () => {
			// If a focused tab missed the `deleted` event and reconnect fails with 401,
			// probe the session even when local edits are pending so we don't strand the tab.
			const now = Date.now();
			if (document.visibilityState !== "visible" || now - lastErrorCheck < 5000) return;
			lastErrorCheck = now;
			fetch(`${base}/api/semesters`, { cache: "no-store" })
				.then((res) => {
					if (res.status === 401) redirectDeleted();
				})
				.catch(() => {});
		});
		return () => {
			if (retry) clearTimeout(retry);
			events.close();
		};
	});

	function handleBeforeUnload(event: BeforeUnloadEvent) {
		if (bypassBeforeUnload || !grades.hasPendingWrites) return;
		event.preventDefault();
		event.returnValue = "";
	}

	function handleVisibilityChange() {
		if (signedIn && document.visibilityState === "visible") grades.refresh();
	}
</script>

<svelte:window onbeforeunload={handleBeforeUnload} />
<svelte:document onvisibilitychange={handleVisibilityChange} />

<svelte:head>
	<title>tracksem — {grades.activeSemester?.label ?? 'grades'}</title>
	<meta
		name="description"
		content="Track your semester course grades and projections"
	/>
</svelte:head>

{@render children()}
{#if signedIn}
	<UndoToast />
{/if}
