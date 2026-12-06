/// <reference types="@sveltejs/kit" />
/// <reference no-default-lib="true"/>
/// <reference lib="esnext" />
/// <reference lib="webworker" />

// Offline support: precache the app on install, serve it cache-first.
import { assets, immutable, prerendered } from '$app/manifest';
import { version } from '$app/env';

const sw = self as unknown as ServiceWorkerGlobalScope;
const CACHE = `morse-tap-${version}`;
// Manifest paths are relative to the base path; resolve them against the app root.
const root = new URL('/', sw.location.href);
const ASSETS = [...immutable, ...assets, ...prerendered, { path: '/' }]
	.map(({ path }) => new URL(path.replace(/^\//, ''), root).pathname)
	.filter((p) => !p.endsWith('/_headers'));

sw.addEventListener('install', (event) => {
	event.waitUntil(
		caches
			.open(CACHE)
			.then((cache) => cache.addAll([...new Set(ASSETS)]))
			.then(() => sw.skipWaiting())
	);
});

sw.addEventListener('activate', (event) => {
	event.waitUntil(
		caches
			.keys()
			.then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
			.then(() => sw.clients.claim())
	);
});

sw.addEventListener('fetch', (event) => {
	const req = event.request;
	if (req.method !== 'GET' || new URL(req.url).origin !== sw.location.origin) return;
	event.respondWith(
		caches.match(req, { ignoreSearch: true, ignoreVary: true }).then(
			(hit) =>
				hit ??
				fetch(req).catch(async () => {
					// Offline navigation to anything else: fall back to the app shell.
					if (req.mode === 'navigate') return (await caches.match('/')) ?? Response.error();
					return Response.error();
				})
		)
	);
});
