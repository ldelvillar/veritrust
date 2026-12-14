import Link from 'next/link';
import WarningIcon from '@/assets/Warning';

export default function Disclaimer({
  showHelp = false,
}: {
  showHelp?: boolean;
}) {
  return (
    <p className="flex items-start gap-2.5 rounded-xl bg-warning-soft px-4 py-3 text-xs leading-relaxed text-warning-ink print:break-inside-avoid">
      <WarningIcon className="mt-px size-4 shrink-0" aria-hidden />
      <span>
        <b className="font-bold">Herramienta orientativa.</b> VeriTrust evalúa
        la credibilidad de la información. No emite diagnósticos ni sustituye la
        consulta con un profesional sanitario.
        {showHelp && (
          <>
            {' '}
            <Link
              href="/app/ayuda"
              className="font-bold whitespace-nowrap underline underline-offset-2 hover:no-underline focus:rounded focus:ring-2 focus:ring-warning/40 focus:outline-none print:hidden"
            >
              Cómo leer este informe →
            </Link>
          </>
        )}
      </span>
    </p>
  );
}
