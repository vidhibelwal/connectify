import { SendHorizontal, Smile } from 'lucide-react';
import { lazy, Suspense, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useChat } from '../../context/ChatContext';
import { useSettings } from '../../context/SettingsContext';
import Spinner from '../common/Spinner';

const EmojiPicker = lazy(() => import('emoji-picker-react'));
const MAX = 4000;

/** Mounted once per conversation (keyed), so each chat keeps its own draft. */
export default function MessageInput({ conversationId }) {
  const { sendMessage, emit, drafts } = useChat();
  const { settings } = useSettings();
  const [text, setText] = useState(() => drafts.current.get(conversationId) || '');
  const [picker, setPicker] = useState(false);
  const input = useRef(null);
  const wrapper = useRef(null);
  const typing = useRef({ lastSent: 0, timer: null });

  const stopTyping = () => {
    clearTimeout(typing.current.timer);
    if (typing.current.lastSent) emit('stop_typing', { conversationId });
    typing.current.lastSent = 0;
  };
  const stopRef = useRef(stopTyping);
  useEffect(() => {
    stopRef.current = stopTyping;
  });
  useEffect(() => () => stopRef.current(), []);

  useEffect(() => {
    // Autofocus only with a precise pointer, so phones don't open the keyboard unasked.
    if (window.matchMedia('(pointer: fine)').matches) input.current.focus();
  }, []);

  useLayoutEffect(() => {
    const el = input.current;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight + 2, 140)}px`;
  }, [text]);

  useEffect(() => {
    if (!picker) return undefined;
    const close = (e) => {
      if (e.type === 'keydown' ? e.key === 'Escape' : !wrapper.current.contains(e.target)) setPicker(false);
    };
    document.addEventListener('pointerdown', close);
    document.addEventListener('keydown', close);
    return () => {
      document.removeEventListener('pointerdown', close);
      document.removeEventListener('keydown', close);
    };
  }, [picker]);

  const change = (value) => {
    setText(value);
    drafts.current.set(conversationId, value);
    if (!value.trim()) return stopTyping();
    if (Date.now() - typing.current.lastSent > 2000) {
      typing.current.lastSent = Date.now();
      emit('typing', { conversationId });
    }
    clearTimeout(typing.current.timer);
    typing.current.timer = setTimeout(stopTyping, 2500);
  };

  const submit = (e) => {
    e?.preventDefault();
    const value = text.trim();
    if (!value) return;
    stopTyping();
    sendMessage(conversationId, value);
    setText('');
    drafts.current.delete(conversationId);
    setPicker(false);
    input.current.focus();
  };

  const addEmoji = ({ emoji }) => {
    const { selectionStart, selectionEnd } = input.current;
    const next = text.slice(0, selectionStart) + emoji + text.slice(selectionEnd);
    if (next.length <= MAX) change(next);
  };

  return (
    <div ref={wrapper} className="relative border-t border-line bg-surface p-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] sm:p-3">
      {picker && (
        <div className="absolute bottom-full left-2 z-20 mb-2 w-[min(22rem,calc(100%-1rem))]">
          <Suspense
            fallback={
              <div className="card text-center">
                <Spinner label="Loading emoji" />
              </div>
            }
          >
            <EmojiPicker
              onEmojiClick={addEmoji}
              theme={settings.theme}
              emojiStyle="native"
              width="100%"
              height={340}
              lazyLoadEmojis
              autoFocusSearch={false}
              previewConfig={{ showPreview: false }}
            />
          </Suspense>
        </div>
      )}
      <form onSubmit={submit} className="flex items-end gap-1.5">
        <button type="button" className="icon-btn !size-11" onClick={() => setPicker((p) => !p)} aria-label="Emoji" aria-expanded={picker}>
          <Smile className="size-5" />
        </button>
        <textarea
          ref={input}
          rows={1}
          value={text}
          maxLength={MAX}
          placeholder="Type a message"
          aria-label="Message"
          className="input scroll-area min-w-0 flex-1 resize-none py-2.5 leading-5"
          onChange={(e) => change(e.target.value)}
          onBlur={stopTyping}
          onKeyDown={(e) => {
            // isComposing avoids sending while an input method is still building a character.
            if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) submit(e);
          }}
        />
        <button type="submit" className="btn-primary !size-11 !px-0" disabled={!text.trim()} aria-label="Send">
          <SendHorizontal className="size-5" />
        </button>
      </form>
      {text.length > MAX - 200 && <p className="pt-1 text-right text-xs text-muted">{MAX - text.length} characters left</p>}
    </div>
  );
}
