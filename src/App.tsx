import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { CodeCard } from './components/CodeCard';
import { ListScreen } from './components/ListScreen';
import { Onboarding } from './components/Onboarding';
import { SettingsScreen } from './components/SettingsScreen';
import { ToastProvider, useToast } from './components/Toast';
import { UpdateBanner } from './components/UpdateBanner';
import { loadSession, takeNotice, type Session } from './data/session';
import { setRejectedHandler, trackEarlierWrites } from './data/sync';
import { useFamilyData } from './data/useFamilyData';
import { takeInviteCode } from './lib/invite';
import { useAppHeight } from './lib/useAppHeight';

// Einmal beim Start lesen, nicht bei jedem Rendern.
const inviteCode = takeInviteCode();
const notice = takeNotice();

export default function App() {
  useAppHeight();
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  const [founded, setFounded] = useState(false);

  useEffect(() => {
    loadSession().then(setSession, (err: unknown) => {
      console.error(err);
      setSession(null);
    });
  }, []);

  return (
    <ToastProvider>
      <div className="flex h-full flex-col">
        <div className="min-h-0 flex-1">
          {session === null && (
            <Onboarding
              notice={notice}
              inviteCode={inviteCode}
              onDone={(s, isNew) => {
                setFounded(isNew);
                setSession(s);
              }}
            />
          )}
          {session && <FamilyApp session={session} welcome={founded} onWelcomed={() => setFounded(false)} />}
        </div>
        <UpdateBanner />
      </div>
    </ToastProvider>
  );
}

/** Einstellungen als eigener Verlaufseintrag, damit die Zurück-Taste auf Android zur Liste führt. */
function useSettingsRoute() {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const onPop = () => setOpen(history.state?.settings === true);
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);
  const show = useCallback(() => {
    history.pushState({ settings: true }, '');
    setOpen(true);
  }, []);
  const hide = useCallback(() => history.back(), []);
  return { open, show, hide };
}

function FamilyApp({ session, welcome, onWelcomed }: { session: Session; welcome: boolean; onWelcomed: () => void }) {
  const { data, offline, failed } = useFamilyData(session);
  const settings = useSettingsRoute();
  const toast = useToast();

  useEffect(() => {
    trackEarlierWrites();
    setRejectedHandler(() => toast('Eine Änderung konnte nicht gespeichert werden.'));
    return () => setRejectedHandler(undefined);
  }, [toast]);

  if (failed) {
    return (
      <Centered>
        <p className="text-xl font-semibold">Die Listen können gerade nicht geladen werden.</p>
        <button type="button" onClick={() => location.reload()} className="btn-primary">
          Nochmals versuchen
        </button>
      </Centered>
    );
  }
  if (!data) return <Centered>{offline ? <p>Offline. Die Listen erscheinen, sobald Internet da ist.</p> : <p className="muted">Einen Moment …</p>}</Centered>;

  if (welcome && data.family) {
    return (
      <main className="mx-auto h-full max-w-lg space-y-5 overflow-y-auto p-5 pt-safe pb-safe">
        <h1 className="pt-6 text-3xl font-bold">Familie gegründet</h1>
        <p>Mit diesem Code treten die anderen bei. Am einfachsten scannen sie den QR-Code mit der Kamera.</p>
        <CodeCard code={data.family.code} qrOpen />
        <p className="rounded-2xl bg-amber-100 p-4 text-amber-950 dark:bg-amber-950 dark:text-amber-100">
          <strong>Bewahre den Code auf,</strong> zum Beispiel auf einem Zettel. Er ist der einzige Weg zurück, falls alle ihr Handy
          verlieren. Du findest ihn später in den Einstellungen.
        </p>
        <button type="button" onClick={onWelcomed} className="btn-primary">
          Zur Liste
        </button>
      </main>
    );
  }

  return settings.open ? (
    <SettingsScreen session={session} data={data} onClose={settings.hide} />
  ) : (
    <ListScreen session={session} data={data} offline={offline} onOpenSettings={settings.show} />
  );
}

function Centered({ children }: { children: ReactNode }) {
  return <div className="mx-auto flex h-full max-w-lg flex-col items-center justify-center gap-4 p-6 text-center">{children}</div>;
}
