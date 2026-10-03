import { useParams } from 'react-router-dom';
import { PageTransition } from '../components/ui';
import { ChatView } from '../components/chat/ChatView';

export function ChatRoomPage() {
  const { slug } = useParams<{ slug: string }>();
  const currentSlug = slug || 'general';

  return (
    <PageTransition className="w-full h-full flex flex-col overflow-hidden">
      <ChatView roomSlug={currentSlug} />
    </PageTransition>
  );
}
