import { useState, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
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
  ArrowRight,
  Mic,
  MessageSquare,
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
  SegmentedControl,
  Badge,
} from '../components/ui';
import { ComingSoon } from '../components/ui/ComingSoon';
import { useActionModals } from '../components/modals/ActionModalProvider';
import { StagesView } from '../components/voice/StagesView';
import { COPY } from '../content/copy';
import { APP_ROUTES, type GroupedRoomsResponse, type RoomSummaryDto } from '@atrifiles/shared';

function getRoomIconComponent(iconName?: string, slug?: string) {
  if (slug === 'brutal') return Flame;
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
      return MessageSquare;
  }
}

export function RoomsPage() {
  const { openRequestRoom } = useActionModals();
  const [activeTab, setActiveTab] = useState<'channels' | 'voice'>('channels');

  // Query Launch Feature Flags
  const { data: flagsData } = useQuery<{
    ok: boolean;
    flags: {
      voice_enabled: boolean;
      voice_teaser_enabled: boolean;
      stages_enabled: boolean;
    };
  }>({
    queryKey: ['flags'],
    queryFn: async () => {
      const res = await fetch('/api/flags', { credentials: 'include' });
      return res.json();
    },
    staleTime: 60_000,
  });

  const flags = flagsData?.flags;
  const isVoiceEnabled = Boolean(flags?.voice_enabled);
  const isVoiceTeaserEnabled = Boolean(flags?.voice_teaser_enabled);
  const isStagesEnabled = Boolean(flags?.stages_enabled);

  // Compute Flag-Aware Copy
  const headerCopy = useMemo(() => {
    if (isStagesEnabled) {
      return {
        eyebrow: COPY.rooms.eyebrow,
        title: COPY.rooms.stagesTitle,
        description: COPY.rooms.stagesDescription,
      };
    }
    if (isVoiceEnabled) {
      return {
        eyebrow: COPY.rooms.eyebrow,
        title: COPY.rooms.voiceTitle,
        description: COPY.rooms.voiceDescription,
      };
    }
    return {
      eyebrow: COPY.rooms.eyebrow,
      title: COPY.rooms.textOnlyTitle,
      description: COPY.rooms.textOnlyDescription,
    };
  }, [isVoiceEnabled, isStagesEnabled]);

  // Tab Options
  const tabOptions = useMemo(() => {
    if (!isVoiceEnabled) {
      return [{ value: 'channels', label: 'Text' }];
    }
    return [
      { value: 'channels', label: 'Text' },
      { value: 'voice', label: 'Voice' },
    ];
  }, [isVoiceEnabled]);

  // Query Grouped Rooms
  const { data: groupedRooms, isLoading } = useQuery<GroupedRoomsResponse>({
    queryKey: ['rooms', 'grouped'],
    queryFn: async () => {
      const res = await fetch('/api/rooms', { credentials: 'include' });
      return res.json();
    },
    staleTime: 60_000,
  });

  // Flatten and group into "Chat rooms" vs "Boards"
  const { chatRooms, boardRooms } = useMemo(() => {
    if (!groupedRooms) return { chatRooms: [], boardRooms: [] };
    const allRooms: RoomSummaryDto[] = Object.values(groupedRooms).flat();

    const boards: RoomSummaryDto[] = [];
    const chats: RoomSummaryDto[] = [];

    for (const r of allRooms) {
      if (r.slug === 'brutal' || r.type === 'feedback') {
        boards.push(r);
      } else {
        chats.push(r);
      }
    }

    return { chatRooms: chats, boardRooms: boards };
  }, [groupedRooms]);

  return (
    <PageTransition>
      <AmbientBackground intensity="low" />

      <Page maxWidth="960" className="relative z-10">
        <Stack gap={28}>
          {/* Header Row: Flag-Aware Copy */}
          <PageHeader
            eyebrow={headerCopy.eyebrow}
            title={headerCopy.title}
            description={headerCopy.description}
            actions={
              <Button
                variant="outline"
                size="sm"
                leftIcon={<Icon icon={Plus} size={16} />}
                onClick={openRequestRoom}
                className="cursor-pointer"
              >
                Request Room
              </Button>
            }
          />

          {/* Tab Switcher: Only rendered when voice is enabled */}
          {tabOptions.length > 1 && (
            <div className="flex justify-start">
              <SegmentedControl
                options={tabOptions}
                value={activeTab}
                onChange={(id) => setActiveTab(id as any)}
                ariaLabel="Rooms and voice view switcher"
              />
            </div>
          )}

          {activeTab === 'voice' && isVoiceEnabled ? (
            <StagesView />
          ) : isLoading ? (
            <Stack gap={24}>
              {[1, 2].map((cat) => (
                <div key={cat} className="flex flex-col gap-3 text-left">
                  <Skeleton className="h-4 w-32" />
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <Skeleton className="h-24 w-full rounded-2xl" />
                    <Skeleton className="h-24 w-full rounded-2xl" />
                  </div>
                </div>
              ))}
            </Stack>
          ) : (
            <Stack gap={32}>
              {/* 1. Chat Rooms Section */}
              {chatRooms.length > 0 && (
                <Section>
                  <Stack gap={12}>
                    <Eyebrow>Chat rooms</Eyebrow>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {chatRooms.map((room) => {
                        const IconComp = getRoomIconComponent(room.iconName, room.slug);
                        return (
                          <Link key={room.id} to={APP_ROUTES.room(room.slug)}>
                            <GlowCard intensity="low" interactive className="p-4 h-full group">
                              <Cluster justify="between" align="start" className="mb-2">
                                <div className="p-2 rounded-xl bg-white/[0.04] text-white group-hover:text-[#FF5A66] transition-colors">
                                  <IconComp className="w-5 h-5" />
                                </div>
                                {room.onlineCount > 0 && (
                                  <Badge variant="accent" size="sm">
                                    {room.onlineCount} online
                                  </Badge>
                                )}
                              </Cluster>

                              <Text variant="ui" weight="bold" className="text-white group-hover:text-[#FF5A66] transition-colors font-sans truncate block mb-1">
                                {room.name}
                              </Text>

                              <Text variant="caption" className="text-[#8E8E9A] line-clamp-2 leading-relaxed font-sans">
                                {room.description}
                              </Text>

                              <div className="flex items-center gap-1 text-xs font-semibold text-[#8E8E9A] group-hover:text-white transition-colors mt-3 pt-2 border-t border-white/5">
                                <span>Enter room</span>
                                <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                              </div>
                            </GlowCard>
                          </Link>
                        );
                      })}
                    </div>
                  </Stack>
                </Section>
              )}

              {/* 2. Boards Section */}
              {boardRooms.length > 0 && (
                <Section>
                  <Stack gap={12}>
                    <Eyebrow>Boards</Eyebrow>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {boardRooms.map((room) => {
                        const IconComp = getRoomIconComponent(room.iconName, room.slug);
                        return (
                          <Link key={room.id} to={APP_ROUTES.room(room.slug)}>
                            <GlowCard intensity="low" interactive className="p-4 h-full group">
                              <Cluster justify="between" align="start" className="mb-2">
                                <div className="p-2 rounded-xl bg-white/[0.04] text-[#FF5A66]">
                                  <IconComp className="w-5 h-5" />
                                </div>
                                <Badge variant="neutral" size="sm" className="font-sans font-normal text-[11px] normal-case tracking-normal">
                                  Board
                                </Badge>
                              </Cluster>

                              <Text variant="ui" weight="bold" className="text-white group-hover:text-[#FF5A66] transition-colors font-sans truncate block mb-1">
                                {room.name}
                              </Text>

                              <Text variant="caption" className="text-[#8E8E9A] line-clamp-2 leading-relaxed font-sans">
                                {room.description}
                              </Text>

                              <div className="flex items-center gap-1 text-xs font-semibold text-[#8E8E9A] group-hover:text-white transition-colors mt-3 pt-2 border-t border-white/5">
                                <span>View board</span>
                                <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                              </div>
                            </GlowCard>
                          </Link>
                        );
                      })}
                    </div>
                  </Stack>
                </Section>
              )}

              {/* 3. Voice Teaser: Single muted row when voice is off and teaser is enabled */}
              {!isVoiceEnabled && isVoiceTeaserEnabled && (
                <Section>
                  <div className="p-4 rounded-2xl bg-white/[0.02] border border-white/5 flex items-center justify-center gap-2.5 text-[#8E8E9A] select-none">
                    <Mic className="w-4 h-4 text-[#8E8E9A]" />
                    <ComingSoon featureId="voice_teaser" />
                  </div>
                </Section>
              )}
            </Stack>
          )}
        </Stack>
      </Page>
    </PageTransition>
  );
}
