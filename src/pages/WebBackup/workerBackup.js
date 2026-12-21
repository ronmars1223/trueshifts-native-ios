// Supply the selected worker origin from trusted workspace configuration.
// Never use a deep link, notification payload or remembered login URL here.
export function workerBackupUrl(origin, environment = 'production') {
  if (typeof origin !== 'string' || /\s/.test(origin)) return null;
  const base = origin.replace(/\/$/, '');
  if (environment === 'production' && /^https:\/\/subscriber-[a-f0-9]{12}-worker\.apps\.trueshifts\.com$/.test(base))
    return base + '/browser';
  if (environment === 'test' && (base === 'https://ts-test-worker-170444147377.australia-southeast1.run.app' ||
    /^https:\/\/t[a-f0-9]{12}-worker---ts-qa-subscriber-apps-170444147377\.australia-southeast1\.run\.app$/.test(base)))
    return base + '/browser';
  return null;
}
