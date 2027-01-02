import { useQuery } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import { ApiError } from '../api/api-error.ts';
import { fetchEveningCheckout } from '../api/evenings.ts';
import { eveningCheckoutQueryKey } from '../evenings/evening-query-keys.ts';
import { Alert } from '../ui/alert.tsx';
import { CheckoutScreen } from './checkout-screen.tsx';

export function CheckoutPage({ eveningId }: { eveningId: string }) {
  const checkout = useQuery({
    queryKey: eveningCheckoutQueryKey(eveningId),
    queryFn: () => fetchEveningCheckout(eveningId),
    retry: (failureCount, error) => !(error instanceof ApiError) && failureCount < 3,
  });

  if (isNotFound(checkout.error)) {
    return <CheckoutUnavailable message="Cette soirée n’existe pas ou n’est plus ouverte" />;
  }
  // A failed background refresh must not wipe the order being composed.
  if (checkout.data) {
    return <CheckoutScreen evening={checkout.data} />;
  }
  if (checkout.isError) {
    return <CheckoutUnavailable message="Impossible de charger la caisse, réessayez plus tard" />;
  }
  return <p className="p-4 text-ink-muted">Chargement de la caisse…</p>;
}

function CheckoutUnavailable({ message }: { message: string }) {
  return (
    <main className="mx-auto grid max-w-md gap-4 p-4">
      <Alert>{message}</Alert>
      <Link to="/" className="font-semibold text-accent underline">
        Retour à l’accueil
      </Link>
    </main>
  );
}

function isNotFound(error: Error | null): boolean {
  return error instanceof ApiError && error.status === 404;
}
