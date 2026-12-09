import { Component, ElementRef, ViewChild, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { catchError, of } from 'rxjs';
import { ChatService, ChatTurn } from '../../../core/services/chat.service';

const STORAGE_KEY = 'tfa-chat-history';
const MAX_STORED_TURNS = 20;

const GREETING: ChatTurn = {
  role: 'assistant',
  content: "Hi, I'm Fitzy, The Auth Fit's shopping assistant! Ask me about an order, sizing, stock, or our shipping/returns policies."
};

/**
 * Floating AI support chat widget - present on every storefront page (added once in
 * app.component.ts), not the admin area. Conversation history is kept in localStorage purely as
 * a per-browser convenience (so a page refresh/navigation doesn't lose context) - it is never
 * read back by the server, which only ever sees whatever history this component sends on each
 * request. Wrapped in try/catch since localStorage can throw in some private-browsing modes; the
 * widget still works, it just won't remember the conversation across a reload in that case.
 */
@Component({
  selector: 'tfa-chat-widget',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
  <div class="tfa-chat-root">
    @if (open()) {
      <div class="tfa-chat-panel shadow-lg">
        <div class="tfa-chat-header d-flex align-items-center justify-content-between px-3 py-2">
          <div>
            <div class="fw-semibold">Fitzy</div>
            <div class="small opacity-75">The Auth Fit's shopping assistant</div>
          </div>
          <button type="button" class="btn btn-sm btn-link text-white p-0" (click)="close()" aria-label="Close chat">
            <i class="bi bi-x-lg"></i>
          </button>
        </div>

        <div class="tfa-chat-messages px-3 py-2" #scrollEl>
          @for (m of messages(); track $index) {
            <div class="tfa-chat-row" [class.tfa-chat-row-user]="m.role === 'user'">
              <div class="tfa-chat-bubble" [class.tfa-chat-bubble-user]="m.role === 'user'">{{ m.content }}</div>
            </div>
          }
          @if (loading()) {
            <div class="tfa-chat-row">
              <div class="tfa-chat-bubble tfa-chat-typing">
                <span></span><span></span><span></span>
              </div>
            </div>
          }
          @if (error()) {
            <div class="tfa-chat-row">
              <div class="tfa-chat-bubble tfa-chat-bubble-error">{{ error() }}</div>
            </div>
          }
        </div>

        <form class="tfa-chat-input d-flex gap-2 px-2 py-2" (ngSubmit)="send()">
          <input
            type="text"
            class="form-control form-control-sm"
            placeholder="Type your question..."
            [(ngModel)]="draft"
            name="chatDraft"
            [disabled]="loading()"
            maxlength="2000"
            autocomplete="off" />
          <button type="submit" class="btn btn-sm tfa-chat-send" [disabled]="loading() || !draft().trim()">
            <i class="bi bi-send"></i>
          </button>
        </form>
      </div>
    }

    <button type="button" class="tfa-chat-fab shadow" (click)="toggle()" [attr.aria-label]="open() ? 'Close support chat' : 'Open support chat'">
      <i class="bi" [class.bi-chat-dots-fill]="!open()" [class.bi-x-lg]="open()"></i>
    </button>
  </div>
  `,
  styles: [`
    /* Uses the storefront theme's own brand colors (--tp-theme-primary / --tp-theme-secondary,
       defined in assets/css/main.css) rather than inventing new ones, so Fitzy reads as part of
       the site rather than a bolted-on generic widget. Falls back to literal hex values in case
       this component ever renders somewhere those custom properties aren't defined. */
    .tfa-chat-root { position: fixed; right: 20px; bottom: 20px; z-index: 1050; }
    .tfa-chat-fab {
      width: 58px; height: 58px; border-radius: 50%; border: none;
      background: linear-gradient(135deg, var(--tp-theme-primary, #0989FF), var(--tp-theme-secondary, #821F40));
      color: #fff; font-size: 1.4rem;
      display: flex; align-items: center; justify-content: center; margin-left: auto;
      transition: transform .15s ease;
    }
    .tfa-chat-fab:hover { transform: scale(1.06); }
    .tfa-chat-panel {
      width: 340px; max-width: calc(100vw - 32px); height: 460px; max-height: 70vh;
      background: #fff; border-radius: 14px; overflow: hidden;
      display: flex; flex-direction: column; margin-bottom: 12px;
      box-shadow: 0 10px 30px rgba(9, 137, 255, 0.18);
    }
    .tfa-chat-header {
      background: linear-gradient(135deg, var(--tp-theme-primary, #0989FF), var(--tp-theme-secondary, #821F40));
      color: #fff;
    }
    .tfa-chat-messages { flex: 1 1 auto; overflow-y: auto; display: flex; flex-direction: column; gap: 8px; background: #fbfcff; }
    .tfa-chat-row { display: flex; }
    .tfa-chat-row-user { justify-content: flex-end; }
    .tfa-chat-bubble {
      max-width: 85%; padding: 8px 12px; border-radius: 12px; background: #eef2f7; color: #1a1a1a;
      font-size: 0.9rem; white-space: pre-line; word-break: break-word;
    }
    .tfa-chat-bubble-user { background: var(--tp-theme-primary, #0989FF); color: #fff; }
    .tfa-chat-bubble-error { background: #fdecea; color: #8a1f11; }
    .tfa-chat-typing span {
      display: inline-block; width: 6px; height: 6px; margin-right: 3px; border-radius: 50%;
      background: var(--tp-theme-primary, #0989FF); opacity: 0.4; animation: tfa-chat-blink 1.2s infinite;
    }
    .tfa-chat-typing span:nth-child(2) { animation-delay: 0.2s; }
    .tfa-chat-typing span:nth-child(3) { animation-delay: 0.4s; }
    @keyframes tfa-chat-blink { 0%, 80%, 100% { opacity: 0.4; } 40% { opacity: 1; } }
    .tfa-chat-input { border-top: 1px solid #eee; }
    .tfa-chat-send {
      background: var(--tp-theme-primary, #0989FF); color: #fff; border: none;
    }
    .tfa-chat-send:disabled { opacity: 0.5; }
  `]
})
export class ChatWidgetComponent {
  private chat = inject(ChatService);
  @ViewChild('scrollEl') private scrollEl?: ElementRef<HTMLDivElement>;

  open = signal(false);
  messages = signal<ChatTurn[]>(this.readStored());
  draft = signal('');
  loading = signal(false);
  error = signal<string | null>(null);

  toggle(): void {
    this.open.update((v) => !v);
    if (this.open()) queueMicrotask(() => this.scrollToBottom());
  }

  close(): void {
    this.open.set(false);
  }

  send(): void {
    const text = this.draft().trim();
    if (!text || this.loading()) return;

    this.error.set(null);
    this.draft.set('');
    const next = [...this.messages(), { role: 'user', content: text } as ChatTurn];
    this.messages.set(next);
    this.persist(next);
    this.loading.set(true);
    queueMicrotask(() => this.scrollToBottom());

    this.chat.send(next).pipe(
      catchError(() => of(null))
    ).subscribe((res) => {
      this.loading.set(false);
      if (!res) {
        this.error.set("Sorry, I couldn't reach support chat just now. Please try again in a moment.");
        return;
      }
      const withReply = [...this.messages(), { role: 'assistant', content: res.reply } as ChatTurn];
      this.messages.set(withReply);
      this.persist(withReply);
      queueMicrotask(() => this.scrollToBottom());
    });
  }

  private scrollToBottom(): void {
    const el = this.scrollEl?.nativeElement;
    if (el) el.scrollTop = el.scrollHeight;
  }

  private persist(history: ChatTurn[]): void {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(history.slice(-MAX_STORED_TURNS)));
    } catch {
      // Private browsing / storage disabled - the widget still works for this session.
    }
  }

  private readStored(): ChatTurn[] {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      const parsed = raw ? (JSON.parse(raw) as ChatTurn[]) : null;
      return parsed && parsed.length > 0 ? parsed : [GREETING];
    } catch {
      return [GREETING];
    }
  }
}
