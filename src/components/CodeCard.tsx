import { useMemo, useState } from 'react';
import { Check, Copy, QrCode } from 'lucide-react';
import { renderSVG } from 'uqr';
import { formatCode } from '../domain/family-code';
import { copyText } from '../lib/clipboard';
import { inviteLink } from '../lib/invite';

export function CodeCard({ code, qrOpen = false }: { code: string; qrOpen?: boolean }) {
  const [showQr, setShowQr] = useState(qrOpen);
  const [copied, setCopied] = useState(false);
  const svg = useMemo(() => renderSVG(inviteLink(code), { border: 2 }), [code]);

  const copy = async () => {
    setCopied(await copyText(formatCode(code)));
    setTimeout(() => setCopied(false), 2500);
  };

  return (
    <div className="space-y-3">
      <p className="rounded-2xl bg-stone-100 py-4 text-center font-mono text-2xl font-bold tracking-wide select-all dark:bg-stone-800">
        {formatCode(code)}
      </p>
      {showQr && (
        <div
          role="img"
          aria-label="QR-Code zum Beitreten"
          className="mx-auto max-w-64 overflow-hidden rounded-2xl bg-white"
          dangerouslySetInnerHTML={{ __html: svg }}
        />
      )}
      <div className="flex gap-3">
        <button type="button" onClick={() => void copy()} className="btn-secondary">
          {copied ? <Check /> : <Copy />} {copied ? 'Kopiert' : 'Kopieren'}
        </button>
        <button type="button" onClick={() => setShowQr(!showQr)} aria-expanded={showQr} className="btn-secondary">
          <QrCode /> {showQr ? 'Ausblenden' : 'QR-Code'}
        </button>
      </div>
    </div>
  );
}
