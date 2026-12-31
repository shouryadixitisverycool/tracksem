export type SaveState = 'idle' | 'saving' | 'error';

export type SaveRequest = { path: string; method: string; body?: unknown };

export type SaveFailure = { key: string; request: SaveRequest; message: string };

const RETRY_DELAY_MS = 800;

function isPermanentFailure(status: number): boolean {
    return status >= 400 && status < 500 && status !== 408 && status !== 429;
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Debounced, ordered persistence for optimistic UI edits.
 * Each key (entity + field) keeps only its latest pending value; once its debounce
 * expires the request joins a single FIFO chain, so writes land in the order they
 * were committed and a create always reaches the server before later edits.
 */
export class SaveQueue {
    /** Writes scheduled or in flight */
    pending = $state(0);
    failures = $state<SaveFailure[]>([]);

    #scheduled = new Map<string, { timer: ReturnType<typeof setTimeout>; request: SaveRequest }>();
    #chain: Promise<void> = Promise.resolve();
    #generation = 0;

    get state(): SaveState {
        if (this.failures.length > 0) return 'error';
        return this.pending > 0 ? 'saving' : 'idle';
    }

    enqueue(key: string, request: SaveRequest, delayMs = 300): void {
        const existing = this.#scheduled.get(key);
        if (existing) clearTimeout(existing.timer);
        else this.pending++;
        this.#scheduled.set(key, { request, timer: setTimeout(() => this.#flush(key), delayMs) });
    }

    /** Send every debounced write now and resolve once the chain is empty */
    async idle(): Promise<void> {
        for (const key of [...this.#scheduled.keys()]) this.#flush(key);
        let chain: Promise<void>;
        do {
            chain = this.#chain;
            await chain;
        } while (chain !== this.#chain);
    }

    retry(): void {
        const failures = this.failures;
        this.failures = [];
        for (const failure of failures) this.enqueue(failure.key, failure.request, 0);
    }

    dismiss(): void {
        this.failures = [];
    }

    /** Cancel all scheduled writes, clear failures, and ignore any already in-flight results */
    clear(): void {
        this.#generation++;
        for (const entry of this.#scheduled.values()) clearTimeout(entry.timer);
        this.#scheduled.clear();
        this.pending = 0;
        this.failures = [];
    }

    #flush(key: string): void {
        const entry = this.#scheduled.get(key);
        if (!entry) return;
        clearTimeout(entry.timer);
        this.#scheduled.delete(key);
        const gen = this.#generation;
        this.#chain = this.#chain
            .then(() => this.#send(key, entry.request, gen))
            .finally(() => {
                if (this.#generation === gen) this.pending = Math.max(0, this.pending - 1);
            });
    }

    async #send(key: string, request: SaveRequest, gen: number): Promise<void> {
        let message = 'network error';
        for (let attempt = 0; attempt < 2; attempt++) {
            if (this.#generation !== gen) return;
            if (attempt > 0) await sleep(RETRY_DELAY_MS);
            if (this.#generation !== gen) return;
            try {
                const res = await fetch(request.path, {
                    method: request.method,
                    headers: request.body !== undefined ? { 'Content-Type': 'application/json' } : {},
                    body: request.body !== undefined ? JSON.stringify(request.body) : undefined
                });
                if (this.#generation !== gen) return;
                if (res.ok) {
                    this.failures = this.failures.filter((failure) => failure.key !== key);
                    return;
                }
                const data = (await res.json().catch(() => null)) as { error?: string } | null;
                message = data?.error ?? `server responded ${res.status}`;
                if (isPermanentFailure(res.status)) break;
            } catch {
                if (this.#generation !== gen) return;
                message = 'network error';
            }
        }
        if (this.#generation !== gen) return;
        this.failures = [...this.failures.filter((failure) => failure.key !== key), { key, request, message }];
    }
}
