import { useState, useEffect } from 'react';
import {
  Sparkles,
  Layers,
  Sliders,
  Send,
  Bell,
  Heart,
  MessageSquare,
  Shield,
  Zap,
  Search,
  ChevronRight,
} from 'lucide-react';
import {
  Glass,
  Button,
  IconButton,
  Input,
  Textarea,
  OtpInput,
  Avatar,
  Badge,
  Chip,
  Tabs,
  Switch,
  Skeleton,
  EmptyState,
  Tooltip,
  SheetModal,
  useToast,
  LensRefraction,
  PageTransition,
  Page,
  Section,
  Stack,
  Cluster,
  Card,
  Text,
  Label,
  Icon,
  Loader,
} from '../components/ui';
import {
  evaluateCapabilities,
  setStoredPreference,
  STORAGE_KEY_LITE,
  STORAGE_KEY_REDUCED_MOTION,
  STORAGE_KEY_REDUCED_TRANSPARENCY,
} from '../lib/perf';

export function DesignShowcasePage() {
  const toast = useToast();

  // Environment & Simulator states
  const [isLite, setIsLite] = useState(false);
  const [isReducedMotion, setIsReducedMotion] = useState(false);
  const [isReducedTransparency, setIsReducedTransparency] = useState(false);

  // Component demo interactive states
  const [activeTab, setActiveTab] = useState('all');
  const [otpValue, setOtpValue] = useState('');
  const [switch1, setSwitch1] = useState(true);
  const [switch2, setSwitch2] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [chipSelected1, setChipSelected1] = useState(true);
  const [chipSelected2, setChipSelected2] = useState(false);
  const [chipSelected3, setChipSelected3] = useState(true);

  // Initialize capabilities from DOM
  useEffect(() => {
    const caps = evaluateCapabilities();
    setIsLite(caps.isLite);
    setIsReducedMotion(caps.prefersReducedMotion);
    setIsReducedTransparency(caps.prefersReducedTransparency);
  }, []);

  const toggleLiteMode = (val: boolean) => {
    setIsLite(val);
    setStoredPreference(STORAGE_KEY_LITE, val);
    evaluateCapabilities();
    if (val) {
      toast.warning('Lite Mode Enabled', 'Solid fills applied, blurs and 3D tilt disabled.');
    } else {
      toast.success('Liquid Glass Restored', 'Full blur, specularity, and 3D tilt active.');
    }
  };

  const toggleReducedMotion = (val: boolean) => {
    setIsReducedMotion(val);
    setStoredPreference(STORAGE_KEY_REDUCED_MOTION, val);
    evaluateCapabilities();
  };

  const toggleReducedTransparency = (val: boolean) => {
    setIsReducedTransparency(val);
    setStoredPreference(STORAGE_KEY_REDUCED_TRANSPARENCY, val);
    evaluateCapabilities();
  };

  return (
    <PageTransition className="w-full text-left">
      <Page maxWidth="960">
        <Stack gap={48}>
          {/* ---------------------------------------------------------------
              Header & Hero
             --------------------------------------------------------------- */}
          <Stack gap={24} align="center" className="pt-4 text-center">
            <LensRefraction className="w-full max-w-2xl mx-auto">
              <Stack gap={16} align="center">
                <Badge variant="accent" size="sm">
                  AtriaFiles Design System
                </Badge>
                <h1 className="type-display font-display text-white">
                  Underground Network System
                </h1>
                <Text variant="body" muted className="max-w-lg">
                  Translucent layered dark glass, hairline borders, subtle 3D tilt, Space Grotesk +
                  JetBrains Mono, and crimson red accents on a deep canvas.
                </Text>
              </Stack>
            </LensRefraction>
          </Stack>

          {/* ---------------------------------------------------------------
              Environment & Performance Simulator Bar
             --------------------------------------------------------------- */}
          <Glass elevation={2} className="p-6">
            <Stack gap={24}>
              <Cluster gap={12} align="center">
                <span className="inline-flex size-10 items-center justify-center rounded-xl bg-[#E5202F]/15 text-[#E5202F]">
                  <Icon icon={Sliders} size={20} />
                </span>
                <Stack gap={4}>
                  <Text variant="title-sm" weight="semibold" className="text-white">
                    Environment & Hardware Simulator
                  </Text>
                  <Text variant="caption" muted>
                    Test accessibility fallbacks and performance degradation modes instantly.
                  </Text>
                </Stack>
              </Cluster>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <Switch
                  label="Lite Mode (Low-End)"
                  description="Removes blurs & tilt"
                  checked={isLite}
                  onChange={toggleLiteMode}
                />
                <Switch
                  label="Reduced Motion"
                  description="Zero drift & tilt"
                  checked={isReducedMotion}
                  onChange={toggleReducedMotion}
                />
                <Switch
                  label="Reduced Transparency"
                  description="Solid obsidian fills"
                  checked={isReducedTransparency}
                  onChange={toggleReducedTransparency}
                />
              </div>
            </Stack>
          </Glass>

          {/* ---------------------------------------------------------------
              Section 1: Interactive Glass Surfaces & 3D Tilt
             --------------------------------------------------------------- */}
          <Section gap={16}>
            <Cluster gap={8} align="center">
              <Icon icon={Layers} size={20} className="text-[#E5202F]" />
              <Text variant="title" weight="semibold" className="text-white">
                Glass Elevations & 3D Tilt
              </Text>
            </Cluster>
            <Text variant="body" muted>
              Hover with a mouse to see the <strong className="text-white">specular highlight</strong>{' '}
              follow your cursor and the card gently{' '}
              <strong className="text-white">tilt in 3D</strong>. Tap or click for tactile spring
              feedback.
            </Text>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-2">
              <Glass elevation={1} interactive className="p-6 flex flex-col justify-between min-h-56">
                <Stack gap={8}>
                  <Cluster justify="between" align="center">
                    <Badge variant="neutral">Elevation 1</Badge>
                    <Text variant="caption" muted className="font-mono">
                      4.5% fill &bull; 20px blur
                    </Text>
                  </Cluster>
                  <Text variant="title-sm" weight="semibold" className="text-white pt-2">
                    Card / List Surface
                  </Text>
                  <Text variant="caption" muted>
                    Base level glass surface used for feed cards, confession grid tiles, and list
                    items.
                  </Text>
                </Stack>
                <Cluster
                  justify="between"
                  align="center"
                  className="pt-4 border-t border-white/[0.08]"
                >
                  <Text variant="caption" muted>
                    Interactive Tilt: 4.5&deg;
                  </Text>
                </Cluster>
              </Glass>

              <Glass elevation={2} interactive className="p-6 flex flex-col justify-between min-h-56">
                <Stack gap={8}>
                  <Cluster justify="between" align="center">
                    <Badge variant="accent">Elevation 2</Badge>
                    <Text variant="caption" muted className="font-mono">
                      7.5% fill &bull; 24px blur
                    </Text>
                  </Cluster>
                  <Text variant="title-sm" weight="semibold" className="text-white pt-2">
                    Panel / Navigation
                  </Text>
                  <Text variant="caption" muted>
                    Elevated glass surface used for navigation bars, sidebar rails, and action
                    drawers.
                  </Text>
                </Stack>
                <Cluster
                  justify="between"
                  align="center"
                  className="pt-4 border-t border-white/[0.08]"
                >
                  <Text variant="caption" muted>
                    Stronger Inset Highlight
                  </Text>
                  <Icon icon={ChevronRight} size={16} className="text-[#E5202F]" />
                </Cluster>
              </Glass>

              <Glass elevation={3} interactive className="p-6 flex flex-col justify-between min-h-56">
                <Stack gap={8}>
                  <Cluster justify="between" align="center">
                    <Badge variant="warning">Elevation 3</Badge>
                    <Text variant="caption" muted className="font-mono">
                      82% dark &bull; 28px blur
                    </Text>
                  </Cluster>
                  <Text variant="title-sm" weight="semibold" className="text-white pt-2">
                    Popover / Modal
                  </Text>
                  <Text variant="caption" muted>
                    Highest elevation reserve for modal sheets, dropdown menus, and floating pills.
                  </Text>
                </Stack>
                <Cluster
                  justify="between"
                  align="center"
                  className="pt-4 border-t border-white/[0.08]"
                >
                  <Text variant="caption" muted>
                    Deep Layered Shadow
                  </Text>
                  <Icon icon={ChevronRight} size={16} className="text-[#E5202F]" />
                </Cluster>
              </Glass>
            </div>
          </Section>

          {/* ---------------------------------------------------------------
              Section 2: Buttons & IconButtons
             --------------------------------------------------------------- */}
          <Section gap={16}>
            <Text variant="title" weight="semibold" className="text-white">
              Buttons & Actions
            </Text>
            <Glass elevation={1} className="p-6">
              <Stack gap={24}>
                <Stack gap={12}>
                  <Label variant="section">
                    VARIANTS (PRIMARY RED, SECONDARY GLASS, GHOST, OUTLINE DANGER)
                  </Label>
                  <Cluster gap={12} align="center">
                    <Button variant="primary" leftIcon={<Icon icon={Zap} size={16} />}>
                      Primary Action
                    </Button>
                    <Button variant="secondary" leftIcon={<Icon icon={Shield} size={16} />}>
                      Secondary Glass
                    </Button>
                    <Button variant="ghost">Ghost Button</Button>
                    <Button variant="outline-danger" leftIcon={<Icon icon={Heart} size={16} />}>
                      Outline Danger
                    </Button>
                    <Button variant="primary" isLoading>
                      Loading
                    </Button>
                    <Button variant="secondary" disabled>
                      Disabled
                    </Button>
                  </Cluster>
                </Stack>

                <Section gap={12} className="pt-4 border-t border-white/[0.08]">
                  <Label variant="section">
                    SIZES (SMALL, MEDIUM 44PX TOUCH TARGET, LARGE)
                  </Label>
                  <Cluster gap={12} align="center">
                    <Button size="sm" variant="primary">
                      Small (36px)
                    </Button>
                    <Button size="md" variant="primary">
                      Medium (44px standard)
                    </Button>
                    <Button size="lg" variant="primary">
                      Large (52px hero)
                    </Button>
                  </Cluster>
                </Section>

                <Section gap={12} className="pt-4 border-t border-white/[0.08]">
                  <Label variant="section">ICON BUTTONS (44PX TOUCH TARGET)</Label>
                  <Cluster gap={12} align="center">
                    <IconButton aria-label="Send message" variant="primary">
                      <Icon icon={Send} size={16} />
                    </IconButton>
                    <IconButton aria-label="Notifications" variant="secondary">
                      <Icon icon={Bell} size={16} />
                    </IconButton>
                    <IconButton aria-label="Like" variant="ghost">
                      <Icon icon={Heart} size={16} />
                    </IconButton>
                    <IconButton aria-label="Delete" variant="danger">
                      <Icon icon={Shield} size={16} />
                    </IconButton>
                    <IconButton aria-label="Loading" isLoading>
                      <Icon icon={Bell} size={16} />
                    </IconButton>
                  </Cluster>
                </Section>
              </Stack>
            </Glass>
          </Section>

          {/* ---------------------------------------------------------------
              Section 3: Form Controls & OTP Input
             --------------------------------------------------------------- */}
          <Section gap={16}>
            <Text variant="title" weight="semibold" className="text-white">
              Form Inputs & 6-Digit OTP
            </Text>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <Glass elevation={1} className="p-6">
                <Stack gap={16}>
                  <Text variant="ui" weight="semibold" className="text-white">
                    Text Fields
                  </Text>
                  <Input
                    label="College Email"
                    placeholder="e.g. 1at22cs001@atria.edu"
                    helperText="We only store an HMAC hash. Real email is never saved."
                    leftIcon={<Icon icon={Search} size={16} />}
                  />

                  <Input
                    label="Handle Search (Error State)"
                    placeholder="RedFox42"
                    defaultValue="InvalidHandle!"
                    error="Handle must match format e.g. RedFox42"
                  />

                  <Textarea
                    label="Confession or Collab Pitch"
                    placeholder="Share honest feedback or pitch a project idea..."
                    rows={3}
                    helperText="Plain text only. Markdown preview enabled."
                  />
                </Stack>
              </Glass>

              <Glass elevation={1} className="p-6 flex flex-col justify-between">
                <Stack gap={16}>
                  <Stack gap={4}>
                    <Text variant="ui" weight="semibold" className="text-white">
                      6-Digit OTP Verification Box
                    </Text>
                    <Text variant="caption" muted>
                      Auto-focus, auto-advance, backspace navigation, and clipboard paste support.
                    </Text>
                  </Stack>

                  <div className="py-4">
                    <OtpInput
                      value={otpValue}
                      onChange={setOtpValue}
                      onComplete={(code) => {
                        toast.success('OTP Entered', `Code: ${code}`);
                      }}
                    />
                  </div>
                  <Text variant="caption" muted className="text-center">
                    Current Value:{' '}
                    <span className="font-mono text-[#FF3B47]">{otpValue || '------'}</span>
                  </Text>
                </Stack>

                <Section gap={12} className="pt-4 border-t border-white/[0.08]">
                  <Label variant="section">SWITCHES</Label>
                  <Stack gap={8}>
                    <Switch
                      label="Anonymous Notifications"
                      description="Receive alerts when someone replies to your confession"
                      checked={switch1}
                      onChange={setSwitch1}
                    />
                    <Switch
                      label="Moderator Auto-Flag Alerts"
                      description="Sound chime on incoming report"
                      checked={switch2}
                      onChange={setSwitch2}
                    />
                  </Stack>
                </Section>
              </Glass>
            </div>
          </Section>

          {/* ---------------------------------------------------------------
              Section 4: Avatars, Badges, Chips, Tabs, Skeletons, Tooltips
             --------------------------------------------------------------- */}
          <Section gap={16}>
            <Text variant="title" weight="semibold" className="text-white">
              Micro-Components & Indicators
            </Text>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              <Glass elevation={1} className="p-6">
                <Stack gap={16}>
                  <Text variant="ui" weight="semibold" className="text-white">
                    Segmented Glass Tabs
                  </Text>
                  <Tabs
                    items={[
                      { id: 'all', label: 'All', badge: 12 },
                      { id: 'collab', label: 'Collab' },
                      { id: 'confessions', label: 'Confess' },
                    ]}
                    activeId={activeTab}
                    onChange={setActiveTab}
                    className="w-full justify-between"
                  />
                  <Text variant="caption" muted className="pt-2">
                    Active tab: <span className="text-white font-mono">{activeTab}</span>
                  </Text>
                </Stack>
              </Glass>

              <Glass elevation={1} className="p-6">
                <Stack gap={16}>
                  <Text variant="ui" weight="semibold" className="text-white">
                    Badges & Filter Chips
                  </Text>
                  <Cluster gap={8}>
                    <Badge variant="accent" dot>
                      Online
                    </Badge>
                    <Badge variant="success">Approved</Badge>
                    <Badge variant="danger">Reported</Badge>
                    <Badge variant="warning">Review</Badge>
                    <Badge variant="neutral">Draft</Badge>
                  </Cluster>

                  <Cluster gap={8} className="pt-2 border-t border-white/[0.08]">
                    <Chip
                      selected={chipSelected1}
                      onClick={() => setChipSelected1(!chipSelected1)}
                      count={8}
                    >
                      #hackathon
                    </Chip>
                    <Chip
                      selected={chipSelected2}
                      onClick={() => setChipSelected2(!chipSelected2)}
                      count={3}
                    >
                      #ai-agents
                    </Chip>
                    <Chip
                      selected={chipSelected3}
                      onClick={() => setChipSelected3(!chipSelected3)}
                      onRemove={() => setChipSelected3(false)}
                    >
                      #frontend
                    </Chip>
                  </Cluster>
                </Stack>
              </Glass>

              <Glass elevation={1} className="p-6">
                <Stack gap={16}>
                  <Text variant="ui" weight="semibold" className="text-white">
                    Red / Black / Grey Boring-Avatars
                  </Text>
                  <Cluster gap={12} align="center">
                    <Tooltip content="Beam Algorithm">
                      <Avatar name="RedFox42" config={{ v: 2, variant: 'beam', palette: 'underground', seed: 'a1b2c3d4e5f6' }} size="xl" />
                    </Tooltip>
                    <Tooltip content="Pixel Algorithm">
                      <Avatar name="SilentOtter19" config={{ v: 2, variant: 'pixel', palette: 'crimson_core', seed: 'b2c3d4e5f6a1' }} size="lg" />
                    </Tooltip>
                    <Tooltip content="Marble Algorithm">
                      <Avatar name="CosmicFalcon88" config={{ v: 2, variant: 'marble', palette: 'mono_slate', seed: 'c3d4e5f6a1b2' }} size="md" />
                    </Tooltip>
                    <Tooltip content="Ring Algorithm">
                      <Avatar name="RapidTiger05" config={{ v: 2, variant: 'ring', palette: 'ember', seed: 'd4e5f6a1b2c3' }} size="sm" />
                    </Tooltip>
                    <Tooltip content="Sunset Algorithm">
                      <Avatar name="ShadowViper01" config={{ v: 2, variant: 'sunset', palette: 'steel_matrix', seed: 'e5f6a1b2c3d4' }} size="sm" />
                    </Tooltip>
                    <Tooltip content="Bauhaus Algorithm">
                      <Avatar name="CipherWolf99" config={{ v: 2, variant: 'bauhaus', palette: 'midnight_dossier', seed: 'f6a1b2c3d4e5' }} size="sm" />
                    </Tooltip>
                  </Cluster>
                  <Text variant="caption" muted>
                    Custom Boring-Avatars algorithm strictly mapped to AtriaFiles red/black/grey terminal palette tokens.
                  </Text>
                </Stack>
              </Glass>
            </div>
          </Section>

          {/* ---------------------------------------------------------------
              Section 6: Custom AtriaFiles Loader: "The Archive"
             --------------------------------------------------------------- */}
          <Section gap={16}>
            <Text variant="title" weight="semibold" className="text-white">
              Loader: "The Archive" (&lt;3KB pure inline SVG &amp; CSS keyframes)
            </Text>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <Glass elevation={1} className="p-6 flex flex-col items-center justify-center text-center">
                <Text variant="caption" muted className="font-mono mb-4">
                  VARIANT="PAGE"
                </Text>
                <Loader variant="page" forceShow={true} label="Sorting files..." />
              </Glass>

              <Glass elevation={1} className="p-6 flex flex-col items-center justify-center text-center">
                <Text variant="caption" muted className="font-mono mb-4">
                  VARIANT="INLINE"
                </Text>
                <div className="flex flex-col gap-4 items-center">
                  <Loader variant="inline" forceShow={true} size="sm" label="Loading more..." />
                  <Button variant="primary" size="md" className="w-48">
                    <Loader variant="inline" forceShow={true} size="sm" />
                  </Button>
                </div>
              </Glass>

              <Glass elevation={1} className="p-6 flex flex-col items-center justify-center text-center">
                <Text variant="caption" muted className="font-mono mb-4">
                  REDUCED MOTION & LITE MODE
                </Text>
                <div className="flex flex-col gap-3">
                  <Loader variant="page" forceShow={true} reducedMotion={true} label="Reduced motion pulse" />
                </div>
              </Glass>
            </div>
          </Section>
          <Section gap={16}>
            <Text variant="title" weight="semibold" className="text-white">
              Feedback & Overlay Patterns
            </Text>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <Glass elevation={1} className="p-6">
                <Stack gap={16}>
                  <Text variant="ui" weight="semibold" className="text-white">
                    Toasts & Bottom Sheet
                  </Text>
                  <Text variant="caption" muted>
                    Trigger layered glass toasts or launch the adaptive mobile bottom sheet /
                    desktop modal.
                  </Text>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2">
                    <Button
                      size="sm"
                      variant="primary"
                      onClick={() =>
                        toast.success('Confession Approved', 'Visible to all students now.')
                      }
                    >
                      Success Toast
                    </Button>
                    <Button
                      size="sm"
                      variant="danger"
                      onClick={() =>
                        toast.danger('Post Hidden', 'Received 3 distinct student reports.')
                      }
                    >
                      Danger Toast
                    </Button>
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() =>
                        toast.warning('Rate Limited', 'Slow down for a few seconds.')
                      }
                    >
                      Warning Toast
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() =>
                        toast.info('New DM Request', 'RedFox42 wants to connect with you.')
                      }
                    >
                      Info Toast
                    </Button>
                  </div>

                  <div className="pt-4 border-t border-white/[0.08]">
                    <Button
                      variant="primary"
                      size="md"
                      className="w-full"
                      leftIcon={<Icon icon={Sparkles} size={16} />}
                      onClick={() => setIsModalOpen(true)}
                    >
                      Open Adaptive Sheet / Modal
                    </Button>
                  </div>
                </Stack>
              </Glass>

              <Glass elevation={1} className="p-6">
                <Stack gap={16}>
                  <Text variant="ui" weight="semibold" className="text-white">
                    Skeleton Shimmer & Empty State
                  </Text>
                  <Stack gap={8}>
                    <Cluster gap={12} align="center">
                      <Skeleton variant="circular" width={40} height={40} />
                      <Stack gap={8} className="flex-1">
                        <Skeleton variant="text" width="60%" />
                        <Skeleton variant="text" width="40%" />
                      </Stack>
                    </Cluster>
                    <Skeleton variant="rectangular" height={54} />
                  </Stack>

                  <div className="pt-4 border-t border-white/[0.08]">
                    <EmptyState
                      icon={<Icon icon={MessageSquare} size={24} />}
                      title="No messages yet"
                      description="Be the first student to drop an anonymous thought in this room."
                      action={
                        <Button size="sm" variant="secondary">
                          Create Post
                        </Button>
                      }
                    />
                  </div>
                </Stack>
              </Glass>
            </div>
          </Section>
        </Stack>
      </Page>

      {/* ---------------------------------------------------------------
          Demo Sheet / Modal Component Instance
         --------------------------------------------------------------- */}
      <SheetModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title="Adaptive Sheet & Modal"
        description="Slides up from bottom on mobile with drag-to-dismiss, centered on desktop."
        footer={
          <>
            <Button variant="ghost" size="sm" onClick={() => setIsModalOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="primary"
              size="sm"
              onClick={() => {
                setIsModalOpen(false);
                toast.success('Saved', 'Modal preferences saved successfully.');
              }}
            >
              Confirm
            </Button>
          </>
        }
      >
        <Stack gap={16}>
          <Text variant="ui" className="text-[#C4C4D0]">
            This component adapts automatically to the viewport: on phones (narrow width) it is a
            bottom sheet with drag gestures and swipe-down dismissal; on desktop it centers with
            soft depth.
          </Text>
          <Card className="p-4">
            <Stack gap={8}>
              <Text variant="ui" weight="semibold" className="text-white">
                Accessibility Features
              </Text>
              <ul className="list-disc list-inside space-y-1">
                <li className="type-caption text-[#8E8E9A]">Body scroll lock while open</li>
                <li className="type-caption text-[#8E8E9A]">Escape key dismiss listener</li>
                <li className="type-caption text-[#8E8E9A]">Focus trap and aria-modal labeling</li>
              </ul>
            </Stack>
          </Card>
        </Stack>
      </SheetModal>
    </PageTransition>
  );
}