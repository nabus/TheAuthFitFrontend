import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';

interface SizeRow { size: string; chest: string; length: string; shoulder: string; }

/**
 * Static size-guide page - same "one component, plain data, no API call" pattern as
 * policy-page.component.ts, since this is reference content an admin would rarely change and
 * isn't tied to any one product (every product uses the same S/M/L/XL/XXL lookup values - see
 * LookupController "SIZE" type - so one shared chart is correct for the whole catalogue).
 * Linked from the product detail page's Size selector (product-detail.component.ts).
 */
const TOPS_CM: SizeRow[] = [
  { size: 'S', chest: '91-96', length: '68', shoulder: '43' },
  { size: 'M', chest: '97-102', length: '70', shoulder: '45' },
  { size: 'L', chest: '103-108', length: '72', shoulder: '47' },
  { size: 'XL', chest: '109-114', length: '74', shoulder: '49' },
  { size: 'XXL', chest: '115-121', length: '76', shoulder: '51' }
];

const TOPS_IN: SizeRow[] = [
  { size: 'S', chest: '36-38', length: '27', shoulder: '17' },
  { size: 'M', chest: '38-40', length: '27.5', shoulder: '17.7' },
  { size: 'L', chest: '40-42', length: '28.3', shoulder: '18.5' },
  { size: 'XL', chest: '43-45', length: '29.1', shoulder: '19.3' },
  { size: 'XXL', chest: '45-48', length: '30', shoulder: '20' }
];

@Component({
  selector: 'tfa-size-guide',
  standalone: true,
  imports: [CommonModule, RouterLink],
  template: `
  <div class="container py-5" style="max-width: 760px;">
    <h1 class="fs-2 mb-1" style="font-family: var(--tp-ff-heading);">Size guide</h1>
    <p class="text-muted mb-4">
      A general guide for our tops (t-shirts, shirts, sweatshirts). Measurements can vary slightly
      by style - check the specific product page for any notes on fit (slim/regular/oversized).
    </p>

    <h2 class="fs-5 mt-4 mb-2">How to measure yourself</h2>
    <ul class="mb-4">
      <li><strong>Chest</strong> - wrap the tape around the fullest part of your chest, under the arms.</li>
      <li><strong>Length</strong> - measure from the highest point of the shoulder down to where you want the hem to fall.</li>
      <li><strong>Shoulder</strong> - measure straight across the back, from the edge of one shoulder to the other.</li>
    </ul>
    <p class="text-muted small mb-4">Tip: measure an item you already own and love the fit of, and compare it to the chart below.</p>

    <h2 class="fs-5 mb-2">Tops - centimeters</h2>
    <div class="table-responsive mb-4">
      <table class="table table-sm">
        <thead><tr><th>Size</th><th>Chest</th><th>Length</th><th>Shoulder</th></tr></thead>
        <tbody>
          @for (r of tableCm; track r.size) {
            <tr><td>{{ r.size }}</td><td>{{ r.chest }}</td><td>{{ r.length }}</td><td>{{ r.shoulder }}</td></tr>
          }
        </tbody>
      </table>
    </div>

    <h2 class="fs-5 mb-2">Tops - inches</h2>
    <div class="table-responsive mb-4">
      <table class="table table-sm">
        <thead><tr><th>Size</th><th>Chest</th><th>Length</th><th>Shoulder</th></tr></thead>
        <tbody>
          @for (r of tableIn; track r.size) {
            <tr><td>{{ r.size }}</td><td>{{ r.chest }}</td><td>{{ r.length }}</td><td>{{ r.shoulder }}</td></tr>
          }
        </tbody>
      </table>
    </div>

    <h2 class="fs-5 mt-4 mb-2">Still not sure?</h2>
    <p class="mb-0">
      If you're between two sizes, we'd usually suggest sizing up for a relaxed fit or sizing down
      for a closer one. You can also ask Fitzy (our chat assistant, bottom-right) or
      <a routerLink="/contact">contact us</a> and we'll help you pick.
    </p>
  </div>
  `
})
export class SizeGuideComponent {
  tableCm = TOPS_CM;
  tableIn = TOPS_IN;
}
