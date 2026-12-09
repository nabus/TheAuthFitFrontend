/** Generic page wrapper for server-side-paged list endpoints (order history, referred orders).
 * totalCount is the count across every row matching the current filters, not just items.length,
 * so the UI can work out how many pages exist. */
export interface PagedResult<T> {
  items: T[];
  totalCount: number;
  page: number;
  pageSize: number;
}

export interface ProductListItem {
  id: string;
  name: string;
  slug: string;
  primaryImageUrl?: string;
  /** Which color the primaryImageUrl itself is tagged with on the backend - pass this
   * through to the product detail page as ?color= so it opens on the same color the
   * card was showing, instead of defaulting to whichever color is first among the
   * product's variants. */
  primaryColorLookupId?: number;
  price: number;
  discountPrice?: number;
  brandName?: string;
  inStock: boolean;
  isUnisex: boolean;
  averageRating?: number;
  reviewCount?: number;
  isBestseller?: boolean;
}

export interface ProductImage {
  detailUrl: string;
  cardUrl: string;
  thumbUrl: string;
  colorLookupId?: number;
}

export interface ProductVariant {
  id: string;
  size?: string;
  colorLookupId?: number;
  color?: string;
  colorHex?: string;
  price: number;
  stockQty: number;
  isActive: boolean;
}

export interface ProductDetail {
  id: string;
  sku: string;
  name: string;
  slug: string;
  description?: string;
  brandName?: string;
  categoryNames: string[];
  isUnisex: boolean;
  basePrice: number;
  discountPrice?: number;
  images: ProductImage[];
  variants: ProductVariant[];
}

export interface CartItem {
  cartItemId: string;
  variantId: string;
  productSlug: string;
  productName: string;
  size?: string;
  color?: string;
  colorLookupId?: number;
  imageUrl?: string;
  unitPrice: number;
  quantity: number;
  availableStock: number;
}

export interface CartSummary {
  cartId: string;
  items: CartItem[];
  subtotal: number;
}

export interface AuthenticatedUser {
  id: string;
  phone: string;
  email?: string;
  fullName?: string;
  gender?: string;
}

export interface Country {
  id: number;
  isoCode: string;
  name: string;
  dialCode: string;
  flagEmoji?: string;
}

export interface Category {
  id: number;
  name: string;
  slug: string;
  parentCategoryId?: number;
  isActive: boolean;
}

export interface LookupValue {
  id: number;
  code: string;
  label: string;
  sortOrder: number;
  isActive: boolean;
  swatchHex?: string;
}

export interface ProductFilterOptions {
  minPrice: number;
  maxPrice: number;
  colors: LookupValue[];
  sizes: LookupValue[];
}

export interface SearchMatch {
  label: string;
  type: 'category' | 'brand' | 'color';
  count: number;
  categorySlug?: string;
  colorId?: number;
  swatchHex?: string;
}

export interface SearchPreviewProduct {
  name: string;
  slug: string;
  primaryImageUrl?: string;
  price: number;
  discountPrice?: number;
}

export interface SearchSuggestions {
  query: string;
  totalCount: number;
  matches: SearchMatch[];
  products: SearchPreviewProduct[];
}

export interface ReturnableOrderItem {
  orderItemId: string;
  orderId: string;
  orderNumber: string;
  productName: string;
  size?: string;
  color?: string;
  lineTotal: number;
  placedAt: string;
  alreadyRequested: boolean;
}

export interface ReturnRequestSummary {
  id: string;
  orderNumber: string;
  productName: string;
  size?: string;
  color?: string;
  reason: string;
  description?: string;
  status: string;
  createdAt: string;
  photoUrls: string[];
  pickupStatus: string;
  pickupAwbCode?: string;
  pickupCourierName?: string;
  pickupScheduledAt?: string;
}

export type ReturnReason =
  | 'FAULTY'
  | 'WRONG_ITEM'
  | 'WRONG_SIZE'
  | 'OTHER';

// --- Refer & Earn -----------------------------------------------------------------

export interface ReferralBankDetail {
  accountHolderName: string;
  accountNumberMasked: string;
  ifsc: string;
}

export interface ReferralOrderRow {
  id: string;
  orderNumber: string;
  placedAt: string;
  orderDeliveryStatus: string;
  orderValue: number;
  commissionRate: number;
  commissionAmount: number;
  displayStatus: 'AWAITING_DELIVERY' | 'GRACE_PERIOD' | 'ELIGIBLE' | 'PAID' | 'CANCELLED';
  eligibleAt?: string;
  paidAt?: string;
}

export interface ReferralSummary {
  code: string;
  shareUrl: string;
  bankDetail?: ReferralBankDetail;
  totalEarned: number;
  pendingAmount: number;
  /** The CURRENT PAGE of referred orders only, per whatever date/order-ID filter is active -
   * see ordersTotalCount for the full filtered row count used to drive pagination. */
  orders: ReferralOrderRow[];
  ordersTotalCount: number;
}

export interface AdminReferralOrderRow {
  id: string;
  orderNumber: string;
  referrerName: string;
  referrerPhone: string;
  code: string;
  buyerName: string;
  buyerPhone: string;
  orderValue: number;
  commissionRate: number;
  commissionAmount: number;
  orderDeliveryStatus: string;
  deliveredAt?: string;
  eligibleAt?: string;
  displayStatus: string;
  needsClawback: boolean;
  paidAt?: string;
  payoutReference?: string;
  createdAt: string;
}

export interface AdminReferralBankDetail {
  accountHolderName: string;
  accountNumber: string;
  ifsc: string;
}

// --- Wishlist -----------------------------------------------------------------

export interface WishlistItem {
  productId: string;
  name: string;
  slug: string;
  primaryImageUrl?: string;
  basePrice: number;
  discountPrice?: number;
  inStock: boolean;
  createdAt: string;
}
