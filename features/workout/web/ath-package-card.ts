import * as WorkoutModel from '@features/workout/model/workout';
import type { DerivedWorkoutView } from '@features/workout/model/workout-derive';
import { badge } from '@repo/design-system/ui/web/badge';
import { button } from '@repo/design-system/ui/web/button';
import * as WebCard from '@repo/design-system/ui/web/card';
import { field } from '@repo/design-system/ui/web/field';
import { icon } from '@repo/design-system/ui/web/icon';
import { textarea } from '@repo/design-system/ui/web/textarea';
import * as Typography from '@repo/design-system/ui/web/typography';
import type { Html } from 'effect/ui/html';
import { Database, Download, FileJson, Upload } from 'lucide';

const { Message } = WorkoutModel;

export function webAthPackageCard<M>(
  h: Html.H<M>,
  model: WorkoutModel.WorkoutModelState,
  derived: DerivedWorkoutView,
  mapMsg: (msg: WorkoutModel.WorkoutMessage) => M,
) {
  const sessionCount = derived.snapshot?.sessions.length ?? 0;
  const vitalCount = model.healthDays.length;
  const { ath } = model;

  return WebCard.card(h, { flat: true }).children(
    WebCard.cardHeader(h).children(
      h.div.class('flex flex-wrap items-center justify-between gap-2').children(
        h.div
          .class('flex items-center gap-2')
          .children(
            icon(h, { icon: Database, size: 18 }),
            WebCard.cardTitle(h).children('Athletic Standard (ath.fit)'),
          ),
        badge(h, {
          variant: 'secondary',
          size: 'sm',
          label: 'Format 3.2.0',
        }),
      ),
      WebCard.cardDescription(h).children(
        'Export your workouts, plans and heart-rate references as a portable ath package, or import WHOOP, Oura, Garmin and Apple Health records for HRV readiness.',
      ),
    ),
    WebCard.cardContent(h).children(
      h.div.class('flex flex-col gap-4').children(
        h.div.class('flex flex-wrap items-center justify-between gap-3').children(
          Typography.muted(h, { className: 'tabular-nums' }).children(
            `${sessionCount} ${sessionCount === 1 ? 'session' : 'sessions'} · ${vitalCount} ${vitalCount === 1 ? 'vital day' : 'vital days'} ready`,
          ),
          h.div.class('flex flex-wrap items-center gap-3').children(
            button(h, {
              label: 'Export ATH package',
              loadingLabel: 'Exporting…',
              loading: ath.busy && !ath.importOpen,
              variant: 'secondary',
              size: 'sm',
              icon: Download,
              disabled: ath.busy,
              onPress: mapMsg(Message.AthUi({ kind: 'export' })),
            }),
            button(h, {
              label: 'Import ATH file',
              variant: 'outline',
              size: 'sm',
              icon: Upload,
              disabled: ath.busy,
              onPress: mapMsg(Message.AthUi({ kind: 'pick-file' })),
            }),
            button(h, {
              label: ath.importOpen ? 'Hide JSON paste' : 'Paste ATH JSON',
              variant: 'outline',
              size: 'sm',
              icon: FileJson,
              disabled: ath.busy,
              onPress: mapMsg(
                Message.AthUi({ kind: ath.importOpen ? 'close-paste' : 'open-paste' }),
              ),
            }).attr('aria-expanded', ath.importOpen ? 'true' : 'false'),
          ),
        ),
        !ath.importOpen &&
          ath.importError !== null &&
          Typography.muted(h).attr('role', 'alert').children(ath.importError),
        ath.importOpen &&
          h.form
            .class('flex flex-col gap-3 border-t border-line pt-3')
            .on('submit', mapMsg(Message.AthUi({ kind: 'submit-paste' })), { preventDefault: true })
            .children(
              field(h, {
                label: 'Athletic Standard package JSON',
                htmlFor: 'ath-import-json',
                error: ath.importError ?? undefined,
                children: textarea(h, {
                  mono: true,
                  disabled: ath.busy,
                })
                  .id('ath-import-json')
                  .attr('rows', '5')
                  .attr('placeholder', '{"athleticstandard_version":"3.2.0","database_id":"..."}')
                  .value(ath.importDraft)
                  .on('input', ({ value }) =>
                    mapMsg(Message.AthUi({ kind: 'draft', text: value })),
                  ),
              }),
              h.div.class('flex flex-wrap items-center gap-3').children(
                button(h, {
                  label: 'Import package JSON',
                  loadingLabel: 'Importing…',
                  loading: ath.busy,
                  variant: 'secondary',
                  size: 'sm',
                  type: 'submit',
                  disabled: ath.busy || ath.importDraft.trim().length === 0,
                }),
              ),
            ),
      ),
    ),
  );
}
