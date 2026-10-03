import { Link } from 'react-router-dom';
import {
  Lock,
  Plus,
  Flame,
  Coffee,
  Users,
  HeartHandshake,
  GraduationCap,
  Gamepad2,
  Cpu,
  Hash,
  ArrowRight,
} from 'lucide-react';
import {
  Button,
  PageTransition,
  Skeleton,
  Page,
  Section,
  Stack,
  Cluster,
  Text,
  Icon,
  AmbientBackground,
  GlowCard,
  PageHeader,
  Eyebrow,
} from '../components/ui';
import { useActionModals } from '../components/modals/ActionModalProvider';
import { useQuery } from '@tanstack/react-query';
import { type GroupedRoomsResponse, type RoomSummaryDto } from '@atrifiles/shared';

function getRoomIconComponent(iconName?: string) {
  switch (iconName) {
    case 'Coffee':
      return Coffee;
    case 'Flame':
      return Flame;
    case 'Users':
      return Users;
    case 'HeartHandshake':
      return HeartHandshake;
    case 'GraduationCap':
      return GraduationCap;
    case 'Gamepad2':
      return Gamepad2;
    case 'Cpu':
      return Cpu;
    case 'Lock':
      return Lock;
    default:
      return Hash;
  }
}

export function RoomsPage() {
  const { openRequestRoom } = useActionModals();

  const { data: groupedRooms, isLoading } = useQuery<GroupedRoomsResponse>({
    queryKey: ['rooms', 'grouped'],
    queryFn: async () => {
      const res = await fetch('/api/rooms', { credentials: 'include' });
      return res.json();
    },
  });

  const categories = groupedRooms?.groups ? Object.keys(groupedRooms.groups) : [];

  return (
    <PageTransition>
      <AmbientBackground intensity="low" />

      <Page maxWidth="960" className="relative z-10">
        <Stack gap={32}>
          {/* Header */}
          <PageHeader
            eyebrow="CAMPUS SPACES"
            title="Rooms & Channels"
            description="Explore categorized campus discussions or request a dedicated channel."
            actions={
              <Button
                variant="outline"
                size="sm"
                leftIcon={<Icon icon={Plus} size={16} />}
                onClick={openRequestRoom}
              >
                Request Room
              </Button>
            }
          />

          {/* Room Categories */}
          {isLoading ? (
            <Stack gap={24}>
              {[1, 2, 3].map((cat) => (
                <div key={cat} className="flex flex-col gap-3">
                  <Skeleton className="h-4 w-32" />
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <Skeleton className="h-20 w-full" />
                    <Skeleton className="h-20 w-full" />
                  </div>
                </div>
              ))}
            </Stack>
          ) : (
            <Stack gap={32}>
              {categories.map((category) => {
                const rooms: RoomSummaryDto[] = (groupedRooms?.groups as any)?.[category] || [];
                if (rooms.length === 0) return null;

                return (
                  <Section key={category}>
                    <Stack gap={12}>
                      <Eyebrow>{category.toUpperCase()}</Eyebrow>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        {rooms.map((room) => {
                          const IconComp = getRoomIconComponent(room.icon);
                          return (
                            <Link key={room.id} to={`/rooms/${room.name}`}>
                              <GlowCard intensity="low" interactive className="p-4 h-full group">
                                <Cluster justify="between" align="start">
                                  <Cluster gap={12} align="start" className="min-w-0 flex-1">
                                    <div className="p-2.5 rounded-xl bg-white/[0.04] text-[#E5202F] group-hover:bg-[#E5202F]/15 transition-colors shrink-0">
                                      <Icon icon={IconComp} size={18} />
                                    </div>
                                    <div className="flex flex-col gap-1 min-w-0">
                                      <Text variant="ui" weight="bold" className="text-white group-hover:text-[#FF5A66] transition-colors font-sans truncate">
                                        #{room.name}
                                      </Text>
                                      <Text variant="caption" muted className="line-clamp-1 font-sans">
                                        {room.description || 'Open campus room'}
                                      </Text>
                                    </div>
                                  </Cluster>
                                  <Icon
                                    icon={ArrowRight}
                                    size={16}
                                    className="text-[#8E8E9A] group-hover:text-white group-hover:translate-x-0.5 transition-all shrink-0 mt-1"
                                  />
                                </Cluster>
                              </GlowCard>
                            </Link>
                          );
                        })}
                      </div>
                    </Stack>
                  </Section>
                );
              })}
            </Stack>
          )}
        </Stack>
      </Page>
    </PageTransition>
  );
}
