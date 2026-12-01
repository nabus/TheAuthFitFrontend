import { Component, OnInit, forwardRef, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule, NG_VALUE_ACCESSOR, ControlValueAccessor } from '@angular/forms';
import { CountryService } from '../../../core/services/country.service';
import { Country } from '../../../core/models/models';

/**
 * Country-code + local-number phone input, used on Signup, Login, and anywhere else a
 * phone number is shown/collected. Emits a single E.164 string (e.g. "+91XXXXXXXXXX") as
 * its ngModel value, keeping the dial-code lookup logic in one place. Only India is
 * selectable today (per the current requirement); the dropdown widens automatically as
 * more rows are added to the countries table - no template changes needed.
 */
@Component({
  selector: 'tfa-phone-input',
  standalone: true,
  imports: [CommonModule, FormsModule],
  providers: [{
    provide: NG_VALUE_ACCESSOR,
    useExisting: forwardRef(() => PhoneInputComponent),
    multi: true
  }],
  template: `
  <div class="d-flex gap-2">
    <select class="form-select" style="max-width: 130px;" [(ngModel)]="selectedDialCode" (ngModelChange)="emit()" [disabled]="disabled">
      @for (c of countries; track c.id) {
        <option [value]="c.dialCode">{{ isoToFlag(c.isoCode) }} {{ c.dialCode }}</option>
      }
    </select>
    <input class="form-control" type="tel" placeholder="98765 43210"
           [(ngModel)]="localNumber" (ngModelChange)="emit()" [disabled]="disabled" />
  </div>
  `
})
export class PhoneInputComponent implements OnInit, ControlValueAccessor {
  private countryService = inject(CountryService);

  countries: Country[] = [];
  selectedDialCode = '+91';
  localNumber = '';
  disabled = false;

  private onChange: (value: string) => void = () => {};
  private onTouched: () => void = () => {};

  // Used when the countries API returns nothing or fails, so the picker is never blank.
  private readonly fallback: Country[] = [
    { id: 0, isoCode: 'IN', name: 'India', dialCode: '+91' } as unknown as Country
  ];

  ngOnInit(): void {
    this.countries = this.fallback;
    this.countryService.list().subscribe({
      next: (list) => {
        this.countries = list.length ? list : this.fallback;
        if (!this.countries.some((c) => c.dialCode === this.selectedDialCode)) {
          this.selectedDialCode = this.countries[0].dialCode;
        }
      },
      error: () => { this.countries = this.fallback; }
    });
  }

  /**
   * Computed here in the browser from the plain two-letter ISO code (e.g. "IN"), rather
   * than trusting a literal flag emoji character stored in the database. Flag emoji are
   * 4-byte Unicode sequences that are extremely easy to corrupt in transit - a SQL seed
   * file passed through a terminal/psql client using a non-UTF-8 codepage (common on
   * Windows) can silently mangle them before they ever reach Postgres. Computing the
   * flag from two ASCII letters, entirely within the browser's own Unicode-correct JS
   * runtime, sidesteps that whole class of encoding bugs.
   */
  isoToFlag(isoCode: string): string {
    if (!isoCode || isoCode.length !== 2) return '';
    const codePoints = [...isoCode.toUpperCase()].map((char) => 127397 + char.charCodeAt(0));
    return String.fromCodePoint(...codePoints);
  }

  emit(): void {
    const digitsOnly = this.localNumber.replace(/\D/g, '');
    const full = digitsOnly ? `${this.selectedDialCode}${digitsOnly}` : '';
    this.onChange(full);
    this.onTouched();
  }

  writeValue(value: string): void {
    if (!value) { this.localNumber = ''; return; }
    const match = this.countries.find((c) => value.startsWith(c.dialCode)) ??
      (value.startsWith('+91') ? { dialCode: '+91' } as Country : undefined);
    if (match) {
      this.selectedDialCode = match.dialCode;
      this.localNumber = value.slice(match.dialCode.length);
    } else {
      this.localNumber = value;
    }
  }

  registerOnChange(fn: (value: string) => void): void { this.onChange = fn; }
  registerOnTouched(fn: () => void): void { this.onTouched = fn; }
  setDisabledState(isDisabled: boolean): void { this.disabled = isDisabled; }
}