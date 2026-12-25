import { useEffect, useRef } from 'react';
import { EditorState, RangeSetBuilder, StateEffect, StateField } from '@codemirror/state';
import { Decoration, type DecorationSet, EditorView, lineNumbers } from '@codemirror/view';
import { basicSetup } from 'codemirror';
import { javascript } from '@codemirror/lang-javascript';
import { python } from '@codemirror/lang-python';
import type { Language } from '@ai-review/shared';

interface CodeMirrorPaneProps {
  value: string;
  language: Language;
  readOnly?: boolean;
  onChange?: (val: string) => void;
  annotatedLines?: number[];
  activeLine?: number | null;
  height?: string;
}

const setHighlightsEffect = StateEffect.define<{
  annotated: number[];
  active: number | null;
}>();

const highlightField = StateField.define<DecorationSet>({
  create() {
    return Decoration.none;
  },
  update(decos, tr) {
    for (const e of tr.effects) {
      if (e.is(setHighlightsEffect)) {
        const builder = new RangeSetBuilder<Decoration>();
        const doc = tr.state.doc;
        const annotatedSet = new Set(e.value.annotated);
        const linesToMark = new Set<number>([...annotatedSet]);
        if (e.value.active) linesToMark.add(e.value.active);
        const sorted = [...linesToMark].sort((a, b) => a - b);
        for (const ln of sorted) {
          if (ln >= 1 && ln <= doc.lines) {
            const line = doc.line(ln);
            const cls =
              e.value.active === ln ? 'cm-active-line-highlight' : 'cm-annotated-line';
            builder.add(line.from, line.from, Decoration.line({ class: cls }));
          }
        }
        return builder.finish();
      }
    }
    return decos.map(tr.changes);
  },
  provide: (f) => EditorView.decorations.from(f),
});

function getLanguageExtension(language: Language) {
  if (language === 'python') return python();
  return javascript({ jsx: true, typescript: language === 'typescript' });
}

export function CodeMirrorPane({
  value,
  language,
  readOnly = false,
  onChange,
  annotatedLines = [],
  activeLine = null,
  height = '420px',
}: CodeMirrorPaneProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef<EditorView | null>(null);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  useEffect(() => {
    if (!hostRef.current) return;

    const extensions = [
      readOnly ? lineNumbers() : basicSetup,
      getLanguageExtension(language),
      highlightField,
      EditorView.editable.of(!readOnly),
      EditorState.readOnly.of(readOnly),
      EditorView.theme({
        '&': {
          height,
          fontSize: '13px',
          backgroundColor: '#FFFFFF',
          border: '1px solid #D9DEE8',
          borderRadius: '4px',
        },
        '.cm-scroller': {
          overflow: 'auto',
          fontFamily: '"IBM Plex Mono", monospace',
        },
        '.cm-gutters': {
          backgroundColor: '#F7F9FC',
          color: '#5A6478',
          borderRight: '1px solid #D9DEE8',
        },
      }),
      EditorView.updateListener.of((update) => {
        if (update.docChanged && onChangeRef.current) {
          onChangeRef.current(update.state.doc.toString());
        }
      }),
    ];

    const state = EditorState.create({
      doc: value,
      extensions,
    });

    const view = new EditorView({
      state,
      parent: hostRef.current,
    });
    viewRef.current = view;

    view.dispatch({
      effects: setHighlightsEffect.of({ annotated: annotatedLines, active: activeLine }),
    });

    return () => {
      view.destroy();
      viewRef.current = null;
    };
    // Rebuild when language or readOnly changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [language, readOnly, height]);

  // Sync external value updates in readOnly mode
  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    const current = view.state.doc.toString();
    if (current !== value) {
      view.dispatch({
        changes: { from: 0, to: current.length, insert: value },
      });
    }
  }, [value]);

  // Update line highlights & scroll activeLine into view
  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    view.dispatch({
      effects: setHighlightsEffect.of({ annotated: annotatedLines, active: activeLine }),
    });
    if (activeLine && activeLine >= 1 && activeLine <= view.state.doc.lines) {
      const line = view.state.doc.line(activeLine);
      view.dispatch({
        effects: EditorView.scrollIntoView(line.from, { y: 'center' }),
      });
    }
  }, [annotatedLines, activeLine]);

  return <div ref={hostRef} className="w-full overflow-x-auto" />;
}
