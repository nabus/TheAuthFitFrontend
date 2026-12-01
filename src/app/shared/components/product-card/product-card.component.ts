import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { ProductListItem } from '../../../core/models/models';

/**
 * The theme's real product-item-two card (tp-product-item-2 / tp-product-thumb-2 /
 * tp-product-content-2 / tp-product-price-wrapper-2, etc.) so product cards render with
 * the exact fonts/spacing/hover behavior from the Shofy fashion demo. Wishlist/compare/
 * quick-view action buttons are omitted (those features were cut) - only "select
 * options" remains, linking to the product page where size/color/quantity are chosen.
 */
@Component({
  selector: 'tfa-product-card',
  standalone: true,
  imports: [CommonModule, RouterLink],
  template: `
  <div class="tp-product-item-2 mb-40">
    <div class="tp-product-thumb-2 p-relative z-index-1 fix w-img" style="background-color: #f2f3f5">
      <a [routerLink]="['/product', product.slug]"><img [src]="product.primaryImageUrl || placeholderImg" [alt]="product.name"></a>
      @if (product.isUnisex || !product.inStock) {
        <div class="tp-product-badge d-flex flex-column align-items-end gap-1">
          @if (product.isUnisex) { <span>Unisex</span> }
          @if (!product.inStock) { <span class="product-hot">out-of-stock</span> }
        </div>
      }
      <div class="tp-product-action-2 tp-product-action-blackStyle">
        <div class="tp-product-action-item-2 d-flex flex-column">
          <a [routerLink]="['/product', product.slug]" class="tp-product-action-btn-2 tp-product-add-cart-btn">
            <i class="bi bi-bag-plus"></i>
            <span class="tp-product-tooltip tp-product-tooltip-right">Select options</span>
          </a>
        </div>
      </div>
    </div>
    <div class="tp-product-content-2 pt-15">
      <div class="tp-product-tag-2"><a [routerLink]="['/product', product.slug]">{{ product.brandName || 'The Auth Fit' }}</a></div>
      <h3 class="tp-product-title-2"><a [routerLink]="['/product', product.slug]">{{ product.name }}</a></h3>
      <div class="tp-product-price-wrapper-2">
        @if (product.discountPrice) {
          <span class="tp-product-price-2 old-price">&#8377;{{ product.price }}</span>
          <span class="tp-product-price-2 new-price">&#8377;{{ product.discountPrice }}</span>
        } @else {
          <span class="tp-product-price-2 new-price">&#8377;{{ product.price }}</span>
        }
      </div>
    </div>
  </div>
  `
})
export class ProductCardComponent {
  @Input({ required: true }) product!: ProductListItem;
  placeholderImg = 'https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?w=600&q=80';
}
