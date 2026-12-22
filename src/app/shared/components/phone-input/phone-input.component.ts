import { Component, OnInit, forwardRef, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import {
  FormsModule, NG_VALUE_ACCESSOR, NG_VALIDATORS, ControlValueAccessor, Validator,
  AbstractControl, ValidationErrors
} from '@angular/forms';
import { CountryService } from '../../../core/services/country.service';
import { Country } from '../../../core/models/models';

// 10 digits, first digit 6-9 - the valid range for an Indian mobile number (landline/other
// numbers use different lengths/prefixes and aren't accepted here).
const INDIA_MOBILE_PATTERN = /^[6-9]\d{9}$/;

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
  }, {
    provide: NG_VALIDATORS,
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
    <input class="form-control" type="tel" inputmode="numeric" placeholder="98765 43210" maxlength="10"
           [(ngModel)]="localNumber" (ngModelChange)="emit()" (blur)="touched = true" [disabled]="disabled" />
  </div>
  @if (touched && localNumber && !isValid()) {
    <div class="small text-danger mt-1">Enter a valid 10-digit Indian mobile number (starts with 6-9).</div>
  }
  `
})
export class PhoneInputComponent implements OnInit, ControlValueAccessor, Validator {
  private countryService = inject(CountryService);

  countries: Country[] = [];
  selectedDialCode = '+91';
  localNumber = '';
  disabled = false;
  touched = false;
  private onValidatorChange: () => void = () => {};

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

  /** True once the number is a complete, validly-formatted Indian mobile number. Only
   * enforced for +91 (the one dial code selectable today - see the class doc comment);
   * another country's number just isn't length/prefix-checked here. */
  isValid(): boolean {
    if (this.selectedDialCode !== '+91') return true;
    return INDIA_MOBILE_PATTERN.test(this.localNumber);
  }

  emit(): void {
    // Digits only, capped at 10 - an Indian mobile number is never longer than that, so
    // anything past the 10th digit is almost certainly a typo/paste error, not a real number.
    const digitsOnly = this.localNumber.replace(/\D/g, '').slice(0, 10);
    if (digitsOnly !== this.localNumber) this.localNumber = digitsOnly;
    const full = digitsOnly ? `${this.selectedDialCode}${digitsOnly}` : '';
    this.onChange(full);
    this.onTouched();
    this.onValidatorChange();
  }

  validate(_control: AbstractControl): ValidationErrors | null {
    if (!this.localNumber) return null; // emptiness is the host form's "required" to enforce
    return this.isValid() ? null : { invalidIndianMobile: true };
  }

  registerOnValidatorChange(fn: () => void): void { this.onValidatorChange = fn; }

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