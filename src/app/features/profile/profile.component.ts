import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { ToastrService } from 'ngx-toastr';
import { AuthService } from '../../core/services/auth.service';
import { environment } from '../../../environments/environment';
import { SearchableSelectComponent } from '../../core/components/searchable-select.component';
import { INDIAN_STATES_AND_UTS } from '../../core/utils/indian-states';

interface Profile { id: string; phone: string; fullName?: string; email?: string; gender?: string; }

interface SavedAddress {
  id: string; label?: string; line1: string; line2?: string; landmark?: string;
  city: string; state: string; pincode: string; country: string; isDefault: boolean;
}

const ADDRESS_TYPES = ['Home', 'Work', 'Other'] as const;

/** My profile: edit name, email, the optional gender, and manage saved delivery addresses -
 * the same add/edit address form as checkout, so an address a shopper fixes here (or adds
 * ahead of time) shows up pre-selected the next time they check out. */
@Component({
  selector: 'tfa-profile',
  standalone: true,
  imports: [CommonModule, FormsModule, SearchableSelectComponent],
  template: `
  <div class="container py-5" style="max-width: 560px;">
    <h1 class="fs-2 mb-1" style="font-family: var(--tp-ff-heading);">My profile</h1>
    <p class="text-muted mb-4">Keep your details up to date - your name appears on orders and deliveries.</p>

    @if (loading()) {
      <p class="text-muted">Loading...</p>
    } @else {
      <form (ngSubmit)="save()">
        <div class="mb-3">
          <label class="form-label">Phone number</label>
          <input class="form-control" [value]="phone" disabled />
          <div class="form-text">This is your sign-in number, so it can't be changed here.</div>
        </div>

        <div class="mb-3">
          <label class="form-label">Full name <span class="text-danger">*</span></label>
          <input class="form-control" [class.is-invalid]="nameError()" [ngModel]="fullName" (ngModelChange)="onFullNameChange($event)" name="fullName" maxlength="200" autocomplete="name" />
          @if (nameError()) { <div class="invalid-feedback d-block">{{ nameError() }}</div> }
        </div>

        <div class="mb-3">
          <label class="form-label">Email <span class="text-muted small">(optional)</span></label>
          <input class="form-control" [class.is-invalid]="emailError()" type="email" [ngModel]="email" (ngModelChange)="onEmailChange($event)" name="email" maxlength="200" autocomplete="email" />
          @if (emailError()) { <div class="invalid-feedback d-block">{{ emailError() }}</div> }
          <div class="form-text">Adding your email gets you invoices and order updates in your inbox too.</div>
        </div>

        <div class="mb-4">
          <label class="form-label">Gender <span class="text-muted small">(optional)</span></label>
          <select class="form-select" [(ngModel)]="gender" name="gender">
            <option value="">Prefer not to say</option>
            <option value="MALE">Male</option>
            <option value="FEMALE">Female</option>
            <option value="OTHER">Other</option>
          </select>
        </div>

        @if (error()) { <p class="text-danger small">{{ error() }}</p> }

        <button type="submit" class="tp-btn tp-btn-2 py-3 px-5" [disabled]="saving()">
          {{ saving() ? 'Saving...' : 'Save changes' }}
        </button>
      </form>

      <hr class="my-5" />

      <h2 class="fs-4 mb-1" style="font-family: var(--tp-ff-heading);">Saved addresses</h2>
      <p class="text-muted mb-3">Edit or add delivery addresses here so they're ready to pick at checkout.</p>

      @if (addressesLoading()) {
        <p class="text-muted">Loading...</p>
      } @else {
        @if (savedAddresses().length > 0) {
          <div class="d-flex flex-column gap-2 mb-3">
            @for (a of savedAddresses(); track a.id) {
              <div class="p-3 rounded-3" style="border:1px solid var(--tp-border-primary);">
                @if (confirmDeleteId() === a.id) {
                  <p class="mb-2 small">Delete this address?</p>
                  <div class="d-flex gap-2">
                    <button type="button" class="btn btn-sm btn-danger" [disabled]="deletingId() === a.id" (click)="confirmDelete(a.id)">
                      {{ deletingId() === a.id ? 'Deleting...' : 'Yes, delete' }}
                    </button>
                    <button type="button" class="btn btn-sm btn-link" (click)="confirmDeleteId.set(null)">Cancel</button>
                  </div>
                } @else {
                  <div class="d-flex gap-2">
                    <div class="flex-grow-1">
                      <div class="fw-semibold">{{ a.label || 'Home' }} @if (a.isDefault) { <span class="text-muted small fw-normal">(default)</span> }</div>
                      <div class="small text-muted">
                        {{ a.line1 }}@if (a.line2) {, {{ a.line2 }}}, {{ a.city }}, {{ a.state }} {{ a.pincode }}
                        @if (a.landmark) { <br />Landmark: {{ a.landmark }} }
                      </div>
                    </div>
                    <div class="d-flex flex-column flex-sm-row gap-1 align-self-start">
                      <button type="button" class="btn btn-sm btn-link px-0" (click)="editAddress(a)">Edit</button>
                      <button type="button" class="btn btn-sm btn-link px-0 text-danger" (click)="confirmDeleteId.set(a.id)">Delete</button>
                    </div>
                  </div>
                }
              </div>
            }
          </div>
        }

        @if (showAddressForm()) {
          <div class="rounded-3 p-3 mb-3" style="border:1px solid var(--tp-border-primary);">
            <div class="row g-3">
              <div class="col-12">
                <label class="small text-muted mb-1 d-block">Address type</label>
                <div class="d-flex gap-2">
                  @for (t of addressTypes; track t) {
                    <button type="button" class="btn btn-sm" [class.active]="addressForm.label === t"
                            style="border:1px solid var(--tp-border-primary);"
                            [style.background]="addressForm.label === t ? 'var(--tfa-moss, #4A5A3F)' : 'transparent'"
                            [style.color]="addressForm.label === t ? '#fff' : 'inherit'"
                            [style.borderColor]="addressForm.label === t ? 'var(--tfa-moss, #4A5A3F)' : 'var(--tp-border-primary)'"
                            (click)="addressForm.label = t">{{ t }}</button>
                  }
                </div>
              </div>
              <div class="col-12">
                <input class="form-control" [class.is-invalid]="addressFieldErrors().line1" placeholder="Address line 1 *" name="line1"
                       [ngModel]="addressForm.line1" (ngModelChange)="onAddressFieldChange('line1', $event)" />
                @if (addressFieldErrors().line1) { <p class="small text-danger mt-1 mb-0">{{ addressFieldErrors().line1 }}</p> }
              </div>
              <div class="col-12"><input class="form-control" placeholder="Address line 2 (optional)" name="line2" [(ngModel)]="addressForm.line2" /></div>
              <div class="col-12"><input class="form-control" placeholder="Landmark (optional) - e.g. Near City Mall" name="landmark" [(ngModel)]="addressForm.landmark" /></div>
              <div class="col-md-4">
                <input class="form-control" [class.is-invalid]="addressFieldErrors().city" placeholder="City *" name="city"
                       [ngModel]="addressForm.city" (ngModelChange)="onAddressFieldChange('city', $event)" />
                @if (addressFieldErrors().city) { <p class="small text-danger mt-1 mb-0">{{ addressFieldErrors().city }}</p> }
              </div>
              <div class="col-md-4">
                <tfa-searchable-select [options]="indianStates" [invalid]="!!addressFieldErrors().state" placeholder="State *"
                       [value]="addressForm.state" (valueChange)="onAddressFieldChange('state', $event)" />
                @if (addressFieldErrors().state) { <p class="small text-danger mt-1 mb-0">{{ addressFieldErrors().state }}</p> }
              </div>
              <div class="col-md-4">
                <input class="form-control" [class.is-invalid]="addressFieldErrors().pincode" placeholder="Pincode *" inputmode="numeric" maxlength="6" name="pincode"
                       [ngModel]="addressForm.pincode" (ngModelChange)="onPincodeChange($event)" />
                @if (addressFieldErrors().pincode) { <p class="small text-danger mt-1 mb-0">{{ addressFieldErrors().pincode }}</p> }
              </div>
            </div>

            @if (addressError()) { <p class="text-danger small mt-3 mb-0">{{ addressError() }}</p> }

            <div class="d-flex gap-2 mt-3">
              <button type="button" class="tp-btn tp-btn-2 py-2 px-4" [disabled]="addressSaving()" (click)="saveAddress()">
                {{ addressSaving() ? 'Saving...' : (editingAddressId() ? 'Save changes' : 'Add address') }}
              </button>
              <button type="button" class="btn btn-sm btn-link" (click)="cancelAddressForm()">Cancel</button>
            </div>
          </div>
        } @else {
          @if (savedAddresses().length < maxAddresses) {
            <button type="button" class="btn btn-sm" style="border:1px solid var(--tp-border-primary);" (click)="startNewAddress()">+ Add new address</button>
          } @else {
            <p class="small text-muted mb-0">You've saved the maximum of {{ maxAddresses }} addresses. Remove one to add another.</p>
          }
        }
      }
    }
  </div>
  `
})
export class ProfileComponent implements OnInit {
  private http = inject(HttpClient);
  private auth = inject(AuthService);
  private toastr = inject(ToastrService);

  loading = signal(true);
  saving = signal(false);
  error = signal('');
  nameError = signal('');
  emailError = signal('');

  phone = '';
  fullName = '';
  email = '';
  gender = '';

  // ---------- Saved addresses ----------
  addressesLoading = signal(true);
  savedAddresses = signal<SavedAddress[]>([]);
  showAddressForm = signal(false);
  // Set while the form holds an existing saved address rather than a brand-new one (via
  // editAddress() below) - saveAddress() checks this to PUT an update instead of POSTing a
  // duplicate. Null means "adding a new address".
  editingAddressId = signal<string | null>(null);
  addressForm = { label: 'Home' as string, line1: '', line2: '', landmark: '', city: '', state: '', pincode: '', country: 'India' };
  addressFieldErrors = signal<{ line1?: string; city?: string; state?: string; pincode?: string }>({});
  addressSaving = signal(false);
  addressError = signal('');
  confirmDeleteId = signal<string | null>(null);
  deletingId = signal<string | null>(null);
  readonly addressTypes = ADDRESS_TYPES;
  readonly indianStates = INDIAN_STATES_AND_UTS;
  readonly maxAddresses = 5;

  ngOnInit(): void {
    this.http.get<Profile>(`${environment.apiBaseUrl}/account/profile`).subscribe({
      next: (p) => {
        this.phone = p.phone;
        this.fullName = p.fullName ?? '';
        this.email = p.email ?? '';
        this.gender = p.gender ?? '';
        this.loading.set(false);
      },
      error: () => { this.loading.set(false); this.error.set('Could not load your profile.'); }
    });
    this.loadAddresses();
  }

  private loadAddresses(): void {
    this.addressesLoading.set(true);
    this.http.get<SavedAddress[]>(`${environment.apiBaseUrl}/orders/addresses`).subscribe({
      next: (list) => { this.savedAddresses.set(list); this.addressesLoading.set(false); },
      error: () => { this.addressesLoading.set(false); }
    });
  }

  startNewAddress(): void {
    this.editingAddressId.set(null);
    this.addressForm = { label: 'Home', line1: '', line2: '', landmark: '', city: '', state: '', pincode: '', country: 'India' };
    this.addressFieldErrors.set({});
    this.addressError.set('');
    this.showAddressForm.set(true);
  }

  editAddress(a: SavedAddress): void {
    this.editingAddressId.set(a.id);
    this.addressForm = {
      label: a.label || 'Home', line1: a.line1, line2: a.line2 || '', landmark: a.landmark || '',
      city: a.city, state: a.state, pincode: a.pincode, country: a.country || 'India'
    };
    this.addressFieldErrors.set({});
    this.addressError.set('');
    this.showAddressForm.set(true);
  }

  cancelAddressForm(): void {
    this.showAddressForm.set(false);
    this.editingAddressId.set(null);
    this.addressFieldErrors.set({});
    this.addressError.set('');
  }

  /** Same per-field pattern as the name/email fields above: re-run on every keystroke so a
   * red error clears the instant it's fixed, not just on the next Save click. */
  private validateAddressField(field: 'line1' | 'city' | 'state' | 'pincode'): void {
    const next = { ...this.addressFieldErrors() };
    switch (field) {
      case 'line1':
        if (this.addressForm.line1.trim()) delete next.line1; else next.line1 = 'Address line 1 is required.';
        break;
      case 'city':
        if (this.addressForm.city.trim()) delete next.city; else next.city = 'City is required.';
        break;
      case 'state':
        if (this.addressForm.state.trim()) delete next.state; else next.state = 'State is required.';
        break;
      case 'pincode':
        if (!this.addressForm.pincode.trim()) next.pincode = 'Pincode is required.';
        else if (this.addressForm.pincode.length !== 6) next.pincode = 'Enter a valid 6-digit pincode.';
        else delete next.pincode;
        break;
    }
    this.addressFieldErrors.set(next);
  }

  onAddressFieldChange(field: 'line1' | 'city' | 'state', value: string): void {
    this.addressForm[field] = value;
    this.validateAddressField(field);
  }

  onPincodeChange(value: string): void {
    this.addressForm.pincode = (value || '').replace(/\D/g, '').slice(0, 6);
    this.validateAddressField('pincode');
  }

  saveAddress(): void {
    this.addressError.set('');
    this.validateAddressField('line1');
    this.validateAddressField('city');
    this.validateAddressField('state');
    this.validateAddressField('pincode');
    if (Object.keys(this.addressFieldErrors()).length > 0) {
      this.addressError.set('Please fix the highlighted fields.');
      return;
    }

    this.addressSaving.set(true);
    const editingId = this.editingAddressId();
    const save$ = editingId
      ? this.http.put<SavedAddress>(`${environment.apiBaseUrl}/orders/addresses/${editingId}`, this.addressForm)
      : this.http.post<SavedAddress>(`${environment.apiBaseUrl}/orders/addresses`, this.addressForm);

    save$.subscribe({
      next: (savedAddress) => {
        this.savedAddresses.update((list) => {
          const exists = list.some((a) => a.id === savedAddress.id);
          return exists ? list.map((a) => a.id === savedAddress.id ? savedAddress : a) : [...list, savedAddress];
        });
        this.addressSaving.set(false);
        this.showAddressForm.set(false);
        this.editingAddressId.set(null);
        this.toastr.success(editingId ? 'Address updated.' : 'Address added.');
      },
      error: (err) => {
        this.addressSaving.set(false);
        this.addressError.set(err?.error?.message ?? 'Could not save this address. Please try again.');
      }
    });
  }

  confirmDelete(id: string): void {
    this.deletingId.set(id);
    this.http.delete(`${environment.apiBaseUrl}/orders/addresses/${id}`).subscribe({
      next: () => {
        this.savedAddresses.update((list) => list.filter((a) => a.id !== id));
        this.deletingId.set(null);
        this.confirmDeleteId.set(null);
        this.toastr.success('Address removed.');
      },
      error: (err) => {
        this.deletingId.set(null);
        this.toastr.error(err?.error?.message ?? 'Could not delete this address.');
      }
    });
  }

  private readonly emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  /** Re-run on every keystroke (see the template's (ngModelChange) handlers below) as well as
   * on Save, so a field's red error clears the instant it's actually fixed instead of staying
   * stuck until the next Save click. */
  private validateName(): void {
    this.nameError.set(this.fullName.trim().length < 2 ? 'Enter your full name.' : '');
  }

  private validateEmail(): void {
    const email = this.email.trim();
    this.emailError.set(email.length > 0 && !this.emailPattern.test(email) ? 'Enter a valid email address.' : '');
  }

  onFullNameChange(value: string): void {
    this.fullName = value;
    this.validateName();
  }

  onEmailChange(value: string): void {
    this.email = value;
    this.validateEmail();
  }

  save(): void {
    this.error.set('');
    this.validateName();
    this.validateEmail();

    if (this.nameError() || this.emailError()) {
      return;
    }

    const name = this.fullName.trim();
    const email = this.email.trim();

    this.saving.set(true);
    this.http.put<Profile>(`${environment.apiBaseUrl}/account/profile`, {
      fullName: name, email: email, gender: this.gender
    }).subscribe({
      next: (p) => {
        this.saving.set(false);
        this.auth.updateUser({ fullName: p.fullName, email: p.email, gender: p.gender });
        this.toastr.success('Profile updated.');
      },
      error: (err) => {
        this.saving.set(false);
        this.error.set(err?.error?.message ?? 'Could not save your profile. Please try again.');
      }
    });
  }
}
