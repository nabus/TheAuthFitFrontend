import { Component, Input, Output, EventEmitter, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

/**
 * A plain text input that turns into a filterable dropdown list on focus - used for the State
 * field on address forms (checkout + profile) so a shopper picks from the real list of Indian
 * states/UTs instead of free-typing (and getting "Delhi"/"New Delhi"/"NCT of Delhi" variants of
 * the same place). Not a reactive-forms control - follows this codebase's existing
 * [ngModel]/(ngModelChange)-pair pattern instead (see onAddressFieldChange() on the forms that
 * use it), so it takes a plain `value`/`valueChange` pair rather than implementing
 * ControlValueAccessor.
 *
 * Selecting an option is wired to the option button's (mousedown), with preventDefault() on
 * that same event - this fires and commits the value *before* the input's blur would otherwise
 * close the dropdown, so there's no race between "the click landed" and "the list already
 * disappeared" (a more common failure mode here than it looks).
 */
@Component({
  selector: 'tfa-searchable-select',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
  <div class="tfa-searchable-select position-relative">
    <input
      class="form-control"
      [class.is-invalid]="invalid"
      [placeholder]="placeholder"
      autocomplete="off"
      [ngModel]="open() ? query() : value"
      (ngModelChange)="onInput($event)"
      (focus)="onFocus()"
      (blur)="onBlur()"
    />
    @if (open()) {
      <div class="tfa-searchable-select-list">
        @if (filtered().length > 0) {
          @for (opt of filtered(); track opt) {
            <button type="button" class="tfa-searchable-select-item" [class.active]="opt === value"
                    (mousedown)="$event.preventDefault(); select(opt)">{{ opt }}</button>
          }
        } @else {
          <div class="tfa-searchable-select-empty small text-muted">No matches</div>
        }
      </div>
    }
  </div>
  `,
  styles: [`
    .tfa-searchable-select-list {
      position: absolute; top: calc(100% + 2px); left: 0; right: 0; z-index: 20;
      max-height: 230px; overflow-y: auto; background: #fff;
      border: 1px solid var(--tp-border-primary); border-radius: 6px;
      box-shadow: 0 6px 16px rgba(0,0,0,0.12);
    }
    .tfa-searchable-select-item {
      display: block; width: 100%; text-align: left; padding: 0.45rem 0.75rem;
      border: none; background: none; font-size: 0.9rem; cursor: pointer;
    }
    .tfa-searchable-select-item:hover, .tfa-searchable-select-item.active { background: var(--tp-theme-primary-light, #f1f4ff); }
    .tfa-searchable-select-empty { padding: 0.5rem 0.75rem; }
  `]
})
export class SearchableSelectComponent {
  @Input() options: readonly string[] = [];
  @Input() value = '';
  @Input() placeholder = 'Select...';
  @Input() invalid = false;
  @Output() valueChange = new EventEmitter<string>();

  open = signal(false);
  query = signal('');

  filtered = computed(() => {
    const q = this.query().trim().toLowerCase();
    if (!q) return this.options;
    return this.options.filter((o) => o.toLowerCase().includes(q));
  });

  onFocus(): void {
    this.query.set('');
    this.open.set(true);
  }

  onInput(v: string): void {
    this.query.set(v);
    this.open.set(true);
  }

  select(opt: string): void {
    this.value = opt;
    this.valueChange.emit(opt);
    this.open.set(false);
    this.query.set('');
  }

  onBlur(): void {
    // Closes the list on a click/tab away that isn't one of the option buttons above (those
    // commit via mousedown+preventDefault before this ever fires - see the class comment).
    this.open.set(false);
    this.query.set('');
  }
}
