import { button } from '@repo/design-system/ui/styles/button';
import { textField } from '@repo/design-system/ui/styles/text-field';
import * as AlertDialog from '@repo/design-system/ui/web/alert-dialog';
import { button as uiButton } from '@repo/design-system/ui/web/button';
import * as WebDialog from '@repo/design-system/ui/web/dialog';
import { input } from '@repo/design-system/ui/web/input';
import { label as uiLabel } from '@repo/design-system/ui/web/label';
import * as WebSheet from '@repo/design-system/ui/web/sheet';
import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';

import { DialogStates } from '@/src/gallery-dialog-states';

const view = stylex.create({
  row: { display: 'flex', gap: 16, flexWrap: 'wrap' },
  flow: { display: 'contents' },
  form: { display: 'grid', gap: 16, paddingBlock: 16 },
  field: {
    display: 'grid',
    gridTemplateColumns: 'repeat(4,minmax(0,1fr))',
    alignItems: 'center',
    gap: 16,
  },
  label: { textAlign: 'right', fontWeight: 400, lineHeight: '20px' },
  // The source's fields are bare inputs: the browser's focus outline, no ring.
  input: {
    gridColumn: 'span 3 / span 3',
    borderColor: 'var(--line)',
    boxShadow: 'none',
    outlineStyle: { default: 'none', ':focus-visible': 'auto' },
    outlineWidth: 1,
    outlineColor: 'color-mix(in oklab, var(--accent) 50%, transparent)',
  },
  body: { fontSize: 14, lineHeight: '20px', paddingBlock: 16 },
  pane: {
    position: 'relative',
    overflow: 'hidden',
    width: '100%',
    height: 320,
    padding: 16,
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: 'var(--line)',
    borderRadius: 'var(--radius-surface)',
  },
});
const description = 'Make changes to your profile here. Click save when you are done.';
const discard =
  'This action cannot be undone. This will permanently delete your draft and remove it from our servers.';
export function galleryOverlays<M>(h: Html.H<M>) {
  const outline = stylex.props(button.base, button.outline, button.regular).className;
  const primary = stylex.props(button.base, button.primary, button.regular).className;
  return {
    dialog: () =>
      h.div.class(stylex.props(view.row).className).children(
        DialogStates(h, { key: 'dialog-states' }),
        WebDialog.dialog(h, {
          key: 'profile',
          view: (d) =>
            h.div.class(stylex.props(view.flow).className).children(
              d.trigger().class(outline).children('Edit profile'),
              d
                .content()
                ?.style({ maxWidth: '425px' })
                .children(
                  WebDialog.dialogHeader(h).children(
                    d.title().children('Edit profile'),
                    d.description().children(description),
                  ),
                  h.div.class(stylex.props(view.form).className).children(
                    [
                      ['name', 'Name', 'Pedro Duarte'],
                      ['username', 'Username', '@peduarte'],
                    ].map(([id, label, value]) =>
                      h.div.class(stylex.props(view.field).className).children(
                        uiLabel(h, { htmlFor: id })
                          .class(stylex.props(view.label).className)
                          .children(label),
                        input(h)
                          .attrs({ id, value })
                          .attr(
                            'class',
                            stylex.props(textField.field, textField.regular, view.input).className,
                          ),
                      ),
                    ),
                  ),
                  WebDialog.dialogFooter(h).children(
                    d.close().class(outline).children('Cancel'),
                    uiButton(h, { label: 'Save changes' }).attr('type', 'submit'),
                  ),
                ),
            ),
        }),
      ),
    'alert-dialog': () =>
      h.div.class(stylex.props(view.row).className).children(
        AlertDialog.alertDialog(h, {
          key: 'discard',
          view: (d) =>
            h.div
              .class(stylex.props(view.flow).className)
              .children(
                d.trigger().class(outline).children('Discard draft'),
                d
                  .content()
                  ?.children(
                    AlertDialog.alertDialogHeader(h).children(
                      d.title().children('Are you absolutely sure?'),
                      d.description().children(discard),
                    ),
                    AlertDialog.alertDialogFooter(h).children(
                      d.cancel().children('Cancel'),
                      d.action().children('Continue'),
                    ),
                  ),
              ),
        }),
      ),
    sheet: () =>
      h.div.class(stylex.props(view.row).className).children(
        (['top', 'right', 'bottom', 'left'] as const).map((side) =>
          WebSheet.sheet(h, {
            key: side,
            view: (d) =>
              h.div
                .class(stylex.props(view.flow).className)
                .children(
                  d.trigger().class(outline).children(`Open ${side}`),
                  d
                    .content({ side })
                    ?.children(
                      WebSheet.sheetHeader(h).children(
                        d.title().children('Edit profile'),
                        d.description().children(description),
                      ),
                      h.div.class(stylex.props(view.body).className).children('Sheet body'),
                      WebSheet.sheetFooter(h).children(
                        d.close().class(primary).children('Save changes'),
                      ),
                    ),
                ),
          }),
        ),
        h.div.class(stylex.props(view.pane).className).children(
          WebSheet.sheet(h, {
            key: 'pane',
            container: 'parent',
            dismissible: false,
            view: (d) =>
              h.div
                .class(stylex.props(view.flow).className)
                .children(
                  d.trigger().class(outline).children('Open in pane'),
                  d
                    .content({ side: 'right', size: 'sm' })
                    ?.children(
                      WebSheet.sheetHeader(h).children(
                        d.title().children('Filters'),
                        d.description().children('Only this pane dims; the page stays usable.'),
                      ),
                      WebSheet.sheetFooter(h).children(
                        d.close().class(primary).children('Apply filters'),
                      ),
                    ),
                ),
          }),
        ),
      ),
  };
}
