<script lang="ts">
	import { dropTarget } from './attachments';

	type ChangePayload = {
		text: string;
		fileName: string | null;
		via: 'file' | 'paste' | 'clear';
		tooLarge?: boolean;
		readError?: boolean;
	};

	type Props = {
		id: string;
		label: string;
		placeholder: string;
		maxBytes: number;
		text: string;
		fileName: string | null;
		disabled?: boolean;
		onchange: (next: ChangePayload) => void;
	};

	let {
		id,
		label,
		placeholder,
		maxBytes,
		text,
		fileName,
		disabled = false,
		onchange
	}: Props = $props();

	let dragging = $state(false);
	let readSeq = 0;

	async function handleFile(file: File): Promise<void> {
		if (disabled) return;
		const seq = ++readSeq;
		if (file.size > maxBytes) {
			onchange({ text: '', fileName: file.name, via: 'file', tooLarge: true });
			return;
		}
		try {
			const content = await file.text();
			if (disabled || seq !== readSeq) return;
			onchange({ text: content, fileName: file.name, via: 'file' });
		} catch {
			if (disabled || seq !== readSeq) return;
			onchange({ text: '', fileName: file.name, via: 'file', readError: true });
		}
	}

	function onDropFile(file: File): void {
		void handleFile(file);
	}

	function onDragChange(on: boolean): void {
		dragging = on;
	}

	function handleInputChange(event: Event): void {
		const input = event.currentTarget as HTMLInputElement;
		const file = input.files?.[0];
		input.value = '';
		if (file) void handleFile(file);
	}
</script>

<div
	class={['ob-dropzone', dragging && 'dragging']}
	{@attach dropTarget(onDropFile, onDragChange)}
>
	<div class="ob-file-row">
		<label class="ob-file mono">
			{fileName ? `file: ${fileName}` : label}
			<input
				class="visually-hidden"
				type="file"
				accept="application/json,.json"
				{disabled}
				onchange={handleInputChange}
			/>
		</label>
		{#if text || fileName}
			<button
				type="button"
				class="ob-btn-ghost mono"
				{disabled}
				onclick={() => {
					readSeq++;
					onchange({ text: '', fileName: null, via: 'clear' });
				}}
			>
				clear
			</button>
		{/if}
	</div>

	<div class="ob-field">
		<label class="ob-field-label mono" for={id}>// or paste JSON</label>
		<textarea
			{id}
			class="ob-textarea mono"
			rows="6"
			{placeholder}
			{disabled}
			value={text}
			spellcheck="false"
			autocomplete="off"
			oninput={(e) => {
				readSeq++;
				onchange({ text: e.currentTarget.value, fileName: null, via: 'paste' });
			}}
		></textarea>
	</div>
</div>
