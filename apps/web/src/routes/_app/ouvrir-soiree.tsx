import { createFileRoute, useNavigate } from '@tanstack/react-router';
import { OpeningPage } from '../../evenings/opening-page.tsx';

export const Route = createFileRoute('/_app/ouvrir-soiree')({
  component: OpeningRoute,
});

function OpeningRoute() {
  const navigate = useNavigate();
  return <OpeningPage onOpened={() => void navigate({ to: '/' })} />;
}
