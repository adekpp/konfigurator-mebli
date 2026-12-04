import { Share2, X } from 'lucide-react';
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
  const titleId = useId();
  const descriptionId = useId();
  const [open, setOpen] = useState(false);
  const [incoming, setIncoming] = useState<ImportPreview | null>(null);
  const [preparedLink, setPreparedLink] = useState<{ project: Project; link: TransferLink } | null>(null);
  const [copyStatus, setCopyStatus] = useState('');
  const [saveError, setSaveError] = useState('');
  const requestId = useRef(0);
  const importedHash = useRef<string | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const linkInput = useRef<HTMLInputElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);

  const showDialog = useCallback(() => {
    const element = dialog.current;
    if (!element || element.open) return;
    element.showModal();
    setOpen(true);
  }, []);

  const read = useCallback(async (source: ImportPreview['source'], pending: Promise<TransferRead | undefined>) => {
    const request = ++requestId.current;
    closeButton.current?.focus({ preventScroll: true });
    setIncoming({ source });
    const result = await pending;
    if (request === requestId.current) setIncoming(result ? { source, result } : null);
  }, []);

  useEffect(() => {
    function inspectHash() {
      const { hash } = location;
      if (isProjectShareFragment(hash)) {
        importedHash.current = hash;
        showDialog();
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
  }, [read, showDialog]);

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

  function onDialogClose(): void {
    // Zdarzenie zamknięcia może nadejść po ponownym otwarciu linkiem.
    if (dialog.current?.open) return;
    dismissImport();
    setPreparedLink(null);
    setCopyStatus('');
    setSaveError('');
    setOpen(false);
    trigger.current?.focus({ preventScroll: true });
  }

  async function copyLink(url: string): Promise<void> {
    const request = requestId.current;
    try {
      await navigator.clipboard.writeText(url);
      if (request === requestId.current && dialog.current?.open) setCopyStatus(copy.copied);
    } catch {
      if (request !== requestId.current || !dialog.current?.open) return;
      linkInput.current?.focus();
      linkInput.current?.select();
      setCopyStatus(copy.selected);
    }
  }

  const link = preparedLink?.project === project ? preparedLink.link : null;
  const ready = incoming?.result?.ok ? incoming.result.project : undefined;

  return (
    <>
      <Button
        ref={trigger}
        type="button"
        variant="outline"
        size="sm"
        aria-label={copy.share}
        aria-haspopup="dialog"
        onClick={showDialog}
      >
        <Share2 />
        <span className="hidden md:inline">{copy.share}</span>
      </Button>
      <dialog
        ref={dialog}
        aria-labelledby={titleId}
        aria-describedby={descriptionId}
        className="fixed inset-0 m-auto h-fit max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-md overflow-y-auto overscroll-contain rounded-lg border bg-background p-5 text-foreground backdrop:bg-foreground/35 sm:p-6"
        onClose={onDialogClose}
        onPointerDown={(event) => {
          if (event.target !== event.currentTarget || event.button !== 0) return;
          const { left, top, right, bottom } = event.currentTarget.getBoundingClientRect();
          if (event.clientX < left || event.clientX > right || event.clientY < top || event.clientY > bottom) {
            event.currentTarget.close();
          }
        }}
      >
        <div className="mr-9 grid gap-1">
          <h2 id={titleId} className="font-semibold text-lg">
            {copy.title}
          </h2>
          <p id={descriptionId} className="break-words text-muted-foreground text-sm">
            {incoming ? (incoming.source === 'file' ? copy.fromFile : copy.fromLink) : project.name}
          </p>
        </div>
        <Button
          ref={closeButton}
          className="absolute top-3 right-3"
          type="button"
          variant="ghost"
          size="icon-sm"
          aria-label={copy.close}
          onClick={() => dialog.current?.close()}
        >
          <X />
        </Button>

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
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  closeButton.current?.focus({ preventScroll: true });
                  dismissImport();
                }}
              >
                {copy.back}
              </Button>
              {ready && (
                <Button
                  type="button"
                  onClick={() => {
                    onOpenCopy(forkProject(ready));
                    dialog.current?.close();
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
      </dialog>
    </>
  );
}
