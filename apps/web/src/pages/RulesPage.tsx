import {
  PageTransition,
  Page,
  Stack,
  Card,
  Text,
  Label,
  Disclaimer,
} from '../components/ui';

export function RulesPage() {
  return (
    <PageTransition className="w-full text-left">
      <Page maxWidth="720">
        <Stack gap={24}>
          <Stack gap={4}>
            <Label variant="eyebrow">CAMPUS CODE</Label>
            <h1 className="type-h1 text-white">Rules of the Room</h1>
            <Text variant="caption" muted className="font-mono">
              Standards for all authenticated student members
            </Text>
          </Stack>

          <Card>
            <Stack gap={16} className="text-xs text-[#ECECF1] leading-relaxed">
              <div>
                <Text variant="ui" weight="semibold" className="text-white uppercase mb-1">
                  1. Protected Faculty & Staff Names
                </Text>
                <Text variant="caption" muted>
                  Direct naming of faculty, staff, and professors is blocked by automated fuzzy Levenshtein filters to prevent harassment campaigns.
                </Text>
              </div>

              <div>
                <Text variant="ui" weight="semibold" className="text-white uppercase mb-1">
                  2. Personal Contact Info Prohibition
                </Text>
                <Text variant="caption" muted>
                  Indian 10-digit phone numbers, personal email addresses, and social handles are automatically redacted.
                </Text>
              </div>

              <div>
                <Text variant="ui" weight="semibold" className="text-white uppercase mb-1">
                  3. Community Auto-Hide
                </Text>
                <Text variant="caption" muted>
                  Any post or comment that receives 3 distinct student flags is automatically hidden from public channels and sent to the moderation review queue.
                </Text>
              </div>
            </Stack>
          </Card>
        </Stack>
      </Page>
    </PageTransition>
  );
}
