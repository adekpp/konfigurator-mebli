import { Share2, X } from 'lucide-react';
import { Dialog } from 'radix-ui';
import { useCallback, useEffect, useId, useRef, useState } from 'react';
import type { Project } from '@/core/model/schema';
import { transferCopy as copy, projectTransferError } from '@/i18n/projectTransfer';
import {
  createProjectShareUrl,
  forkProject,
  isProjectShareFragment,
  projectJsonFile,
  readProjectJsonFile,
  readProjectShareFragment,
  type TransferLink,
  type TransferRead,
} from '@/persistence/projectTransfer';
import { Button } from '@/ui/components/ui/button';
import { fieldClass } from '@/ui/forms/NumberField';

interface ProjectTransferProps {
  readonly project: Project;
  readonly onOpenCopy: (project: Project) => void;
}

interface ImportPreview {
  readonly source: 'file' | 'link';
  /** Brak wyniku oznacza, że odczyt jeszcze trwa. */
  readonly result?: TransferRead;
}

function saveProjectFile(project: Project): void {
  const url = URL.createObjectURL(projectJsonFile(project));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'projekt.json';
  document.body.append(link);
  try {
    link.click();
  } finally {
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}

/** Obsługa pliku i linku. Zmiana projektu następuje dopiero po potwierdzeniu podglądu importu. */
export function ProjectTransfer({ project, onOpenCopy }: ProjectTransferProps) {
  const linkId = useId();
  const [open, setOpen] = useState(false);
  const [incoming, setIncoming] = useState<ImportPreview | null>(null);
  const [preparedLink, setPreparedLink] = useState<{ project: Project; link: TransferLink } | null>(null);
  const [copyStatus, setCopyStatus] = useState('');
  const [saveError, setSaveError] = useState('');
  const requestId = useRef(0);
  const importedHash = useRef<string | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const linkInput = useRef<HTMLInputElement>(null);

  const read = useCallback(async (source: ImportPreview['source'], pending: Promise<TransferRead | undefined>) => {
    const request = ++requestId.current;
    setIncoming({ source });
    const result = await pending;
    if (request === requestId.current) setIncoming(result ? { source, result } : null);
  }, []);

  useEffect(() => {
    function inspectHash() {
      const { hash } = location;
      if (isProjectShareFragment(hash)) {
        importedHash.current = hash;
        setOpen(true);
        void read('link', readProjectShareFragment(hash));
      } else if (importedHash.current !== null) {
        importedHash.current = null;
        requestId.current++;
        setIncoming(null);
      }
    }

    inspectHash();
    window.addEventListener('hashchange', inspectHash);
    return () => {
      window.removeEventListener('hashchange', inspectHash);
      requestId.current++;
    };
  }, [read]);

  const showsActions = open && incoming === null;
  useEffect(() => {
    if (!showsActions) return;
    let active = true;
    void createProjectShareUrl(project, location.href).then((link) => {
      if (active) setPreparedLink({ project, link });
    });
    return () => {
      active = false;
    };
  }, [project, showsActions]);

  function dismissImport(): void {
    requestId.current++;
    const { hash } = location;
    if (importedHash.current === hash) {
      const address = new URL(location.href);
      address.hash = '';
      history.replaceState(history.state, '', address);
    }
    importedHash.current = null;
    setIncoming(null);
  }

  function onOpenChange(next: boolean): void {
    if (!next) {
      dismissImport();
      setPreparedLink(null);
      setCopyStatus('');
      setSaveError('');
    }
    setOpen(next);
  }

  async function copyLink(url: string): Promise<void> {
    try {
      await navigator.clipboard.writeText(url);
      setCopyStatus(copy.copied);
    } catch {
      linkInput.current?.focus();
      linkInput.current?.select();
      setCopyStatus(copy.selected);
    }
  }

  const link = preparedLink?.project === project ? preparedLink.link : null;
  const ready = incoming?.result?.ok ? incoming.result.project : undefined;

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Trigger asChild>
        <Button type="button" variant="outline" size="sm" aria-label={copy.share}>
          <Share2 />
          <span className="hidden md:inline">{copy.share}</span>
        </Button>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-foreground/35" />
        <Dialog.Content className="fixed top-1/2 left-1/2 z-50 max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-lg border bg-background p-5 outline-none sm:p-6">
          <div className="mr-9 grid gap-1">
            <Dialog.Title className="font-semibold text-lg">{copy.title}</Dialog.Title>
            <Dialog.Description className="break-words text-muted-foreground text-sm">
              {incoming ? (incoming.source === 'file' ? copy.fromFile : copy.fromLink) : project.name}
            </Dialog.Description>
          </div>
          <Dialog.Close asChild>
            <Button
              className="absolute top-3 right-3"
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label={copy.close}
            >
              <X />
            </Button>
          </Dialog.Close>

          {incoming ? (
            <div className="mt-5 grid gap-4">
              {!incoming.result && (
                <p role="status" className="text-muted-foreground text-sm">
                  {copy.reading}
                </p>
              )}
              {incoming.result?.ok === false && (
                <p role="alert" className="text-destructive text-sm">
                  {projectTransferError(incoming.result.error)}
                </p>
              )}
              {ready && (
                <div className="grid gap-1">
                  <p className="break-words font-medium text-sm">{ready.name}</p>
                  <p className="text-muted-foreground text-sm">{copy.confirmCopy}</p>
                </div>
              )}
              <div className="flex flex-wrap justify-end gap-2">
                <Button type="button" variant="outline" onClick={dismissImport}>
                  {copy.back}
                </Button>
                {ready && (
                  <Button
                    type="button"
                    onClick={() => {
                      onOpenCopy(forkProject(ready));
                      onOpenChange(false);
                    }}
                  >
                    {copy.openCopy}
                  </Button>
                )}
              </div>
            </div>
          ) : (
            <div className="mt-5 grid gap-4">
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    try {
                      saveProjectFile(project);
                      setSaveError('');
                    } catch {
                      setSaveError(copy.saveFailed);
                    }
                  }}
                >
                  {copy.saveFile}
                </Button>
                <Button type="button" variant="outline" onClick={() => fileInput.current?.click()}>
                  {copy.loadFile}
                </Button>
                <input
                  type="file"
                  ref={fileInput}
                  hidden
                  accept=".json,application/json"
                  aria-label={copy.chooseFile}
                  onChange={(event) => {
                    const file = event.currentTarget.files?.[0];
                    event.currentTarget.value = '';
                    if (file) void read('file', readProjectJsonFile(file));
                  }}
                />
              </div>
              {saveError && (
                <p role="alert" className="text-destructive text-sm">
                  {saveError}
                </p>
              )}
              <div className="grid gap-2 border-t pt-4">
                <label htmlFor={linkId} className="font-medium text-sm">
                  {copy.link}
                </label>
                {link?.ok ? (
                  <div className="flex flex-wrap gap-2 sm:flex-nowrap">
                    <input
                      id={linkId}
                      className={fieldClass}
                      ref={linkInput}
                      value={link.url}
                      readOnly
                      onFocus={(event) => event.currentTarget.select()}
                    />
                    <Button type="button" onClick={() => void copyLink(link.url)}>
                      {copy.copy}
                    </Button>
                  </div>
                ) : link ? (
                  <p role="alert" className="text-destructive text-sm">
                    {projectTransferError(link.error)}
                  </p>
                ) : (
                  <p role="status" className="text-muted-foreground text-sm">
                    {copy.preparing}
                  </p>
                )}
                {copyStatus && (
                  <p role="status" className="text-muted-foreground text-sm">
                    {copyStatus}
                  </p>
                )}
              </div>
            </div>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
