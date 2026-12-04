import type { DecodeError } from '@/core/model/file';
import { decodeErrorMessage } from './pl';

export const transferCopy = {
  title: 'Projekt',
  share: 'Udostępnij',
  close: 'Zamknij',
  saveFile: 'Zapisz plik JSON',
  loadFile: 'Wczytaj plik JSON',
  chooseFile: 'Plik projektu JSON',
  link: 'Link udostępniania',
  preparing: 'Przygotowywanie linku…',
  copy: 'Kopiuj link',
  copied: 'Link skopiowany.',
  selected: 'Skopiuj zaznaczony link.',
  reading: 'Wczytywanie projektu…',
  fromFile: 'Projekt z pliku',
  fromLink: 'Projekt z linku',
  openCopy: 'Otwórz kopię',
  confirmCopy: 'Kopia otworzy się w edytorze. Przycisk Cofnij przywróci bieżący projekt.',
  back: 'Wróć',
  saveFailed: 'Nie udało się zapisać pliku projektu.',
} as const;

type TransferProblem =
  | DecodeError
  | {
      readonly kind: 'fileTooLarge' | 'fileRead' | 'linkTooLarge' | 'linkInvalid' | 'linkVersion' | 'linkUnsupported';
    };

export function projectTransferError(error: TransferProblem): string {
  switch (error.kind) {
    case 'fileTooLarge':
      return 'Plik projektu przekracza 16 MB.';
    case 'fileRead':
      return 'Nie można odczytać tego pliku jako poprawnego pliku UTF-8.';
    case 'linkTooLarge':
      return 'Projekt jest za duży na link. Udostępnij plik JSON.';
    case 'linkInvalid':
      return 'Link projektu jest niepoprawny. Skopiuj go w całości lub użyj pliku JSON.';
    case 'linkVersion':
      return 'Ta wersja aplikacji nie obsługuje formatu linku. Użyj pliku JSON.';
    case 'linkUnsupported':
      return 'Ta przeglądarka nie obsługuje linków projektu. Użyj pliku JSON.';
    default:
      return decodeErrorMessage(error).title;
  }
}
