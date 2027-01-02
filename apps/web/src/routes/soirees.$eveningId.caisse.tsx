import { createFileRoute } from '@tanstack/react-router';
import { CheckoutPage } from '../checkout/checkout-page.tsx';

export const Route = createFileRoute('/soirees/$eveningId/caisse')({
  component: CheckoutRoute,
});

function CheckoutRoute() {
  const { eveningId } = Route.useParams();
  return (
    <div data-theme="service" className="min-h-dvh">
      <CheckoutPage key={eveningId} eveningId={eveningId} />
    </div>
  );
}
