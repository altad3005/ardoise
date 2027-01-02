import { ApiError } from '../api/api-error.ts';

export function saleErrorMessage(error: Error): string {
  const status = error instanceof ApiError ? error.status : null;
  if (status === 409) {
    return 'Cette commande a déjà été enregistrée avant d’être modifiée. Videz-la, puis encaissez seulement ce qui manque.';
  }
  if (status === 422) {
    return 'Un article n’est plus à la carte : vérifiez la commande avant de l’encaisser.';
  }
  return 'La vente n’a pas pu être confirmée. La commande est conservée, réessayez.';
}
