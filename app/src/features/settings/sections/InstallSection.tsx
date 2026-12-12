import { Check, Download, EllipsisVertical, HardDrive, Maximize2, SquarePlus, WifiOff } from 'lucide-react'
import { useEffect, useState, type ReactNode } from 'react'
import { Button } from '@/ui/Button'
import { Card } from '@/ui/Card'
import { IconTile } from '@/ui/IconTile'
import { Screen } from '@/ui/Screen'
import { StatusPill } from '@/ui/StatusPill'
import { toast } from '@/ui/toast'
import { Groups } from '../components/Group'
import { promptInstall, useInstallState } from '../install/installPrompt'

/** True once a service worker controls the page, which is when the app opens without a connection. */
function useOfflineReady(): boolean | undefined {
  // Without service workers the answer is known at once; otherwise it is looked up.
  const [ready, setReady] = useState<boolean | undefined>(() => ('serviceWorker' in navigator ? undefined : false))
  useEffect(() => {
    if (!('serviceWorker' in navigator)) return
    let cancelled = false
    void navigator.serviceWorker.getRegistration().then(
      (registration) => {
        if (!cancelled) setReady(Boolean(registration?.active))
      },
      () => {
        if (!cancelled) setReady(false)
      },
    )
    return () => {
      cancelled = true
    }
  }, [])
  return ready
}

const BENEFITS: { icon: ReactNode; title: string; body: string }[] = [
  { icon: <Maximize2 />, title: 'Full screen', body: 'Opens from the home screen in its own window, without the address bar.' },
  { icon: <WifiOff />, title: 'Works offline', body: 'The app is kept on the device and starts without a connection.' },
  { icon: <HardDrive />, title: 'Storage that stays', body: 'Installed, SOMA asks the browser to keep its data even when the device runs low on space.' },
]

/** `/settings/install`: how to put SOMA on the home screen, with the browser's own prompt when it offers one. */
export function Component() {
  const install = useInstallState()
  const offlineReady = useOfflineReady()
  const [busy, setBusy] = useState(false)
  const done = install.standalone || install.installed

  const runPrompt = async () => {
    setBusy(true)
    const outcome = await promptInstall()
    setBusy(false)
    if (outcome === 'accepted') toast.success('SOMA is being installed', { description: 'Look for it on the home screen.' })
    else if (outcome === 'unavailable') toast('Use the browser menu to install', { description: 'The steps are below.' })
  }

  return (
    <Screen
      title="Install"
      eyebrow="Settings"
      back="/settings"
      footer={
        install.available && !done ? (
          <Button variant="primary" block loading={busy} leading={<Download className="size-5" />} onClick={() => void runPrompt()}>
            Install SOMA
          </Button>
        ) : undefined
      }
    >
      <Groups>
        <Card variant="hero" padding="lg">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="eyebrow">Home screen</div>
              <h2 className="mt-2 text-balance text-lg font-semibold text-fg">
                {done ? 'SOMA is installed' : install.available ? 'Ready to install' : 'Add SOMA to the home screen'}
              </h2>
            </div>
            <StatusPill tone={done ? 'mint' : 'neutral'} icon={done ? <Check /> : undefined}>
              {done ? 'Installed' : 'In the browser'}
            </StatusPill>
          </div>
          <p className="mt-2 text-pretty text-sm text-fg-2">
            {done
              ? install.standalone
                ? 'You are using the installed app.'
                : 'Open it from the home screen from now on.'
              : install.available
                ? 'This browser can install it for you. Nothing is downloaded from a store.'
                : 'It installs from the browser menu in a few taps. Nothing is downloaded from a store.'}
          </p>
          {offlineReady !== undefined ? (
            <div className="mt-4 flex items-center justify-between gap-3 border-t border-line pt-3.5">
              <span className="tick">Offline</span>
              <span className="tick text-fg" data-testid="offline-state">
                {offlineReady ? 'Ready' : 'After the first full load'}
              </span>
            </div>
          ) : null}
        </Card>

        {!done ? (
          <section aria-labelledby="install-steps">
            <h2 id="install-steps" className="eyebrow mb-2.5 px-1">
              In Chrome on Android
            </h2>
            <Card padding="none">
              <ol className="flex flex-col [&>li+li]:border-t [&>li+li]:border-line">
                <Step n={1} icon={<EllipsisVertical />} title="Open the browser menu" body="The three dots at the top right." />
                <Step n={2} icon={<SquarePlus />} title="Add to Home screen" body="On some versions it reads Install app." />
                <Step n={3} icon={<Download />} title="Tap Install" body="SOMA appears among your apps." />
              </ol>
            </Card>
            <p className="mt-2.5 px-1 text-pretty text-xs leading-[1.5] text-fg-2">
              Other browsers have the same entry in their menu or share sheet, usually called Add to Home Screen.
            </p>
          </section>
        ) : null}

        <section aria-labelledby="install-why">
          <h2 id="install-why" className="eyebrow mb-2.5 px-1">
            {done ? 'What you get' : 'Why install'}
          </h2>
          <Card padding="none">
            <ul className="flex flex-col [&>li+li]:border-t [&>li+li]:border-line">
              {BENEFITS.map((benefit) => (
                <li key={benefit.title} className="flex items-center gap-3 px-4 py-3">
                  <IconTile size="sm">{benefit.icon}</IconTile>
                  <span className="min-w-0">
                    <span className="block text-sm font-medium text-fg">{benefit.title}</span>
                    <span className="mt-0.5 block text-pretty text-sm text-fg-2">{benefit.body}</span>
                  </span>
                </li>
              ))}
            </ul>
          </Card>
        </section>
      </Groups>
    </Screen>
  )
}

function Step({ n, icon, title, body }: { n: number; icon: ReactNode; title: string; body: string }) {
  return (
    <li className="flex items-center gap-3 px-4 py-3.5">
      <span aria-hidden className="display grid size-8 shrink-0 place-items-center rounded-full border border-line-strong text-lg leading-none text-fg">
        {n}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-base font-medium text-fg">{title}</span>
        <span className="mt-0.5 block text-sm text-fg-2">{body}</span>
      </span>
      <span aria-hidden className="shrink-0 text-fg-2 [&_svg]:size-5">
        {icon}
      </span>
    </li>
  )
}
