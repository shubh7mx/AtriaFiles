import { Link } from 'react-router-dom';
import { Home, ArrowLeft } from 'lucide-react';
import {
  Button,
  PageTransition,
  Page,
  Cluster,
  Card,
  Text,
  Icon,
} from '../components/ui';

export function NotFoundPage() {
  return (
    <PageTransition className="w-full text-center">
      <Page maxWidth="440">
        <Card className="p-8 sm:p-10 space-y-4">
          <div className="type-display font-display text-[#E5202F]">
            404
          </div>
          <h1 className="type-title text-white">Channel Lost in the Ether</h1>
          <Text variant="caption" muted>
            This room, post, or path does not exist on the Atria campus network.
          </Text>

          <Cluster justify="center" gap={8} className="pt-4">
            <Link to="/">
              <Button variant="primary" size="sm" leftIcon={<Icon icon={Home} size={16} />}>
                Back to Home
              </Button>
            </Link>
            <Link to="/rooms">
              <Button variant="secondary" size="sm" leftIcon={<Icon icon={ArrowLeft} size={16} />}>
                Explore Rooms
              </Button>
            </Link>
          </Cluster>
        </Card>
      </Page>
    </PageTransition>
  );
}
