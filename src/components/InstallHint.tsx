import { isInstalled, isIos } from '../lib/platform';

export function InstallHint() {
  if (isInstalled) return null;
  const steps = isIos
    ? ['Diese Seite in Safari öffnen', 'Auf «Teilen» tippen (Viereck mit Pfeil nach oben)', '«Zum Home-Bildschirm» wählen']
    : ['Diese Seite in Chrome öffnen', 'Oben rechts auf das Menü ⋮ tippen', '«Zum Startbildschirm hinzufügen» oder «App installieren» wählen'];
  return (
    <section className="rounded-2xl bg-white p-5 shadow-sm dark:bg-stone-900">
      <h2 className="text-lg font-semibold">So kommt die App aufs Handy</h2>
      <ol className="mt-2 list-decimal space-y-1 pl-5 text-stone-700 dark:text-stone-300">
        {steps.map((s) => (
          <li key={s}>{s}</li>
        ))}
      </ol>
    </section>
  );
}
