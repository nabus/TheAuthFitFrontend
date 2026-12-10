import { Component, OnInit, OnDestroy, inject, signal } from '@angular/core';
import { CommonModule, NgTemplateOutlet } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { ProductService } from '../../core/services/product.service';
import { ProductListItem, ProductFilterOptions } from '../../core/models/models';
import { ProductCardComponent, ProductCardSkeletonComponent } from '../../shared/components/product-card/product-card.component';

const CATEGORIES = [
  { slug: 'men', label: 'Men' },
  { slug: 'women', label: 'Women' },
  { slug: 'unisex', label: 'Unisex' },
  { slug: 'accessories', label: 'Accessories' }
];

// A second, independent filter dimension from CATEGORIES above - "category" is who it's for,
// "type" is what it is. Both AND together server-side (see ProductsController.FilterByCategoryAndSearch),
// so a shopper can land on Gym Wear + Men at once; neither one clears the other.
const TYPES = [
  { slug: 'gym-wear', label: 'Gym Wear' },
  { slug: 'sportswear', label: 'Sportswear' },
  { slug: 'yoga', label: 'Yoga' },
  { slug: 'gear-accessories', label: 'Gear & Accessories' }
];

/**
 * Quieter than the stock Shofy shop page: plain text filters (no boxed widget chrome),
 * a thin active-state underline instead of a filled pill, and the same minimal product
 * card used on the home page. Still a sidebar + grid structure - that part of the layout
 * is standard, functional e-commerce UX rather than a stylistic choice worth changing.
 *
 * Search is also reachable from the header's search icon (navbar.component.ts), which
 * routes here with a ?search= query param - read alongside ?category=/?type= on init.
 * ?category= (Men/Women/Unisex/Accessories) and ?type= (Gym Wear/Sportswear/Yoga/Gear &
 * Accessories) are two independent filter dimensions over the same tagging that AND
 * together server-side - see ProductsController.FilterByCategoryAndSearch.
 */
@Component({
  selector: 'tfa-shop',
  standalone: true,
  imports: [CommonModule, FormsModule, NgTemplateOutlet, ProductCardComponent, ProductCardSkeletonComponent],
  template: `
  <section class="tfa-shop">
    <p class="tfa-shop-crumb">Shop @if (activeTypeLabel() || activeCategoryLabel()) { / {{ pageTitle() }} }</p>

    <div class="tfa-filters-trigger">
      <button type="button" class="tfa-filters-btn" data-bs-toggle="offcanvas" data-bs-target="#tfaShopFilters" aria-controls="tfaShopFilters">
        <i class="bi bi-sliders"></i> Filters
        @if (hasActiveFilters()) { <span class="tfa-filters-dot"></span> }
      </button>
    </div>

    <ng-template #filtersTpl>
      <div class="tfa-filter-group">
        <h2 class="tfa-filter-title">Type</h2>
        <ul class="tfa-filter-list">
          <li><a [class.active]="!type()" (click)="setType(undefined)">All</a></li>
          @for (t of types; track t.slug) {
            <li><a [class.active]="type() === t.slug" (click)="setType(t.slug)">{{ t.label }}</a></li>
          }
        </ul>
      </div>

      <div class="tfa-filter-group">
        <h2 class="tfa-filter-title">Category</h2>
        <ul class="tfa-filter-list">
          <li><a [class.active]="!category()" (click)="setCategory(undefined)">All</a></li>
          @for (c of categories; track c.slug) {
            <li><a [class.active]="category() === c.slug" (click)="setCategory(c.slug)">{{ c.label }}</a></li>
          }
        </ul>
      </div>

      @if (filterOptions().maxPrice > filterOptions().minPrice) {
        <div class="tfa-filter-group">
          <h2 class="tfa-filter-title">Price</h2>
          <div class="tfa-price-slider">
            <div class="tfa-price-track-bg"></div>
            <div class="tfa-price-track-fill"
                 [style.left.%]="trackFillLeftPct()" [style.width.%]="trackFillWidthPct()"></div>
            <input type="range" class="tfa-price-thumb"
                   [min]="filterOptions().minPrice" [max]="filterOptions().maxPrice"
                   [value]="priceMinInput" (input)="onMinPriceInput($event)" />
            <input type="range" class="tfa-price-thumb"
                   [min]="filterOptions().minPrice" [max]="filterOptions().maxPrice"
                   [value]="priceMaxInput" (input)="onMaxPriceInput($event)" />
          </div>
          <div class="tfa-price-values">
            <span>&#8377;{{ priceMinInput }}</span>
            <span>&#8377;{{ priceMaxInput }}</span>
          </div>
        </div>
      }

      @if (filterOptions().colors.length > 0) {
        <div class="tfa-filter-group">
          <h2 class="tfa-filter-title">Color</h2>
          <div class="tfa-color-list">
            @for (c of filterOptions().colors; track c.id) {
              <label class="tfa-color-check">
                <input type="checkbox" [checked]="selectedColorIds.has(c.id)" (change)="toggleColor(c.id)" />
                <span class="tfa-color-swatch" [style.background]="c.swatchHex || '#ccc'"></span>
                {{ c.label }}
              </label>
            }
          </div>
        </div>
      }

      @if (filterOptions().sizes.length > 0) {
        <div class="tfa-filter-group">
          <h2 class="tfa-filter-title">Size</h2>
          <div class="tfa-size-list">
            @for (s of filterOptions().sizes; track s.id) {
              <button type="button" class="tfa-size-chip" [class.active]="selectedSizeIds.has(s.id)"
                      (click)="toggleSize(s.id)">{{ s.code }}</button>
            }
          </div>
        </div>
      }

      @if (filterOptions().brands.length > 0) {
        <div class="tfa-filter-group">
          <h2 class="tfa-filter-title">Brand</h2>
          <div class="tfa-color-list">
            @for (b of filterOptions().brands; track b.id) {
              <label class="tfa-color-check">
                <input type="checkbox" [checked]="selectedBrandIds.has(b.id)" (change)="toggleBrand(b.id)" />
                {{ b.name }}
              </label>
            }
          </div>
        </div>
      }

      <div class="tfa-filter-group">
        <h2 class="tfa-filter-title">Rating</h2>
        <ul class="tfa-filter-list">
          <li><a [class.active]="!selectedMinRating" (click)="setMinRating(null)">All</a></li>
          @for (r of ratingOptions; track r) {
            <li><a [class.active]="selectedMinRating === r" (click)="setMinRating(r)">{{ r }}&#9733; &amp; up</a></li>
          }
        </ul>
      </div>

      <div class="tfa-filter-group">
        <h2 class="tfa-filter-title">Availability</h2>
        <label class="tfa-filter-check">
          <input type="checkbox" [(ngModel)]="inStockOnly" (ngModelChange)="onInStockChange()" />
          In stock only
        </label>
      </div>
    </ng-template>

    <div class="tfa-shop-layout">
      <div class="tfa-shop-left">
        <div class="tfa-shop-title-block">
          <h1 class="tfa-shop-title">{{ pageTitle() }}</h1>
          <p class="tfa-shop-count">{{ loading() ? 'Loading...' : products().length + (products().length === 1 ? ' piece' : ' pieces') }}</p>
        </div>

        <aside class="tfa-shop-sidebar">
          <ng-container *ngTemplateOutlet="filtersTpl"></ng-container>
        </aside>
      </div>

      <div class="offcanvas offcanvas-start tfa-filters-offcanvas" tabindex="-1" id="tfaShopFilters" aria-labelledby="tfaShopFiltersLabel">
        <div class="offcanvas-header">
          <h5 class="offcanvas-title" id="tfaShopFiltersLabel">Filters</h5>
          <button type="button" class="btn-close" data-bs-dismiss="offcanvas" aria-label="Close"></button>
        </div>
        <div class="offcanvas-body">
          <ng-container *ngTemplateOutlet="filtersTpl"></ng-container>
        </div>
      </div>

      <div class="tfa-shop-main">
        @if (hasActiveFilters()) {
          <div class="tfa-active-filters">
            <span>Showing filtered results</span>
            <button type="button" class="tfa-clear-filters" (click)="clearFilters()">Remove filters</button>
          </div>
        }

        @if (loading()) {
          <div class="row g-3 g-sm-4">
            @for (i of skeletonSlots; track i) {
              <div class="col-xl-4 col-md-6 col-sm-6 col-6">
                <tfa-product-card-skeleton></tfa-product-card-skeleton>
              </div>
            }
          </div>
        } @else if (products().length === 0) {
          <div class="tfa-empty">
            <h3>Nothing here yet</h3>
            <p>Try a different search or category.</p>
          </div>
        } @else {
          <div class="row g-3 g-sm-4">
            @for (p of products(); track p.id) {
              <div class="col-xl-4 col-md-6 col-sm-6 col-6">
                <tfa-product-card [product]="p"></tfa-product-card>
              </div>
            }
          </div>
        }
      </div>
    </div>
  </section>
  `,
  styles: [`
    .tfa-shop { position: relative; max-width: 1440px; margin: 0 auto; padding: 3rem clamp(1.5rem, 5vw, 5rem) 5rem; }
    .tfa-shop-crumb { font-size: 0.85rem; color: #8a8980; margin-bottom: 1.25rem; }
    .tfa-shop-title {
      font-size: clamp(1.8rem, 3vw, 2.4rem);
      font-weight: 600;
      letter-spacing: -0.01em;
      margin-bottom: 0.4rem;
      text-transform: capitalize;
    }
    .tfa-shop-count { color: #8a8980; font-size: 0.9rem; }

    /* Two columns, ONE row - not two stacked rows with the product grid spanning both.
       Spanning a tall item across two independently-sized auto rows makes the grid inflate
       whichever row is shorter to make room, which is what pushed "Category" down earlier.
       Title + sidebar instead just stack normally (flex) inside the single left-column cell,
       so the product grid's height has no bearing on the sidebar's position. */
    .tfa-shop-layout {
      display: grid;
      grid-template-columns: 220px 1fr;
      column-gap: 3rem;
      align-items: start;
    }
    .tfa-shop-left { display: flex; flex-direction: column; gap: 1.75rem; }
    .tfa-shop-sidebar { position: sticky; top: 1.5rem; }
    .tfa-filter-group { margin-bottom: 2.25rem; }
    .tfa-filter-title { font-size: 0.85rem; font-weight: 600; margin-bottom: 0.9rem; }
    .tfa-filter-list { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 0.6rem; }
    .tfa-filter-list a {
      cursor: pointer;
      color: #6b6a63;
      font-size: 0.92rem;
      padding-left: 0.75rem;
      border-left: 2px solid transparent;
      transition: color .15s ease, border-color .15s ease;
    }
    .tfa-filter-list a:hover { color: var(--tfa-ink, #1C1B17); }
    .tfa-filter-list a.active {
      color: var(--tfa-ink, #1C1B17);
      border-left-color: var(--tfa-moss, #4A5A3F);
      font-weight: 500;
    }
    .tfa-filter-check { display: flex; align-items: center; gap: 0.5rem; font-size: 0.92rem; cursor: pointer; }

    /* Dual-thumb price slider: two native range inputs stacked on the same track. Each input
       is transparent with pointer-events disabled everywhere except its own thumb (set via the
       ::-webkit-/::-moz- thumb pseudo-elements below), so the two thumbs can be dragged
       independently even though the inputs fully overlap. */
    .tfa-price-slider { position: relative; height: 28px; margin: 0.6rem 0 0.4rem; }
    .tfa-price-track-bg {
      position: absolute; top: 50%; left: 0; right: 0; height: 3px; transform: translateY(-50%);
      background: var(--tfa-line, #D9D3C5);
    }
    .tfa-price-track-fill {
      position: absolute; top: 50%; height: 3px; transform: translateY(-50%);
      background: var(--tfa-moss, #4A5A3F);
    }
    .tfa-price-thumb {
      position: absolute; top: 0; left: 0; width: 100%; height: 28px; margin: 0;
      -webkit-appearance: none; appearance: none;
      background: transparent; pointer-events: none;
    }
    .tfa-price-thumb::-webkit-slider-runnable-track { background: transparent; height: 3px; }
    .tfa-price-thumb::-moz-range-track { background: transparent; height: 3px; border: none; }
    .tfa-price-thumb::-webkit-slider-thumb {
      -webkit-appearance: none; appearance: none;
      width: 16px; height: 16px; border-radius: 50%;
      background: var(--tfa-ink, #1C1B17);
      cursor: pointer; pointer-events: auto;
      /* Chrome doesn't auto-center a custom thumb on a custom-height track the way Firefox
         does - without this, the thumb aligns to the track's top edge instead of its middle,
         which is why both circles sat above the line. Centers it: (track height 3px -
         thumb height 16px) / 2. */
      margin-top: -6.5px;
    }
    .tfa-price-thumb::-moz-range-thumb {
      width: 16px; height: 16px; border-radius: 50%; border: none;
      background: var(--tfa-ink, #1C1B17);
      cursor: pointer; pointer-events: auto;
    }
    .tfa-price-values { display: flex; justify-content: space-between; font-size: 0.82rem; color: #6b6a63; }

    .tfa-color-list { display: flex; flex-direction: column; gap: 0.65rem; }
    .tfa-color-check { display: flex; align-items: center; gap: 0.55rem; font-size: 0.9rem; color: #6b6a63; cursor: pointer; }
    .tfa-color-swatch {
      width: 14px; height: 14px; border-radius: 50%; flex-shrink: 0;
      border: 1px solid var(--tfa-line, #D9D3C5);
    }

    .tfa-size-list { display: flex; flex-wrap: wrap; gap: 0.5rem; }
    .tfa-size-chip {
      min-width: 38px;
      padding: 0.35rem 0.6rem;
      font-size: 0.82rem;
      color: #6b6a63;
      background: transparent;
      border: 1px solid var(--tfa-line, #D9D3C5);
      cursor: pointer;
      transition: color .15s ease, border-color .15s ease, background-color .15s ease;
    }
    .tfa-size-chip:hover { border-color: var(--tfa-ink, #1C1B17); color: var(--tfa-ink, #1C1B17); }
    .tfa-size-chip.active {
      background: var(--tfa-ink, #1C1B17);
      border-color: var(--tfa-ink, #1C1B17);
      color: #fff;
    }

    .tfa-filters-trigger { display: none; margin-bottom: 0.5rem; }
    .tfa-filters-btn {
      display: inline-flex;
      align-items: center;
      gap: 0.5rem;
      border: 1px solid var(--tfa-line, #D9D3C5);
      background: transparent;
      padding: 0.55rem 1rem;
      font-size: 0.9rem;
      color: var(--tfa-ink, #1C1B17);
      cursor: pointer;
    }
    .tfa-filters-dot {
      width: 6px; height: 6px; border-radius: 50%;
      background: var(--tfa-moss, #4A5A3F);
      display: inline-block;
    }
    .tfa-filters-offcanvas {
      background-color: var(--tfa-paper, #F7F5F0);
      width: 300px;
      max-width: 85vw;
    }
    .tfa-filters-offcanvas .offcanvas-header { border-bottom: 1px solid var(--tfa-line, #D9D3C5); }
    .tfa-filters-offcanvas .tfa-filter-group:first-child { margin-top: 0.5rem; }

    .tfa-active-filters {
      display: flex;
      align-items: center;
      gap: 0.75rem;
      font-size: 0.85rem;
      color: #6b6a63;
      margin-bottom: 1.25rem;
    }
    .tfa-clear-filters {
      border: none;
      background: transparent;
      padding: 0;
      font-size: 0.85rem;
      color: var(--tfa-moss, #4A5A3F);
      text-decoration: underline;
      cursor: pointer;
    }

    .tfa-empty { padding: 4rem 0; text-align: center; color: #6b6a63; }
    .tfa-empty h3 { font-weight: 600; color: var(--tfa-ink, #1C1B17); margin-bottom: 0.5rem; }

    @media (max-width: 991px) {
      .tfa-shop-layout { grid-template-columns: 1fr; row-gap: 1.25rem; }
      .tfa-shop-sidebar { display: none; }
      .tfa-filters-trigger { display: block; }
    }
    @media (max-width: 575px) {
      .tfa-shop { padding-top: 0.5rem; }
      .tfa-shop-crumb { margin-bottom: 0.4rem; padding-right: 115px; }
      .tfa-shop-left { gap: 0.75rem; }
      .tfa-shop-title-block { padding-right: 115px; }
      .tfa-shop-title { font-size: 1.4rem; margin-bottom: 0.1rem; }
      .tfa-shop-count { margin-bottom: 0; }
      .tfa-filters-trigger { position: absolute; top: 1.15rem; right: 1.25rem; margin-bottom: 0; }
      .tfa-filters-btn { padding: 0.35rem 0.6rem; font-size: 0.8rem; }
    }
  `]
})
export class ShopComponent implements OnInit, OnDestroy {
  private productService = inject(ProductService);
  private route = inject(ActivatedRoute);
  private router = inject(Router);

  categories = CATEGORIES;
  types = TYPES;
  products = signal<ProductListItem[]>([]);
  loading = signal(true);
  // Fixed-length placeholder array for the skeleton grid - 12 covers a typical desktop row
  // count (3 rows of 4-up) without the grid changing shape once real products replace it.
  readonly skeletonSlots = Array.from({ length: 12 }, (_, i) => i);
  search = signal('');
  category = signal<string | undefined>(undefined);
  type = signal<string | undefined>(undefined);
  inStockOnly = false;

  // Price bounds + the colors actually available for the current category/search (see
  // ProductService.filterOptions) - minPrice/maxPrice default to 0/0 so the Price filter
  // group simply doesn't render until the real bounds load (0 > 0 is false).
  filterOptions = signal<ProductFilterOptions>({ minPrice: 0, maxPrice: 0, colors: [], sizes: [], brands: [] });
  filterOptionsLoaded = false;
  priceMinInput = 0;
  priceMaxInput = 0;
  selectedColorIds = new Set<number>();
  selectedSizeIds = new Set<number>();
  selectedBrandIds = new Set<number>();
  // Fixed star thresholds (not a range) - "4 & up" reads naturally for a rating filter and
  // matches the shop-page convention shoppers already know from other stores. null = no filter.
  readonly ratingOptions = [4, 3, 2, 1];
  selectedMinRating: number | null = null;
  private priceDebounceTimer: ReturnType<typeof setTimeout> | undefined;

  // Price range restored from the URL on first load (e.g. the router re-creating this
  // component when the shopper comes back from a product page) - null means "no restore
  // pending, use the real min/max once they load". Cleared on a genuine category/search change.
  private urlMinPrice: number | null = null;
  private urlMaxPrice: number | null = null;
  // True once this component instance has handled its first queryParamMap emission. Lets
  // ngOnInit tell "the shopper picked a new category/search" apart from "we just pushed our
  // own filter state into the URL" (see syncFiltersToUrl) - without this, persisting a filter
  // to the URL would re-trigger this same subscribe and reset everything right back.
  private initialLoadDone = false;

  activeCategoryLabel(): string | undefined {
    return this.categories.find((c) => c.slug === this.category())?.label;
  }

  activeTypeLabel(): string | undefined {
    return this.types.find((t) => t.slug === this.type())?.label;
  }

  /// Combines both filter dimensions for the breadcrumb/H1 - "Gym Wear · Men" when both are set,
  /// just one when only one is, 'All products' when neither is.
  pageTitle(): string {
    const parts = [this.activeTypeLabel(), this.activeCategoryLabel()].filter((s): s is string => !!s);
    return parts.length ? parts.join(' · ') : 'All products';
  }

  ngOnInit(): void {
    this.route.queryParamMap.subscribe((params) => {
      const nextCategory = params.get('category') ?? undefined;
      const nextType = params.get('type') ?? undefined;
      const nextSearch = params.get('search') ?? '';
      const isFirstLoad = !this.initialLoadDone;
      const categoryOrSearchChanged = nextCategory !== this.category() || nextType !== this.type() || nextSearch !== this.search();
      this.category.set(nextCategory);
      this.type.set(nextType);
      this.search.set(nextSearch);

      if (!isFirstLoad && !categoryOrSearchChanged) {
        // A query-param change we triggered ourselves (persisting price/color/in-stock to the
        // URL) with no real category/search change - already applied in memory, nothing to redo.
        return;
      }
      this.initialLoadDone = true;

      // Colors: on first load (including the router simply re-creating this component when the
      // shopper comes back from a product page) restore whatever was last persisted to the URL.
      // Also covers a link that arrives with ?colors=<id>, e.g. the header search's color suggestion.
      const colorsParam = params.get('colors');
      const urlColorIds = colorsParam
        ? colorsParam.split(',').map((s) => Number(s.trim())).filter((n) => !isNaN(n))
        : [];
      this.selectedColorIds = new Set(urlColorIds);

      // Sizes: same restore-from-URL pattern as colors above.
      const sizesParam = params.get('sizes');
      const urlSizeIds = sizesParam
        ? sizesParam.split(',').map((s) => Number(s.trim())).filter((n) => !isNaN(n))
        : [];
      this.selectedSizeIds = new Set(urlSizeIds);

      // Brands: same restore-from-URL pattern as colors/sizes above.
      const brandsParam = params.get('brands');
      const urlBrandIds = brandsParam
        ? brandsParam.split(',').map((s) => Number(s.trim())).filter((n) => !isNaN(n))
        : [];
      this.selectedBrandIds = new Set(urlBrandIds);

      const ratingParam = params.get('minRating');
      this.selectedMinRating = ratingParam != null && ratingParam !== '' ? Number(ratingParam) : null;

      if (isFirstLoad) {
        const minParam = params.get('minPrice');
        const maxParam = params.get('maxPrice');
        this.urlMinPrice = minParam != null && minParam !== '' ? Number(minParam) : null;
        this.urlMaxPrice = maxParam != null && maxParam !== '' ? Number(maxParam) : null;
        this.inStockOnly = params.get('inStock') === '1';
      } else {
        // A fresh category/search context can have an entirely different price range, so an
        // old selection wouldn't make sense carried over (e.g. a color Women's wear doesn't
        // come in) - reset rather than restore.
        this.urlMinPrice = null;
        this.urlMaxPrice = null;
        this.inStockOnly = false;
      }

      this.loadFilterOptions();
    });
  }

  ngOnDestroy(): void {
    clearTimeout(this.priceDebounceTimer);
  }

  setCategory(slug: string | undefined): void {
    // Carries the current type along (and drops everything else, same as before) so picking a
    // category doesn't clear an already-selected type, or vice versa in setType below - the two
    // dimensions combine rather than compete.
    this.router.navigate(['/shop'], { queryParams: { category: slug || null, type: this.type() || null } });
  }

  setType(slug: string | undefined): void {
    this.router.navigate(['/shop'], { queryParams: { category: this.category() || null, type: slug || null } });
  }

  private loadFilterOptions(): void {
    this.productService.filterOptions({ category: this.category(), type: this.type(), search: this.search() }).subscribe({
      next: (opts) => {
        this.filterOptions.set(opts);
        this.priceMinInput = this.urlMinPrice != null
          ? Math.max(opts.minPrice, Math.min(this.urlMinPrice, opts.maxPrice))
          : opts.minPrice;
        this.priceMaxInput = this.urlMaxPrice != null
          ? Math.min(opts.maxPrice, Math.max(this.urlMaxPrice, opts.minPrice))
          : opts.maxPrice;
        this.filterOptionsLoaded = true;
        this.fetch();
      },
      error: () => {
        this.filterOptionsLoaded = false;
        this.fetch();
      }
    });
  }

  trackFillLeftPct(): number {
    const { minPrice, maxPrice } = this.filterOptions();
    return maxPrice <= minPrice ? 0 : ((this.priceMinInput - minPrice) / (maxPrice - minPrice)) * 100;
  }

  trackFillWidthPct(): number {
    const { minPrice, maxPrice } = this.filterOptions();
    return maxPrice <= minPrice ? 100 : ((this.priceMaxInput - this.priceMinInput) / (maxPrice - minPrice)) * 100;
  }

  onMinPriceInput(event: Event): void {
    const value = Number((event.target as HTMLInputElement).value);
    this.priceMinInput = Math.min(value, this.priceMaxInput);
    this.schedulePriceFetch();
  }

  onMaxPriceInput(event: Event): void {
    const value = Number((event.target as HTMLInputElement).value);
    this.priceMaxInput = Math.max(value, this.priceMinInput);
    this.schedulePriceFetch();
  }

  /// Dragging a range input fires many events per second - debounced so we don't fire an API
  /// call on every pixel of movement, only once the user pauses.
  private schedulePriceFetch(): void {
    clearTimeout(this.priceDebounceTimer);
    this.priceDebounceTimer = setTimeout(() => {
      this.fetch();
      this.syncFiltersToUrl();
    }, 350);
  }

  toggleColor(colorId: number): void {
    if (this.selectedColorIds.has(colorId)) this.selectedColorIds.delete(colorId);
    else this.selectedColorIds.add(colorId);
    this.fetch();
    this.syncFiltersToUrl();
  }

  toggleSize(sizeId: number): void {
    if (this.selectedSizeIds.has(sizeId)) this.selectedSizeIds.delete(sizeId);
    else this.selectedSizeIds.add(sizeId);
    this.fetch();
    this.syncFiltersToUrl();
  }

  toggleBrand(brandId: number): void {
    if (this.selectedBrandIds.has(brandId)) this.selectedBrandIds.delete(brandId);
    else this.selectedBrandIds.add(brandId);
    this.fetch();
    this.syncFiltersToUrl();
  }

  setMinRating(rating: number | null): void {
    this.selectedMinRating = rating;
    this.fetch();
    this.syncFiltersToUrl();
  }

  onInStockChange(): void {
    this.fetch();
    this.syncFiltersToUrl();
  }

  /// Mirrors the current price/color/in-stock selection into the URL (merged with the existing
  /// category/search params, replacing the current history entry rather than pushing a new one
  /// per change) so the filters survive Angular destroying and recreating this component - e.g.
  /// when the shopper opens a product from the grid and then comes back.
  private syncFiltersToUrl(): void {
    this.router.navigate([], {
      relativeTo: this.route,
      queryParams: {
        minPrice: this.filterOptionsLoaded ? this.priceMinInput : null,
        maxPrice: this.filterOptionsLoaded ? this.priceMaxInput : null,
        colors: this.selectedColorIds.size > 0 ? Array.from(this.selectedColorIds).join(',') : null,
        sizes: this.selectedSizeIds.size > 0 ? Array.from(this.selectedSizeIds).join(',') : null,
        brands: this.selectedBrandIds.size > 0 ? Array.from(this.selectedBrandIds).join(',') : null,
        minRating: this.selectedMinRating ?? null,
        inStock: this.inStockOnly ? '1' : null
      },
      queryParamsHandling: 'merge',
      replaceUrl: true
    });
  }

  /// True once the shopper has narrowed results beyond the plain category/search view - drives
  /// the "Showing filtered results" bar and its "Remove filters" action, plus the dot on the
  /// mobile Filters button. Category itself isn't counted here: it's page context (already shown
  /// in the breadcrumb/title), not a filter chip to clear.
  hasActiveFilters(): boolean {
    if (this.selectedColorIds.size > 0 || this.selectedSizeIds.size > 0 || this.selectedBrandIds.size > 0
      || this.selectedMinRating != null || this.inStockOnly) return true;
    const opts = this.filterOptions();
    return this.filterOptionsLoaded && (this.priceMinInput > opts.minPrice || this.priceMaxInput < opts.maxPrice);
  }

  clearFilters(): void {
    this.selectedColorIds.clear();
    this.selectedSizeIds.clear();
    this.selectedBrandIds.clear();
    this.selectedMinRating = null;
    this.inStockOnly = false;
    const opts = this.filterOptions();
    this.priceMinInput = opts.minPrice;
    this.priceMaxInput = opts.maxPrice;
    this.fetch();
    this.syncFiltersToUrl();
  }

  fetch(): void {
    this.loading.set(true);
    const params: Parameters<ProductService['list']>[0] = { category: this.category(), type: this.type(), search: this.search() };
    if (this.filterOptionsLoaded) {
      params.minPrice = this.priceMinInput;
      params.maxPrice = this.priceMaxInput;
    }
    if (this.selectedColorIds.size > 0) params.colorIds = Array.from(this.selectedColorIds);
    if (this.selectedSizeIds.size > 0) params.sizeIds = Array.from(this.selectedSizeIds);
    if (this.selectedBrandIds.size > 0) params.brandIds = Array.from(this.selectedBrandIds);
    if (this.selectedMinRating != null) params.minRating = this.selectedMinRating;

    this.productService.list(params).subscribe({
      next: (items) => {
        this.products.set(this.inStockOnly ? items.filter((i) => i.inStock) : items);
        this.loading.set(false);
      },
      error: () => this.loading.set(false)
    });
  }
}
