import { subscribeUserChanges } from '$lib/server/events';
import type { RequestHandler } from './$types';

const DEBOUNCE_MS = 300;
const PING_MS = 25_000;

/** GET /api/events → Server-Sent Events; sends `change` when the user's data changes outside this tab */
export const GET: RequestHandler = ({ locals, request }) => {
	const userId = locals.user!.id;
	const encoder = new TextEncoder();
	let cleanup = () => {};

	const stream = new ReadableStream<Uint8Array>({
		start(controller) {
			let closed = false;
			let debounce: ReturnType<typeof setTimeout> | null = null;

			// A timer can fire after the stream closed; throwing there would crash the process
			const send = (text: string) => {
				if (closed) return;
				try {
					controller.enqueue(encoder.encode(text));
				} catch {
					cleanup();
				}
			};

			const closeStream = () => {
				cleanup();
				try {
					controller.close();
				} catch {
					// already closed or cancelled
				}
			};

			const unsubscribe = subscribeUserChanges(
				userId,
				() => {
					if (debounce) clearTimeout(debounce);
					debounce = setTimeout(() => {
						debounce = null;
						send('event: change\ndata: {}\n\n');
					}, DEBOUNCE_MS);
				},
				() => {
					send('event: deleted\ndata: {}\n\n');
					closeStream();
				}
			);
			const ping = setInterval(() => send(': ping\n\n'), PING_MS);

			cleanup = () => {
				if (closed) return;
				closed = true;
				if (debounce) {
					clearTimeout(debounce);
					debounce = null;
				}
				clearInterval(ping);
				request.signal.removeEventListener('abort', closeStream);
				unsubscribe();
			};

			request.signal.addEventListener('abort', closeStream, { once: true });
			send(': connected\n\n');
		},
		cancel() {
			cleanup();
		}
	});

	return new Response(stream, {
		headers: {
			'content-type': 'text/event-stream',
			'cache-control': 'no-store',
			connection: 'keep-alive',
			'x-accel-buffering': 'no'
		}
	});
};
