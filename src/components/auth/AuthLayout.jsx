// Full-screen card shared by the auth pages; it sets its own color tokens so it stays readable under any theme.
import ElevenLabsLogo from '@/components/silicon/elevenlabs/ElevenLabsLogo';
import Vistas from '@/components/silicon/Vistas';

export function AuthLayout({ icon: Icon, title, subtitle, footer, children }) {
  return (
    <Vistas className="sb-auth-viewport bg-background px-4 py-6 text-foreground">
      <div className="mx-auto my-auto w-full max-w-md shrink-0">
        <div className="mb-8 text-center">
          <div className="mb-4 inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-primary">
            <Icon className="h-7 w-7 text-primary-foreground" aria-hidden="true" />
          </div>
          <h1 className="text-3xl font-bold tracking-tight">{title}</h1>
          {subtitle && <p className="mt-2 text-muted-foreground">{subtitle}</p>}
        </div>
        <div className="rounded-2xl border border-border bg-card p-8 text-card-foreground shadow-sm">{children}</div>
        {footer && <p className="mt-6 text-center text-sm text-muted-foreground">{footer}</p>}
        <p className="mt-8 flex items-center justify-center gap-2.5 text-[10px] uppercase tracking-[0.2em] text-muted-foreground"><span>Voz y agentes</span><ElevenLabsLogo className="sb-el-word" /></p>
      </div>
    </Vistas>
  );
}
