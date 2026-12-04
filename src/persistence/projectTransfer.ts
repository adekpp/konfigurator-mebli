import { type DecodeError, type DecodeResult, decodeProjectJson, encodeProjectFile } from '@/core/model/file';
import type { Project } from '@/core/model/schema';
import { version } from '../../package.json';

export const MAX_PROJECT_FILE_BYTES = 16 * 1024 * 1024;
export const MAX_LINK_PROJECT_BYTES = 4 * 1024 * 1024;
export const MAX_SHARE_FRAGMENT_CHARS = 64 * 1024;
const SHARE_PREFIX = '#p=v1.';

type TransferErrorKind =
  | 'fileTooLarge'
  | 'fileRead'
  | 'linkTooLarge'
  | 'linkInvalid'
  | 'linkVersion'
  | 'linkUnsupported';
export type TransferError = DecodeError | { readonly kind: TransferErrorKind };

type TransferFailure = { readonly ok: false; readonly error: TransferError };
export type TransferRead = Extract<DecodeResult, { ok: true }> | TransferFailure;
export type TransferLink = { readonly ok: true; readonly url: string } | TransferFailure;

function failed(kind: TransferErrorKind): TransferFailure {
  return { ok: false, error: { kind } };
}

/** Plik na dysku i autozapis mają tę samą kopertę oraz ten sam rejestr migracji. */
export function projectJsonFile(project: Project): Blob {
  const json = `${JSON.stringify(encodeProjectFile(project, version), null, 2)}\n`;
  return new Blob([json], { type: 'application/json;charset=utf-8' });
}

async function readProjectText(
  stream: ReadableStream<Uint8Array>,
  limit: number,
  tooLarge: 'fileTooLarge' | 'linkTooLarge',
): Promise<TransferRead> {
  const reader = stream.getReader();
  const decoder = new TextDecoder('utf-8', { fatal: true });
  const text: string[] = [];
  let bytes = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > limit) {
        await reader.cancel().catch(() => undefined);
        return failed(tooLarge);
      }
      text.push(decoder.decode(value, { stream: true }));
    }
    text.push(decoder.decode());
    return decodeProjectJson(text.join(''));
  } catch (error) {
    await reader.cancel().catch(() => undefined);
    throw error;
  } finally {
    reader.releaseLock();
  }
}

export async function readProjectJsonFile(file: Blob): Promise<TransferRead> {
  if (file.size > MAX_PROJECT_FILE_BYTES) return failed('fileTooLarge');
  try {
    return await readProjectText(file.stream(), MAX_PROJECT_FILE_BYTES, 'fileTooLarge');
  } catch {
    return failed('fileRead');
  }
}

function base64Url(bytes: Uint8Array): string {
  const blocks: string[] = [];
  // Przekazanie całego bufora jako argumentów funkcji może przekroczyć limit stosu przeglądarki.
  for (let offset = 0; offset < bytes.length; offset += 8192) {
    blocks.push(String.fromCharCode(...bytes.subarray(offset, offset + 8192)));
  }
  return btoa(blocks.join('')).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
}

/** Link przechowuje wyłącznie migrowalny plik projektu, skompresowany i zapisany po #. */
export async function createProjectShareUrl(project: Project, address: string): Promise<TransferLink> {
  const data = new Blob([JSON.stringify(encodeProjectFile(project, version))]);
  if (data.size > MAX_LINK_PROJECT_BYTES) return failed('linkTooLarge');

  let compressor: CompressionStream;
  try {
    compressor = new CompressionStream('deflate-raw');
  } catch {
    return failed('linkUnsupported');
  }
  try {
    const stream = data.stream().pipeThrough(compressor);
    const compressed = new Uint8Array(await new Response(stream).arrayBuffer());
    if (Math.ceil((compressed.length * 4) / 3) + SHARE_PREFIX.length > MAX_SHARE_FRAGMENT_CHARS) {
      return failed('linkTooLarge');
    }
    const url = new URL(address);
    url.search = '';
    url.hash = `${SHARE_PREFIX}${base64Url(compressed)}`;
    return { ok: true, url: url.href };
  } catch {
    return failed('linkInvalid');
  }
}

export function isProjectShareFragment(fragment: string): boolean {
  return fragment.startsWith('#p=');
}

/** `undefined` oznacza fragment nienależący do tego formatu, np. kotwicę strony. */
export async function readProjectShareFragment(fragment: string): Promise<TransferRead | undefined> {
  if (!isProjectShareFragment(fragment)) return undefined;
  if (fragment.length > MAX_SHARE_FRAGMENT_CHARS) return failed('linkTooLarge');
  if (!fragment.startsWith(SHARE_PREFIX)) return failed(/^#p=v\d+\./.test(fragment) ? 'linkVersion' : 'linkInvalid');
  const payload = fragment.slice(SHARE_PREFIX.length);
  if (!/^[A-Za-z0-9_-]+$/.test(payload) || payload.length % 4 === 1) return failed('linkInvalid');

  let decompressor: DecompressionStream;
  try {
    decompressor = new DecompressionStream('deflate-raw');
  } catch {
    return failed('linkUnsupported');
  }
  try {
    const binary = atob(payload.replaceAll('-', '+').replaceAll('_', '/'));
    const data = Uint8Array.from(binary, (char) => char.charCodeAt(0));
    const stream = new Blob([data]).stream().pipeThrough(decompressor);
    return await readProjectText(stream, MAX_LINK_PROJECT_BYTES, 'linkTooLarge');
  } catch {
    return failed('linkInvalid');
  }
}

/** Identyfikatory elementów wewnątrz projektu muszą zostać, bo odwołują się do nich formatki i fronty. */
export function forkProject(project: Project): Project {
  const id = Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) => byte.toString(16).padStart(2, '0')).join(
    '',
  );
  return { ...project, id: `projekt-${id}` };
}
